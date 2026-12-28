// What a typical minute of the real page costs, in turns. Both builds play the very same pictures at the rhythm of a screen.
// node scripts/perf-minute.mjs <old> <new> [rounds=5] [slow=1] [only=young,end] [size=phone|desk]
import { execFileSync, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { rolldown } from "rolldown";
import { chromium } from "./silent.mjs";
import { middle, option, serve } from "./perf-serve.mjs";

const [old, now] = process.argv.slice(2), rounds = Number(option("rounds", 5)), slow = Number(option("slow", 1));
const shape = option("size", "phone") === "desk" ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
// Seconds of each in one minute, what the page is asked for, and how many of them are measured from when on.
const SCENES = {
  waiting: { share: 5, query: "", from: 0.5, long: 5 },
  young: { share: 15, query: "", from: 1, long: 8 },
  middle: { share: 20, query: "&length=18", from: 1, long: 8 },
  long: { share: 12, query: "&length=45", from: 1, long: 6 },
  end: { share: 8, query: "&length=30", from: 0, long: 8 },
};
const only = option("only")?.split(",") ?? Object.keys(SCENES);
const { output: [{ code }] } = await (await rolldown({ input: "tests/players.ts", platform: "browser", logLevel: "silent" })).generate({ format: "iife", name: "players" });

/** A clock that goes on by just a 60th of a second with each picture of the screen, and a stopwatch for the graphics chip. */
function instruments() {
  const clock = performance.now.bind(performance), ask = window.requestAnimationFrame.bind(window);
  let time = 1e5, seed = 1, gl, timer, isAsked = false, waiting = [];
  Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  Object.assign(window, { drawn: 0, graphics: 0, script: 0, longest: 0, late: 0, pending: [], dear: 0 });
  const context = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...all) {
    const made = context.call(this, type, ...all);
    if (type === "webgl2" && this.id === "scene") gl = made, timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
    return made;
  };
  let drew = false, last = 0;
  for (const name of ["drawElements", "drawArrays", "drawArraysInstanced"]) {
    const draw = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function (...all) { drew = true, draw.apply(this, all); };
  }
  window.begun = () => (time = 1e6, seed = 1, performance.now = () => time);
  window.requestAnimationFrame = (call) => {
    waiting.push(call);
    if (!isAsked) isAsked = true, ask(tick);
  };
  function tick(at) {
    const calls = waiting, query = gl && timer && gl.createQuery(), from = clock();
    isAsked = false, waiting = [], drew = false, time += 1000 / 60;
    if (at - last > 25) window.late++;
    last = at;
    if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    try {
      window.play?.(time);
      for (const call of calls) call(performance.now() === time ? time : at);
    } finally {
      const took = clock() - from;
      window.script += took, window.longest = Math.max(window.longest, took);
      if (query) gl.endQuery(timer.TIME_ELAPSED_EXT);
    }
    if (drew && query) window.drawn++, window.pending.push(query);
    else if (query) gl.deleteQuery(query);
    while (window.pending.length && gl.getQueryParameter(window.pending[0], gl.QUERY_RESULT_AVAILABLE)) {
      const done = window.pending.shift(), took = gl.getQueryParameter(done, gl.QUERY_RESULT) / 1e6;
      window.graphics += took, window.dear = Math.max(window.dear, took);
      gl.deleteQuery(done);
    }
  }
}

const server = await serve(Number(option("port", 5234))), browser = await chromium.launch(), root = await browser.newBrowserCDPSession();
execFileSync("clang", ["-O2", "-w", "scripts/perf-energy.c", "-o", ".builds/perf/energy", "-framework", "CoreFoundation", "-lIOReport"]);
const meter = spawn(".builds/perf/energy"), lines = createInterface({ input: meter.stdout })[Symbol.asyncIterator]();
/** Millijoule of the graphics chip since the start, for the whole machine. */
const energy = async () => (meter.stdin.write("\n"), Number((await lines.next()).value));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function scene(build, name) {
  const { query, from, long } = SCENES[name], context = await browser.newContext({ ...shape, serviceWorkers: "block" }), page = await context.newPage(), cdp = await context.newCDPSession(page);
  page.on("pageerror", (error) => (console.error(build, name, error.message), (process.exitCode = 1)));
  await page.addInitScript(instruments);
  if (slow > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
  await cdp.send("Performance.enable");
  await page.goto(`${server.url}${build}/game/?seed=5${query}`);
  await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"));
  await page.addScriptTag({ content: code });
  await page.evaluate((name) => {
    const { jellysnake: game, players } = window, aim = players.person(players.SKILLS.careful, 5);
    window.begun();
    const start = performance.now(), send = (type, init) => {
      const event = type === "keydown" ? new KeyboardEvent(type, init) : new PointerEvent(type, { bubbles: true, isPrimary: true, pointerType: "mouse", ...init });
      Object.defineProperty(event, "timeStamp", { value: performance.now() });
      window.dispatchEvent(event);
    };
    if (name === "waiting") return void (window.isOn = true);
    let begun = 0;
    window.play = (now) => {
      if (!begun && now > start + 100) begun = now, send("keydown", { code: "Space" });
      if (name === "end" ? game.truth.phase === "bitten" : game.truth.phase === "running") window.isOn = true;
      if (name === "end" || game.truth.phase !== "running") return;
      const at = aim(game, (now - begun) / 1000);
      if (!at) return;
      const o = game.picture.toTable(0, 0), r = game.picture.toTable(1, 1);
      send("pointermove", { clientX: (at.x - o.x) / (r.x - o.x), clientY: (at.z - o.z) / (r.z - o.z) });
    };
  }, name);
  await page.waitForFunction(() => window.isOn, null, { polling: 10 });
  await wait(from * 1000);
  const read = async () => {
    const { processInfo } = await root.send("SystemInfo.getProcessInfo"), { metrics } = await cdp.send("Performance.getMetrics");
    return { energy: await energy(), ...(await page.evaluate(() => ({ drawn, graphics, script, late }))), page: metrics.find(({ name }) => name === "TaskDuration").value * 1000, processor: processInfo.reduce((sum, { cpuTime }) => sum + cpuTime * 1000, 0), at: performance.now() };
  };
  const before = await read();
  await page.evaluate(() => (window.longest = window.dear = 0));
  await wait(long * 1000);
  const after = await read(), span = (after.at - before.at) / 1000, rest = await page.evaluate(() => ({ longest, dear, phase: jellysnake.truth.phase, length: jellysnake.truth.length }));
  await context.close();
  if (name !== "end" && name !== "waiting" && rest.phase !== "running") console.log("  the round was over too soon:", build, name);
  return { ...Object.fromEntries(["drawn", "energy", "graphics", "script", "page", "processor", "late"].map((key) => [key, (after[key] - before[key]) / span])), longest: rest.longest, dearest: rest.dear };
}

try {
  const from = await energy();
  await wait(4000);
  const idle = ((await energy()) - from) / 4;
  const all = {}, total = { [old]: {}, [now]: {} };
  for (let round = 0; round < rounds; round++) for (const name of only) for (const build of round % 2 ? [now, old] : [old, now]) ((all[name] ??= {})[build] ??= []).push(await scene(build, name));
  console.log(`${shape.viewport.width} x ${shape.viewport.height} at ${shape.deviceScaleFactor}, processor ${slow} times slower, middle of ${rounds}; millijoule of the graphics chip in a second (${idle.toFixed(0)} with nothing drawn, taken off), milliseconds in a second, late pictures in a second, and the longest script and picture`);
  for (const name of only) for (const build of [old, now]) {
    const row = Object.fromEntries(Object.keys(all[name][build][0]).map((key) => [key, middle(all[name][build].map((one) => one[key])) - (key === "energy" ? idle : 0)]));
    for (const key of ["drawn", "energy", "graphics", "script", "page", "processor"]) total[build][key] = (total[build][key] ?? 0) + row[key] * SCENES[name].share;
    console.log(name.padEnd(8), build.padEnd(8), Object.entries(row).map(([key, value]) => `${key} ${value.toFixed(1).padStart(6)}`).join("  "));
  }
  if (only.length === 5) for (const key of Object.keys(total[old])) console.log("minute", key.padEnd(10), total[old][key].toFixed(0).padStart(7), "->", total[now][key].toFixed(0).padStart(7), `(${(100 * (total[now][key] / total[old][key] - 1)).toFixed(0)} %)`);
} finally {
  await browser.close();
  server.close(), meter.kill();
}
