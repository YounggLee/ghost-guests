import assert from "node:assert";
import { byEmpty, byTotal, empties, guestsFrom, median, norm, search, stored } from "./lib.js";

// 주소의 하객 수
assert.deepEqual(["120", "5", "9999", "120.6", "abc", "", null, " "].map(guestsFrom), [120, 30, 300, 121, 100, 100, 100, 100]);

// 검색
const places = [
  { name: "더컨벤션 반포", region: "서울(강남)", place: "서초" },
  { name: "aT포레웨딩홀", region: "서울(강남)", place: "서초" },
  { name: "반포한강웨딩", region: "서울(강남외)", place: "마포" },
  { name: "롯데시티호텔 대전", region: "대전", place: "대전" },
];
const names = (q) => search(places, q).map((p) => p.name);
assert.equal(norm("서울 (강남외)"), "서울강남외");
assert.deepEqual(names("더 컨벤션"), ["더컨벤션 반포"]); // 띄어쓰기 차이
assert.deepEqual(names("AT 포레"), ["aT포레웨딩홀"]); // 대소문자
assert.deepEqual(names("반포"), ["반포한강웨딩", "더컨벤션 반포"]); // 이름 앞이 맞는 곳이 먼저
assert.deepEqual(names("서초"), ["더컨벤션 반포", "aT포레웨딩홀"]); // 질문에 있는 동네 이름
assert.deepEqual(names("강남외"), ["반포한강웨딩"]); // 지역 이름
assert.deepEqual(names("대전"), ["롯데시티호텔 대전"]);
assert.deepEqual([names("없는곳"), names("  ")], [[], []]);

// 식대 합계가 적은 순. 식대를 모르는 홀은 뒤
const ai = { named: 1 };
const hall = (name, guarantee, meal) => ({ name, from: guarantee, to: guarantee, ai, offers: meal ? [{ room: "", guarantee, meal }] : [] });
const sorted = byTotal([hall("모름", 50, 0), hall("비쌈", 100, 90000), hall("쌈", 200, 40000)], 100);
assert.deepEqual(sorted.map((x) => x.v.name), ["쌈", "비쌈", "모름"]);
assert.deepEqual(sorted.map((x) => x.f.total), [8_000_000, 9_000_000, null]);

// 유령 하객 수는 문서의 보증 인원 범위로 세고, 적은 순으로 놓는다
const range = (name, from, to, named = 1) => ({ name, from, to, ai: { named } });
assert.deepEqual([empties(range("", 150, 250), 100), empties(range("", 150, 250), 200), empties(range("", 150, 250), 300)], [[50, 150], [0, 50], [0, 0]]);
// 보증 인원 200~250명인 홀: 하객 수에 따라 [반드시 생기는 수, 가장 많을 때의 수]
assert.deepEqual([100, 200, 230, 250].map((n) => empties(range("", 200, 250), n)), [[100, 150], [0, 50], [0, 20], [0, 0]]);
assert.deepEqual(byEmpty([range("늘 생김", 200, 300), range("넓음", 50, 300), range("좁음", 50, 150), range("많이 나옴", 50, 150, 9), range("없음", 50, 100)], 100).map((v) => v.name), ["없음", "많이 나옴", "좁음", "넓음", "늘 생김"]);

// 중앙값: 짝수 개면 가운데 두 값의 평균, 없으면 null
assert.deepEqual([median([3, 1, 2]), median([4, 1, 2, 10]), median([])], [2, 3, null]);

// 기기에 남긴 값: 없거나 깨졌으면 빈 값, 하객 수는 30~300으로 맞추고, 번호가 아닌 홀과 이상한 조건 번호는 버린다
assert.deepEqual([stored(null), stored("{oops"), stored("3")], [{ guests: null, saved: {} }, { guests: null, saved: {} }, { guests: null, saved: {} }]);
assert.deepEqual(stored(JSON.stringify({ guests: 999, saved: { 38357: 2, 38298: null, "x": 1, 38391: -1, 38400: "2" } })), { guests: 300, saved: { 38298: null, 38357: 2, 38391: null, 38400: null } });
