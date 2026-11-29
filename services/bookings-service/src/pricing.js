const CARD_PERCENT = { none: 0, student: 10, loyalty: 15 };
const ROUND_TRIP_PERCENT = 5;
const MAX_PASSENGERS = 4;
const CHILD_FACTOR = 0.5;

function calculateTotal({ outPrice, returnPrice = null, adults, children,
cardPercent = 0, codePercent = 0 }) {
    const perTrip = (price) => price * adults + price * children *
CHILD_FACTOR;
    const gross = perTrip(outPrice) + (returnPrice != null ?
perTrip(returnPrice) : 0);
    const roundTripDiscount = returnPrice != null ? (gross *
ROUND_TRIP_PERCENT) / 100 : 0;
    const afterRoundTrip = gross - roundTripDiscount;
    const percent = Math.max(cardPercent, codePercent);
    const discount = (afterRoundTrip * percent) / 100;
    return {
        gross: Math.round(gross),
        roundTripDiscount: Math.round(roundTripDiscount),
        percent,
        discount: Math.round(discount),
        total: Math.round(afterRoundTrip - discount)
    };
}

module.exports = { calculateTotal, CARD_PERCENT, ROUND_TRIP_PERCENT,  MAX_PASSENGERS };