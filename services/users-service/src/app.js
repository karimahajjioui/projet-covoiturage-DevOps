const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const client = require('prom-client');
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

const auth = require('./auth');
const { sendEmail, sendSms } = require('./notify');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const sign = (u) => jwt.sign({ id: u.id, name: u.name }, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '12h' });
const hashCode = (code, target) => crypto.createHash('sha256').update(`${code}:${target}:${JWT_SECRET}`).digest('hex');
const isImg = (s) => typeof s === 'string' && s.startsWith('data:image/') && s.length < 2_000_000;
const normPhone = (p) => { const s = String(p || '').replace(/[\s.-]/g, ''); return /^(\+212|0)[5-7]\d{8}$/.test(s) ? '+212' + s.slice(-9) : null; };
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const profileOf = (u) => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, city: u.city, job: u.job, bio: u.bio,
  birth: u.birth && u.birth.toISOString ? u.birth.toISOString().slice(0, 10) : u.birth, gender: u.gender, role: u.role,
  car_name: u.car_name, photo: u.photo, car_photo: u.car_photo,
  email_verified: u.email_verified, phone_verified: u.phone_verified, google: !!u.google_id, created_at: u.created_at,
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
app.get('/config', (req, res) => res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null, devCodes: process.env.DEV_CODES === 'true' }));
app.post('/verify/send', async (req, res) => {
  const { kind } = req.body || {};
  let target = String((req.body || {}).target || '').trim().toLowerCase();
  if (kind === 'email') { if (!EMAIL_RE.test(target)) return res.status(400).json({ error: 'e-mail invalide' }); }
  else if (kind === 'phone') { target = normPhone(target); if (!target) return res.status(400).json({ error: 'numéro marocain invalide (+212 6…)' }); }
  else return res.status(400).json({ error: 'kind doit valoir email ou phone' });
  const used = await pool.query(`SELECT 1 FROM users WHERE ${kind} = $1`, [target]);
  if (used.rowCount) return res.status(409).json({ error: kind === 'email' ? 'email déjà utilisé' : 'numéro déjà utilisé' });
  const recent = await pool.query("SELECT 1 FROM verifications WHERE kind = $1 AND target = $2 AND created_at > now() - interval '30 seconds'", [kind, target]);
  if (recent.rowCount) return res.status(429).json({ error: 'attendez 30 secondes avant de redemander un code' });
  const code = String(crypto.randomInt(100000, 1000000));
  await pool.query("INSERT INTO verifications (kind, target, code_hash, expires_at) VALUES ($1,$2,$3, now() + interval '10 minutes')", [kind, target, hashCode(code, target)]);
  try {
    if (kind === 'email') await sendEmail(target, 'Votre code rafiq.', `Votre code de vérification rafiq. : ${code} (valable 10 minutes).`);
    else await sendSms(target, `rafiq. : votre code de vérification est ${code}`);
  } catch (err) { return res.status(502).json({ error: err.message }); }
  res.json({ sent: true, ...(process.env.DEV_CODES === 'true' ? { devCode: code } : {}) });
});

app.post('/verify/check', async (req, res) => {
  const { kind, code } = req.body || {};
  const target = kind === 'phone' ? normPhone(req.body.target) : String(req.body.target || '').trim().toLowerCase();
  const r = await pool.query('SELECT * FROM verifications WHERE kind = $1 AND target = $2 AND expires_at > now() ORDER BY id DESC LIMIT 1', [kind, target]);
  const v = r.rows[0];
  if (!v || v.attempts >= 5) return res.status(400).json({ error: 'code expiré, redemandez-en un' });
  if (v.code_hash !== hashCode(String(code || ''), target)) {
    await pool.query('UPDATE verifications SET attempts = attempts + 1 WHERE id = $1', [v.id]);
    return res.status(400).json({ error: 'code incorrect' });
  }
  await pool.query('DELETE FROM verifications WHERE kind = $1 AND target = $2', [kind, target]);
  res.json({ proof: jwt.sign({ kind, target }, JWT_SECRET, { expiresIn: '30m' }) });
});

app.post('/auth/google', async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) return res.status(501).json({ error: "Google n'est pas configuré (GOOGLE_CLIENT_ID)" });
  const r = await fetch((process.env.GOOGLE_TOKENINFO_URL || 'https://oauth2.googleapis.com/tokeninfo') + '?id_token=' + encodeURIComponent(req.body?.credential || ''));
  const g = await r.json().catch(() => ({}));
  if (!r.ok || g.aud !== process.env.GOOGLE_CLIENT_ID || String(g.email_verified) !== 'true') return res.status(401).json({ error: 'connexion Google refusée' });
  const email = g.email.toLowerCase();
  const u = (await pool.query('SELECT * FROM users WHERE email = $1', [email])).rows[0];
  if (u) { await pool.query('UPDATE users SET google_id = $2, email_verified = true WHERE id = $1', [u.id, g.sub]); return res.json({ token: sign(u) }); }
 res.json({ needsSignup: true, email, name: g.name || '', proof: jwt.sign({ kind: 'email', target: email, google: g.sub }, JWT_SECRET, { expiresIn: '30m' }) });
});

function readProof(token, kind, target) {
 try { const p = jwt.verify(token, JWT_SECRET); return p.kind === kind && p.target === target ? p : null; } catch { return null; }
}
app.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'name, email et password sont obligatoires' });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, hash]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'email déjà utilisé' });
    res.status(500).json({ error: err.message });
  }
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'email ou mot de passe incorrect' });
    }
    const token = jwt.sign({ id: user.id, name: user.name, card: user.discount_card }, JWT_SECRET, { expiresIn: '2h' });
    res.json({ token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.patch('/me/card', auth, async (req, res) => {
  const { card } = req.body;
  if (!['none', 'student', 'loyalty'].includes(card)) {
    return res.status(400).json({ error: 'card doit valoir none, student ou loyalty' });
  }
  try {
    const result = await pool.query(
      'UPDATE users SET discount_card = $1 WHERE id = $2 RETURNING id, name, discount_card',
      [card, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'utilisateur introuvable' });
    const u = result.rows[0];
    const token = jwt.sign({ id: u.id, name: u.name, card: u.discount_card }, JWT_SECRET, { expiresIn: '2h' });
    res.json({ card: u.discount_card, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL
  )`);
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS discount_card TEXT NOT NULL DEFAULT 'none'");
}

module.exports = { app, initDb };