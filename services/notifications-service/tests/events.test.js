const mockQuery = jest.fn();
jest.mock('pg', () => ({ Pool: jest.fn(() => ({ query: mockQuery })) }));
const http = require('http');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { app, handleEvent, push } = require('../src/app');

beforeEach(() => { mockQuery.mockReset(); mockQuery.mockResolvedValue({ rows: [{ id: 1 }] }); });
const inserts = (re) => mockQuery.mock.calls.filter((c) => re.test(c[0]));

test('booking.created : demande au conducteur + accusé au passager, sans conversation', async () => {
  await handleEvent({ type: 'booking.created', booking_id: 5, trip_id: 9, user_id: 2, user_name: 'Sara', driver_id: 1, from_city: 'Fès', to_city: 'Rabat', passengers: 2 });
  const n = inserts(/INSERT INTO notifications/);
  expect(n.map((c) => c[1][2])).toEqual([1, 2]);
  expect(n[0][1][1]).toMatch(/Sara demande à réserver votre trajet \(Fès → Rabat\) — 2 place/);
  expect(inserts(/INSERT INTO conversations/)).toHaveLength(0);
});
test('booking.confirmed : notifie le passager et ouvre la conversation avec un message', async () => {
  await handleEvent({ type: 'booking.confirmed', trip_id: 9, user_id: 2, user_name: 'Sara', driver_id: 1, driver_name: 'Yassine', from_city: 'Fès', to_city: 'Rabat' });
  expect(inserts(/INSERT INTO notifications/)[0][1][2]).toBe(2);
  expect(inserts(/INSERT INTO conversations/)).toHaveLength(1);
  expect(inserts(/INSERT INTO messages/)).toHaveLength(1);
});
test('booking.confirmed : une seule conversation par paire de personnes, quel que soit le trajet', async () => {
  await handleEvent({ type: 'booking.confirmed', trip_id: 9, user_id: 2, user_name: 'Sara', driver_id: 1, driver_name: 'Yassine', from_city: 'Fès', to_city: 'Rabat' });
  await handleEvent({ type: 'booking.confirmed', trip_id: 10, user_id: 2, user_name: 'Sara', driver_id: 1, driver_name: 'Yassine', from_city: 'Rabat', to_city: 'Fès' });
  const sql = inserts(/INSERT INTO conversations/);
  expect(sql).toHaveLength(2);
  sql.forEach((c) => expect(c[0]).toMatch(/ON CONFLICT \(\(LEAST\(a_id, b_id\)\), \(GREATEST\(a_id, b_id\)\)\)/));
});
test('booking.rejected notifie le passager', async () => {
  await handleEvent({ type: 'booking.rejected', user_id: 2, driver_name: 'Yassine', from_city: 'Fès', to_city: 'Rabat' });
  expect(inserts(/INSERT INTO notifications/)[0][1][1]).toMatch(/refusé/);
});
test('booking.cancelled notifie le conducteur', async () => {
  await handleEvent({ type: 'booking.cancelled', user_name: 'Sara', driver_id: 1, from_city: 'Fès', to_city: 'Rabat' });
  expect(inserts(/INSERT INTO notifications/)[0][1][2]).toBe(1);
});
test('trip.cancelled notifie le passager', async () => {
  await handleEvent({ type: 'trip.cancelled', user_id: 2, from_city: 'Fès', to_city: 'Rabat' });
  expect(inserts(/INSERT INTO notifications/)[0][1][1]).toMatch(/annulé le trajet/);
});
test('GET /notifications/conversations sans jeton renvoie 401', async () => {
  expect((await request(app).get('/notifications/conversations')).statusCode).toBe(401);
});
test('GET /notifications avec un jeton invalide renvoie 401', async () => {
  expect((await request(app).get('/notifications').set('Authorization', 'Bearer nimporte')).statusCode).toBe(401);
});
test('GET /notifications/stream sans jeton renvoie 401', async () => {
  expect((await request(app).get('/notifications/stream')).statusCode).toBe(401);
});
test('temps réel : un événement poussé arrive au navigateur connecté', async () => {
  const server = app.listen(0); const port = server.address().port;
  const token = jwt.sign({ id: 42, name: 'T' }, process.env.JWT_SECRET || 'dev-secret');
  const got = await new Promise((resolve, reject) => {
    const req = http.get({ port, path: `/notifications/stream?token=${token}` }, (res) => {
      expect(res.headers['content-type']).toMatch(/text\/event-stream/);
      let data = '';
      res.on('data', (chunk) => { data += chunk; if (data.includes('event: notification')) { resolve(data); req.destroy(); } else if (data.includes('retry')) push(42, 'notification'); });
    });
    req.on('error', (e) => (e.code === 'ECONNRESET' ? null : reject(e)));
  });
  expect(got).toMatch(/event: notification/);
  server.close();
});
const token = () => jwt.sign({ id: 1, name: 'Karima' }, process.env.JWT_SECRET || 'dev-secret');
test('POST /notifications/conversations sans jeton renvoie 401', async () => {
  expect((await request(app).post('/notifications/conversations').send({ user_id: 2 })).statusCode).toBe(401);
});
test('discussion directe avec soi-même ou destinataire invalide : 400', async () => {
  expect((await request(app).post('/notifications/conversations').set('Authorization', `Bearer ${token()}`).send({ user_id: 1 })).statusCode).toBe(400);
  expect((await request(app).post('/notifications/conversations').set('Authorization', `Bearer ${token()}`).send({ user_id: 'abc' })).statusCode).toBe(400);
});
test('discussion directe : crée la conversation, puis la réutilise (pas de doublon)', async () => {
  mockQuery.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ id: 7 }] });
  const a = await request(app).post('/notifications/conversations').set('Authorization', `Bearer ${token()}`).send({ user_id: 2, name: 'Sara' });
  expect(a.statusCode).toBe(201); expect(a.body.id).toBe(7);
  mockQuery.mockResolvedValueOnce({ rows: [{ id: 7 }] });
  const b = await request(app).post('/notifications/conversations').set('Authorization', `Bearer ${token()}`).send({ user_id: 2, name: 'Sara' });
  expect(b.statusCode).toBe(200); expect(b.body.id).toBe(7);
});
test('booking.rejected avec driver_id : message dans la conversation', async () => {
await handleEvent({ type: 'booking.rejected', trip_id: 9, user_id: 2, user_name: 'Sara', driver_id: 1,
driver_name: 'Yassine', from_city: 'Fès', to_city: 'Rabat' });
expect(inserts(/INSERT INTO conversations/)).toHaveLength(1);
expect(inserts(/INSERT INTO messages/)).toHaveLength(1);
});
test('DELETE /notifications/1 et /notifications/all sans jeton renvoient 401', async () => {
  expect((await request(app).delete('/notifications/1')).statusCode).toBe(401);
  expect((await request(app).delete('/notifications/all')).statusCode).toBe(401);
});
test('DELETE /notifications/conversations/1 sans jeton renvoie 401', async () => {
  expect((await request(app).delete('/notifications/conversations/1')).statusCode).toBe(401);
});
test('DELETE /notifications/5 avec jeton : supprime la notification du demandeur', async () => {
  const r = await request(app).delete('/notifications/5').set('Authorization', `Bearer ${token()}`);
  expect(r.statusCode).toBe(200);
  const del = inserts(/DELETE FROM notifications WHERE id/);
  expect(del).toHaveLength(1);
  expect(del[0][1]).toEqual([5, 1]);
});
test('POST /notifications/batch-delete et /conversations/1/clear sans jeton renvoient 401', async () => {
  expect((await request(app).post('/notifications/batch-delete').send({ ids: [1] })).statusCode).toBe(401);
  expect((await request(app).post('/notifications/conversations/1/clear')).statusCode).toBe(401);
});