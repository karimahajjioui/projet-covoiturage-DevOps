const request = require('supertest');
const { app } = require('../src/app');

test('GET /trips/mine sans jeton renvoie 401', async () => {
  expect((await request(app).get('/trips/mine')).statusCode).toBe(401);
});
test('DELETE /trips/1 sans jeton renvoie 401', async () => {
  expect((await request(app).delete('/trips/1')).statusCode).toBe(401);
});
const jwt = require('jsonwebtoken');
const tok = jwt.sign({ id: 1, name: 'T' }, process.env.JWT_SECRET || 'dev-secret');
const body = (d) => ({ from_city: 'Fès', to_city: 'Rabat', departure_time: d, price: 40, seats: 2 });

test('POST /trips avec une date passée renvoie 400', async () => {
  const r = await request(app).post('/trips').set('Authorization', `Bearer ${tok}`).send(body('2025-01-10 08:00:00'));
  expect(r.statusCode).toBe(400);
});
test('POST /trips avec le 31 février renvoie 400', async () => {
  const r = await request(app).post('/trips').set('Authorization', `Bearer ${tok}`).send(body('2027-02-31 08:00:00'));
  expect(r.statusCode).toBe(400);
});