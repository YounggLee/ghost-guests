// 홀 하나가 하객 n명에게 맞는지 정한다. 금액은 같은 방의 보증 인원과 식대로만 계산한다.
export function fit(venue, n) {
  if (venue.to <= n) return { kind: "fits", empty: 0 };
  if (venue.from <= n) return { kind: "depends", empty: 0 };
  if (!venue.offers.length) return { kind: "unknown", empty: venue.from - n };
  const costs = venue.offers.map((o) => ({ ...o, empty: Math.max(0, o.guarantee - n), cost: Math.max(0, o.guarantee - n) * o.meal }));
  return { kind: "pays", ...costs.reduce((a, b) => (b.cost < a.cost ? b : a)) };
}

// 온 하객까지 합한 식대. 빈 의자 값이 가장 적은 조건과 합계가 가장 적은 조건은 다를 수 있어 따로 고른다
export const mealTotal = (venue, n) => (venue.offers.length ? Math.min(...venue.offers.map((o) => Math.max(n, o.guarantee) * o.meal)) : null);

const ORDER = ["fits", "depends", "pays", "unknown"];
export function byFit(venues, n) {
  return venues
    .map((v) => ({ v, f: fit(v, n) }))
    .sort((a, b) => ORDER.indexOf(a.f.kind) - ORDER.indexOf(b.f.kind) || (a.f.cost ?? 0) - (b.f.cost ?? 0) || b.v.ai.named - a.v.ai.named);
}

export const won = (x) => `${Math.round(x / 10000).toLocaleString("ko-KR")}만 원`;
