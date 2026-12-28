// 헤드리스 Chrome을 CDP로 몰아 화면을 실제로 누른다. 라이브러리 없이 Node 22+만 쓴다.
import { spawn } from "node:child_process";
import fs from "node:fs";
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEYS = { Backspace: 8, Tab: 9, Enter: 13, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, " ": 32 };

export async function open({ profile, width = 1440, height = 900 }) {
  // 포트는 Chrome이 고르게 하고(0) 프로필 폴더에 적힌 값을 읽는다. 정한 포트를 쓰면 먼저 떠 있던 다른 Chrome의 탭에 붙을 수 있다
  fs.rmSync(profile + "/DevToolsActivePort", { force: true });
  const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile, "--window-size=" + width + "," + height, "--hide-scrollbars", "--no-first-run", "about:blank"], { stdio: "ignore" });
  process.on("exit", () => chrome.kill()); // 중간에 죽어도 Chrome을 남기지 않는다
  let port, target;
  for (let i = 0; i < 80 && !port; i++) { await sleep(250); try { port = fs.readFileSync(profile + "/DevToolsActivePort", "utf8").split("\n")[0]; } catch {} }
  for (let i = 0; i < 80 && !target; i++) { await sleep(250); try { target = (await (await fetch("http://127.0.0.1:" + port + "/json/list")).json()).find((t) => t.type === "page"); } catch {} }
  if (!target) { chrome.kill(); throw new Error("chrome did not start"); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const wait = new Map(), handlers = [], errors = [];
  ws.onclose = () => { for (const w of wait.values()) w.reject(new Error("chrome closed")); wait.clear(); }; // 답을 끝없이 기다리지 않는다
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = wait.get(d.id); if (w) { wait.delete(d.id); d.error ? w.reject(new Error(d.error.message)) : w.resolve(d.result); } }
    else for (const h of [...handlers]) h(d);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { wait.set(++id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  const once = (method, ms = 20000) => new Promise((resolve) => { const h = (d) => { if (d.method === method) { handlers.splice(handlers.indexOf(h), 1); resolve(d.params); } }; handlers.push(h); setTimeout(() => resolve(null), ms); });
  handlers.push((d) => {
    if (d.method === "Runtime.exceptionThrown") errors.push("exception: " + String(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).split("\n")[0]);
    if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errors.push("console.error: " + d.params.args.map((a) => a.value ?? a.description).join(" "));
    if (d.method === "Log.entryAdded" && d.params.entry.level === "error") errors.push("log: " + d.params.entry.text + " " + (d.params.entry.url || ""));
  });
  for (const dom of ["Page", "Runtime", "Log", "Network"]) await send(dom + ".enable");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  const p = {
    errors, send, once, handlers,
    async ev(expression) {
      const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error("page: " + String(r.exceptionDetails.exception?.description || r.exceptionDetails.text).split("\n")[0]);
      return r.result.value;
    },
    async settle(js = true) { if (js) for (let i = 0; i < 30; i++) { try { if (await p.ev("window.ready === true")) break; } catch {} await sleep(200); } await sleep(350); },
    async goto(url, { js = true } = {}) { const loaded = once("Page.loadEventFired"); await send("Page.navigate", { url }); await loaded; await p.settle(js); },
    // 누르면 다른 화면으로 가는 동작
    async nav(action, { js = true } = {}) { const loaded = once("Page.loadEventFired"); await action(); await loaded; await p.settle(js); },
    async viewport(w, h, mobile = false) { await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile }); await send("Emulation.setTouchEmulationEnabled", { enabled: mobile }); },
    // 요소 한가운데를 실제 마우스로 누른다. hit이 false면 다른 것이 그 자리를 덮고 있다
    async click(sel, i = 0) {
      const r = await p.ev(`(() => { const e = document.querySelectorAll(${JSON.stringify(sel)})[${i}]; if (!e) return null; e.scrollIntoView({ block: "center", inline: "center" }); const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, top = document.elementFromPoint(x, y); return { x, y, w: Math.round(b.width), h: Math.round(b.height), hit: !!top && (e === top || e.contains(top) || top.contains(e)), over: top ? top.tagName + "." + top.className : null }; })()`);
      if (!r) throw new Error("no element: " + sel + "[" + i + "]");
      await send("Input.dispatchMouseEvent", { type: "mousePressed", x: r.x, y: r.y, button: "left", clickCount: 1 });
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: r.x, y: r.y, button: "left", clickCount: 1 });
      await sleep(180);
      return r;
    },
    async key(key, { text, modifiers = 0 } = {}) {
      const base = { key, code: key === " " ? "Space" : key, windowsVirtualKeyCode: KEYS[key], nativeVirtualKeyCode: KEYS[key], modifiers };
      await send("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", ...base, ...(text ? { text } : {}) });
      await send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
      await sleep(150);
    },
    async type(text) { await send("Input.insertText", { text }); await sleep(180); },
    async shot(file) { const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(file, Buffer.from(r.data, "base64")); },
    async close() { try { ws.close(); } catch {} chrome.kill(); },
  };
  return p;
}
