import { fit } from "./calc.js";

// 주소에 담긴 하객 수를 30~300 사이 정수로 맞춘다. 비었거나 숫자가 아니면 100명으로 본다
export function guestsFrom(raw) {
  const n = Math.round(Number(raw));
  return raw == null || String(raw).trim() === "" || !Number.isFinite(n) ? 100 : Math.min(300, Math.max(30, n));
}

// 기기에 남겨 둔 값을 읽는다: 마지막 하객 수와 저장한 예식장 { 참가격 게시글 번호: 고른 조건 번호 또는 null }. 깨졌거나 모르는 값은 버린다
export function stored(text) {
  let raw;
  try { raw = JSON.parse(text); } catch {}
  raw = raw && typeof raw === "object" ? raw : {};
  const saved = {};
  for (const [seq, offer] of Object.entries(raw.saved && typeof raw.saved === "object" ? raw.saved : {})) if (/^\d+$/.test(seq)) saved[seq] = Number.isInteger(offer) && offer >= 0 ? offer : null;
  return { guests: raw.guests == null ? null : guestsFrom(raw.guests), saved };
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

// 문서에 적힌 보증 인원 범위로 센 유령 하객 수: [모든 조건에서 생기는 수, 가장 많을 때의 수]
export const empties = (venue, n) => [Math.max(0, venue.from - n), Math.max(0, venue.to - n)];

// 유령 하객이 적은 순. 같으면 가장 많을 때가 적은 홀, 그다음 AI 답변에 많이 나온 홀
export function byEmpty(venues, n) {
  return [...venues].sort((a, b) => {
    const [low, high] = empties(a, n), [low2, high2] = empties(b, n);
    return low - low2 || high - high2 || b.ai.named - a.ai.named;
  });
}

// 온 하객의 식대까지 합한 값이 적은 순. 식대를 모르는 홀은 뒤에 둔다
export function byTotal(venues, n) {
  return venues
    .map((v) => ({ v, f: fit(v, n) }))
    .sort((a, b) => (a.f.total == null) - (b.f.total == null) || a.f.total - b.f.total);
}
