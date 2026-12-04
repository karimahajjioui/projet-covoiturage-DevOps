const request = require('supertest');
const { app } = require('../src/app');

test('GET /trips/mine sans jeton renvoie 401', async () => {
  expect((await request(app).get('/trips/mine')).statusCode).toBe(401);
});
test('DELETE /trips/1 sans jeton renvoie 401', async () => {
  expect((await request(app).delete('/trips/1')).statusCode).toBe(401);
});