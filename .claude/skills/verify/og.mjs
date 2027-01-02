// 지역마다 공유 그림을 찍어 web/og/<지역>.jpg로 둔다. 지역이 늘었거나 web/_og.html을 고쳤을 때 다시 돌린다
// 저장소 맨 위에서: python3 build.py / && python3 -m http.server 8000 --bind 127.0.0.1  →  node .claude/skills/verify/og.mjs http://127.0.0.1:8000/ web/og
import fs from "node:fs";
import os from "node:os";
import { open, sleep } from "./cdp.mjs";
const [B, OUT] = process.argv.slice(2);
const p = await open({ profile: fs.mkdtempSync(os.tmpdir() + "/og-"), width: 1200, height: 630 });
await p.viewport(1200, 630);
await p.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); // 멈춘 그림으로 찍는다
await p.goto(B + "dist/index.html");
// 지역 이름과 파일 이름은 만들어진 첫 화면의 지역 단추에서 읽는다(build.py의 NAMES와 slug)
const regions = await p.ev('[...document.querySelectorAll(".regions a")].map((a) => ({ name: a.dataset.name, file: decodeURIComponent(a.pathname.split("/").pop()).replace(".html", ".jpg") }))');
fs.mkdirSync(OUT, { recursive: true });
for (const { name, file } of regions) {
  await p.goto(B + "web/_og.html?name=" + encodeURIComponent(name), { js: false });
  await p.ev("document.fonts.ready.then(() => true)");
  await sleep(600);
  const shot = await p.send("Page.captureScreenshot", { format: "jpeg", quality: 82 });
  fs.writeFileSync(OUT + "/" + file, Buffer.from(shot.data, "base64"));
  console.log(file);
}
await p.close();
