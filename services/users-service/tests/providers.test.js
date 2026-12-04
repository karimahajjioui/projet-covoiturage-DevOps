const mockSend = jest.fn().mockResolvedValue({});
jest.mock('nodemailer', () => ({ createTransport: jest.fn(() => ({ sendMail: mockSend })) }));
const mockQuery = jest.fn();
jest.mock('pg', () => ({ Pool: jest.fn(() => ({ query: mockQuery })) }));
const request = require('supertest');
const { sendEmail, sendSms } = require('../src/notify');
const { app } = require('../src/app');

afterEach(() => { delete process.env.SMTP_HOST; delete process.env.TWILIO_SID; delete process.env.GOOGLE_CLIENT_ID; jest.restoreAllMocks(); mockQuery.mockReset(); });

test('e-mail : envoyé par SMTP quand SMTP_HOST est défini', async () => {
  process.env.SMTP_HOST = 'smtp.exemple.ma';
  expect(await sendEmail('a@ex.ma', 'Sujet', 'Corps')).toBe(true);
  expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ to: 'a@ex.ma', subject: 'Sujet' }));
});
test('e-mail : sans SMTP, simple log (mode développement)', async () => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  expect(await sendEmail('a@ex.ma', 'S', 'C')).toBe(false);
});
test('SMS : appel Twilio avec le bon format', async () => {
  Object.assign(process.env, { TWILIO_SID: 'AC123', TWILIO_TOKEN: 'tok', TWILIO_FROM: '+15550001111', TWILIO_API_URL: 'http://twilio.local' });
  global.fetch = jest.fn().mockResolvedValue({ ok: true });
  expect(await sendSms('+212611223344', 'code 123456')).toBe(true);
  const [url, opts] = global.fetch.mock.calls[0];
  expect(url).toBe('http://twilio.local/2010-04-01/Accounts/AC123/Messages.json');
  expect(opts.headers.Authorization).toMatch(/^Basic /);
  expect(String(opts.body)).toContain('To=%2B212611223344');
});
test('SMS : erreur Twilio = exception', async () => {
  Object.assign(process.env, { TWILIO_SID: 'AC123', TWILIO_TOKEN: 'tok', TWILIO_FROM: '+1555' });
  global.fetch = jest.fn().mockResolvedValue({ ok: false });
  await expect(sendSms('+212611223344', 'x')).rejects.toThrow();
});
test('Google : jeton valide + nouvel utilisateur => inscription proposée avec une preuve', async () => {
  process.env.GOOGLE_CLIENT_ID = 'cid';
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ aud: 'cid', email_verified: 'true', email: 'Nadia@Gmail.com', name: 'Nadia I', sub: 'g1' }) });
  mockQuery.mockResolvedValue({ rows: [] });
  const r = await request(app).post('/auth/google').send({ credential: 'abc' });
  expect(r.statusCode).toBe(200);
  expect(r.body).toMatchObject({ needsSignup: true, email: 'nadia@gmail.com', name: 'Nadia I' });
  expect(r.body.proof).toBeTruthy();
});
test('Google : mauvais client_id => 401', async () => {
  process.env.GOOGLE_CLIENT_ID = 'cid';
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ aud: 'autre', email_verified: 'true', email: 'x@gmail.com' }) });
  expect((await request(app).post('/auth/google').send({ credential: 'abc' })).statusCode).toBe(401);
});