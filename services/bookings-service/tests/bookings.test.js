const request = require('supertest');
const jwt = require('jsonwebtoken');
const { app } = require('../src/app'); 

const token = jwt.sign({ id: 1, name: 'Test' }, 'dev-secret');

test('GET /bookings/me sans jeton renvoie 401', async () => {
  const res = await request(app).get('/bookings/me');
  expect(res.statusCode).toBe(401);
});

test('POST /bookings sans jeton renvoie 401', async () => {
  const res = await request(app).post('/bookings').send({ trip_id: 1 });
  expect(res.statusCode).toBe(401);
});

test('POST /bookings sans trip_id renvoie 400', async () => {
  const res = await request(app)
    .post('/bookings')
    .set('Authorization', `Bearer ${token}`)
    .send({}); 
  expect(res.statusCode).toBe(400);
});

test('POST /bookings/quote sans jeton renvoie 401', async () => {
  const res = await request(app).post('/bookings/quote').send({ trip_id: 1 });
  expect(res.statusCode).toBe(401);
});
test('GET /bookings/received sans jeton renvoie 401', async () => {
  const request = require('supertest');
  const { app } = require('../src/app');
  expect((await request(app).get('/bookings/received')).statusCode).toBe(401);
});

test('PATCH /bookings/1/confirm sans jeton renvoie 401', async () => {
  const request = require('supertest');
  const { app } = require('../src/app');
  expect((await request(app).patch('/bookings/1/confirm')).statusCode).toBe(401);
});
test('PATCH /bookings/1/reject sans jeton renvoie 401', async () => {
  const request = require('supertest');
  const { app } = require('../src/app');
  expect((await request(app).patch('/bookings/1/reject')).statusCode).toBe(401);
});
test("l'annulation d'un trajet par un autre service exige la clé interne", async () => {
  const request = require('supertest');
  const { app } = require('../src/app');
  expect((await request(app).post('/bookings/internal/trips/1/cancelled')).statusCode).toBe(403);
});

test('DELETE /bookings/1 sans jeton renvoie 401', async () => {
  const res = await request(app).delete('/bookings/1');
  expect(res.statusCode).toBe(401);
});