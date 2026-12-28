import assert from "node:assert";
import { fit, pick, won } from "./calc.js";

const ai = { named: 1 };
const v = { from: 150, to: 250, ai, offers: [{ room: "가", guarantee: 150, meal: 100000 }, { room: "나", guarantee: 250, meal: 50000 }] };
// 밥값은 같은 방의 값으로만 센다(다른 방의 낮은 식대를 섞으면 250만 원). 합계는 모든 조건 가운데 가장 적은 값이라 다른 방일 수 있다
const { kind, cost, room, total } = fit(v, 100);
assert.deepEqual([kind, cost, room, total], ["pays", 5_000_000, "가", 12_500_000]);
assert.equal(fit(v, 149).cost, 100000);
assert.deepEqual([fit(v, 150).kind, fit(v, 150).empty, fit(v, 150).total], ["depends", 100, 12_500_000]);
assert.equal(fit(v, 249).kind, "depends");
assert.deepEqual([fit(v, 250).kind, fit(v, 250).empty], ["fits", 0]);
assert.deepEqual(fit({ ...v, offers: [] }, 100), { kind: "unknown", empty: 50, total: null });
const small = { from: 50, to: 50, ai, offers: [] };
assert.equal(fit(small, 100).total, null);
// 고른 조건으로만 계산한다. 조건 수와 같은 번호는 식대를 모르는 조건이라 금액 없이 유령 하객 수만 나온다
assert.deepEqual([fit(pick(v, 1), 100).cost, fit(pick(v, 1), 100).room, fit(pick(v, 0), 200).kind], [7_500_000, "나", "fits"]);
assert.deepEqual(fit(pick(v, 2), 100), { kind: "unknown", empty: 150, total: null });
assert.deepEqual([pick(v, null), pick(v, 3)], [v, v]);
assert.equal(won(5_200_000), "520만 원");
assert.equal(won(4_928_000), "492만 원");
