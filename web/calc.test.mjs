import assert from "node:assert";
import { byFit, fit, mealTotal, won } from "./calc.js";

const ai = { named: 1 };
const v = { from: 150, to: 250, ai, offers: [{ room: "가", guarantee: 150, meal: 100000 }, { room: "나", guarantee: 250, meal: 50000 }] };
// 다른 방의 낮은 식대를 섞으면 250만 원이 된다
assert.deepEqual([fit(v, 100).kind, fit(v, 100).cost, fit(v, 100).room], ["pays", 5_000_000, "가"]);
assert.equal(fit(v, 149).cost, 100000);
assert.equal(fit(v, 150).kind, "depends");
assert.equal(fit(v, 249).kind, "depends");
assert.equal(fit(v, 250).kind, "fits");
assert.deepEqual(fit({ ...v, offers: [] }, 100), { kind: "unknown", empty: 50 });
const small = { from: 50, to: 50, ai, offers: [] };
assert.deepEqual(byFit([{ ...v, offers: [] }, v, small], 100).map((x) => x.f.kind), ["fits", "pays", "unknown"]);
// 빈 의자 값은 나가 적지만(180만 원) 합계는 가가 적다(1,000만 원)
const two = { from: 120, to: 200, ai, offers: [{ guarantee: 200, meal: 50000 }, { guarantee: 120, meal: 90000 }] };
assert.deepEqual([fit(two, 100).cost, mealTotal(two, 100)], [1_800_000, 10_000_000]);
assert.equal(mealTotal(two, 300), 15_000_000);
assert.equal(mealTotal(small, 100), null);
assert.equal(won(5_200_000), "520만 원");
