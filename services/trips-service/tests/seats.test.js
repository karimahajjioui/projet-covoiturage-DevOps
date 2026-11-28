const request = require('supertest');
const { app } = require('../src/app');

test('PATCH seats avec change 0 renvoie 400', async () => {
  const res = await request(app).patch('/trips/1/seats').send({ change: 0 });
  expect(res.statusCode).toBe(400);
});

test('PATCH seats avec change 9 renvoie 400', async () => {
  const res = await request(app).patch('/trips/1/seats').send({ change: 9 });
  expect(res.statusCode).toBe(400);
});