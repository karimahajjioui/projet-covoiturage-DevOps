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
const b = req.body || {};
const email = String(b.email || '').trim().toLowerCase();
const name = String(b.name || '').trim();
const phone = b.phone ? normPhone(b.phone) : null;
if (name.length < 2 || !EMAIL_RE.test(email)) return res.status(400).json({ error: 'name et email valides obligatoires' });
const eProof = readProof(b.emailProof, 'email', email);
const pProof = phone ? readProof(b.phoneProof, 'phone', phone) : null;
const strict = process.env.REQUIRE_VERIFICATION === 'true';
if (strict && (!eProof || !pProof)) return res.status(400).json({ error: 'e-mail et téléphone doivent être vérifiés' });
let password = b.password;
if (!password && eProof?.google) password = crypto.randomBytes(24).toString('hex');
if (!password) return res.status(400).json({ error: 'password obligatoire' });
if (strict && (password.length < 8 || !((/[A-Z]/.test(password) && /\d/.test(password)) || eProof?.google))) return res.status(400).json({ error: 'mot de passe : 8 caractères, une majuscule et un chiffre' });
if (b.birth) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(b.birth));
  const [Y, Mo, D] = m ? m.slice(1).map(Number) : [];
  const d = m ? new Date(Date.UTC(Y, Mo - 1, D)) : null;
  if (!d || d.getUTCFullYear() !== Y || d.getUTCMonth() !== Mo - 1 || d.getUTCDate() !== D) return res.status(400).json({ error: 'date de naissance invalide' });
  const age = (Date.now() - d.getTime()) / 31557600000;
  if (!(age >= 18 && age < 110)) return res.status(400).json({ error: 'vous devez avoir au moins 18 ans' });
}
  try {
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, phone, city, birth, gender, role, car_name, photo, car_photo, bio, email_verified, phone_verified, google_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id, name, email`,
      [name, email, hash, phone, b.city || null, b.birth || null, b.gender || null, ['passenger', 'driver', 'both'].includes(b.role) ? b.role : 'both',
       (b.car_name || '').slice(0, 80) || null, isImg(b.photo) ? b.photo : null, isImg(b.car_photo) ? b.car_photo : null, (b.bio || '').slice(0, 500) || null,
      !!eProof, !!pProof, eProof?.google || null]);
    const row = result.rows[0];
    // Inscription via Google : pas de mot de passe saisi, on connecte directement
    res.status(201).json(eProof?.google ? { ...row, token: sign({ id: row.id, name: row.name }) } : row);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: String(err.detail || '').includes('phone') ? 'numéro déjà utilisé' : 'email déjà utilisé' });
    res.status(500).json({ error: err.message });
  }
});
// ---------- Mot de passe oublié ----------
// La réponse est la même que l'e-mail existe ou non : on ne révèle pas qui a un compte.
app.post('/password/forgot', async (req, res) => {
  const email = String((req.body || {}).email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'e-mail invalide' });
  try {
    const user = (await pool.query('SELECT id FROM users WHERE email = $1', [email])).rows[0];
    if (!user) return res.json({ sent: true });
    const recent = await pool.query("SELECT 1 FROM verifications WHERE kind = 'reset' AND target = $1 AND created_at > now() - interval '30 seconds'", [email]);
    if (recent.rowCount) return res.json({ sent: true });
    const code = String(crypto.randomInt(100000, 1000000));
    await pool.query("INSERT INTO verifications (kind, target, code_hash, expires_at) VALUES ('reset', $1, $2, now() + interval '10 minutes')", [email, hashCode(code, email)]);
    await sendEmail(email, 'Réinitialisation de votre mot de passe rafiq.',
      `Votre code de réinitialisation rafiq. : ${code} (valable 10 minutes). Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.`)
      .catch((err) => console.error('E-mail non envoyé :', err.message));
    res.json({ sent: true, ...(process.env.DEV_CODES === 'true' ? { devCode: code } : {}) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/password/reset', async (req, res) => {
  const b = req.body || {};
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'e-mail invalide' });
  if (password.length < 8 || !/[A-Z]/.test(password) || !/\d/.test(password)) return res.status(400).json({ error: 'mot de passe : 8 caractères, une majuscule et un chiffre' });
  try {
    const v = (await pool.query("SELECT * FROM verifications WHERE kind = 'reset' AND target = $1 AND expires_at > now() ORDER BY id DESC LIMIT 1", [email])).rows[0];
    if (!v || v.attempts >= 5) return res.status(400).json({ error: 'code expiré, redemandez-en un' });
    if (v.code_hash !== hashCode(String(b.code || ''), email)) {
      await pool.query('UPDATE verifications SET attempts = attempts + 1 WHERE id = $1', [v.id]);
      return res.status(400).json({ error: 'code incorrect' });
    }
    const updated = await pool.query('UPDATE users SET password_hash = $2 WHERE email = $1', [email, await bcrypt.hash(password, 10)]);
    await pool.query("DELETE FROM verifications WHERE kind = 'reset' AND target = $1", [email]);
    if (!updated.rowCount) return res.status(400).json({ error: 'code expiré, redemandez-en un' });
    res.json({ reset: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [String(email || '').trim().toLowerCase()]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password || '', user.password_hash))) {
      return res.status(401).json({ error: 'email ou mot de passe incorrect' });
    }
    res.json({ token: sign(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// Profil public d'un autre membre (pour la page « profil » d'un conducteur/passager).
// On ne renvoie JAMAIS l'e-mail, le téléphone ni la date de naissance.
app.get('/profile/:id', auth, async (req, res) => {
  const r = await pool.query('SELECT id, name, city, job, bio, car_name, email_verified, phone_verified, google_id, created_at FROM users WHERE id = $1', [Number(req.params.id) || 0]);
  const u = r.rows[0];
  if (!u) return res.status(404).json({ error: 'membre introuvable' });
  res.json({ id: u.id, name: u.name, city: u.city, job: u.job, bio: u.bio, car_name: u.car_name,
    email_verified: u.email_verified, phone_verified: u.phone_verified, google: !!u.google_id, created_at: u.created_at });
});

app.get('/me', auth, async (req, res) => {
  const u = (await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id])).rows[0];
  if (!u) return res.status(404).json({ error: 'utilisateur introuvable' });
  res.json(profileOf(u));
 });
app.put('/me', auth, async (req, res) => {
  const b = req.body || {};
  const text = (v, n) => (v === undefined ? undefined : String(v).slice(0, n));
  const img = (v) => (v === undefined ? undefined : v === '' || v === null ? null : isImg(v) ? v : undefined);
  const fields = { name: text(b.name, 80), city: text(b.city, 60), job: text(b.job, 80), bio: text(b.bio, 500), car_name: text(b.car_name, 80), photo: img(b.photo),role: b.role === undefined ? undefined : (['passenger', 'driver', 'both'].includes(b.role) ? b.role :
undefined), car_photo: img(b.car_photo) };
  if (fields.name !== undefined && fields.name.trim().length < 2) return res.status(400).json({ error: 'nom trop court' });
  const keys = Object.keys(fields).filter((k) => fields[k] !== undefined);
  if (!keys.length) return res.status(400).json({ error: 'rien à modifier' });
  if (fields.role !== undefined) {
  const cur = (await pool.query('SELECT role FROM users WHERE id = $1', [req.user.id])).rows[0];
  // Si l'utilisateur actuel n'est pas un passager et qu'il essaie de le devenir
  if (cur && cur.role !== 'passenger' && fields.role === 'passenger') {
    return res.status(400).json({ error: 'un conducteur ne peut pas redevenir passager' });
  }
}
  const r = await pool.query(`UPDATE users SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`, [req.user.id, ...keys.map((k) => fields[k])]);
  const u = r.rows[0];
  res.json({ ...profileOf(u), token: sign(u) });
});
// Photo de profil publique (utilisée par <img src="/api/users/photo/ID">)
app.get('/photo/:id', async (req, res) => {
  const r = await pool.query('SELECT photo FROM users WHERE id = $1', [Number(req.params.id) || 0]);
  const m = r.rows[0]?.photo && /^data:(image\/[a-z+]+);base64,(.+)$/.exec(r.rows[0].photo);
  if (!m) return res.status(404).end();
  res.set('Content-Type', m[1]).set('Cache-Control', 'no-cache').send(Buffer.from(m[2], 'base64'));
});

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL
  )`);
 for (const col of ['phone TEXT', 'city TEXT', 'job TEXT', 'bio TEXT', 'birth DATE', 'gender TEXT', "role TEXT NOT NULL DEFAULT 'both'",
    'car_name TEXT', 'photo TEXT', 'car_photo TEXT', 'email_verified BOOLEAN NOT NULL DEFAULT false', 'phone_verified BOOLEAN NOT NULL DEFAULT false',
    'google_id TEXT', 'created_at TIMESTAMPTZ NOT NULL DEFAULT now()']) {
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${col}`);
  }
  await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS users_phone_unique ON users (phone) WHERE phone IS NOT NULL');
  await pool.query(`CREATE TABLE IF NOT EXISTS verifications (
  id SERIAL PRIMARY KEY, kind TEXT NOT NULL, target TEXT NOT NULL, code_hash TEXT NOT NULL,
    attempts INT NOT NULL DEFAULT 0, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
}

module.exports = { app, initDb };