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
// Clé partagée pour les appels de service à service (ex. trips-service -> bookings-service)
const INTERNAL_KEY = process.env.INTERNAL_KEY || process.env.JWT_SECRET || 'dev-secret';

const { calculateTotal, MAX_PASSENGERS } = require('./pricing');

async function getTrip(id) {
  const r = await fetch(`${TRIPS_URL}/trips/${id}`);
  if (!r.ok) return null;
  const t = await r.json();
  return { id: t.id, price: Number(t.price), driver_id: t.driver_id, driver_name: t.driver_name, seats_available: t.seats_available, from_city: t.from_city, to_city: t.to_city,
    date: t.date, depart_time: t.depart_time, status: t.status || 'open' };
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
  if (out.status !== 'open') return { status: 409, error: "ce trajet n'est plus disponible" };
  if (new Date(`${out.date}T${out.depart_time}:00Z`).getTime() < Date.now()) return { status: 409, error: 'ce trajet est déjà parti' };
  if (out.driver_id === user.id) return { status: 400, error: 'vous ne pouvez pas réserver votre propre trajet' };
  let ret = null;
  if (body.return_trip_id) {
    ret = await getTrip(body.return_trip_id);
    if (!ret) return { status: 404, error: 'trajet retour introuvable' };
  }
  const quote = calculateTotal({
    outPrice: out.price,
    returnPrice: ret ? ret.price : null,
    adults,
    children
  });
  return { adults, children, out, ret, quote };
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
    if (r.out.seats_available < seats) return res.status(409).json({ error: 'plus assez de places sur ce trajet' });
    const already = await pool.query("SELECT 1 FROM bookings WHERE user_id = $1 AND trip_id = $2 AND status IN ('pending', 'confirmed')", [req.user.id, r.out.id]);
    if (already.rows.length) return res.status(409).json({ error: 'vous avez déjà une réservation pour ce trajet' });

    // La demande est « en attente » : les places ne sont retirées que lorsque le conducteur confirme.
    const result = await pool.query(
      `INSERT INTO bookings (trip_id, return_trip_id, user_id, adults, children, total_price, status,
                             driver_id, user_name, from_city, to_city, trip_date, depart_time)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8, $9, $10, $11, $12) RETURNING *`,
      [r.out.id, r.ret ? r.ret.id : null, req.user.id, r.adults, r.children, r.quote.total,
       r.out.driver_id, req.user.name, r.out.from_city, r.out.to_city, r.out.date, r.out.depart_time]
    );
    events.publish({ type: 'booking.created', booking_id: result.rows[0].id, trip_id: r.out.id, user_id: req.user.id, user_name: req.user.name,
      passengers: seats, round_trip: Boolean(r.ret), driver_id: r.out.driver_id, driver_name: r.out.driver_name, from_city: r.out.from_city, to_city: r.out.to_city });
    res.status(201).json(result.rows[0]);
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

// Réservations reçues sur mes trajets (conducteur)
app.get('/bookings/received', auth, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM bookings WHERE driver_id = $1 ORDER BY created_at DESC', [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Le conducteur confirme ou refuse une demande en attente
async function decide(req, res, accept) {
  try {
    const found = await pool.query("SELECT * FROM bookings WHERE id = $1 AND driver_id = $2 AND status = 'pending'", [Number(req.params.id) || 0, req.user.id]);
    const b = found.rows[0];
    if (!b) return res.status(404).json({ error: 'demande introuvable ou déjà traitée' });
    const seats = b.adults + b.children;
    if (accept) {
      const outRes = await changeSeats(b.trip_id, -seats);
      if (!outRes.ok) return res.status(409).json({ error: 'plus assez de places pour confirmer cette demande' });
      if (b.return_trip_id) {
        const retRes = await changeSeats(b.return_trip_id, -seats);
        if (!retRes.ok) { await changeSeats(b.trip_id, seats); return res.status(409).json({ error: 'plus assez de places sur le trajet retour' }); }
      }
    }
    const upd = await pool.query('UPDATE bookings SET status = $2 WHERE id = $1 RETURNING *', [b.id, accept ? 'confirmed' : 'rejected']);
    events.publish({ type: accept ? 'booking.confirmed' : 'booking.rejected', booking_id: b.id, trip_id: b.trip_id, user_id: b.user_id, user_name: b.user_name,
      driver_id: b.driver_id, driver_name: req.user.name, from_city: b.from_city, to_city: b.to_city });
    res.json(upd.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
app.patch('/bookings/:id/confirm', auth, (req, res) => decide(req, res, true));
app.patch('/bookings/:id/reject', auth, (req, res) => decide(req, res, false));

// Appelé par trips-service quand un conducteur supprime son trajet : on annule les réservations et on prévient les passagers
app.post('/bookings/internal/trips/:id/cancelled', async (req, res) => {
  if (req.headers['x-internal-key'] !== INTERNAL_KEY) return res.status(403).json({ error: 'interdit' });
  try {
    const result = await pool.query('DELETE FROM bookings WHERE trip_id = $1 RETURNING *', [Number(req.params.id) || 0]);
    result.rows.forEach((b) => events.publish({ type: 'trip.cancelled', booking_id: b.id, trip_id: b.trip_id, user_id: b.user_id, driver_id: b.driver_id, from_city: b.from_city, to_city: b.to_city }));
    res.json({ cancelled: result.rows.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Annuler une réservation
app.delete('/bookings/:id', auth, async (req, res) => {
  try {
    const found = await pool.query('SELECT * FROM bookings WHERE id = $1 AND user_id = $2', [Number(req.params.id) || 0, req.user.id]);
    const b = found.rows[0];
    if (!b) return res.status(404).json({ error: 'réservation introuvable' });
    // Déjà refusée ou annulée : on la retire simplement de la liste du passager
    if (b.status === 'rejected' || b.status === 'cancelled') {
      await pool.query('DELETE FROM bookings WHERE id = $1', [b.id]);
      return res.json({ message: 'réservation supprimée' });
    }
    // Sinon on GARDE la ligne avec le statut « cancelled » : le conducteur voit qu'elle a été annulée
    await pool.query("UPDATE bookings SET status = 'cancelled' WHERE id = $1", [b.id]);
    const seats = b.adults + b.children;
    if (b.status === 'confirmed') {
      await changeSeats(b.trip_id, seats);
      if (b.return_trip_id) await changeSeats(b.return_trip_id, seats);
    }
    events.publish({ type: 'booking.cancelled', booking_id: b.id, trip_id: b.trip_id, user_id: req.user.id, user_name: req.user.name,
      driver_id: b.driver_id, from_city: b.from_city, to_city: b.to_city });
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
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'confirmed',
    ADD COLUMN IF NOT EXISTS driver_id INTEGER,
    ADD COLUMN IF NOT EXISTS user_name TEXT,
    ADD COLUMN IF NOT EXISTS from_city TEXT,
    ADD COLUMN IF NOT EXISTS to_city TEXT,
    ADD COLUMN IF NOT EXISTS trip_date TEXT,
    ADD COLUMN IF NOT EXISTS depart_time TEXT`);
  await pool.query('DROP TABLE IF EXISTS promo_codes'); // codes promo supprimés du projet 
  events.connect();
}

module.exports = { app, initDb };