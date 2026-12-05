const mockQuery = jest.fn();
jest.mock('pg', () => ({ Pool: jest.fn(() => ({ query: mockQuery })) }));
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { app } = require('../src/app');
const token = jwt.sign({ id: 1, name: 'Karima' }, process.env.JWT_SECRET || 'dev-secret');

beforeEach(() => mockQuery.mockReset());

test('GET /profile/2 sans jeton renvoie 401', async () => {
  expect((await request(app).get('/profile/2')).statusCode).toBe(401);
});
test('GET /profile/2 renvoie le profil public SANS e-mail, téléphone ni date de naissance', async () => {
  mockQuery.mockResolvedValue({ rows: [{ id: 2, name: 'Sara', city: 'Fès', job: 'Etudiante', bio: 'Salut', car_name: 'Clio', email_verified: true, phone_verified: true, google_id: null, created_at: '2026-01-01', email: 'secret@ex.ma', phone: '+212611223344', birth: '1990-01-01' }] });
  const r = await request(app).get('/profile/2').set('Authorization', `Bearer ${token}`);
  expect(r.statusCode).toBe(200);
  expect(r.body).toMatchObject({ id: 2, name: 'Sara', city: 'Fès', email_verified: true, phone_verified: true });
  expect(JSON.stringify(r.body)).not.toMatch(/secret@ex\.ma|611223344|1990/);
  expect(r.body).not.toHaveProperty('email');
  expect(r.body).not.toHaveProperty('phone');
});
test('GET /profile/999 inconnu renvoie 404', async () => {
  mockQuery.mockResolvedValue({ rows: [] });
  expect((await request(app).get('/profile/999').set('Authorization', `Bearer ${token}`)).statusCode).toBe(404);
});