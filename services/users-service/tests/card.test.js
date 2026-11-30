const request = require('supertest'); 
const { app } = require('../src/app'); 
test('PATCH /me/card sans jeton renvoie 401', async () => { 
    const res = await request(app).patch('/me/card').send({ card: 'student' }); 
expect(res.statusCode).toBe(401); });