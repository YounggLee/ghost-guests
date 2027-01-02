import { fit, pick, won } from "./calc.js";
import { byEmpty, byTotal, empties, guestsFrom, median, search, stored } from "./lib.js";

const $ = (id) => document.getElementById(id);
const all = (css) => [...document.querySelectorAll(css)];
const { venues } = $("data") ? JSON.parse($("data").textContent) : { venues: [] };
const terms = $("terms") ? JSON.parse($("terms").textContent) : []; // 첫 화면의 중앙값을 세는 홀별 조건
const url = new URL(location.href);

// 다시 열었을 때 이어 보게 기기에 남기는 것: 마지막 하객 수와 저장한 예식장. 저장이 막힌 브라우저에서는 남기지 않고 넘어간다
const KEY = "ghost-guests";
let canKeep = true; // 이 브라우저가 기기 저장을 막았는가
const read = () => stored((() => { try { return localStorage.getItem(KEY); } catch { canKeep = false; return null; } })());
let kept = read();
// 쓰기 직전에 다시 읽어 바꿀 것만 바꾼다. 다른 탭이나 뒤로 가기로 되살아난 화면이 예전 값으로 덮어쓰지 않게 한다. 쓰지 못했으면 false
const keep = (change) => {
  const now = read();
  change(now);
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { return false; }
  kept = now;
  return true;
};

let n = guestsFrom(url.searchParams.get("guests") ?? kept.guests); // 주소에 하객 수가 없으면 지난번 값으로 연다
const base = $("list")?.dataset.base === "ai" ? "ai" : "fit"; // 질문 화면은 AI 답변순으로, 지역 화면은 유령 하객순으로 연다
let order = ["fit", "total", "ai"].includes(url.searchParams.get("sort")) ? url.searchParams.get("sort") : base;
const picked = $("list") ? null : venues[0]; // 예식장 화면에서만 홀 하나를 본다. 첫 화면과 지역 화면의 그림은 가장 흔한 보증 인원으로 그린다
// 예식장 화면에서 고른 홀과 조건의 번호. 고르지 않았으면 금액이 가장 적게 나오는 조건으로 계산한다
// shortcut: 조건을 순서 번호로 가리킨다. 자료에서 조건 순서가 바뀌면 전에 공유한 주소가 다른 조건을 보인다. 그때는 이름으로 가리키게 바꾼다
const mine = $("save")?.dataset.seq; // 예식장 화면에서 저장할 이 홀의 번호
let chosen = all("[name=offer]").some((input) => input.value === url.searchParams.get("offer")) ? Number(url.searchParams.get("offer")) : null;
// 첫 화면의 이름 목록과 지역 단추. 검색은 여기서 찾는다
const halls = all("#all li").map((li) => ({ li, name: li.querySelector("a").firstChild.textContent, region: li.dataset.region, place: li.dataset.place }));
const regions = all(".regions a").map((a) => ({ li: a.parentNode, name: a.dataset.name, region: a.dataset.region, place: "" }));

const withGuests = (href) => {
  const to = new URL(href, location.href);
  to.searchParams.set("guests", n);
  return to.href;
};

const hide = (id, on) => { if ($(id)) $(id).hidden = on; }; // 예전에 받아 둔 화면에는 없는 줄일 수 있다

// 그림은 따로 불러온다. 그림이 안 되는 기기에서도 계산과 검색은 되어야 한다
let seatGuests = () => {};
if ($("seats")) {
  const wait = setTimeout(() => hide("wait", false), 3000); // 그림이 3초 넘게 늦으면 빈 상자에 알린다
  import("./hall.js").then(({ openHall }) => {
    seatGuests = openHall($("seats"), $("pause"));
    render();
  }).catch(() => {
    seatGuests = () => {};
    $("seats").closest("figure").hidden = true;
  }).finally(() => {
    clearTimeout(wait);
    hide("wait", true);
  });
}

const span = (v) => (v.from === v.to ? `${v.from}명` : `${v.from}~${v.to}명`);
const lower = (n) => `하객이 ${n}명 정도인데요, 보증 인원을 ${n}명으로 낮출 수 있나요? 안 되면 가장 적게는 몇 명까지 가능한가요?`;
const ask = {
  fits: (n) => `하객이 ${n}명 정도인데요, 저희가 원하는 날짜에는 보증 인원이 몇 명인가요?`,
  depends: (n) => `하객이 ${n}명 정도인데요, 보증 인원 ${n}명 이하로 예약할 수 있는 홀이나 시간대가 있나요?`,
  pays: lower,
  unknown: lower,
  upto: lower,
};
// upto는 식대를 모르는 조건을 골랐을 때다. 문서에 적힌 가장 높은 보증 인원으로 세어 "최대"라고 적는다
const short = { fits: () => "유령 하객 없음", depends: (f) => `유령 하객 0~${f.empty}명`, pays: (f) => `최소 ${won(f.cost)}`, unknown: (f) => `유령 하객 최소 ${f.empty}명`, upto: (f) => `유령 하객 최대 ${f.empty}명` };
const seats = { ...short, pays: (f) => `유령 하객 ${f.empty}명` };
// 막대 전체가 나타내는 보증 인원. 금액을 계산했으면 그 조건의 값이다
const whole = { fits: span, depends: span, pays: (v, f) => `${f.guarantee}명${f.room ? ` (${f.room})` : ""}`, unknown: (v) => `${v.from}명부터`, upto: (v) => `최대 ${v.to}명` };

// 만 원 아래까지 적는다. 고른 조건 하나의 값은 "최소"가 아니라서 버리지 않는다
const sum = (x) => (x % 10000 ? `${won(x).slice(0, -2)} ${(x % 10000).toLocaleString("ko-KR")}원` : won(x));

// 막대의 길이를 온 하객과 유령 하객 수에 맞춘다. 막대 전체가 보증 인원이다.
// 칸이 셋이면 둘째는 어느 조건이든 생기는 유령 하객(sure), 셋째는 조건에 따라 더 생기는 유령 하객이다
function bar(el, f, sure = 0) {
  el.dataset.kind = f.kind;
  const ghosts = f.kind === "fits" ? [0, 0] : f.kind === "depends" ? [sure, f.empty - sure] : [f.empty, 0];
  // 칸이 둘뿐인 막대(첫 화면, 예전에 받아 둔 화면)에서는 두 값을 합쳐 유령 하객이 빠지지 않게 한다
  // 0명인 칸은 숨긴다. 칸 사이 틈만 남아 막대 끝이 비어 보이지 않게
  (el.children.length === 3 ? [n, ...ghosts] : [n, ghosts[0] + ghosts[1]]).forEach((grow, i) => { el.children[i].style.flexGrow = grow; el.children[i].hidden = !grow; });
}

// 홀을 고르기 전: 그림은 자료에서 가장 흔한 보증 인원으로 그리고, 첫 화면의 금액은 유령 하객이 생기는 홀들의 중앙값을 적는다
function renderExample() {
  const guarantee = Number($("seats").closest("figure").dataset.guarantee), empty = Math.max(0, guarantee - n), f = { kind: empty ? "pays" : "fits", empty };
  seatGuests(n, empty, f.kind);
  $("seats").setAttribute("aria-label", `보증 인원 ${guarantee}명인 홀에 하객 ${n}명, 유령 하객 ${empty}명`);
  for (const el of all(".gh")) el.textContent = `유령 하객 ${empty}명`;
  if (!$("loss")) return; // 지역 화면에는 그림만 있다
  $("empty-n").textContent = empty;
  bar($("bar"), f);
  const costs = terms.map((v) => fit(v, n)).filter((f) => f.kind === "pays").map((f) => f.cost), middle = median(costs);
  $("loss-of").textContent = `모든 조건에서 유령 하객이 생기고 식대를 확인한 ${costs.length === 1 ? "홀이 1곳뿐입니다" : costs.length ? `${costs.length}곳의 값입니다` : "홀이 없습니다"}.`;
  $("loss").textContent = middle == null ? "해당 없음" : won(middle);
  $("loss").className = middle == null ? "fits" : "pays";
  if (!$("free-n")) return;
  if ($("often-n")) {
    // 찾은 것: AI 답변에 자주 나온 홀(답변 10개 중 8개 이상) 가운데 지금 하객 수에 유령 하객이 없는 홀을 전체와 견준다(build.py의 often과 같은 값, 같은 말)
    // shortcut: 막대(often-bar, free-bar)는 이제 화면에 보이지 않는다. 예전에 받아 둔 화면과 스크립트가 섞여도 값이 맞게 남겨 둔 것이라, 배포하고 하루가 지나면 틀의 숨긴 막대와 함께 빼도 된다
    const top = terms.filter((v) => v.answers && v.named * 5 >= v.answers * 4), free = (halls) => halls.filter((v) => v.to <= n).length;
    for (const [count, bar, halls] of [["often-free", "often-bar", top], ["free-n", "free-bar", terms]]) {
      $(count).textContent = free(halls);
      $(bar).style.width = `${halls.length ? Math.round((100 * free(halls)) / halls.length) : 0}%`;
    }
    $("often-n").textContent = top.length;
    $("what-free").textContent = `답변 10개 중 8개 이상에 이름이 나온 홀을 자주 나온 홀로 셌습니다. 하객 ${n}명이면 그 ${top.length}곳 중 ${free(top)}곳, 전체 ${terms.length}곳 중 ${free(terms)}곳에서 어느 조건으로도 유령 하객이 생기지 않습니다.`;
  } else $("free-n").textContent = terms.filter((v) => v.to <= n).length; // 예전에 받아 둔 첫 화면은 줄의 모양이 다르다. 홀 수만 다시 센다
  if (listed) listFree();
  if (!$("saved")) return;
  // 저장한 예식장: 저장할 때 고른 조건으로, 지금 하객 수에 맞춰 나란히 보인다. 예식장 화면의 금액과 같은 말을 쓴다
  const list = Object.entries(kept.saved).map(([seq, offer]) => [terms.find((v) => v.seq === seq), offer]).filter(([v]) => v);
  // 저장한 곳이 없으면 무엇이 나오는 자리인지 한 줄로 알린다. 저장이 막힌 브라우저에서는 자리째 숨긴다. 예전에 받아 둔 화면에는 안내 줄이 없다
  if ($("saved-none")) { $("saved").hidden = !canKeep; $("saved-none").hidden = list.length > 0; }
  else $("saved").hidden = !list.length;
  hide("saved-src", !list.length); // 줄마다의 AI 답변 횟수가 있을 때만 그 출처를 보인다
  $("saved-list").replaceChildren(...list.map(([hall, saved]) => {
    // 자료가 바뀌어 없는 조건 번호가 남았으면 고르지 않은 것으로 본다. 예식장 화면도 그렇게 연다
    const rest = hall.to > Math.max(0, ...hall.offers.map((o) => o.guarantee)), offer = saved != null && (saved < hall.offers.length || (rest && saved === hall.offers.length)) ? saved : null;
    const { v, f, kind } = judge(hall, offer), high = empties(v, n)[1], low = kind === "upto" ? empties(hall, n)[0] : empties(v, n)[0]; // 식대를 모르는 조건은 가장 낮은 보증 인원만큼만 확실하다
    const to = new URL(`hall/${hall.seq}.html`, location.href);
    if (offer != null) to.searchParams.set("offer", offer);
    // 다시 열 때마다 달라지는 값: 가장 새 주 한 주의 AI 답변에 이름이 나온 수
    return row(hall.name, withGuests(to.href), short[kind](f), !high ? "fits" : low ? "pays" : "", low, high, hall.last && `${$("stale")?.dataset.last || "최근"} 주 AI 답변 ${hall.last[1]}개\u00a0중\u00a0${hall.last[0]}개`);
  }));
}

// 첫 화면에서 바로 답을 본다: 지금 하객 수로 유령 하객이 없는 홀을 찾기 결과 자리에 늘어놓는다
let listed = false;
function listFree() {
  const ok = new Set(terms.filter((v) => v.to <= n).map((v) => v.seq));
  const found = halls.filter((h) => ok.has(new URL(h.li.querySelector("a").href).pathname.match(/(\d+)\.html$/)?.[1]));
  listed = true;
  $("q").value = "";
  $("found").parentNode.hidden = false;
  $("found").replaceChildren(...found.map((place) => place.li.cloneNode(true)));
  $("found-n").textContent = `하객 ${n}명에게 유령 하객 없는 홀 ${found.length}곳 · 출처: 한국소비자원 참가격`;
  $("none").hidden = true;
}

// 목록의 한 줄: 이름(아래에 덧붙이는 말 note), 숫자 하나, 막대 세 칸(온 하객, 모든 조건에서 생기는 유령 하객, 조건에 따라 더 생기는 유령 하객)
function row(title, href, text, color, low, high, note) {
  const li = document.createElement("li"), a = document.createElement("a"), name = document.createElement("span"), state = document.createElement("strong"), line = document.createElement("span");
  name.textContent = title;
  state.textContent = text;
  state.className = color;
  line.className = "bar bar--3";
  if (note) name.appendChild(document.createElement("small")).textContent = note;
  for (const grow of [n, low, high - low]) Object.assign(line.appendChild(document.createElement("i")), { hidden: !grow }).style.flexGrow = grow;
  a.href = href;
  a.append(name, state, line);
  li.append(a);
  return li;
}

// 고른 조건으로 본 홀과 그 판정. 고르지 않았으면 홀 전체로 본다
function judge(venue, chosen) {
  const v = pick(venue, chosen), f = fit(v, n);
  return { v, f, kind: chosen === venue.offers.length && f.kind === "unknown" ? "upto" : f.kind };
}

function renderHall() {
  const offer = picked.offers[chosen], { v, f, kind } = judge(picked, chosen);
  const look = kind === "upto" ? "depends" : kind; // look: 그림과 막대, 글자색에 쓰는 모양
  const sure = kind === "upto" ? empties(picked, n)[0] : 0; // 식대를 모르는 조건을 골라도 가장 낮은 보증 인원만큼은 반드시 생긴다
  seatGuests(n, f.empty, look, sure);
  $("seats").setAttribute("aria-label", sure ? `하객 ${n}명, 유령 하객 ${sure}명, 조건에 따라 최대 ${f.empty}명` : `하객 ${n}명, ${look === "depends" ? "조건에 따라 유령 하객 최대" : "유령 하객"} ${f.empty}명`);
  for (const el of all(".gh")) el.textContent = seats[kind](f);
  $("amount").textContent = short[kind](f);
  $("amount").className = kind === "upto" ? "unknown" : look;
  $("why").textContent = kind === "pays" ? `유령 하객 ${f.empty}명에 1인 식대 ${f.meal.toLocaleString("ko-KR")}원씩` : "";
  bar($("bar"), { ...f, kind: look }, sure);
  $("guar").textContent = whole[kind](v, f);
  // 고르지 않았으면 식대를 확인한 조건들 가운데 가장 적은 값이고, 골랐으면 그 조건의 값이다
  $("total").textContent = !f.total ? "문서에서 확인하지 못했습니다" : offer ? sum(f.total) : `확인한 식대 중 최소 ${won(f.total)}`;
  $("cap").hidden = kind !== "fits";
  $("ask").textContent = ask[kind](n);
  $("copied").textContent = "";
  if (mine) $("save").setAttribute("aria-pressed", mine in kept.saved); // 이름은 "저장" 그대로 두고 눌린 상태만 알린다
  // 줄마다 그 조건으로 계약했을 때의 값을 적고, 지금 계산에 쓴 조건을 고른 것으로 표시한다
  for (const input of all("[name=offer]")) {
    const o = picked.offers[input.value], empty = Math.max(0, (o ? o.guarantee : picked.to) - n), state = input.closest("label").lastElementChild;
    state.textContent = !empty ? "유령 하객 없음" : o ? `최소 ${won(empty * o.meal)}` : `유령 하객 최대 ${empty}명`;
    state.className = !empty ? "fits" : o ? "pays" : "unknown";
    input.checked = chosen == null ? kind === "pays" && o?.room === f.room && o.guarantee === f.guarantee && o.meal === f.meal : Number(input.value) === chosen;
  }
}

// 지역과 질문 화면의 목록. 한 줄에 숫자 하나: 유령 하객순이면 유령 하객 수(문서의 보증 인원 범위로 센 값), 식대 합계순이면 합계, AI 답변순이면 답변에 나온 수
function renderList() {
  for (const button of all("[data-sort]")) button.setAttribute("aria-pressed", button.dataset.sort === order);
  hide("ai-src", order !== "ai"); // 줄마다 AI 답변 횟수가 보일 때만 그 출처와 측정 주를 목록 위에 둔다
  if ($("free-n")) $("free-n").textContent = venues.filter((v) => v.to <= n).length; // 지역 화면의 "이 가운데 유령 하객 없는 곳"
  // AI 답변순은 그 홀이 나온 질문의 답변에 이름이 많이 나온 순이다(GenRank 답변 횟수)
  const halls = order === "total" ? byTotal(venues, n).map(({ v, f }) => [v, f.total ? `최소 ${won(f.total)}` : "식대 확인 필요", ""]) : order === "ai" ? [...venues].sort((a, b) => b.ai.named / (b.ai.answers || 1) - a.ai.named / (a.ai.answers || 1)).map((v) => [v, `답변 ${v.ai.answers}개 중 ${v.ai.named}개`, ""]) : byEmpty(venues, n).map((v) => {
    const [low, high] = empties(v, n);
    return [v, `유령 하객 ${low === high ? low : `${low}~${high}`}명`, !high ? "fits" : low ? "pays" : ""];
  });
  $("list").replaceChildren(...halls.map(([v, text, color]) => row(v.name, withGuests(v.href), text, color, ...empties(v, n))));
}

function render() {
  for (const el of all(".n")) el.textContent = n;
  if (picked) renderHall();
  else if ($("seats")) renderExample();
  if ($("list")) renderList();
}

// 하객 수는 주소에 담겨 다른 화면으로 이어진다. 주소는 손을 뗀 뒤에 고친다(브라우저가 잦은 변경을 막는다)
let later, touched = false; // touched: 사람이 하객 수를 바꿨는가. 공유받은 주소를 열기만 해서는 기억한 값을 바꾸지 않는다
function setGuests(value, typing) {
  n = value;
  $("range").value = n;
  $("range").style.setProperty("--at", `${((n - 30) / 270) * 100}%`); // 막대에서 채워진 길이
  if (!typing) $("guests").value = n;
  for (const button of all("[data-guests]")) button.setAttribute("aria-pressed", Number(button.dataset.guests) === n);
  url.searchParams.set("guests", n);
  const mayKeep = touched;
  clearTimeout(later);
  later = setTimeout(() => { history.replaceState(null, "", url); if (mayKeep) keep((k) => { k.guests = n; }); }, 250);
  for (const a of document.links) if (a.origin === location.origin && !a.getAttribute("href").startsWith("#")) a.href = withGuests(a.href);
  render();
}

if ($("range")) {
  $("range").oninput = () => setGuests(Number($("range").value));
  $("guests").oninput = () => {
    const typed = Number($("guests").value);
    if (Number.isInteger(typed) && typed >= 30 && typed <= 300) setGuests(typed, true);
  };
  $("guests").onchange = () => setGuests(guestsFrom($("guests").value));
  for (const button of all("[data-step]")) button.onclick = () => setGuests(guestsFrom(n + Number(button.dataset.step)));
  for (const button of all("[data-guests]")) button.onclick = () => setGuests(Number(button.dataset.guests));
  setGuests(n);
  touched = true;
}

if (all("[name=offer]").length === 1) all("[name=offer]")[0].disabled = true; // 줄이 하나뿐이면 고를 것이 없다. 키보드로도 닿지 않게 한다
else for (const input of all("[name=offer]")) {
  // 처음부터 골라져 보이는 줄을 눌러도 그 조건으로 정해지게 누름과 바뀜을 모두 받는다
  input.onclick = input.onchange = () => {
    chosen = Number(input.value);
    url.searchParams.set("offer", chosen);
    history.replaceState(null, "", url);
    if (mine in kept.saved) keep((k) => { if (mine in k.saved) k.saved[mine] = chosen; }); // 저장한 홀이면 고른 조건도 같이 바꿔 둔다
    render();
  };
}

for (const button of all("[data-sort]")) {
  button.onclick = () => {
    order = button.dataset.sort;
    if (order === base) url.searchParams.delete("sort");
    else url.searchParams.set("sort", order);
    history.replaceState(null, "", url);
    render();
  };
}

// 저장: 이 홀을 기기에 남겨 첫 화면에서 다시 본다. 다시 누르면 지운다
if (mine) {
  $("save").hidden = false; // 이 스크립트가 있어야 먹는 단추라 틀에서는 숨겨 둔다
  $("save").onclick = () => {
    const ok = keep((k) => { if (mine in k.saved) delete k.saved[mine]; else k.saved[mine] = chosen; });
    render();
    if (!ok) $("copied").textContent = "이 브라우저에서는 저장할 수 없습니다.";
  };
}
// 다른 탭에서 바뀌었거나 뒤로 가기로 이 화면이 되살아났으면 기기의 값을 다시 읽는다
addEventListener("storage", (e) => { if (e.key === KEY) { kept = read(); render(); } });
addEventListener("pageshow", (e) => { if (e.persisted) { kept = read(); render(); } });

if ($("share")) {
  const say = (text) => { $("copied").textContent = text; };
  // 손가락으로 쓰는 기기에서는 공유 창을 열고, 그 밖에서는 주소를 복사한다. PC의 공유 창은 쓰임이 적고 눌러도 화면에 답이 없다
  const sheet = navigator.share && matchMedia("(pointer: coarse)").matches;
  $("share").onclick = async () => {
    const link = url.href; // 하객 수와 고른 조건이 담긴 지금 주소
    // 함께 준비하는 사람이 바로 전화할 수 있게 화면의 결과와 물어볼 말을 같이 보낸다
    const amount = $("amount").textContent, text = `${picked.name}, 하객 ${n}명이면 ${amount.startsWith("최소") ? "유령 하객 밥값 " : ""}${amount}. 물어볼 말: ${$("ask").textContent}`;
    try {
      // 공유 창을 닫은 것이 아니라 열리지 않은 것이면 복사한다
      if (sheet) try { return await navigator.share({ title: `${picked.name} | 유령 하객`, text, url: link }); } catch (e) { if (e.name === "AbortError") return; }
      await navigator.clipboard.writeText(`${text}\n${link}`);
      say("결과와 주소를 복사했습니다.");
    } catch {
      say(`복사하지 못했습니다. 이 주소를 보내 주세요: ${link}`);
    }
  };
}

if ($("q")) {
  const q = $("q");
  if ($("free")) $("free").disabled = false; // 이 스크립트가 있어야 먹는 단추라 틀에서는 꺼 둔다
  // 목록은 이 단추와 떨어진 지역 고르기 칸에 생긴다. 키보드와 화면 읽기가 바로 이어 읽게 첫 줄로 옮긴다
  if ($("free")) $("free").onclick = () => { listFree(); $("found").parentNode.scrollIntoView({ block: "nearest", behavior: "smooth" }); $("found").querySelector("a")?.focus({ preventScroll: true }); };
  q.oninput = () => {
    listed = false;
    const word = q.value.trim(), areas = search(regions, word), found = [...areas, ...search(halls, word)];
    $("found").parentNode.hidden = !word;
    $("found").replaceChildren(...found.map((place) => place.li.cloneNode(true)));
    $("found-n").textContent = !word ? "" : found.length ? `${areas.length ? `지역 ${areas.length}곳, ` : ""}예식장 ${found.length - areas.length}곳 · 출처: 한국소비자원 참가격` : "찾은 곳이 없습니다.";
    $("none").hidden = !word || found.length > 0;
  };
  // 화살표로 결과를 오르내리고, Enter로 첫 결과에 가고, Esc로 지운다
  $("search").onkeydown = (e) => {
    const links = all("#found a"), at = links.indexOf(document.activeElement);
    if (e.key === "ArrowDown" && links.length) {
      e.preventDefault();
      links[Math.min(at + 1, links.length - 1)].focus();
    } else if (e.key === "ArrowUp" && at >= 0) {
      e.preventDefault();
      (links[at - 1] ?? q).focus();
    } else if (e.key === "Escape") {
      q.value = "";
      q.oninput();
      q.focus();
    }
  };
  $("search").onsubmit = (e) => {
    e.preventDefault();
    $("found").querySelector("a")?.click();
  };
}

// 지금 보는 지역 단추가 줄 가운데에 오게 한다. 줄만 옆으로 밀고 화면은 움직이지 않는다
const here = document.querySelector(".regions--row [aria-current]");
if (here) here.closest("ul").scrollLeft = here.offsetLeft - here.closest("ul").offsetLeft - (here.closest("ul").clientWidth - here.offsetWidth) / 2;

// 말풍선: 누른 자리 바로 위에 놓고(자리가 없으면 아래), 화면을 밀면 닫는다. 다른 곳을 누르거나 Esc를 누르면 브라우저가 닫는다
let tipAt = 0; // 말풍선이 뜰 때의 화면 위치. 누르면서 살짝 밀린 것으로는 닫지 않는다
for (const tip of all("[popover]")) {
  tip.addEventListener("beforetoggle", () => { tipAt = scrollY; });
  tip.addEventListener("toggle", (e) => {
    tip.classList.remove("placed");
    if (e.newState !== "open") return;
    // 꼬리는 물음표를 가리킨다. 물음표는 이름표(금액 단추에서는 .lab)의 오른쪽 끝에 있고 너비가 18px이다
    const button = document.querySelector(`[popovertarget="${tip.id}"]`), from = (button.querySelector(".lab") ?? button).getBoundingClientRect(), middle = from.right - 9;
    const left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, middle - tip.offsetWidth / 2)), above = from.top - tip.offsetHeight - 10 >= 8;
    tip.style.left = `${left}px`;
    // 아래에 놓을 때는 단추 전체의 아래라 금액을 가리지 않는다. 찾은 것은 큰 숫자가 단추 밖에 있어 그 숫자의 아래에 놓는다
    tip.style.top = `${above ? from.top - tip.offsetHeight - 10 : (button.closest(".finding")?.querySelector(".big") ?? button).getBoundingClientRect().bottom + 10}px`;
    tip.style.setProperty("--tail", `${middle - left}px`);
    tip.classList.toggle("below", !above);
    tip.classList.add("placed");
  });
}
if ("popover" in HTMLElement.prototype) { // 말풍선 기능이 없는 브라우저에서는 닫을 것도 없다
  const shut = () => document.querySelector(":popover-open")?.hidePopover();
  addEventListener("scroll", () => { if (Math.abs(scrollY - tipAt) > 8) shut(); }, { passive: true });
  addEventListener("resize", shut); // 창 크기가 바뀌거나 기기를 돌리면 자리가 어긋난다
  // 다른 곳을 누르면 닫는 일은 브라우저가 하지만, iOS 17.0~18.2의 Safari는 닫지 않아(WebKit 버그 267688) 직접 닫는다
  addEventListener("pointerdown", (e) => { if (!e.target.closest("[popover], [popovertarget]")) shut(); });
}

// 매주 갱신이 밀렸으면 출처 옆에 알린다. 새 주는 늦어도 그 주의 열흘째(수요일)에 더해지므로 11일이 지났으면 밀린 것이다
if ($("stale") && Date.now() - Date.parse($("stale").dataset.last) > 11 * 864e5) $("stale").hidden = false;

hide("late", true); // 글꼴처럼 늦게 오는 것이 남아 있어도 계산기가 준비됐으면 바로 지운다
window.ready = true; // 여기까지 오지 못하면(파일이 섞였거나 오류) 틀이 스크립트 없는 화면으로 되돌린다
