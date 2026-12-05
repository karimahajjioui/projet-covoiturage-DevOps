const MAX_PASSENGERS = 4;

// Le prix est fixé par le conducteur : total = prix par personne × nombre de passagers.
// Aucune réduction (pas de carte, pas de code promo, pas de tarif enfant, pas de remise aller-retour).
function calculateTotal({ outPrice, returnPrice = null, adults, children = 0 }) {
  const passengers = adults + children;
  const total = outPrice * passengers + (returnPrice != null ? returnPrice * passengers : 0);
  return { gross: Math.round(total), total: Math.round(total) };
}

module.exports = { calculateTotal, MAX_PASSENGERS };