const { calculateTotal } = require('../src/pricing');

test('1 adulte, aller simple', () => {
  expect(calculateTotal({ outPrice: 100, adults: 1, children: 0 }).total).toBe(100);
});

test('2 adultes et 1 enfant', () => {
  expect(calculateTotal({ outPrice: 100, adults: 2, children: 1 }).total).toBe(250);
});

test('aller-retour : 5 % de remise', () => {
  expect(calculateTotal({ outPrice: 100, returnPrice: 100, adults: 1, children: 0 }).total).toBe(190);
});

test('la meilleure réduction est retenue (carte 10, code 15)', () => {
  expect(calculateTotal({ outPrice: 100, adults: 1, children: 0, cardPercent: 10, codePercent: 15 }).total).toBe(85);
});

test('aller-retour avec carte étudiant', () => {
  expect(calculateTotal({ outPrice: 100, returnPrice: 100, adults: 1, children: 0, cardPercent: 10 }).total).toBe(171);
});