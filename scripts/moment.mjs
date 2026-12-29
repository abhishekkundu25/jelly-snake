// One moment of a round in the real page, at every 33 ms (or every so many 60ths of a second), as a sheet and as a film:
// node scripts/moment.mjs <folder with a build> <out> [--event gulp] [--nth 1] [--from -0.3] [--to 0.9] [--around 7] [--query seed=7] [--size 1440x900] [--ratio 1] [--columns 6] [--every 2]
// `--around` is how many widths beside the head are seen, 0 for all of the field. `--event at` counts from the start, `--nth` in seconds.
// `--event feast` is a big fruit eaten, `--event treat` one that drops, and `--event treat5` one that is eaten when it still gives 5.
// `--late 0.6` lets the player see a treat only once so much of it has melted, and with 1 never.
// `--still 1` leaves the player out, and `--keys "3:ArrowUp 20:KeyA"` steers by keys at these pictures.
import { execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { rolldown } from "rolldown";
import { chromium } from "./silent.mjs";

const [site, out, ...rest] = process.argv.slice(2), option = (name, fallback) => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : fallback);
const kind = option("event", "gulp"), nth = Number(option("nth", 1)), from = Number(option("from", -0.3)), to = Number(option("to", 0.9)), around = Number(option("around", 7));
const query = option("query", "seed=7"), [width, height] = option("size", "1440x900").split("x").map(Number), ratio = Number(option("ratio", 1)), columns = Number(option("columns", 6)), wide = Number(option("wide", 330)), still = Number(option("still", 0)), every = Number(option("every", 2)), late = Number(option("late", 0)), keys = option("keys", "").split(" ").filter(Boolean).map((one) => one.split(":"));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/json" };
const server = createServer(({ url }, answer) => {
  const path = join(site, url.split("?")[0].replace(/\/$/, "/index.html"));
  if (!existsSync(path) || !statSync(path).isFile()) return answer.writeHead(404).end();
  answer.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
  createReadStream(path).pipe(answer);
});
await new Promise((done) => server.listen(Number(option("port", 5217)), "127.0.0.1", done));
const { port } = server.address();
const { output: [{ code }] } = await (await rolldown({ input: option("players", "tests/players.ts"), platform: "browser", logLevel: "silent" })).generate({ format: "iife", name: "players" });
const browser = await chromium.launch();

/** The page on a clock of its own, with a player of code that sees what one sees. */
async function open() {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio, hasTouch: width < 600 });
  page.on("pageerror", (error) => console.log(String(error)));
  await page.addInitScript(() => {
    let now = 0, next = [], seed = 1;
    Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    performance.now = () => now;
    window.requestAnimationFrame = (call) => next.push(call);
    window.advance = (by) => {
      const calls = next;
      now += by, next = [];
      for (const call of calls) call(now);
    };
    // However long the page took to load, every round begins at the same time.
    window.begin = () => (now = 1e5, window.advance(0));
    window.send = (type, init) => {
      const event = type.startsWith("key") ? new KeyboardEvent(type, init) : new PointerEvent(type, { bubbles: true, isPrimary: true, pointerType: "mouse", ...init });
      Object.defineProperty(event, "timeStamp", { value: now });
      (type === "pointerdown" ? document.getElementById("scene") : window).dispatchEvent(event);
    };
  });
  await page.goto(`http://127.0.0.1:${port}/?${query}`);
  await page.waitForFunction(() => (window.advance(1000 / 60), window.jellysnake && !document.getElementById("wake")), null, { polling: 5 });
  await page.addScriptTag({ content: code });
  await page.evaluate(({ skill, still, late }) => {
    const { jellysnake: game, players } = window, aim = players.person(players.SKILLS[skill], 7), { body } = game, step = body.step.bind(body);
    let px = innerWidth / 2, py = innerHeight / 2, time = 0;
    window.told = [];
    body.step = (dt, truth, lumps, events) => {
      for (const event of events) window.told.push([event.kind, time, event.fruit?.big ?? false, event.fruit?.rare ?? false, event.kind === "gulp" ? (event.fruit.treat?.worth ?? 0) : 0]);
      step(dt, truth, lumps, events);
    };
    window.tick = (by) => {
      time += by / 1000;
      const { truth } = game, seen = truth.treat && truth.treat.treat.left > 1 - late ? { truth: { ...truth, treat: null } } : game, at = truth.phase === "running" && !still ? aim(seen, time) : null;
      if (at) {
        const o = game.picture.toTable(0, 0), r = game.picture.toTable(1, 1);
        px = (at.x - o.x) / (r.x - o.x), py = (at.z - o.z) / (r.z - o.z);
        window.send("pointermove", { clientX: px, clientY: py });
      }
      window.advance(by);
      return game.truth.phase;
    };
    window.where = () => {
      const { head } = game.truth, o = game.picture.toTable(0, 0), r = game.picture.toTable(1, 1);
      return { x: (head.x - o.x) / (r.x - o.x), y: (head.z - o.z) / (r.z - o.z), size: 1 / (r.x - o.x), press: game.truth.press.depth, score: game.truth.score };
    };
    window.begin();
    for (let i = 0; i < 30; i++) window.advance(1000 / 60);
    window.send("keydown", { code: "Space" });
  }, { skill: option("skill", "normal"), still, late });
  return page;
}
const STEP = 1000 / 60;
let page = await open(), at = nth;
if (kind !== "at") {
  const found = await page.evaluate(([kind, nth, STEP]) => {
    const { jellysnake: { picture } } = window, { draw } = picture, isWanted = ([one, , big, rare, worth]) => (kind === "feast" ? one === "gulp" && big && !worth : kind.startsWith("treat") && kind !== "treat" ? worth === Number(kind.slice(5)) : kind === "rare" ? one === "gulp" && rare : one === kind);
    picture.draw = () => {};
    for (let i = 0; i < 60 * 240 && window.told.filter(isWanted).length < nth && window.tick(STEP) !== "over"; i++);
    picture.draw = draw;
    return [window.told.filter(isWanted)[nth - 1]?.[1], window.told];
  }, [kind, nth, STEP]);
  if (rest.includes("--list")) console.log(found[1].map(([one, time, big, rare, worth]) => `${time.toFixed(2)} ${one}${worth ? ` TREAT ${worth}` : ""}${big ? " BIG" : ""}${rare ? " RARE" : ""}`).join("\n"));
  at = found[0];
  if (at === undefined) { console.log(`no ${kind} ${nth}`); process.exit(1); }
  await page.close();
  page = await open();
}
rmSync(out, { recursive: true, force: true }), mkdirSync(out, { recursive: true });
const start = Math.max(0, Math.round((at + from) * 60)), pictures = Math.round(((to - from) * 60) / every);
await page.evaluate(([steps, STEP]) => { for (let i = 0; i < steps; i++) window.tick(STEP); }, [start, STEP]);
let clip, camera;
for (let i = 0; i < pictures; i++) {
  for (const [when, code] of keys) if (Number(when) === i) await page.evaluate((code) => (window.send("keydown", { code }), setTimeout(() => window.send("keyup", { code }))), code);
  const { x, y, size, press } = await page.evaluate(([STEP, every]) => { for (let k = 0; k < every; k++) window.tick(STEP); return window.where(); }, [STEP, every]);
  if (around) {
    const w = Math.min(width, 2 * around * size), h = Math.min(height, w * 0.75);
    // The camera goes along, or stays where the moment is: what moves is then seen moving.
    camera ??= { x, y };
    if (!rest.includes("--stay")) camera = { x, y };
    clip = { x: Math.max(0, Math.min(width - w, camera.x - w / 2)), y: Math.max(0, Math.min(height - h, camera.y - h / 2)), width: w, height: h };
  }
  await page.screenshot({ path: `${out}/${String(i).padStart(3, "0")}.png`, clip });
  if (press > 0.05 && rest.includes("--press")) console.log(i, press.toFixed(2));
}
await browser.close();
server.close();
const ffmpeg = (...all) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(60 / every), "-i", `${out}/%03d.png`, ...all]);
ffmpeg("-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-pix_fmt", "yuv420p", "-crf", "16", `${out}.mp4`);
ffmpeg("-vf", `scale=${wide}:-1,tile=${columns}x${Math.ceil(pictures / columns)}:padding=3`, "-frames:v", "1", "-q:v", "3", `${out}.jpg`);
console.log(`${out}.jpg`, `${kind} at ${at.toFixed(2)} s`);
