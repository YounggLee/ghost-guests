// 온 하객까지 합한 식대 가운데 가장 적은 값. 식대를 모르면 null
const mealTotal = (venue, n) => (venue.offers.length ? Math.min(...venue.offers.map((o) => Math.max(n, o.guarantee) * o.meal)) : null);

// 홀 하나가 하객 n명에게 맞는지 정한다. 금액은 같은 방의 보증 인원과 식대로만 계산한다.
// total은 모든 조건 가운데 가장 적은 식대 합계라, 유령 하객 밥값(cost)이 가장 적은 방과 다를 수 있다.
// depends의 empty는 가장 많을 때, unknown의 empty는 가장 적을 때의 유령 하객 수다.
export function fit(venue, n) {
  if (venue.to <= n) return { kind: "fits", empty: 0, total: mealTotal(venue, n) };
  if (venue.from <= n) return { kind: "depends", empty: venue.to - n, total: mealTotal(venue, n) };
  if (!venue.offers.length) return { kind: "unknown", empty: venue.from - n, total: null };
  const costs = venue.offers.map((o) => ({ ...o, empty: Math.max(0, o.guarantee - n), cost: Math.max(0, o.guarantee - n) * o.meal }));
  return { kind: "pays", ...costs.reduce((a, b) => (b.cost < a.cost ? b : a)), total: mealTotal(venue, n) };
}

// 예식장 화면에서 고른 줄만 있는 홀로 바꾼다. 번호가 조건 수와 같으면 식대를 모르는 조건(문서의 가장 높은 보증 인원)이고, 고르지 않았으면 그대로다
export function pick(venue, chosen) {
  const offer = venue.offers[chosen];
  if (offer) return { from: offer.guarantee, to: offer.guarantee, offers: [offer] };
  return chosen === venue.offers.length ? { from: venue.to, to: venue.to, offers: [] } : venue;
}

// "최소"라고 적는 금액이라 올리지 않고 버린다
export const won = (x) => `${Math.floor(x / 10000).toLocaleString("ko-KR")}만 원`;
