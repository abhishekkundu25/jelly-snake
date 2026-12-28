// A round played by a player of code in the real page, on a clock of its own, as sheets of pictures:
// node scripts/film.mjs <name> [from s] [to s] [every ms] [query] [wide|phone] [skill] [browser]
import { mkdirSync } from "node:fs";
import { rolldown } from "rolldown";
import * as browsers from "./silent.mjs";

const [name = "round", from = "0", to = "20", every = "1000", query = "seed=7", shape = "wide", skill = "normal", kind = "chromium"] = process.argv.slice(2);
const PICTURE = 1000 / 60, COLUMNS = shape === "wide" ? 4 : 8, ROWS = shape === "wide" ? 4 : 2;
mkdirSync(".shots", { recursive: true });
const bundle = await rolldown({ input: "tests/players.ts", platform: "browser", logLevel: "silent" });
const { output: [{ code }] } = await bundle.generate({ format: "iife", name: "players" });
const browser = await browsers[kind].launch();
const context = await browser.newContext(shape === "wide" ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await context.addInitScript(() => {
  let now = 0, next = [];
  performance.now = () => now;
  window.requestAnimationFrame = (call) => next.push(call);
  window.advance = (by) => {
    now += by;
    const calls = next;
    next = [];
    for (const call of calls) call(now);
  };
  window.send = (type, init) => {
    const event = type.startsWith("key") ? new KeyboardEvent(type, init) : new PointerEvent(type, { bubbles: true, isPrimary: true, pointerType: "mouse", ...init });
    Object.defineProperty(event, "timeStamp", { value: now });
    dispatchEvent(event);
  };
});
const page = await context.newPage();
page.on("pageerror", (error) => console.log(String(error)));
await page.goto(`http://localhost:5213/?${query}`);
// The way into the game runs on the same clock.
await page.waitForFunction(() => (window.advance(1000 / 60), window.jellysnake && !document.getElementById("wake")), null, { polling: 5 });
await page.addScriptTag({ content: code });
await page.evaluate(([skill]) => {
  const { jellysnake: game, players } = window, aim = players.person(players.SKILLS[skill], 7);
  let px = innerWidth / 2, py = innerHeight / 2, time = 0;
  window.tick = (by) => {
    const at = aim(game, (time += by / 1000));
    if (at && game.truth.phase === "running") {
      for (let i = 0; i < 6; i++) {
        const o = game.picture.toTable(px, py), r = game.picture.toTable(px + 1, py), d = game.picture.toTable(px, py + 1);
        const a = r.x - o.x, b = d.x - o.x, c = r.z - o.z, e = d.z - o.z, whole = a * e - b * c, x = at.x - o.x, z = at.z - o.z;
        px += (x * e - z * b) / whole, py += (z * a - x * c) / whole;
      }
      window.send("pointermove", { clientX: px, clientY: py });
    }
    window.advance(by);
  };
  for (let i = 0; i < 30; i++) window.advance(1000 / 60);
  window.send("keydown", { code: "Space" });
}, [skill]);
const shots = [];
let time = 0, story = [];
await page.evaluate(() => (window.story = []));
while (time < to * 1000) {
  const goal = time < from * 1000 ? from * 1000 : time + Number(every);
  const steps = Math.max(1, Math.round((goal - time) / PICTURE)), step = Number(every) < PICTURE ? Number(every) : PICTURE;
  const state = await page.evaluate(([steps, step]) => {
    for (let i = 0; i < steps; i++) window.tick(step);
    const { truth } = window.jellysnake;
    return `${truth.phase} ${truth.score} ${truth.press.depth.toFixed(2)}`;
  }, [steps, step]);
  time += steps * step;
  shots.push([`${(time / 1000).toFixed(2)} s ${state}`, (await page.screenshot({ type: "jpeg", quality: 85 })).toString("base64")]);
  if (state.startsWith("over") && (story.push(1), story.length * every > 2500)) break;
}
const sheet = await browser.newPage({ viewport: { width: 2000, height: 1320 } });
for (let first = 0, number = 0; first < shots.length; first += COLUMNS * ROWS, number++) {
  await sheet.setContent(`<body style="margin:0;background:#000;color:#fff;font:14px system-ui;display:grid;grid-template-columns:repeat(${COLUMNS},1fr);gap:4px">${shots.slice(first, first + COLUMNS * ROWS).map(([text, data]) => `<div>${text}<br><img style="width:100%" src="data:image/jpeg;base64,${data}"></div>`).join("")}`);
  await sheet.screenshot({ path: `.shots/film-${name}-${number}.jpg`, type: "jpeg", quality: 88 });
}
console.log(name, shots.length, "pictures", shots.at(-1)[0]);
await browser.close();
