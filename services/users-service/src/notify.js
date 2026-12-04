let transport = null;
function mailer() {
  if (!process.env.SMTP_HOST) return null;
  if (!transport) {
    const nodemailer = require('nodemailer');
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transport;
}
async function sendEmail(to, subject, text) {
  const m = mailer();
  if (!m) { console.log(`[EMAIL dev] ${to} — ${subject} — ${text}`); return false; }
  await m.sendMail({ from: process.env.MAIL_FROM || 'rafiq <no-reply@rafiq.ma>', to, subject, text });
  return true;
}
async function sendSms(to, body) {
  const { TWILIO_SID: sid, TWILIO_TOKEN: token, TWILIO_FROM: from } = process.env;
  if (!sid || !token || !from) { console.log(`[SMS dev] ${to} — ${body}`); return false; }
  const base = process.env.TWILIO_API_URL || 'https://api.twilio.com';
  const r = await fetch(`${base}/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  });
  if (!r.ok) throw new Error("SMS non envoyé");
  return true;
}
module.exports = { sendEmail, sendSms };