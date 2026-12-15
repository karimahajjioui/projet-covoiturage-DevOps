const express = require('express');
const { Pool } = require('pg');
const client = require('prom-client');
const auth = require('./auth');

const app = express();
app.use(express.json({ limit: '6mb' }));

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
const BOOKINGS_URL = process.env.BOOKINGS_SERVICE_URL || 'http://localhost:3003';
const INTERNAL_KEY = process.env.INTERNAL_KEY || process.env.JWT_SECRET || 'dev-secret';

// Colonnes renvoyées (la photo de la voiture est servie à part par /trips/:id/image)
const COLS = `id, driver_id, driver_name, from_city, to_city, departure_time, price, seats_available, seats_total,
  detail_from, detail_to, arrival_time, car_name, (car_image IS NOT NULL) AS has_image, status,
  TO_CHAR(departure_time, 'YYYY-MM-DD') AS date, TO_CHAR(departure_time, 'HH24:MI') AS depart_time`;

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// Publier un trajet (il faut être connecté)
app.post('/trips', auth, async (req, res) => {
  const { from_city, to_city, departure_time, price, seats, detail_from, detail_to, arrival_time, car_name, car_image } = req.body;
  if (!from_city || !to_city || !departure_time || !price || !seats) {
    return res.status(400).json({ error: 'champs obligatoires : from_city, to_city, departure_time, price, seats' });
  }
  if (from_city === to_city) return res.status(400).json({ error: 'le départ et la destination doivent être différents' });
  if (!(Number(price) > 0) || !Number.isInteger(Number(seats)) || Number(seats) < 1 || Number(seats) > 8) {
    return res.status(400).json({ error: 'price > 0 et seats entre 1 et 8' });
  }
  // Date de départ : format valide, date réelle, pas dans le passé
  const dm = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(departure_time));
  if (!dm) return res.status(400).json({ error: 'departure_time invalide (AAAA-MM-JJ HH:MM)' });
  const [Y, Mo, D, H, Mi] = dm.slice(1).map(Number);
  const dep = new Date(Date.UTC(Y, Mo - 1, D, H, Mi));
  if (dep.getUTCFullYear() !== Y || dep.getUTCMonth() !== Mo - 1 || dep.getUTCDate() !== D || H > 23 || Mi > 59) {
    return res.status(400).json({ error: 'date de départ inexistante' });
  }
  if (dep.getTime() < Date.now()) return res.status(400).json({ error: 'la date de départ doit être dans le futur' });
  const image = typeof car_image === 'string' && car_image.startsWith('data:image/') && car_image.length < 2000000 ? car_image : null;
  try {
    const result = await pool.query(
      `INSERT INTO trips (driver_id, driver_name, from_city, to_city, departure_time, price, seats_available, seats_total,
                          detail_from, detail_to, arrival_time, car_name, car_image)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8, $9, $10, $11, $12) RETURNING ${COLS}`,
      [req.user.id, req.user.name, from_city, to_city, departure_time, price, seats,
       detail_from || from_city, detail_to || to_city, arrival_time || null, (car_name || '').slice(0, 80) || null, image]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Chercher des trajets : /trips?from=Fès&to=Casablanca&date=2026-12-15&seats=2&upcoming=1
app.get('/trips', async (req, res) => {
  const from = req.query.from || null;
  const to = req.query.to || null;
  const date = req.query.date || null;
  const minSeats = Number(req.query.seats) || 1;
  const upcoming = req.query.upcoming === '1';
  try {
    const result = await pool.query(
      `SELECT ${COLS} FROM trips
       WHERE seats_available >= $3
         AND status = 'open'
         AND ($1::text IS NULL OR from_city ILIKE $1)
         AND ($2::text IS NULL OR to_city ILIKE $2)
         AND ($4::date IS NULL OR departure_time::date = $4::date)
         AND ($5::boolean = FALSE OR departure_time >= NOW())
       ORDER BY departure_time
       LIMIT 200`,
      [from, to, minSeats, date, upcoming]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mes trajets publiés (conducteur connecté)
app.get('/trips/mine', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ${COLS} FROM trips WHERE driver_id = $1 AND status <> 'cancelled' ORDER BY departure_time DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Photo de la voiture : <img src="/api/trips/12/image">
app.get('/trips/:id/image', async (req, res) => {
  try {
    const result = await pool.query('SELECT car_image FROM trips WHERE id = $1', [Number(req.params.id) || 0]);
    const m = result.rows[0] && result.rows[0].car_image && /^data:(image\/[a-z+]+);base64,(.+)$/.exec(result.rows[0].car_image);
    if (!m) return res.status(404).end();
    res.set('Content-Type', m[1]).set('Cache-Control', 'no-cache').send(Buffer.from(m[2], 'base64'));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// Le conducteur change sa voiture dans son profil : on met à jour ses trajets déjà publiés
app.put('/trips/mine/car', auth, async (req, res) => {
  try {
    const b = req.body || {};
    const sets = [];
    const params = [req.user.id];
    if (b.car_name !== undefined) { params.push(String(b.car_name || '').trim().slice(0, 80) || null); sets.push(`car_name = $${params.length}`); }
    if (b.car_image !== undefined) {
      const img = typeof b.car_image === 'string' && b.car_image.startsWith('data:image/') && b.car_image.length < 2000000 ? b.car_image : null;
      params.push(img);
      sets.push(`car_image = $${params.length}`);
    }
    if (!sets.length) return res.status(400).json({ error: 'car_name ou car_image obligatoire' });
    const result = await pool.query(`UPDATE trips SET ${sets.join(', ')} WHERE driver_id = $1 AND status <> 'cancelled'`, params);
    res.json({ updated: result.rowCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Supprimer (annuler) un trajet : réservé à son conducteur
app.delete('/trips/:id', auth, async (req, res) => {
  try {
    const result = await pool.query(
      "UPDATE trips SET status = 'cancelled' WHERE id = $1 AND driver_id = $2 AND status <> 'cancelled' RETURNING id",
      [Number(req.params.id) || 0, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'trajet introuvable' });
    // On prévient bookings-service : les réservations de ce trajet sont annulées et les passagers notifiés
    fetch(`${BOOKINGS_URL}/bookings/internal/trips/${result.rows[0].id}/cancelled`, { method: 'POST', headers: { 'x-internal-key': INTERNAL_KEY } })
      .catch((err) => console.log('bookings-service injoignable :', err.message));
    res.json({ message: 'trajet annulé' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/trips/:id', async (req, res) => {
  try {
    const result = await pool.query(`SELECT ${COLS} FROM trips WHERE id = $1`, [Number(req.params.id) || 0]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'trajet introuvable' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Changer le nombre de places : body { change: -2 } pour réserver 2 places, { change: 2 } pour les rendre
app.patch('/trips/:id/seats', async (req, res) => {
  const change = Number(req.body.change);
  if (!Number.isInteger(change) || change === 0 || Math.abs(change) > 4) {
    return res.status(400).json({ error: 'change doit être un entier entre -4 et 4, sauf 0' });
  }
  try {
    const result = await pool.query(
      `UPDATE trips SET seats_available = seats_available + $1
       WHERE id = $2 AND seats_available + $1 >= 0
       RETURNING *`,
      [change, req.params.id]
    );
    if (result.rows.length === 0) return res.status(409).json({ error: 'plus de place ou trajet introuvable' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS trips (
    id SERIAL PRIMARY KEY,
    driver_id INTEGER NOT NULL,
    driver_name TEXT NOT NULL,
    from_city TEXT NOT NULL,
    to_city TEXT NOT NULL,
    departure_time TIMESTAMP NOT NULL,
    price NUMERIC NOT NULL,
    seats_available INTEGER NOT NULL
  )`);
  // Colonnes ajoutées pour le frontend (lieux, arrivée, voiture, statut)
  await pool.query(`ALTER TABLE trips
    ADD COLUMN IF NOT EXISTS detail_from TEXT,
    ADD COLUMN IF NOT EXISTS detail_to TEXT,
    ADD COLUMN IF NOT EXISTS arrival_time TEXT,
    ADD COLUMN IF NOT EXISTS car_name TEXT,
    ADD COLUMN IF NOT EXISTS car_image TEXT,
    ADD COLUMN IF NOT EXISTS seats_total INTEGER,
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open'`);
  await pool.query('UPDATE trips SET seats_total = seats_available WHERE seats_total IS NULL');
}

module.exports = { app, initDb };