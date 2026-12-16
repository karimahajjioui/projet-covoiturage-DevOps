const express = require('express');
const { Pool } = require('pg');
const amqp = require('amqplib');
const auth = require('./auth');
const jwt = require('jsonwebtoken');
const client = require('prom-client');

const app = express();
app.use(express.json());

client.collectDefaultMetrics();
const httpCounter = new client.Counter({
  name: 'http_requests_total',
  help: 'Nombre de requêtes HTTP',
  labelNames: ['method', 'status']
});
app.use((req, res, next) => {
  res.on('finish', () => httpCounter.inc({ method: req.method, status: res.statusCode }));
  next();
});

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const QUEUE = 'notifications';

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// Avec un jeton : mes 50 dernières notifications. Sans jeton : les 50 dernières (comportement d'origine).
app.get('/notifications', async (req, res) => {
  try {
    let userId = null;
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      try { userId = jwt.verify(header.slice(7), process.env.JWT_SECRET || 'dev-secret').id; }
      catch { return res.status(401).json({ error: 'jeton invalide' }); }
    }
    const result = userId
      ? await pool.query('SELECT id, type, message AS text, read, created_at FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 50', [userId])
      : await pool.query('SELECT * FROM notifications ORDER BY id DESC LIMIT 50');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/notifications/read', auth, async (req, res) => {
  await pool.query('UPDATE notifications SET read = TRUE WHERE user_id = $1', [req.user.id]);
  res.json({ ok: true });
});

// ---------- Messagerie conducteur / passager ----------
app.get('/notifications/conversations', auth, async (req, res) => {
  const r = await pool.query(
      `SELECT c.*, (SELECT CASE WHEN m.deleted_all THEN 'Message supprimé' ELSE m.text END FROM messages m WHERE m.conv_id = c.id AND NOT ($1 = ANY(m.deleted_for)) ORDER BY id DESC LIMIT 1) AS last_text,
            (SELECT COUNT(*) FROM messages m WHERE m.conv_id = c.id AND m.sender_id <> $1 AND NOT m.read AND NOT m.deleted_all AND NOT ($1 = ANY(m.deleted_for)))::int AS unread
     FROM conversations c WHERE c.a_id = $1 OR c.b_id = $1
     ORDER BY (SELECT MAX(id) FROM messages m WHERE m.conv_id = c.id) DESC NULLS LAST, c.id DESC`, [req.user.id]);
  res.json(r.rows.map((c) => {
    const me = c.a_id === req.user.id;
    return { id: c.id, route: c.route, other_id: me ? c.b_id : c.a_id, other_name: me ? c.b_name : c.a_name, last_text: c.last_text, unread: c.unread };
  }));
});
// Démarrer une discussion directe avec n'importe quel membre (depuis son profil). trip_id = 0 : pas lié à un trajet.
app.post('/notifications/conversations', auth, async (req, res) => {
  const other = Number(req.body && req.body.user_id);
  const name = String((req.body && req.body.name) || 'Membre').slice(0, 80);
  if (!Number.isInteger(other) || other <= 0 || other === req.user.id) return res.status(400).json({ error: 'destinataire invalide' });
  const existing = await pool.query('SELECT id FROM conversations WHERE (a_id = $1 AND b_id = $2) OR (a_id = $2 AND b_id = $1) ORDER BY id LIMIT 1', [req.user.id, other]);
  if (existing.rows[0]) return res.json({ id: existing.rows[0].id });
  const created = await pool.query(
    "INSERT INTO conversations (trip_id, a_id, a_name, b_id, b_name, route) VALUES (0, $1, $2, $3, $4, 'Discussion directe') RETURNING id",
    [req.user.id, req.user.name, other, name]);
  res.status(201).json({ id: created.rows[0].id });
});
async function member(req, res) {
  const r = await pool.query('SELECT * FROM conversations WHERE id = $1 AND (a_id = $2 OR b_id = $2)', [Number(req.params.id) || 0, req.user.id]);
  if (!r.rows[0]) { res.status(404).json({ error: 'conversation introuvable' }); return null; }
  return r.rows[0];
}
app.get('/notifications/conversations/:id/messages', auth, async (req, res) => {
  if (!(await member(req, res))) return;
  res.json((await pool.query('SELECT id, sender_id, CASE WHEN deleted_all THEN \'\' ELSE text END AS text, deleted_all, created_at FROM messages WHERE conv_id = $1 AND NOT ($2 = ANY(deleted_for)) ORDER BY id', [req.params.id, req.user.id])).rows);
});
app.post('/notifications/conversations/:id/messages', auth, async (req, res) => {
  const conv = await member(req, res);
  if (!conv) return;
  const text = String((req.body && req.body.text) || '').trim().slice(0, 2000);
  if (!text) return res.status(400).json({ error: 'message vide' });
  const r = await pool.query('INSERT INTO messages (conv_id, sender_id, text) VALUES ($1, $2, $3) RETURNING id, sender_id, text, created_at', [req.params.id, req.user.id, text]);
  push(conv.a_id === req.user.id ? conv.b_id : conv.a_id, 'message', { conv_id: conv.id }); // temps réel pour l'autre personne
  res.status(201).json(r.rows[0]);
});
app.post('/notifications/conversations/:id/read', auth, async (req, res) => {
  if (!(await member(req, res))) return;
  await pool.query('UPDATE messages SET read = TRUE WHERE conv_id = $1 AND sender_id <> $2', [req.params.id, req.user.id]);
  res.json({ ok: true });
});

// Supprimer toutes les notifications, ou une seule
app.delete('/notifications/all', auth, async (req, res) => {
  await pool.query('DELETE FROM notifications WHERE user_id = $1', [req.user.id]);
  res.json({ ok: true });
});
app.delete('/notifications/:id', auth, async (req, res) => {
  await pool.query('DELETE FROM notifications WHERE id = $1 AND user_id = $2', [Number(req.params.id) || 0, req.user.id]);
  res.json({ ok: true });
});
// Supprimer une conversation (les messages partent avec : ON DELETE CASCADE)
app.delete('/notifications/conversations/:id', auth, async (req, res) => {
  if (!(await member(req, res))) return;
  await pool.query('DELETE FROM conversations WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});
// Supprimer un message : ?for=me (pour moi) ou ?for=all (pour tout le monde, seulement le sien)
app.delete('/notifications/conversations/:id/messages/:mid', auth, async (req, res) => {
  const conv = await member(req, res);
  if (!conv) return;
  const mid = Number(req.params.mid) || 0;
  if (req.query.for === 'all') {
    await pool.query('UPDATE messages SET deleted_all = TRUE WHERE id = $1 AND conv_id = $2 AND sender_id = $3', [mid, req.params.id, req.user.id]);
    push(conv.a_id === req.user.id ? conv.b_id : conv.a_id, 'message', { conv_id: conv.id }); // l'autre personne le voit tout de suite
  } else {
    await pool.query('UPDATE messages SET deleted_for = array_append(deleted_for, $3) WHERE id = $1 AND conv_id = $2 AND NOT ($3 = ANY(deleted_for))', [mid, req.params.id, req.user.id]);
  }
  res.json({ ok: true });
});
// Effacer le contenu d'une discussion, pour moi seulement
app.post('/notifications/conversations/:id/clear', auth, async (req, res) => {
  if (!(await member(req, res))) return;
  await pool.query('UPDATE messages SET deleted_for = array_append(deleted_for, $2) WHERE conv_id = $1 AND NOT ($2 = ANY(deleted_for))', [req.params.id, req.user.id]);
  res.json({ ok: true });
});
// Supprimer plusieurs notifications d'un coup (mode « Sélectionner »)
app.post('/notifications/batch-delete', auth, async (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number).filter(Number.isInteger) : [];
  await pool.query('DELETE FROM notifications WHERE user_id = $1 AND id = ANY($2::int[])', [req.user.id, ids]);
  res.json({ ok: true });
});

// ---------- Temps réel (Server-Sent Events) ----------
// Chaque navigateur connecté garde une connexion ouverte ; on y « pousse » un signal dès qu'il y a du nouveau.
const streams = new Map(); // userId -> Set(res)
function push(userId, event, data = {}) {
  if (!userId || !streams.has(userId)) return;
  streams.get(userId).forEach((res) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
}
// EventSource ne sait pas envoyer d'en-tête Authorization : le jeton passe en paramètre ?token=
app.get('/notifications/stream', (req, res) => {
  let user;
  try { user = jwt.verify(String(req.query.token || ''), process.env.JWT_SECRET || 'dev-secret'); }
  catch { return res.status(401).json({ error: 'jeton invalide' }); }
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  if (!streams.has(user.id)) streams.set(user.id, new Set());
  streams.get(user.id).add(res);
  const beat = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(beat); streams.get(user.id).delete(res); });
});

// Transforme un événement RabbitMQ en notifications (une par personne concernée)
async function handleEvent(event) {
  const route = event.from_city ? ` (${event.from_city} → ${event.to_city})` : '';
  const notify = async (userId, message) => {
    if (!userId) return;
    await pool.query('INSERT INTO notifications (type, message, user_id) VALUES ($1, $2, $3)', [event.type, message, userId]);
    push(userId, 'notification');
  };
  if (event.type === 'booking.created') {
    const people = event.passengers ? ` — ${event.passengers} place(s)${event.round_trip ? ', aller-retour' : ''}` : '';
    await notify(event.driver_id, `${event.user_name} demande à réserver votre trajet${route}${people}`);
    await notify(event.user_id, `Votre demande est envoyée, le conducteur doit la confirmer${route}`);
  } else if (event.type === 'booking.confirmed') {
    await notify(event.user_id, `${event.driver_name || 'Le conducteur'} a confirmé votre réservation${route}`);
    // La conversation s'ouvre à la confirmation, avec un premier message du conducteur
    if (event.driver_id) {
      const c = await pool.query(
        `INSERT INTO conversations (trip_id, a_id, a_name, b_id, b_name, route) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT ((LEAST(a_id, b_id)), (GREATEST(a_id, b_id))) DO UPDATE SET route = EXCLUDED.route RETURNING id`,
        [event.trip_id, event.driver_id, event.driver_name || 'Conducteur', event.user_id, event.user_name, route.slice(2, -1)]);
      await pool.query('INSERT INTO messages (conv_id, sender_id, text) VALUES ($1, $2, $3)', [c.rows[0].id, event.driver_id, `Salam ! Votre réservation est confirmée${route}. À bientôt.`]);
      push(event.user_id, 'message', { conv_id: c.rows[0].id });
    }
  } else if (event.type === 'booking.rejected'){
await notify(event.user_id, `${event.driver_name || 'Le conducteur'} a refusé votre demande${route}`);
if (event.driver_id) {
const c = await pool.query(
`INSERT INTO conversations (trip_id, a_id, a_name, b_id, b_name, route) VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT ((LEAST(a_id, b_id)), (GREATEST(a_id, b_id))) DO UPDATE SET route = EXCLUDED.route RETURNING id`,
[event.trip_id, event.driver_id, event.driver_name || 'Conducteur', event.user_id, event.user_name,
route.slice(2, -1)]);
await pool.query('INSERT INTO messages (conv_id, sender_id, text) VALUES ($1, $2, $3)', [c.rows[0].id,
event.driver_id, "Désolé, je ne peux pas accepter votre demande pour ce trajet."]);
push(event.user_id, 'message', { conv_id: c.rows[0].id });
}
  } else if (event.type === 'booking.cancelled') {
    await notify(event.driver_id, `${event.user_name || 'Un passager'} a annulé sa réservation${route}`);
  } else if (event.type === 'trip.cancelled') {
    await notify(event.user_id, `Le conducteur a annulé le trajet${route} : votre réservation est annulée`);
  }
}

// RabbitMQ met quelques secondes à démarrer : on réessaie
// RabbitMQ met quelques secondes à démarrer : on réessaie
async function connectRabbit() {
  for (let i = 0; i < 30; i++) {
    try {
      return await amqp.connect(process.env.RABBITMQ_URL);
    } catch (err) {
      console.log('RabbitMQ pas prêt, nouvelle tentative dans 3 secondes...');
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  throw new Error('RabbitMQ injoignable');
}

// Écoute la file et enregistre chaque message.
// Se reconnecte toute seule si RabbitMQ redémarre ou coupe la connexion.
async function startConsumer() {

  try {
    const conn = await connectRabbit();
    conn.on('error', () => {});
    conn.on('close', () => {
      console.log('RabbitMQ déconnecté, reconnexion dans 3 secondes...');
      setTimeout(startConsumer, 3000);
    });
    const channel = await conn.createChannel();
    channel.on('error', () => {});
    await channel.assertQueue(QUEUE, { durable: true });
    channel.consume(QUEUE, async (msg) => {
      if (!msg) return;
      try {
        const event = JSON.parse(msg.content.toString());
        await handleEvent(event);
        console.log('Événement traité :', event.type, event.booking_id);

        channel.ack(msg);
      } catch (err) {
        console.error('Message rejeté :', err.message);
        try { channel.nack(msg, false, false); } catch (e) { /* canal fermé */ }
      }
    });
    console.log('Consommateur RabbitMQ connecté');
  } catch (err) {
    console.log('Consommateur RabbitMQ : nouvelle tentative dans 3 secondes...');
    setTimeout(startConsumer, 3000);
  }
}

// Écoute la file et enregistre chaque message
async function startConsumer() {
  const conn = await connectRabbit();
  const channel = await conn.createChannel();
  await channel.assertQueue(QUEUE, { durable: true });
  channel.consume(QUEUE, async (msg) => {
    if (!msg) return;
    try {
      const event = JSON.parse(msg.content.toString()); // (absent avant : tous les messages étaient rejetés)
      await handleEvent(event);
      console.log('Événement traité :', event.type, event.booking_id);
      channel.ack(msg);
    } catch (err) {
      console.error('Message rejeté :', err.message);
      channel.nack(msg, false, false);
    }
  });
}

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    type TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
  )`);
  await pool.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS user_id INTEGER, ADD COLUMN IF NOT EXISTS read BOOLEAN NOT NULL DEFAULT FALSE');
  await pool.query('CREATE INDEX IF NOT EXISTS notifications_user ON notifications (user_id, id DESC)');
  await pool.query(`CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY, trip_id INTEGER NOT NULL, a_id INTEGER NOT NULL, a_name TEXT NOT NULL,
    b_id INTEGER NOT NULL, b_name TEXT NOT NULL, route TEXT, UNIQUE (trip_id, a_id, b_id))`);
  await pool.query(`CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY, conv_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL, text TEXT NOT NULL, read BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMP DEFAULT NOW())`);
  await pool.query('ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_for INTEGER[] NOT NULL DEFAULT \'{}\', ADD COLUMN IF NOT EXISTS deleted_all BOOLEAN NOT NULL DEFAULT FALSE');
    // Une seule conversation par paire de personnes (quel que soit le trajet) : on fusionne les doublons existants...
  await pool.query(`UPDATE messages m SET conv_id = k.keep_id FROM (
    SELECT c.id AS dup_id, (SELECT MIN(x.id) FROM conversations x
      WHERE LEAST(x.a_id, x.b_id) = LEAST(c.a_id, c.b_id) AND GREATEST(x.a_id, x.b_id) = GREATEST(c.a_id, c.b_id)) AS keep_id
    FROM conversations c) k
    WHERE m.conv_id = k.dup_id AND k.keep_id <> k.dup_id`);
  await pool.query(`DELETE FROM conversations c USING conversations k
    WHERE k.id < c.id AND LEAST(k.a_id, k.b_id) = LEAST(c.a_id, c.b_id) AND GREATEST(k.a_id, k.b_id) = GREATEST(c.a_id, c.b_id)`);
  // ... et on interdit d'en recréer
  await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS conversations_pair ON conversations (LEAST(a_id, b_id), GREATEST(a_id, b_id))');  
    // Le consommateur démarre en arrière-plan : /health répond tout de suite
  if (process.env.RABBITMQ_URL) {
    startConsumer().catch((err) => console.error(err.message));
  }
}

module.exports = { app, initDb, handleEvent, push };