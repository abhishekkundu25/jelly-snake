// What the moments of a treat cost in the real page at the rhythm of a screen, next to the feast, and which pictures come late.
// node scripts/perf-treat.mjs <build> [chromium|webkit] [slow=1] [rounds=6] [size=phone|desk] [world=lagoon]
// Rounds of a player of code, each on a clock of its own, so that every build and every turn plays the very same ones.
import { rolldown } from "rolldown";
import * as browsers from "./silent.mjs";
import { option, serve } from "./perf-serve.mjs";

const [build, kind = "chromium"] = process.argv.slice(2).filter((one) => !one.includes("=")), slow = Number(option("slow", 1)), rounds = Number(option("rounds", 6)), world = option("world", "orchard");
const shape = option("size", "desk") === "desk" ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true };
const { output: [{ code }] } = await (await rolldown({ input: "tests/players.ts", platform: "browser", logLevel: "silent" })).generate({ format: "iife", name: "players" });
const server = await serve(Number(option("port", 5238))), browser = await browsers[kind].launch(), all = {};

for (let seed = 1; seed <= rounds; seed++) {
  const page = await browser.newPage(shape);
  page.on("pageerror", (error) => (console.error(error.message), (process.exitCode = 1)));
  if (slow > 1) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slow });
  await page.goto(`${server.url}${build}/game/?seed=${seed}&length=${4 + 5 * (seed % 4)}&world=${world}`);
  await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"), null, { timeout: 60000 });
  await page.addScriptTag({ content: code });
  const rows = await page.evaluate(async (seed) => {
    const { jellysnake: game, players } = window, aim = players.person(players.SKILLS.normal, seed), step = game.body.step.bind(game.body), clock = performance.now.bind(performance), ask = window.requestAnimationFrame.bind(window), rows = [];
    let time = clock(), calls = [], since = 99, moment = "nothing special", wasLying = false;
    game.body.step = (dt, truth, lumps, events) => {
      since += dt;
      for (const { kind, fruit } of events) {
        if (kind === "gulp" && (fruit.big || fruit.treat)) since = 0, moment = !fruit.treat ? "feast" : fruit.treat.worth === 5 ? "treat, eaten fresh" : fruit.treat.worth > 2 ? "treat, eaten at 4 or 3" : "treat, eaten late";
        if (kind === "melted") since = 0, moment = "treat, missed";
        if (kind === "bitten") since = 0, moment = "end";
      }
      if (since > 1.2 && moment !== "end") moment = truth.treat ? (truth.treat.treat.lands > 0 || truth.treat.treat.left === 1 ? "treat, drops in" : "treat, melts") : "nothing special";
      step(dt, truth, lumps, events);
    };
    performance.now = () => time;
    window.requestAnimationFrame = (call) => calls.push(call);
    // The page asked for its next picture on the old clock.
    await new Promise(ask), await new Promise(ask);
    const start = time, send = (event) => (Object.defineProperty(event, "timeStamp", { value: time }), window.dispatchEvent(event));
    let last = 0, ended = 0;
    send(new KeyboardEvent("keydown", { code: "Space" }));
    for (let i = 0; i < 60 * 75 && (!ended || time - ended < 2500); i++) {
      const at = await new Promise(ask), now = calls;
      calls = [], time += 1000 / 60;
      const goal = game.truth.phase === "running" ? aim(game, (time - start) / 1000) : null, before = clock();
      if (goal) {
        const o = game.picture.toTable(0, 0), r = game.picture.toTable(1, 1);
        send(new PointerEvent("pointermove", { bubbles: true, isPrimary: true, pointerType: "mouse", clientX: (goal.x - o.x) / (r.x - o.x), clientY: (goal.z - o.z) / (r.z - o.z) }));
      }
      for (const call of now) call(time);
      if (i > 5) rows.push([moment, clock() - before, at - last, game.truth.phase]);
      last = at;
      if (game.truth.phase === "over") ended ||= time;
    }
    return rows;
  }, seed);
  for (const [moment, script, gap] of rows) ((all[moment] ??= { script: [], late: 0 }).script.push(script), (all[moment].late += gap > 25));
  await page.context().close();
}
const at = (list, part) => +list.toSorted((a, b) => a - b)[Math.floor((list.length - 1) * part)].toFixed(1);
console.log(`${build}, ${kind}, ${world}, ${shape.viewport.width} x ${shape.viewport.height}, processor ${slow} times slower, ${rounds} rounds: milliseconds of script`);
console.table(Object.fromEntries(Object.entries(all).map(([moment, { script, late }]) => [moment, { pictures: script.length, middle: at(script, 0.5), "95 %": at(script, 0.95), "99 %": at(script, 0.99), longest: at(script, 1), "over 16 ms": script.filter((one) => one > 16).length, "came over 25 ms": late }])));
await browser.close(), server.close();
