const express = require('express');
const { Pool } = require('pg');
const client = require('prom-client');
const auth = require('./auth');
const events = require('./events');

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
const TRIPS_URL = process.env.TRIPS_SERVICE_URL || 'http://localhost:3002';

const { calculateTotal, CARD_PERCENT, MAX_PASSENGERS } = require('./pricing');

async function getTrip(id) {
  const r = await fetch(`${TRIPS_URL}/trips/${id}`);
  if (!r.ok) return null;
  const t = await r.json();
  return { id: t.id, price: Number(t.price) };
}

// null = code invalide, 0 = pas de code
async function getCodePercent(code) {
  if (!code) return 0;
  const r = await pool.query('SELECT percent FROM promo_codes WHERE code = $1 AND active = TRUE', [String(code).trim().toUpperCase()]);
  return r.rows.length ? r.rows[0].percent : null;
}

// Vérifie la demande et calcule le prix
async function buildQuote(body, user) {
  const adults = Number(body.adults === undefined ? 1 : body.adults);
  const children = Number(body.children === undefined ? 0 : body.children);
  if (!Number.isInteger(adults) || !Number.isInteger(children) || adults < 1 || children < 0 || adults + children > MAX_PASSENGERS) {
    return { status: 400, error: `1 adulte minimum et ${MAX_PASSENGERS} passagers maximum` };
  }
  if (!body.trip_id) return { status: 400, error: 'trip_id obligatoire' };
  const out = await getTrip(body.trip_id);
  if (!out) return { status: 404, error: 'trajet aller introuvable' };
  let ret = null;
  if (body.return_trip_id) {
    ret = await getTrip(body.return_trip_id);
    if (!ret) return { status: 404, error: 'trajet retour introuvable' };
  }
  const codePercent = await getCodePercent(body.code);
  if (codePercent === null) return { status: 400, error: 'code de réduction invalide' };
  const quote = calculateTotal({
    outPrice: out.price,
    returnPrice: ret ? ret.price : null,
    adults,
    children,
    cardPercent: CARD_PERCENT[user.card] || 0,
    codePercent
  });
  return { adults, children, out, ret, quote, code: body.code ?
    String(body.code).trim().toUpperCase() : null };
}

app.post('/bookings/quote', auth, async (req, res) => {
  try {
    const r = await buildQuote(req.body, req.user);
    if (r.error) return res.status(r.status).json({ error: r.error });
    res.json({ adults: r.adults, children: r.children, ...r.quote });
  } catch (err) {
    res.status(502).json({ error: 'service trajets indisponible' });
  }
});

// Appelle le service Trajets pour changer le nombre de places
async function changeSeats(tripId, change) {
  return fetch(`${TRIPS_URL}/trips/${tripId}/seats`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ change })
  });
}

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// Réserver une place : body { trip_id: 1 }
app.post('/bookings', auth, async (req, res) => {
  try {
    const r = await buildQuote(req.body, req.user);
    if (r.error) return res.status(r.status).json({ error: r.error });
    const seats = r.adults + r.children;

    const outRes = await changeSeats(r.out.id, -seats);
    if (!outRes.ok) return res.status(409).json({ error: 'plus assez de places sur le trajet aller' });
    if (r.ret) {
      const retRes = await changeSeats(r.ret.id, -seats);
      if (!retRes.ok) {
        await changeSeats(r.out.id, seats); // on rend les places de l'aller
        return res.status(409).json({ error: 'plus assez de places sur le trajet retour' });
      }
    }

    try {
      const result = await pool.query(
        `INSERT INTO bookings (trip_id, return_trip_id, user_id, adults, children, total_price, discount_code)
        VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [r.out.id, r.ret ? r.ret.id : null, req.user.id, r.adults, r.children, r.quote.total, r.code]
      );
      events.publish({ type: 'booking.created', booking_id: result.rows[0].id, trip_id: r.out.id, user_id: req.user.id, user_name: req.user.name, passengers: seats, round_trip: Boolean(r.ret) });
      res.status(201).json(result.rows[0]);
    } catch (err) {
      await changeSeats(r.out.id, seats);
      if (r.ret) await changeSeats(r.ret.id, seats);
      res.status(500).json({ error: err.message });
    }
  } catch (err) {
    res.status(502).json({ error: 'service trajets indisponible' });
  }
});

// Mes réservations
app.get('/bookings/me', auth, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM bookings WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Annuler une réservation
app.delete('/bookings/:id', auth, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM bookings WHERE id = $1 AND user_id = $2 RETURNING *',
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'réservation introuvable' });
    const b = result.rows[0];
    const seats = b.adults + b.children;
    await changeSeats(b.trip_id, seats);
    if (b.return_trip_id) await changeSeats(b.return_trip_id, seats);
    events.publish({ type: 'booking.cancelled', booking_id: b.id, trip_id: b.trip_id, user_id: req.user.id });
    res.json({ message: 'réservation annulée' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    trip_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
  )`);
  await pool.query(`ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS return_trip_id INTEGER,
    ADD COLUMN IF NOT EXISTS adults INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS children INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_price NUMERIC,
    ADD COLUMN IF NOT EXISTS discount_code TEXT`);
  await pool.query(`CREATE TABLE IF NOT EXISTS promo_codes (
    code TEXT PRIMARY KEY,
    percent INTEGER NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
    )`);
  await pool.query("INSERT INTO promo_codes (code, percent) VALUES ('YALLA10', 10) ON CONFLICT DO NOTHING"); 
  events.connect();
}

module.exports = { app, initDb };