import { fit } from "./calc.js";

// 주소에 담긴 하객 수를 30~400 사이 정수로 맞춘다. 비었거나 숫자가 아니면 100명으로 본다
export function guestsFrom(raw) {
  const n = Math.round(Number(raw));
  return raw == null || String(raw).trim() === "" || !Number.isFinite(n) ? 100 : Math.min(400, Math.max(30, n));
}

// 띄어쓰기, 괄호, 점, 대소문자가 달라도 같은 말로 본다
export const norm = (text) => text.normalize("NFC").toLowerCase().replace(/[\s().,·-]/g, "");

// 이름 앞부분이 맞는 곳, 이름 중간이 맞는 곳, 지역이나 질문 속 동네 이름이 맞는 곳 순으로 돌려준다
export function search(places, query) {
  const q = norm(query);
  if (!q) return [];
  const rank = (p) => {
    const at = norm(p.name).indexOf(q);
    return at === 0 ? 0 : at > 0 ? 1 : norm(p.region + p.place).includes(q) ? 2 : 3;
  };
  return places.map((p) => ({ p, r: rank(p) })).filter((x) => x.r < 3).sort((a, b) => a.r - b.r).map((x) => x.p);
}

export function median(values) {
  const v = [...values].sort((a, b) => a - b);
  return v.length ? (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2 : null;
}

// 온 하객의 식대까지 합한 값이 적은 순. 식대를 모르는 홀은 뒤에 둔다
export function byTotal(venues, n) {
  return venues
    .map((v) => ({ v, f: fit(v, n) }))
    .sort((a, b) => (a.f.total == null) - (b.f.total == null) || a.f.total - b.f.total);
}
