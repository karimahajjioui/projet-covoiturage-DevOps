const { calculateTotal } = require('../src/pricing');

test('1 passager : le prix fixé par le conducteur', () => {
  expect(calculateTotal({ outPrice: 100, adults: 1, children: 0 }).total).toBe(100);
});
test('plusieurs passagers : prix × nombre de personnes, sans réduction', () => {
  expect(calculateTotal({ outPrice: 100, adults: 2, children: 1 }).total).toBe(300);
});
test('aller-retour : somme des deux trajets, sans remise', () => {
  expect(calculateTotal({ outPrice: 100, returnPrice: 80, adults: 1, children: 0 }).total).toBe(180);
});