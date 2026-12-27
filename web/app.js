import { byFit, fit, won } from "./calc.js";
import { byTotal, guestsFrom, median, search } from "./lib.js";

const $ = (id) => document.getElementById(id);
const all = (css) => [...document.querySelectorAll(css)];
const { venues } = $("data") ? JSON.parse($("data").textContent) : { venues: [] };
const terms = $("terms") ? JSON.parse($("terms").textContent) : []; // 첫 화면의 중앙값을 세는 홀별 조건
const url = new URL(location.href);
const wide = matchMedia("(min-width: 1024px)");

let n = guestsFrom(url.searchParams.get("guests"));
let order = url.searchParams.get("sort") === "total" ? "total" : "fit";
let picked = venues.length ? venues.reduce((a, b) => (b.ai.named > a.ai.named ? b : a)) : null;
// 첫 화면의 이름 목록. 검색도, "몇 곳 중 몇 곳"도 여기서 센다
const halls = all("#all li").map((li) => ({ li, name: li.querySelector("a").firstChild.textContent, region: li.dataset.region, place: li.dataset.place, from: Number(li.dataset.from) }));
const regions = all(".regions a").map((a) => ({ li: a.parentNode, name: a.dataset.name, region: "", place: "" }));

const withGuests = (href) => {
  const to = new URL(href, location.href);
  to.searchParams.set("guests", n);
  return to.href;
};

// 그림은 따로 불러온다. 그림이 안 되는 기기에서도 계산과 검색은 되어야 한다
let seatGuests = () => {};
if ($("seats")) import("./hall.js").then(({ openHall }) => {
  seatGuests = openHall($("seats"), $("pause"));
  render();
}).catch(() => {
  seatGuests = () => {};
  $("seats").parentNode.hidden = true;
});

const headline = {
  fits: (v) => ["유령 하객 없음", `문서에 적힌 보증 인원은 가장 많아도 ${v.to}명이라 하객 수를 넘지 않습니다. 홀의 수용 인원은 확인하지 않았습니다.`],
  depends: (v, f) => [`유령 하객 0~${f.empty}명`, `보증 인원이 조건에 따라 ${v.from}명에서 ${v.to}명까지입니다. 보증 인원이 하객 수보다 많은 조건으로 계약하면 모자란 인원만큼 유령 하객 밥값을 내야 합니다.`],
  pays: (v, f) => [`최소 ${won(f.cost)}`, `보증 인원 ${f.guarantee}명에서 하객 ${n}명을 뺀 유령 하객 ${f.empty}명의 밥값입니다. 1인 식대는 ${f.meal.toLocaleString("ko-KR")}원${f.room ? ` (${f.room})` : ""}입니다.`],
  unknown: (v, f) => [`유령 하객 최소 ${f.empty}명`, `보증 인원이 ${v.from}명부터라 적어도 ${f.empty}명이 모자랍니다.`],
};
const lower = (_, n) => `하객이 ${n}명 정도인데요, 보증 인원을 ${n}명으로 낮출 수 있나요? 안 되면 가장 적게는 몇 명까지 가능한가요?`;
const ask = {
  fits: (_, n) => `하객이 ${n}명 정도인데요, 저희가 원하는 날짜에는 보증 인원이 몇 명인가요?`,
  depends: (_, n) => `하객이 ${n}명 정도인데요, 보증 인원 ${n}명 이하로 예약할 수 있는 홀이나 시간대가 있나요?`,
  pays: lower,
  unknown: lower,
};
const short = { fits: () => "유령 하객 없음", depends: (f) => `유령 하객 0~${f.empty}명`, pays: (f) => `최소 ${won(f.cost)}`, unknown: (f) => `유령 하객 최소 ${f.empty}명` };
const seats = { fits: () => "유령 하객 없음", depends: (f) => `유령 하객 0~${f.empty}명`, pays: (f) => `유령 하객 ${f.empty}명`, unknown: (f) => `유령 하객 최소 ${f.empty}명` };

// 첫 화면: 그림은 자료에서 가장 흔한 보증 인원으로 그리고, 금액은 유령 하객이 생기는 홀들의 중앙값을 적는다
function renderExample() {
  const guarantee = Number($("seats").closest("figure").dataset.guarantee), empty = Math.max(0, guarantee - n);
  seatGuests(n, empty, empty ? "pays" : "fits");
  $("seats").setAttribute("aria-label", `보증 인원 ${guarantee}명인 홀에 하객 ${n}명, 유령 하객 ${empty}명`);
  $("empty-n").textContent = empty;
  const costs = terms.map((v) => fit(v, n)).filter((f) => f.kind === "pays").map((f) => f.cost), middle = median(costs);
  $("loss-of").textContent = costs.length === 1 ? "유령 하객 밥값 (해당하는 홀 1곳)" : costs.length ? `식대를 확인한 ${costs.length}곳의 유령 하객 밥값 중앙값` : "유령 하객 밥값";
  $("loss").textContent = middle == null ? "해당 없음" : won(middle);
  $("loss").className = middle == null ? "fits" : "pays";
}

function renderHall() {
  const f = fit(picked, n);
  const [amount, why] = headline[f.kind](picked, f);
  seatGuests(n, f.empty, f.kind);
  $("seats").setAttribute("aria-label", `하객 ${n}명, ${f.kind === "depends" ? "조건에 따라 유령 하객 최대" : "유령 하객"} ${f.empty}명`);
  $("empties").textContent = seats[f.kind](f);
  if ($("venue")) $("venue").textContent = picked.name;
  $("amount").textContent = amount;
  $("amount").className = f.kind;
  $("why").textContent = `${why} ${f.total ? `온 하객까지 합한 식대는 문서의 모든 조건 가운데 최소 ${won(f.total)}입니다.` : "식대는 문서에서 확인하지 못했습니다."}`;
  $("post").href = picked.post;
  $("disclosed").textContent = picked.disclosed;
  $("answers").textContent = picked.ai.answers;
  $("named").textContent = picked.ai.named;
  $("question").href = `https://www.genrank.com/ko-kr/q/${picked.ai.slug}`;
  $("asked").textContent = picked.ai.question;
  $("ask").textContent = ask[f.kind](picked, n);
  $("copied").textContent = "";
  if ($("open")) $("open").href = withGuests(picked.href);
  // 예식장 화면의 조건 표: 조건마다 유령 하객 수를 적고, 금액 계산에 쓴 조건을 표시한다
  all("#offers tbody tr").forEach((row, i) => {
    const offer = picked.offers[i];
    row.lastElementChild.textContent = `${Math.max(0, offer.guarantee - n)}명`;
    row.classList.toggle("used", f.kind === "pays" && offer.room === f.room && offer.guarantee === f.guarantee && offer.meal === f.meal);
  });
}

function renderList() {
  for (const button of all("[data-sort]")) button.setAttribute("aria-pressed", button.dataset.sort === order);
  $("list").replaceChildren(...(order === "total" ? byTotal : byFit)(venues, n).map(({ v, f }) => {
    const li = document.createElement("li"), a = document.createElement("a"), name = document.createElement("span"), meta = document.createElement("small"), state = document.createElement("strong");
    name.textContent = v.name;
    const day = document.createElement("span");
    day.className = "keep";
    day.textContent = `${v.disclosed} 공개`;
    meta.append(f.total ? `식대 합계 최소 ${won(f.total)}, ` : "식대 확인 필요, ", day);
    name.append(meta);
    state.textContent = short[f.kind](f);
    state.className = f.kind;
    a.href = withGuests(v.href);
    if (v === picked) a.setAttribute("aria-current", "true");
    a.append(name, state);
    // 누르면 옆(좁은 화면에서는 위)의 그림과 결과가 이 홀로 바뀐다. 새 탭으로 열면 그 홀의 주소로 간다
    a.onclick = (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      picked = v;
      render();
      if (!wide.matches) $("hall").scrollIntoView({ block: "start" });
      $("venue").focus({ preventScroll: true });
    };
    li.append(a);
    return li;
  }));
}

function render() {
  for (const el of all(".n")) el.textContent = n;
  const lowest = venues.length ? venues.map((v) => v.from) : halls.map((h) => h.from);
  if ($("pay-n")) {
    const pays = lowest.filter((from) => from > n).length;
    $("pay-n").textContent = pays;
    $("count").hidden = !pays;
    $("count-none").hidden = pays > 0;
  }
  if (picked) renderHall();
  else if ($("seats")) renderExample();
  if ($("list")) renderList();
}

// 하객 수는 주소에 담겨 다른 화면으로 이어진다. 주소는 손을 뗀 뒤에 고친다(브라우저가 잦은 변경을 막는다)
let later;
function setGuests(value, typing) {
  n = value;
  if ($("range")) $("range").value = n;
  if ($("guests") && !typing) $("guests").value = n;
  url.searchParams.set("guests", n);
  clearTimeout(later);
  later = setTimeout(() => {
    history.replaceState(null, "", url);
    for (const a of document.links) if (a.origin === location.origin && !a.getAttribute("href").startsWith("#")) a.href = withGuests(a.href);
  }, 250);
  render();
}

if ($("range")) {
  $("range").oninput = () => setGuests(Number($("range").value));
  $("guests").oninput = () => {
    const typed = Number($("guests").value);
    if (Number.isInteger(typed) && typed >= 30 && typed <= 400) setGuests(typed, true);
  };
  $("guests").onchange = () => setGuests(guestsFrom($("guests").value));
  setGuests(n);
}

for (const button of all("[data-sort]")) {
  button.onclick = () => {
    order = button.dataset.sort;
    if (order === "total") url.searchParams.set("sort", "total");
    else url.searchParams.delete("sort");
    history.replaceState(null, "", url);
    render();
  };
}

if ($("copy")) {
  const say = (text) => { $("copied").textContent = text; };
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("ask").textContent);
      say("복사했습니다.");
    } catch {
      say("복사하지 못했습니다. 문장을 길게 눌러 복사해 주세요.");
    }
  };
  // 휴대폰에서는 공유 창을 열고, 없으면 주소를 복사한다
  if (navigator.share) $("share").textContent = "결과 공유";
  $("share").onclick = async () => {
    const link = withGuests(picked.href); // 지역 화면에서도 지금 보이는 홀의 주소를 보낸다
    try {
      if (navigator.share) await navigator.share({ title: `${picked.name} | 유령 하객`, url: link });
      else {
        await navigator.clipboard.writeText(link);
        say("주소를 복사했습니다.");
      }
    } catch (e) {
      if (e.name !== "AbortError") say(`복사하지 못했습니다. 이 주소를 보내 주세요: ${link}`);
    }
  };
}

if ($("q")) {
  const q = $("q");
  $("found").parentNode.onmousedown = (e) => e.preventDefault(); // 누르는 순간 초점이 빠져 상자가 닫히면 Safari에서 링크가 눌리지 않는다
  q.oninput = () => {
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
  $("go").onsubmit = (e) => {
    e.preventDefault();
    location.href = withGuests($("region").value);
  };
}
