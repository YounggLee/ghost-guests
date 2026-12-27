import { byFit, fit, won } from "./calc.js";

const $ = (id) => document.getElementById(id);
const { venues } = JSON.parse($("data").textContent);
const [LOW, HIGH] = [Number($("range").min), Number($("range").max)];
let picked;

const mostNamed = (list) => list.reduce((a, b) => (b.ai.named > a.ai.named ? b : a));

function drawSeats(guests, empty) {
  const side = 12, pitch = 13, aisle = 34;
  const paths = ["", ""];
  for (let i = 0; i < guests + empty; i++) {
    const row = Math.floor(i / (side * 2)), col = i % (side * 2);
    const x = col * pitch + (col >= side ? aisle : 0) + 2, y = row * pitch + 2;
    paths[i < guests ? 0 : 1] += `M${x} ${y}h9v6h-9zM${x} ${y + 8}h9v1.5h-9z`;
  }
  const rows = Math.ceil((guests + empty) / (side * 2));
  $("seats").setAttribute("viewBox", `0 0 ${side * 2 * pitch + aisle} ${rows * pitch + 2}`);
  $("aisle").setAttribute("x", side * pitch + 6);
  $("aisle").setAttribute("height", rows * pitch + 2);
  $("filled").setAttribute("d", paths[0]);
  $("empty").setAttribute("d", paths[1]);
}

const headline = {
  fits: (v) => ["빈 의자 값 없음", `문서에 적힌 보증 인원은 가장 많아도 ${v.to}명이라 하객 수를 넘지 않습니다.`],
  depends: (v, f) => [`빈 의자 0~${f.empty}개`, `보증 인원이 조건에 따라 ${v.from}명에서 ${v.to}명까지입니다. 하객보다 많은 조건으로 계약하면 빈 의자 값이 생깁니다.`],
  pays: (v, f) => [`최소 ${won(f.cost)}`, `빈 의자 ${f.empty}개 값입니다. 보증 인원 ${f.guarantee}명, 1인 식대 ${f.meal.toLocaleString("ko-KR")}원${f.room ? ` (${f.room})` : ""} 기준입니다.`],
  unknown: (v, f) => [`빈 의자 최소 ${f.empty}개`, `보증 인원이 ${v.from}명부터입니다.`],
};
const lower = (_, n) => `하객이 ${n}명 정도인데요, 보증 인원을 ${n}명으로 낮출 수 있나요? 안 되면 가장 적게는 몇 명까지 가능한가요?`;
const ask = {
  fits: (_, n) => `하객이 ${n}명 정도인데요, 저희가 원하는 날짜에는 보증 인원이 몇 명인가요?`,
  depends: (_, n) => `하객이 ${n}명 정도인데요, 보증 인원 ${n}명 이하로 예약할 수 있는 홀이나 시간대가 있나요?`,
  pays: lower,
  unknown: lower,
};
const short = { fits: () => "빈 의자 값 없음", depends: (f) => `빈 의자 0~${f.empty}개`, pays: (f) => `최소 ${won(f.cost)}`, unknown: (f) => `빈 의자 최소 ${f.empty}개` };

function render() {
  const n = Number($("range").value);
  const list = venues.filter((v) => v.region === $("region").value);
  if (!list.includes(picked)) picked = mostNamed(list);
  const f = fit(picked, n);
  const [amount, why] = headline[f.kind](picked, f);

  drawSeats(n, f.empty);
  $("seats").setAttribute("aria-label", `하객 ${n}명, ${f.kind === "depends" ? "조건에 따라 빈 의자 최대" : "빈 의자"} ${f.empty}개`);
  $("empty").setAttribute("class", f.kind);
  $("venue").textContent = picked.name;
  $("named").textContent = `아래 질문에 AI 서비스 6곳이 한 답변 ${picked.ai.answers}개 중 ${picked.ai.named}개에 이 홀이 나왔습니다.`;
  $("question").href = `https://www.genrank.com/ko-kr/q/${picked.ai.slug}`;
  $("question").textContent = `AI에게 한 질문: “${picked.ai.question}” (GenRank.com)`;
  $("amount").textContent = amount;
  $("amount").className = f.kind;
  $("why").textContent = `${why} ${f.total ? `온 하객의 식대까지 합하면 최소 ${won(f.total)}입니다.` : "식대는 문서에서 확인하지 못했습니다."}`;
  $("post").href = picked.post;
  $("post").textContent = `출처: 한국소비자원 참가격, 홀이 공개한 문서 (${picked.disclosed} 공개)`;
  $("ask").textContent = ask[f.kind](picked, n);
  $("copied").textContent = "";

  $("count").textContent = `공식 문서를 확인한 ${list.length}곳 중 ${list.filter((v) => v.from > n).length}곳은 하객이 ${n}명이면 문서에 적힌 모든 조건에서 빈 의자 값이 생깁니다.`;
  $("list").replaceChildren(...byFit(list, n).map(({ v, f }) => {
    const li = document.createElement("li"), b = document.createElement("button"), a = document.createElement("span"), s = document.createElement("strong"), t = document.createElement("small");
    a.textContent = v.name;
    t.textContent = f.total ? `식대 합계 최소 ${won(f.total)}` : "식대 확인 필요";
    a.append(t);
    s.textContent = short[f.kind](f);
    s.className = f.kind;
    b.type = "button";
    b.setAttribute("aria-pressed", v === picked);
    b.append(a, s);
    b.onclick = () => { picked = v; render(); $("hall").scrollIntoView({ block: "start" }); $("venue").focus({ preventScroll: true }); };
    li.append(b);
    return li;
  }));
}

$("range").oninput = () => { $("guests").value = $("range").value; render(); };
$("guests").oninput = () => {
  const n = Number($("guests").value);
  if (Number.isInteger(n) && n >= LOW && n <= HIGH) { $("range").value = n; render(); }
};
$("guests").onchange = () => {
  const typed = $("guests").value;
  const n = typed === "" ? 100 : Math.min(HIGH, Math.max(LOW, Math.round(Number(typed))));
  $("guests").value = $("range").value = n;
  render();
};
$("region").onchange = render;
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("ask").textContent);
    $("copied").textContent = "복사했습니다.";
  } catch {
    $("copied").textContent = "복사하지 못했습니다. 문장을 길게 눌러 복사해 주세요.";
  }
};
render();
