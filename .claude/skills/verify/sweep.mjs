// 모든 지역 화면과 예식장 화면을 열어, 화면의 값을 그 화면에 실린 자료로 따로 계산한 값과 견준다
import fs from "node:fs";
import { open, sleep } from "./cdp.mjs";
const [B, OUT, PART, PARTS] = process.argv.slice(2);
const p = await open({ profile: OUT + "/chrome-sweep" + PART });
await p.viewport(1440, 900);
const won = (x) => Math.floor(x / 10000).toLocaleString("ko-KR") + "만 원";
// 화면 코드를 가져다 쓰지 않고 규칙을 여기서 다시 적는다
const auto = (v, n) => v.to <= n ? "유령 하객 없음" : v.from <= n ? "유령 하객 0~" + (v.to - n) + "명" : !v.offers.length ? "유령 하객 최소 " + (v.from - n) + "명" : "최소 " + won(Math.min(...v.offers.map((o) => Math.max(0, o.guarantee - n) * o.meal)));
const one = (o, n) => (o.guarantee > n ? "최소 " + won((o.guarantee - n) * o.meal) : "유령 하객 없음");
const bad = [], seen = { regions: 0, halls: 0, rowsClicked: 0, errors: 0 };
const note = (where, what) => { bad.push(where + ": " + what); console.error("✗", where, what); };
try {
await p.goto(B);
const halls = await p.ev('[...document.querySelectorAll("#all .names a")].map((a) => a.href.split("?")[0])');
const regions = await p.ev('[...document.querySelectorAll(".regions a")].map((a) => a.href.split("?")[0])');
if (!halls.length) throw new Error("예식장 링크를 찾지 못함: " + B);
if (PART === "0") for (const u of regions) {
  p.errors.length = 0;
  await p.goto(u);
  const s = await p.ev('(() => { const d = JSON.parse(document.getElementById("data").textContent).venues; return { h1: document.querySelector("h1").textContent, rows: [...document.querySelectorAll("#list a")].map((a) => a.querySelector("span").textContent + "|" + a.querySelector("strong").textContent), data: d.map((v) => ({ name: v.name, from: v.from, to: v.to })), ready: window.ready === true, sw: document.scrollingElement.scrollWidth, iw: innerWidth, tag: document.querySelector(".tag").textContent, cur: document.querySelectorAll(".regions--row [aria-current]").length }; })()');
  const name = decodeURIComponent(u.split("/").pop());
  const want = new Map(s.data.map((v) => { const lo = Math.max(0, v.from - 100), hi = Math.max(0, v.to - 100); return [v.name, "유령 하객 " + (lo === hi ? lo : lo + "~" + hi) + "명"]; }));
  if (!s.ready) note(name, "스크립트가 끝까지 돌지 않음");
  if (s.rows.length !== s.data.length || !s.h1.endsWith(s.data.length + "곳")) note(name, "줄 수 " + s.rows.length + ", 자료 " + s.data.length + ", 제목 " + s.h1);
  for (const r of s.rows) { const [nm, text] = r.split("|"); if (want.get(nm) !== text) note(name, nm + " 화면 '" + text + "' 기대 '" + want.get(nm) + "'"); }
  if (s.sw > s.iw) note(name, "옆으로 넘침 " + s.sw + ">" + s.iw);
  if (s.cur !== 1) note(name, "지금 지역 표시 " + s.cur + "개");
  if (p.errors.length) { seen.errors += p.errors.length; note(name, "오류 " + p.errors.join(" ; ")); }
  seen.regions++;
}
const mine = halls.filter((_, i) => i % Number(PARTS) === Number(PART));
for (const u of mine) {
  p.errors.length = 0;
  const id = u.split("/").pop();
  await p.goto(u + "?guests=100");
  const v = await p.ev('JSON.parse(document.getElementById("data").textContent).venues[0]');
  const read = () => p.ev('({ amount: document.getElementById("amount").textContent, n: document.getElementById("guests").value, q: location.search, rows: [...document.querySelectorAll("[name=offer]")].map((i) => (i.checked ? "*" : "") + i.closest("label").lastElementChild.textContent), values: [...document.querySelectorAll("[name=offer]")].map((i) => Number(i.value)), ready: window.ready === true, name: document.getElementById("tool-h").textContent })');
  const setN = async (n) => { await p.ev('document.getElementById("guests").focus(); document.getElementById("guests").select()'); await p.send("Input.insertText", { text: String(n) }); await sleep(60); };
  let s = await read();
  const where = id + " " + v.name;
  // 빌드가 첫 HTML에 미리 넣은 하객 100명 기준 값(물어볼 말, 식대 합계, 줄마다의 값)이 스크립트가 계산한 값과 같아야 한다
  const pre = await p.ev('(async () => { const d = new DOMParser().parseFromString(await (await fetch(location.pathname)).text(), "text/html"), t = (doc) => [doc.getElementById("ask").textContent, doc.getElementById("total").textContent, ...[...doc.querySelectorAll("[name=offer]")].map((i) => i.closest("label").lastElementChild.textContent)].join(" | "); return { built: t(d), live: t(document) }; })()');
  if (pre.built !== pre.live) note(where, "첫 HTML '" + pre.built + "' 화면 '" + pre.live + "'");
  if (!s.ready) note(where, "스크립트가 끝까지 돌지 않음");
  if (s.name !== v.name) note(where, "이름 '" + s.name + "'");
  const rest = v.offers.length && v.to > Math.max(...v.offers.map((o) => o.guarantee));
  if (s.rows.length !== v.offers.length + (rest ? 1 : 0)) note(where, "줄 수 " + s.rows.length + ", 조건 " + v.offers.length + (rest ? "+식대 미확인" : ""));
  for (const n of [100, 230, 300, 30]) {
    if (n !== 100) { await setN(n); s = await read(); }
    if (s.amount !== auto(v, n)) note(where, n + "명 화면 '" + s.amount + "' 기대 '" + auto(v, n) + "'");
  }
  await setN(100);
  for (let i = 0; i < s.rows.length; i++) {
    await p.ev('document.querySelectorAll(".offers label")[' + i + '].scrollIntoView({ block: "center" })');
    const b = await p.ev('(() => { const r = document.querySelectorAll(".offers label")[' + i + '].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()');
    await p.send("Input.dispatchMouseEvent", { type: "mousePressed", x: b.x, y: b.y, button: "left", clickCount: 1 });
    await p.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: b.x, y: b.y, button: "left", clickCount: 1 });
    await sleep(70);
    const t = await read(), o = v.offers[t.values[i]]; // 묶음 때문에 줄 순서와 조건 번호가 다를 수 있어 줄에 적힌 번호로 찾는다
    const want = o ? one(o, 100) : v.to > 100 ? "유령 하객 최대 " + (v.to - 100) + "명" : "유령 하객 없음";
    if (t.amount !== want) note(where, "줄 " + i + " 화면 '" + t.amount + "' 기대 '" + want + "'");
    if (s.rows.length > 1 && !t.rows[i].startsWith("*")) note(where, "줄 " + i + " 를 눌렀는데 표시가 안 됨"); // 줄이 하나뿐이면 고를 수 없다
    if (t.rows[i].replace("*", "") !== want) note(where, "줄 " + i + " 칸 '" + t.rows[i] + "' 기대 '" + want + "'");
    seen.rowsClicked++;
  }
  if (s.rows.length) { await sleep(320); const q = await p.ev("location.search"); if (q !== "?guests=100" + (s.rows.length > 1 ? "&offer=" + s.values[s.rows.length - 1] : "")) note(where, "주소 " + q); }
  if (p.errors.length) { seen.errors += p.errors.length; note(where, "오류 " + p.errors.join(" ; ")); }
  seen.halls++;
}
} catch (e) { note("훑기", "멈춤: " + e.message); }
fs.writeFileSync(OUT + "/sweep" + PART + ".json", JSON.stringify({ seen, bad }, null, 1));
await p.close();
console.log(JSON.stringify({ part: PART, ...seen, mismatches: bad.length }));
if (bad.length) process.exitCode = 1;
