const request = require('supertest');
const { app } = require('../src/app');

test('GET /me sans jeton renvoie 401', async () => {
  expect((await request(app).get('/me')).statusCode).toBe(401);
});
test('PUT /me sans jeton renvoie 401', async () => {
  expect((await request(app).put('/me').send({ bio: 'x' })).statusCode).toBe(401);
});
test('POST /verify/send avec un kind inconnu renvoie 400', async () => {
  expect((await request(app).post('/verify/send').send({ kind: 'fax', target: 'x' })).statusCode).toBe(400);
});
test('POST /verify/send avec un téléphone non marocain renvoie 400', async () => {
  expect((await request(app).post('/verify/send').send({ kind: 'phone', target: '+33 6 12 34 56 78' })).statusCode).toBe(400);
});
test('POST /auth/google sans GOOGLE_CLIENT_ID renvoie 501', async () => {
  delete process.env.GOOGLE_CLIENT_ID;
  expect((await request(app).post('/auth/google').send({ credential: 'x' })).statusCode).toBe(501);
});
test('GET /config expose la configuration publique', async () => {
  const r = await request(app).get('/config');
  expect(r.statusCode).toBe(200);
  expect(r.body).toHaveProperty('devCodes');
});