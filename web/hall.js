// 예식장 그림. 뒤에서 내려다본 홀에 앞줄부터 하객이 앉고, 남는 뒷자리에는 유령 하객이 앉아 뒤를 돌아본다.
// 그림 파일 없이 canvas로 그린다. 거리 단위는 미터이고, 카메라는 가운데 통로 뒤쪽 위에 있다.

const TAU = Math.PI * 2, PITCH = 0.64, AISLE = 1.15, NEAR = 9;
const ease = (t) => 1 - (1 - t) ** 3;
const clamp = (x) => Math.min(1, Math.max(0, x));
// 늘 같은 그림이 나오게 씨앗이 있는 난수를 쓴다
const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function sheet(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  paint(c.getContext("2d"), c.width, c.height);
  return c;
}
function shade(g, box, stops, radial) {
  const fill = radial ? g.createRadialGradient(...box) : g.createLinearGradient(...box);
  stops.forEach(([at, color]) => fill.addColorStop(at, color));
  return fill;
}
const glow = (color) => sheet(128, 128, (g) => {
  g.fillStyle = shade(g, [64, 64, 0, 64, 64, 64], [[0, color + "ff"], [0.18, color + "8c"], [0.5, color + "24"], [1, color + "00"]], true);
  g.fillRect(0, 0, 128, 128);
});

// ---- 의자와 하객: 1미터를 160칸으로 미리 그려 두고 줄여 쓴다 ----
const U = 160, SW = 0.8, SH = 1.62;
const figure = (paint) => sheet(SW * U, SH * U, (g, w, h) => {
  g.translate(w / 2, h);
  g.scale(U, -U);
  g.lineCap = g.lineJoin = "round";
  paint(g);
});
function seat(g, top, side) {
  // 뒤에서 내려다보면 등받이 살 사이로 방석이 보인다
  g.fillStyle = side;
  g.beginPath(); g.moveTo(-0.21, 0.42); g.lineTo(0.21, 0.42); g.lineTo(0.21, 0.47); g.lineTo(-0.21, 0.47); g.fill();
  g.fillStyle = top;
  g.beginPath(); g.moveTo(-0.215, 0.465); g.lineTo(0.215, 0.465); g.quadraticCurveTo(0.21, 0.63, 0.175, 0.645); g.lineTo(-0.175, 0.645); g.quadraticCurveTo(-0.21, 0.63, -0.215, 0.465); g.fill();
}
function frame(g, [dark, mid, light]) {
  const bar = (x0, y0, x1, y1, w) => {
    for (const [color, width, off] of [[dark, w, 0], [mid, w * 0.72, 0.002], [light, w * 0.26, 0.006]]) {
      g.strokeStyle = color; g.lineWidth = width;
      g.beginPath(); g.moveTo(x0 - off, y0 + off); g.lineTo(x1 - off, y1 + off); g.stroke();
    }
  };
  bar(-0.165, 0.12, -0.165, 0.42, 0.022); bar(0.165, 0.12, 0.165, 0.42, 0.022);
  bar(-0.165, 0.27, 0.165, 0.27, 0.014);
  for (const x of [-0.12, -0.06, 0, 0.06, 0.12]) bar(x, 0.53, x, 0.84, 0.017);
  bar(-0.2, 0.53, 0.2, 0.53, 0.022); bar(-0.2, 0.2, 0.2, 0.2, 0.016);
  bar(-0.215, 0.02, -0.2, 0.93, 0.034); bar(0.215, 0.02, 0.2, 0.93, 0.034);
  bar(-0.2, 0.84, 0.2, 0.84, 0.022); bar(-0.205, 0.93, 0.205, 0.93, 0.036);
}
const GOLD = ["#8a5a2b", "#dba55c", "#fff0cf"], DIM = ["#4d3b2c", "#8d6d49", "#c9a878"];
const EMPTY = figure((g) => { seat(g, "#b9503f", "#7f3026"); frame(g, GOLD); });
const MAYBE = figure((g) => { g.globalAlpha = 0.62; seat(g, "#cfd6e2", "#8f9bb0"); frame(g, ["#66748c", "#a9b6ca", "#ffffff"]); });

function person(g, { body, light, hair, shine, style, collar }) {
  seat(g, "#3a2f33", "#2a2226");
  g.fillStyle = shade(g, [0, 0.45, 0, 1.08], [[0, body], [0.7, body], [1, light]]);
  g.beginPath(); // 등과 어깨
  g.moveTo(-0.185, 0.46); g.bezierCurveTo(-0.215, 0.62, -0.265, 0.86, -0.235, 0.96);
  g.bezierCurveTo(-0.215, 1.045, -0.12, 1.06, -0.06, 1.085); g.lineTo(0.06, 1.085);
  g.bezierCurveTo(0.12, 1.06, 0.215, 1.045, 0.235, 0.96); g.bezierCurveTo(0.265, 0.86, 0.215, 0.62, 0.185, 0.46); g.fill();
  g.strokeStyle = "#0002"; g.lineWidth = 0.012; // 옷의 가운데 솔기와 팔
  g.beginPath(); g.moveTo(0, 0.5); g.lineTo(0, 1.04); g.moveTo(-0.165, 0.5); g.quadraticCurveTo(-0.195, 0.75, -0.175, 0.9); g.moveTo(0.165, 0.5); g.quadraticCurveTo(0.195, 0.75, 0.175, 0.9); g.stroke();
  g.fillStyle = "#e3b795"; g.fillRect(-0.045, 1.05, 0.09, 0.09); // 목
  if (collar) { g.strokeStyle = collar; g.lineWidth = 0.028; g.beginPath(); g.moveTo(-0.062, 1.083); g.quadraticCurveTo(0, 1.062, 0.062, 1.083); g.stroke(); }
  g.fillStyle = "#dba884"; // 귀
  if (style === "short") for (const x of [-0.118, 0.118]) { g.beginPath(); g.ellipse(x, 1.215, 0.022, 0.034, 0, 0, TAU); g.fill(); }
  g.fillStyle = shade(g, [0, 1.05, 0, 1.38], [[0, hair], [0.6, hair], [1, shine]]);
  g.beginPath(); g.ellipse(0, 1.235, 0.12, 0.135, 0, 0, TAU); g.fill();
  if (style === "bob") { g.beginPath(); g.moveTo(-0.122, 1.25); g.bezierCurveTo(-0.15, 1.12, -0.13, 1.07, -0.09, 1.06); g.lineTo(0.09, 1.06); g.bezierCurveTo(0.13, 1.07, 0.15, 1.12, 0.122, 1.25); g.fill(); }
  if (style === "long") { g.beginPath(); g.moveTo(-0.12, 1.26); g.bezierCurveTo(-0.16, 1.05, -0.14, 0.92, -0.1, 0.86); g.quadraticCurveTo(0, 0.82, 0.1, 0.86); g.bezierCurveTo(0.14, 0.92, 0.16, 1.05, 0.12, 1.26); g.fill(); }
  if (style === "bun") {
    g.beginPath(); g.ellipse(0, 1.2, 0.062, 0.055, 0, 0, TAU); g.fillStyle = shine; g.fill();
    g.beginPath(); g.ellipse(0, 1.193, 0.056, 0.049, 0, 0, TAU); g.fillStyle = hair; g.fill();
    g.fillStyle = "#f3dfb6"; g.beginPath(); g.arc(0.05, 1.235, 0.014, 0, TAU); g.fill();
  }
  if (style === "pony") { g.beginPath(); g.moveTo(-0.03, 1.27); g.bezierCurveTo(-0.075, 1.12, -0.05, 0.98, 0.01, 0.92); g.bezierCurveTo(0.055, 1, 0.07, 1.14, 0.03, 1.27); g.fill(); g.fillStyle = "#d98f8f"; g.fillRect(-0.03, 1.235, 0.06, 0.022); }
  // 앞쪽 무대의 불빛이 머리와 어깨 가장자리에 닿는다
  g.strokeStyle = "#ffe3b866"; g.lineWidth = 0.014;
  g.beginPath(); g.ellipse(0, 1.235, 0.115, 0.13, 0, 0.5, Math.PI - 0.5); g.stroke();
  g.beginPath(); g.moveTo(-0.225, 0.98); g.bezierCurveTo(-0.205, 1.04, -0.13, 1.052, -0.075, 1.07); g.moveTo(0.225, 0.98); g.bezierCurveTo(0.205, 1.04, 0.13, 1.052, 0.075, 1.07); g.stroke();
  frame(g, DIM);
}
const K = "#1b191d", B = "#33241d";
const GUESTS = [
  { body: "#2b3b58", light: "#4a6186", hair: K, shine: "#494650", style: "short", collar: "#f4f1ea" },
  { body: "#c98d93", light: "#eab9b8", hair: B, shine: "#6d4c3b", style: "long" },
  { body: "#3b3e48", light: "#626775", hair: K, shine: "#4a4852", style: "short", collar: "#e8eef6" },
  { body: "#8ea38d", light: "#bccdb6", hair: K, shine: "#4e4a50", style: "bun" },
  { body: "#e2d3bd", light: "#fff3df", hair: B, shine: "#745141", style: "bob" },
  { body: "#5b6f8f", light: "#8aa0c2", hair: "#77757a", shine: "#c4c2c6", style: "short", collar: "#f4f1ea" },
  { body: "#8f87ae", light: "#bdb5d6", hair: K, shine: "#4e4a50", style: "pony" },
  { body: "#54463f", light: "#82716a", hair: B, shine: "#5b4336", style: "short", collar: "#f4f1ea" },
  { body: "#7f9fb8", light: "#b4cee0", hair: B, shine: "#6d4c3b", style: "bob" },
  { body: "#b9606a", light: "#dd9294", hair: K, shine: "#4e4a50", style: "bun" },
].map((look) => figure((g) => person(g, look)));

// 유령 하객: 표정과 차림이 다르고, 숟가락과 포크를 든 이도 있다
function ghost(g, { eyes = 0, mouth, extra }) {
  const body = () => {
    g.beginPath(); g.moveTo(-0.235, 0.6);
    g.bezierCurveTo(-0.25, 0.9, -0.255, 1.02, -0.225, 1.17); g.bezierCurveTo(-0.185, 1.5, 0.185, 1.5, 0.225, 1.17); g.bezierCurveTo(0.255, 1.02, 0.25, 0.9, 0.235, 0.6);
    g.quadraticCurveTo(0.195, 0.52, 0.155, 0.6); g.quadraticCurveTo(0.115, 0.68, 0.078, 0.59); g.quadraticCurveTo(0.04, 0.5, 0, 0.59); g.quadraticCurveTo(-0.04, 0.68, -0.078, 0.59); g.quadraticCurveTo(-0.115, 0.5, -0.155, 0.6); g.quadraticCurveTo(-0.195, 0.68, -0.235, 0.6);
  };
  g.save(); g.shadowColor = "#a9d4ff"; g.shadowBlur = 20;
  g.fillStyle = shade(g, [0, 0.5, 0, 1.42], [[0, "#b9d8ff59"], [0.35, "#dcebffc7"], [0.7, "#f6faffF2"], [1, "#ffffff"]]); body(); g.fill(); g.restore();
  g.save(); body(); g.clip(); // 한쪽에 지는 푸른 그늘
  g.fillStyle = shade(g, [-0.24, 0, 0.26, 0], [[0, "#7fa9e000"], [0.6, "#7fa9e000"], [1, "#7fa9e073"]]); g.fillRect(-0.3, 0.45, 0.6, 1.1); g.restore();
  for (const d of [-1, 1]) {
    g.fillStyle = "#ffa9a199"; g.beginPath(); g.ellipse(d * 0.135 + eyes, 1.085, 0.036, 0.022, 0, 0, TAU); g.fill();
    g.fillStyle = "#1c2438"; g.beginPath(); g.ellipse(d * 0.075 + eyes, 1.165, 0.031, 0.045, 0, 0, TAU); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(d * 0.075 + eyes + 0.01, 1.185, 0.011, 0, TAU); g.fill();
  }
  g.strokeStyle = g.fillStyle = "#1c2438"; g.lineWidth = 0.015; g.beginPath();
  if (mouth === "o") { g.ellipse(eyes, 1.07, 0.022, 0.03, 0, 0, TAU); g.fill(); }
  else if (mouth === "open") { g.moveTo(eyes - 0.045, 1.1); g.quadraticCurveTo(eyes, 1.09, eyes + 0.045, 1.1); g.quadraticCurveTo(eyes, 1.0, eyes - 0.045, 1.1); g.fill(); }
  else { g.moveTo(eyes - 0.036, 1.09); g.quadraticCurveTo(eyes, 1.055, eyes + 0.036, 1.09); g.stroke(); }
  if (extra === "tie") { g.fillStyle = "#b23a2c"; g.beginPath(); g.moveTo(0, 0.955); g.lineTo(-0.075, 0.995); g.lineTo(-0.075, 0.915); g.lineTo(0.075, 0.995); g.lineTo(0.075, 0.915); g.fill(); g.beginPath(); g.arc(0, 0.955, 0.018, 0, TAU); g.fill(); }
  if (extra === "flower") { g.fillStyle = "#f2a5a5"; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.beginPath(); g.arc(0.135 + Math.cos(a) * 0.032, 1.33 + Math.sin(a) * 0.032, 0.026, 0, TAU); g.fill(); } g.fillStyle = "#ffe08a"; g.beginPath(); g.arc(0.135, 1.33, 0.02, 0, TAU); g.fill(); }
  if (extra === "pearls") { g.fillStyle = "#e9c98d"; for (let i = 0; i < 9; i++) { const a = Math.PI * (1.12 + (i / 8) * 0.76); g.beginPath(); g.arc(Math.cos(a) * 0.17, 1.03 + Math.sin(a) * 0.1, 0.014, 0, TAU); g.fill(); } }
  if (extra === "cutlery") for (const d of [-1, 1]) { // 밥을 기다리는 포크와 숟가락
    g.fillStyle = "#f4f9ff"; g.beginPath(); g.ellipse(d * 0.235, 0.93, 0.045, 0.036, 0, 0, TAU); g.fill();
    g.strokeStyle = "#e9c587"; g.lineWidth = 0.02; g.beginPath(); g.moveTo(d * 0.25, 0.87); g.lineTo(d * 0.27, 1.1); g.stroke();
    g.fillStyle = "#e9c587"; g.beginPath();
    if (d > 0) { g.ellipse(0.276, 1.155, 0.033, 0.05, 0, 0, TAU); g.fill(); }
    else { g.lineWidth = 0.012; for (const k of [-0.025, 0, 0.025]) { g.moveTo(-0.274 + k, 1.1); g.lineTo(-0.278 + k, 1.19); } g.moveTo(-0.299, 1.105); g.lineTo(-0.249, 1.105); g.stroke(); }
  }
}
const GHOSTS = [
  { mouth: "open", extra: "cutlery" }, { eyes: 0.03, extra: "tie" }, { mouth: "o" }, { eyes: -0.03, extra: "flower" }, { mouth: "open", extra: "pearls" },
  { extra: "cutlery" }, { eyes: -0.035, mouth: "open" }, { mouth: "o", extra: "tie" }, { eyes: 0.03, mouth: "open", extra: "flower" },
].map((look) => figure((g) => ghost(g, look)));

// ---- 꽃, 지폐, 꽃잎 ----
function blossoms(g, spots, rnd, size) {
  const leaf = ["#5f7a5c", "#7d9671", "#465e49"], bloom = [["#fffaf2", "#e9d8cc"], ["#f8dcd6", "#dca9a4"], ["#fff1e2", "#e8c6a9"], ["#f2c4bf", "#cb8a88"]];
  spots.forEach(([x, y]) => { g.fillStyle = leaf[(rnd() * 3) | 0]; g.beginPath(); g.ellipse(x + (rnd() - 0.5) * size * 2, y + (rnd() - 0.5) * size * 2, size * 1.1, size * 0.42, rnd() * TAU, 0, TAU); g.fill(); });
  spots.forEach(([x, y]) => {
    const [light, dark] = bloom[(rnd() * 4) | 0], r = size * (0.55 + rnd() * 0.6);
    g.fillStyle = dark; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = light;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + r; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45 - r * 0.1, r * 0.5, 0, TAU); g.fill(); }
    g.fillStyle = dark + "99"; g.beginPath(); g.arc(x, y - r * 0.1, r * 0.2, 0, TAU); g.fill();
  });
}
const STAND = sheet(120, 260, (g) => {
  const rnd = dice(77), ball = [];
  g.strokeStyle = "#caa568"; g.lineWidth = 4; g.lineCap = "round";
  g.beginPath(); g.moveTo(60, 252); g.lineTo(60, 90); g.moveTo(40, 254); g.lineTo(80, 254); g.stroke();
  g.strokeStyle = "#fff0cf"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(59, 250); g.lineTo(59, 92); g.stroke();
  for (let i = 0; i < 46; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()); ball.push([60 + Math.cos(a) * d * 42, 62 + Math.sin(a) * d * 36]); }
  blossoms(g, ball.sort((a, b) => b[1] - a[1]), rnd, 12);
});
const BILL = sheet(150, 68, (g, w, h) => {
  g.fillStyle = shade(g, [0, 0, w, h], [[0, "#ffe9a8"], [0.5, "#f7cf72"], [1, "#eab653"]]); g.fillRect(0, 0, w, h);
  g.strokeStyle = "#a8701f"; g.lineWidth = 2; g.strokeRect(6, 6, w - 12, h - 12);
  g.lineWidth = 0.8; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(w * 0.3, h / 2, 6 + i * 3.4, 4 + i * 2.4, 0, 0, TAU); g.stroke(); }
  g.fillStyle = "#fff6d8"; g.beginPath(); g.ellipse(w * 0.7, h / 2, 19, 21, 0, 0, TAU); g.fill(); g.lineWidth = 1.6; g.stroke();
  g.fillStyle = "#a8701f"; g.font = "700 24px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("₩", w * 0.7, h / 2 + 1);
});
const WARM = glow("#ffd9a0"), COLD = glow("#8fc4ff");

export function openHall(canvas, button) {
  const ctx = canvas.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  let W = 0, H = 0, dpr = 1, goal = { guests: 0, empty: 0, kind: "pays", sure: 0 }, cam, back, seats = [], lamps = [], still, bits = [], last = 0, frameId = 0, seen = true, held = false, opened = false;

  const at = (x, y, z) => [W / 2 + (cam.f * x) / z, cam.hy + (cam.f * (cam.h - y)) / z];
  const quad = (g, points, fill) => { g.fillStyle = fill; g.beginPath(); points.forEach((p) => g.lineTo(...at(...p))); g.fill(); };

  function lay() {
    const total = goal.guests + goal.empty, narrow = W / H < 1.2 || W < 500;
    const side = total <= 80 ? 5 : total <= 150 ? 6 : total <= 240 ? (narrow ? 7 : 8) : total <= 330 ? 9 : total <= 450 ? 11 : 13;
    const rows = Math.max(6, Math.ceil(total / (side * 2))), half = AISLE + side * PITCH + 0.25, unit = W / 2 / half;
    const same = cam && cam.side === side && cam.rows === rows && cam.W === W && cam.H === H;
    if (!same) {
      const hy = H * 0.34;
      cam = { side, rows, W, H, half, hy, f: unit * NEAR, h: (H * 0.985 - hy) / unit, end: NEAR + rows + 3.2, wall: half + 1.1 };
      cam.top = cam.h + (hy * 1.02 * cam.end) / cam.f;
      back = sheet(W * dpr, H * dpr, (g) => { g.scale(dpr, dpr); paintRoom(g); });
    }
    const old = seats;
    seats = Array.from({ length: total }, (_, i) => {
      // 앞줄부터, 한 줄 안에서는 통로 쪽부터 앉는다
      const row = Math.floor(i / (side * 2)), k = i % (side * 2), s = k % 2 ? 1 : -1;
      const x = s * (AISLE + (Math.floor(k / 2) + 0.5) * PITCH), z = NEAR + cam.rows - 1 - row;
      // maybe: 조건에 따라 생길 수도 있는 자리. 그 앞의 sure개는 어느 조건이든 생기는 유령 하객이다
      return { x, z, row, maybe: goal.kind === "depends" && i >= goal.guests + goal.sure, look: (i * 7 + ((i * i) % 11)) % GUESTS.length, ghost: (i * 5 + ((i * i) % 7)) % GHOSTS.length, p: (i * 2.4) % TAU, on: old[i]?.on ?? 0, to: old[i]?.to, wait: old[i]?.wait ?? 0, haunt: old[i]?.haunt ?? 0 };
    });
  }

  function paintRoom(g) {
    const { wall, end, top } = cam, rnd = dice(2027), near = NEAR * 0.62, mid = W / 2;
    const s = cam.f / end, floorY = at(0, 0, end)[1], topY = at(0, top, end)[1];
    g.fillStyle = "#141a28"; g.fillRect(0, 0, W, H);
    // 천장, 바닥, 옆벽, 앞벽
    quad(g, [[-wall, top, near], [wall, top, near], [wall, top, end], [-wall, top, end]], shade(g, [0, 0, 0, topY + 1], [[0, "#10151f"], [1, "#2b3347"]]));
    quad(g, [[-wall, 0, near], [wall, 0, near], [wall, 0, end], [-wall, 0, end]], shade(g, [0, floorY, 0, H], [[0, "#6b5a55"], [0.25, "#3d3a48"], [1, "#1d2130"]]));
    for (const d of [-1, 1]) {
      const [x0] = at(d * wall, 0, end), edge = d < 0 ? 0 : W;
      quad(g, [[d * wall, 0, near], [d * wall, top, near], [d * wall, top, end], [d * wall, 0, end]], shade(g, [edge, 0, x0, 0], [[0, "#1a2233"], [1, "#4a4a5c"]]));
    }
    const [wx] = at(-wall, 0, end), ww = wall * 2 * s;
    g.fillStyle = shade(g, [mid, floorY - s * 2.6, 0, mid, floorY - s * 2.6, ww * 0.62], [[0, "#fff0d6"], [0.3, "#e8bf97"], [0.65, "#8f7478"], [1, "#4b4a5e"]], true);
    g.fillRect(wx, topY, ww, floorY - topY);
    // 앞벽의 커튼 주름
    for (let i = 0; i < 44; i++) { g.fillStyle = i % 2 ? "#ffffff12" : "#2a203014"; g.fillRect(wx + (ww * i) / 44, topY, ww / 88 + rnd() * (ww / 60), floorY - topY); }
    // 옆벽의 아치와 벽등
    for (let z = end - 1.4; z > near + 1; z -= 2.5) for (const d of [-1, 1]) {
      const arch = [], hi = top * 0.6, r = 0.85;
      for (let i = 0; i <= 20; i++) { const a = Math.PI * (i / 20); arch.push([d * wall, hi + Math.sin(a) * r * 1.5, z + Math.cos(a) * r]); }
      const [ax, ay] = at(d * wall, hi, z), [, by] = at(d * wall, 0, z);
      quad(g, [[d * wall, 0.5, z + r], ...arch, [d * wall, 0.5, z - r]], shade(g, [0, ay - 40, 0, by], [[0, "#0f1524"], [0.55, "#28324a"], [1, "#8b6a58"]]));
      g.strokeStyle = "#e3bd8359"; g.lineWidth = Math.max(0.8, (cam.f / z) * 0.05); g.stroke();
      const [lx, ly] = at(d * wall, hi * 0.72, z - 1.25), lr = (cam.f / z) * 1.5;
      g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.75; g.drawImage(WARM, lx - lr, ly - lr * 1.3, lr * 2, lr * 2.6); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      g.fillStyle = "#fff3da"; g.beginPath(); g.ellipse(lx, ly, lr * 0.05, lr * 0.13, 0, 0, TAU); g.fill();
    }
    // 하객석 바닥에 비치는 무대 빛
    g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.5; g.drawImage(WARM, mid - W * 0.55, floorY - H * 0.24, W * 1.1, H * 0.62); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    // 버진로드와 흩어진 꽃잎
    quad(g, [[-0.72, 0, near], [0.72, 0, near], [0.72, 0, end], [-0.72, 0, end]], shade(g, [0, floorY, 0, H], [[0, "#fffaf0"], [0.45, "#ddd3cf"], [1, "#a7a3b0"]]));
    for (const x of [-0.72, 0.72]) quad(g, [[x - 0.03, 0, near], [x + 0.03, 0, near], [x + 0.03, 0, end], [x - 0.03, 0, end]], "#d9b06f");
    for (let i = 0; i < 150; i++) {
      const z = near + 1 + rnd() * (end - near - 2), q = cam.f / z, [x, y] = at((rnd() < 0.5 ? -1 : 1) * (0.34 + rnd() ** 0.6 * 0.4), 0, z);
      g.fillStyle = ["#f2b9b4", "#fbe3de", "#e39a98"][i % 3]; g.beginPath(); g.ellipse(x, y, q * 0.045, q * 0.022, rnd() * TAU, 0, TAU); g.fill();
    }
    // 무대, 꽃 아치, 신랑 신부. 멀어도 보이게 실제보다 크게 그린다
    const m = Math.max(s * 1.9, H * 0.052);
    for (const [w, y, h, c] of [[3.1, 0, 0.16, "#cdb9ab"], [2.6, 0.16, 0.16, "#eadccf"]]) { g.fillStyle = c; g.fillRect(mid - w * m, floorY + m * (0.12 - y - h), w * 2 * m, h * m); }
    const base = floorY - m * 0.2, ring = [];
    g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.7; g.drawImage(WARM, mid - m * 4.2, base - m * 5.2, m * 8.4, m * 7.4); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    // 아치 안쪽: 어두운 장미색 커튼에 꼬마전구를 늘어뜨려 신부의 흰 드레스가 도드라지게 한다
    g.beginPath(); g.moveTo(mid - 1.45 * m, base + m * 0.06); g.lineTo(mid - 1.45 * m, base - 1.7 * m); g.arc(mid, base - 1.7 * m, 1.45 * m, Math.PI, 0); g.lineTo(mid + 1.45 * m, base + m * 0.06);
    g.fillStyle = shade(g, [0, base - m * 3.1, 0, base], [[0, "#5b4256"], [0.6, "#8d6068"], [1, "#c08a78"]]); g.fill();
    for (let i = -8; i <= 8; i++) for (let j = 0; j < 22; j++) {
      const dx = i * 0.165, y = 3.05 - j * 0.14;
      if (y > 1.7 + Math.sqrt(Math.max(0, 1.96 - dx * dx))) continue;
      g.fillStyle = rnd() < 0.35 ? "#fff6df" : "#ffd9a088"; g.beginPath(); g.arc(mid + dx * m, base - (y + rnd() * 0.05) * m, Math.max(0.4, m * 0.017), 0, TAU); g.fill();
    }
    for (let i = 0; i < 190; i++) {
      const t = rnd(), thick = (rnd() - 0.5) * (0.42 + 0.3 * Math.abs(t - 0.5)), a = Math.PI * (t * 1.0), leg = rnd() < 0.42;
      ring.push(leg ? [mid + (rnd() < 0.5 ? -1 : 1) * (1.45 + thick) * m, base - rnd() * 1.75 * m] : [mid + Math.cos(a) * (1.45 + thick) * m, base - (1.7 + Math.sin(a) * (1.35 + thick)) * m]);
    }
    blossoms(g, ring, rnd, m * 0.135);
    for (const d of [-1, 1]) { const heap = []; for (let i = 0; i < 40; i++) heap.push([mid + d * (1.5 + rnd() * 1.3) * m, base + m * (0.1 - rnd() ** 2 * 0.75)]); blossoms(g, heap, rnd, m * 0.13); }
    couple(g, mid, base + m * 0.06, m);
    // 샹들리에
    lamps = [];
    for (const [x, z, y] of [[0, end - 3, 0.44], [-0.5, end - 5.2, 0.34], [0.5, end - 5.2, 0.34], [-0.62, NEAR + 1.2, 0.2], [0.62, NEAR + 1.2, 0.2]]) chandelier(g, W / 2 + (cam.f * x * cam.half) / z * 0.86, cam.hy * y * 1.5, Math.max(H * 0.045, (cam.f / z) * 1.15), rnd);
    // 아래쪽 어둠
    g.fillStyle = shade(g, [0, H * 0.7, 0, H], [[0, "#0c101a00"], [1, "#0c101a80"]]); g.fillRect(0, H * 0.7, W, H * 0.3);
  }

  function couple(g, x, y, m) {
    g.save(); g.translate(x, y); g.scale(m, -m);
    // 신랑
    g.fillStyle = "#1a2030"; g.beginPath(); g.moveTo(0.14, 0); g.lineTo(0.17, 0.85); g.bezierCurveTo(0.08, 1.2, 0.1, 1.42, 0.24, 1.47); g.lineTo(0.42, 1.47); g.bezierCurveTo(0.56, 1.42, 0.58, 1.2, 0.5, 0.85); g.lineTo(0.52, 0); g.lineTo(0.35, 0); g.lineTo(0.33, 0.7); g.lineTo(0.31, 0); g.fill();
    g.fillStyle = "#e7bd9c"; g.fillRect(0.29, 1.44, 0.08, 0.1);
    g.fillStyle = "#1f1a1c"; g.beginPath(); g.ellipse(0.33, 1.63, 0.105, 0.125, 0, 0, TAU); g.fill();
    // 신부: 드레스 자락과 면사포
    g.fillStyle = shade(g, [-0.9, 0, 0.1, 0], [[0, "#e8dcd6"], [0.5, "#ffffff"], [1, "#eadfda"]]);
    g.beginPath(); g.moveTo(-0.95, -0.1); g.bezierCurveTo(-0.6, 0.12, -0.45, 0.6, -0.36, 0.95); g.bezierCurveTo(-0.42, 1.2, -0.4, 1.32, -0.34, 1.36); g.lineTo(-0.12, 1.36); g.bezierCurveTo(-0.06, 1.32, -0.05, 1.2, -0.1, 0.95); g.bezierCurveTo(-0.02, 0.6, 0.06, 0.12, 0.2, -0.1); g.quadraticCurveTo(-0.35, -0.26, -0.95, -0.1); g.fill();
    g.strokeStyle = "#cdbdb8"; g.lineWidth = 0.018;
    for (const [a, b] of [[-0.3, -0.7], [-0.25, -0.42], [-0.21, -0.16], [-0.16, 0.05]]) { g.beginPath(); g.moveTo(a, 0.92); g.quadraticCurveTo(a, 0.4, b, -0.08); g.stroke(); }
    g.fillStyle = "#efc9ab"; g.fillRect(-0.27, 1.34, 0.08, 0.16); g.fillRect(-0.36, 1.34, 0.26, 0.05);
    g.fillStyle = "#3a261e"; g.beginPath(); g.ellipse(-0.23, 1.57, 0.1, 0.115, 0, 0, TAU); g.arc(-0.23, 1.53, 0.065, 0, TAU); g.fill();
    g.fillStyle = "#ffffff8c"; g.beginPath(); g.moveTo(-0.3, 1.62); g.bezierCurveTo(-0.5, 1.2, -0.62, 0.6, -0.72, 0.06); g.quadraticCurveTo(-0.3, -0.06, 0.02, 0.1); g.bezierCurveTo(-0.02, 0.7, -0.08, 1.2, -0.16, 1.62); g.quadraticCurveTo(-0.23, 1.69, -0.3, 1.62); g.fill();
    g.restore();
  }

  function chandelier(g, x, y, r, rnd) {
    g.strokeStyle = "#caa56a"; g.lineWidth = Math.max(0.8, r * 0.03); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke();
    g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.55; g.drawImage(WARM, x - r * 2.6, y - r * 2, r * 5.2, r * 5.2); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    const tiers = [[0.42, 0], [0.75, 0.3], [1, 0.62]];
    tiers.forEach(([w, down], i) => {
      const cy = y + r * down, rx = r * w, ry = rx * 0.2, [nw, nd] = tiers[i + 1] ?? [0.16, 1.45];
      for (let k = 0; k < 26; k++) { // 크리스털 줄
        const a = (k / 26) * TAU, x0 = x + Math.cos(a) * rx, y0 = cy + Math.sin(a) * ry, x1 = x + Math.cos(a) * r * nw, y1 = y + r * nd;
        for (let j = 0; j < 9; j++) {
          const t = j / 8, sag = Math.sin(t * Math.PI) * r * 0.1;
          g.fillStyle = rnd() < 0.3 ? "#ffffff" : rnd() < 0.5 ? "#ffe2b0cc" : "#c9d6ea99";
          g.beginPath(); g.arc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag, Math.max(0.45, r * 0.022), 0, TAU); g.fill();
        }
      }
      g.strokeStyle = "#e9c587"; g.lineWidth = Math.max(0.8, r * 0.035); g.beginPath(); g.ellipse(x, cy, rx, ry, 0, 0, TAU); g.stroke();
      for (let k = 0; k < 8 + i * 4; k++) {
        const a = (k / (8 + i * 4)) * TAU, bx = x + Math.cos(a) * rx, by = cy + Math.sin(a) * ry - r * 0.09;
        g.fillStyle = "#fffaf0"; g.beginPath(); g.ellipse(bx, by, r * 0.028, r * 0.075, 0, 0, TAU); g.fill();
      }
    });
    lamps.push({ x, y: y + r * 0.45, r: r * 2.1, p: rnd() * TAU });
  }

  function stamp(g, img, x, y, z, alpha = 1) {
    const q = cam.f / z, [px, py] = at(x, y, z);
    g.globalAlpha = alpha; g.drawImage(img, px - (q * SW) / 2, py - q * SH, q * SW, q * SH); g.globalAlpha = 1;
  }

  // 배경과 하객석. 앉고 일어나는 중이 아니면 한 장으로 굳혀 다시 쓴다
  function paintSeats(g) {
    g.drawImage(back, 0, 0, W, H);
    const perRow = cam.side * 2;
    for (let row = 0; row < cam.rows; row++) {
      const z = NEAR + cam.rows - 1 - row, q = cam.f / z, line = seats.slice(row * perRow, (row + 1) * perRow);
      for (const one of line) { // 바닥 그림자, 유령 하객 자리에는 푸른 빛
        const [x, y] = at(one.x, 0, z);
        g.fillStyle = "#070a1259"; g.beginPath(); g.ellipse(x, y - q * 0.03, q * 0.29, q * 0.11, 0, 0, TAU); g.fill();
        if (one.to === 0 && !one.maybe) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.34 * (1 - one.on); g.drawImage(COLD, x - q * 0.7, y - q * 1.3, q * 1.4, q * 1.5); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
      }
      for (const one of line) {
        const t = ease(one.on);
        if (t < 1) stamp(g, one.maybe ? MAYBE : EMPTY, one.x, 0, z);
        if (t > 0) stamp(g, GUESTS[one.look], one.x, (1 - t) * 0.35, z, t);
      }
      if (row % 2 === 0) for (const d of [-1, 1]) { // 통로 꽃
        const [x, y] = at(d * 0.84, 0, z - 0.5), k = q * 0.98;
        g.drawImage(STAND, x - (k * 60) / 125, y - (k * 254) / 200, (k * 120) / 125, (k * 260) / 200);
      }
    }
    // 앞쪽에서 번지는 빛과 가장자리 어둠
    const [, fy] = at(0, 1, cam.end);
    g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.13; g.drawImage(WARM, W / 2 - W * 0.5, fy - H * 0.36, W, H * 0.72); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    g.fillStyle = shade(g, [W / 2, H * 0.55, Math.min(W, H) * 0.45, W / 2, H * 0.55, Math.hypot(W, H) * 0.6], [[0, "#0a0e1800"], [1, "#0a0e1899"]], true); g.fillRect(0, 0, W, H);
  }

  // 유령은 빈자리에서 떠올라 저마다 둥실거린다. 조건에 따라 생기는 유령은 더 흐리다
  function drawGhosts() {
    const time = last / 1000;
    for (const one of seats) {
      if (!one.haunt) continue;
      const t = ease(one.haunt), q = cam.f / one.z, [x, y] = at(one.x, 0.1 - (1 - t) * 0.5 + Math.sin(time * 1.7 + one.p) * 0.045, one.z);
      ctx.save();
      ctx.translate(x, y); ctx.rotate(Math.sin(time * 1.1 + one.p * 2) * 0.05); ctx.globalAlpha = t * (one.maybe ? 0.5 : 0.94);
      ctx.drawImage(GHOSTS[one.ghost], (-q * SW) / 2, -q * SH, q * SW, q * SH);
      ctx.restore();
    }
  }

  // ---- 날아가는 밥값, 떨어지는 꽃잎 ----
  function throwBill(from, age = 0) {
    const r = Math.random;
    bits.push({ x: from.x, y: 0.75, z: from.z - 0.2, vx: (r() - 0.5) * 0.7, vy: 1.15 + r() * 0.8, sway: 0.25 + r() * 0.4, p: r() * TAU, spin: (r() - 0.5) * 1.5, tilt: r() * TAU, age, life: 3.4 + r() * 1.8, size: 0.6 + r() * 0.14 });
  }
  function drawBill(b) {
    const t = b.age / b.life, z = b.z - t * 1.1, q = cam.f / z, w = q * b.size, h = w * 0.453;
    const [x, y] = at(b.x + b.vx * b.age + Math.sin(b.age * 1.9 + b.p) * b.sway, b.y + b.vy * b.age, z);
    const turn = Math.cos(b.age * 2.3 + b.p), flat = 0.32 + 0.68 * Math.abs(turn), n = 10;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.sin(b.age * 1.3 + b.tilt) * 0.5 + b.spin * t); ctx.scale(1, flat);
    ctx.globalAlpha = clamp(t * 9) * clamp((1 - t) * 3.2);
    const wave = (u) => Math.sin(u * 4.4 + b.age * 5 + b.p) * h * 0.2;
    for (let i = 0; i < n; i++) { // 세로로 나누고 조각마다 기울여 물결처럼 휘게 한다
      const u = i / n, piece = w / n, bend = wave(u), slope = (wave(u + 1 / n) - bend) / piece;
      ctx.save();
      ctx.transform(1, slope, 0, 1, (u - 0.5) * w, bend - h / 2);
      ctx.drawImage(BILL, u * 150, 0, 150 / n, 68, 0, 0, piece + 0.4, h);
      const dark = slope * 0.4 + (turn < 0 ? 0.08 : 0);
      if (dark > 0.02) { ctx.fillStyle = "rgba(90,45,10," + Math.min(0.3, dark).toFixed(3) + ")"; ctx.fillRect(0, 0, piece + 0.4, h); }
      ctx.restore();
    }
    ctx.restore();
  }
  function drawPetal(b) {
    const t = b.age / b.life, x = b.x * W + Math.sin(b.age * 1.4 + b.p) * W * 0.03, y = H * (0.05 + t * 0.9), r = H * b.size;
    ctx.globalAlpha = clamp(t * 6) * clamp((1 - t) * 4) * 0.9; ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.3 + 0.5 * Math.abs(Math.cos(b.age * 2 + b.p))), b.p + b.age, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }

  const paying = () => goal.kind === "pays"; // 식대를 모르면 지폐도 날리지 않는다
  function step(dt) {
    let moving = false;
    seats.forEach((one, i) => {
      const to = i < goal.guests ? 1 : 0;
      // 유령은 정말 남는 자리에만 나온다. 하객이 올 자리면 바로 사라진다
      one.haunt = clamp(one.haunt + (to ? -dt / 0.2 : one.on ? 0 : dt / 0.5));
      if (one.on === to) return;
      moving = true;
      if ((one.wait -= dt) > 0) return;
      const from = one.on;
      one.on = to ? Math.min(1, from + dt / 0.5) : Math.max(0, from - dt / 0.3);
      if (!to && from === 1 && paying() && bits.length < 30) throwBill(one); // 자리가 비는 순간 한 장이 날아간다
    });
    const free = seats.length - goal.guests;
    if (paying() && free > 0 && bits.length < Math.min(16, 3 + free / 8) && Math.random() < dt * (1 + free / 30)) throwBill(seats[goal.guests + Math.floor(Math.random() * free)]);
    if (goal.kind === "fits" && bits.length < 26 && Math.random() < dt * 5) petal();
    bits.forEach((b) => { b.age += dt; });
    bits = bits.filter((b) => b.age < b.life);
    return moving;
  }
  const petal = (age = 0) => bits.push({ petal: true, x: Math.random(), p: Math.random() * TAU, age, life: 6 + Math.random() * 3, size: 0.007 + Math.random() * 0.007, color: ["#fbe3de", "#f2b9b4", "#fff6ee"][(Math.random() * 3) | 0] });

  function paint(moving) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (moving) { still = null; paintSeats(ctx); }
    else {
      still ??= sheet(W * dpr, H * dpr, (g) => { g.scale(dpr, dpr); paintSeats(g); });
      ctx.drawImage(still, 0, 0, W, H);
    }
    ctx.globalCompositeOperation = "lighter"; // 샹들리에가 은은하게 흔들린다
    for (const l of lamps) { ctx.globalAlpha = 0.2 + 0.09 * Math.sin(last / 900 + l.p) + 0.04 * Math.sin(last / 230 + l.p * 3); ctx.drawImage(WARM, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    drawGhosts();
    for (const b of bits) b.petal ? drawPetal(b) : drawBill(b);
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    paint(step(dt));
    frameId = requestAnimationFrame(loop);
  }
  const quiet = () => calm.matches || held;
  function run() {
    cancelAnimationFrame(frameId);
    if (!W || !seats.length) return;
    if (!quiet()) { if (seen) frameId = requestAnimationFrame(loop); return; }
    // 움직임을 끄면 다 앉은 한 장면을 보여 준다
    seats.forEach((one, i) => { one.on = i < goal.guests ? 1 : 0; one.haunt = 1 - one.on; });
    still = null;
    if (!held || !bits.length) {
      bits = [];
      const free = seats.length - goal.guests;
      if (paying()) for (let i = 0; i < Math.min(9, free); i++) throwBill(seats[goal.guests + Math.floor(((i + 0.5) * free) / Math.min(9, free))], 0.5 + ((i * 0.37) % 1) * 2);
    }
    paint(false);
  }
  function size() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || (box.width === W && box.height === H)) return;
    W = box.width; H = box.height; dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr; // 크기가 바뀌면 그림이 지워진다
    if (seats.length || goal.guests) { lay(); still = null; run(); }
  }
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? run() : cancelAnimationFrame(frameId); }).observe(canvas);
  calm.addEventListener("change", run);
  if (button) button.onclick = () => {
    held = !held;
    button.setAttribute("aria-pressed", held);
    run();
  };

  return (guests, empty, kind, sure = 0) => {
    const changed = kind !== goal.kind;
    goal = { guests, empty, kind, sure };
    canvas.dataset.kind = kind;
    canvas.toggleAttribute("data-sure", kind === "depends" && sure > 0); // 또렷한 유령과 흐린 유령이 같이 있으면 범례도 둘 다 보인다
    if (changed) bits = [];
    if (!W) size();
    if (!W) return;
    lay();
    canvas.dataset.maybe = seats.filter((one) => one.maybe).length; // 흐리게 그린 자리 수. 화면 검증이 읽는다
    // 처음에는 앞줄부터 차례로 앉고, 그 뒤로는 새로 바뀐 자리만 조금씩 어긋나게 움직인다. 막대를 계속 밀어도 먼저 바뀐 자리는 기다린 시간을 잃지 않는다
    let k = 0;
    seats.forEach((one, i) => { const to = i < guests ? 1 : 0; if (one.to === to) return; one.to = to; one.wait = one.on === to ? 0 : opened ? Math.min(0.5, k++ * 0.012) : 0.25 + one.row * 0.09 + Math.random() * 0.12; });
    opened = true; still = null;
    run();
  };
}
