// The dearest pictures of whole rounds in real time, by a player of code, and which part made them so:
// node scripts/dear.mjs [chromium|webkit] [address]
import { rolldown } from "rolldown";
import * as browsers from "./silent.mjs";

const [kind = "chromium", address = "http://localhost:5213/"] = process.argv.slice(2);
process.chdir(new URL("..", import.meta.url).pathname);
const bundle = await rolldown({ input: "tests/players.ts", platform: "browser", logLevel: "silent" });
const { output: [{ code }] } = await bundle.generate({ format: "iife", name: "players" });
const browser = await browsers[kind].launch();
for (const [seed, length] of [[7, 4], [8, 4], [3, 30], [5, 60], [6, 80]]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(`${address}?seed=${seed}&length=${length}`);
  await page.waitForFunction(() => window.jellysnake?.times.count > 45);
  await page.addScriptTag({ content: code });
  const rows = await page.evaluate(async (seed) => {
    const { jellysnake: game, players } = window, aim = players.person(players.SKILLS.normal, seed), parts = {}, rows = [];
    for (const [name, method] of [["body", "step"], ["juice", "step"], ["picture", "draw"]]) {
      const own = game[name][method].bind(game[name]);
      game[name][method] = (...all) => {
        const before = performance.now(), told = all.at(-1);
        own(...all);
        parts[name] = performance.now() - before;
        if (name === "body") parts.events = told.map((e) => e.kind + (e.fruit?.big ? " big" : ""));
      };
    }
    dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    let px = innerWidth / 2, py = innerHeight / 2, count = game.times.count, ended = 0, sinceBig = 999, sinceBite = 999, last = 0;
    const start = performance.now(), toTable = game.picture.toTable;
    while (!ended || performance.now() - ended < 4000) {
      const now = await new Promise(requestAnimationFrame);
      if (now - start > 50000) dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowUp" }));
      const at = game.truth.phase === "running" && now - start <= 50000 ? aim(game, (now - start) / 1000) : null;
      if (at) {
        for (let i = 0; i < 6; i++) {
          const o = toTable(px, py), r = toTable(px + 1, py), d = toTable(px, py + 1), a = r.x - o.x, b = d.x - o.x, c = r.z - o.z, e = d.z - o.z, whole = a * e - b * c, x = at.x - o.x, z = at.z - o.z;
          px += (x * e - z * b) / whole, py += (z * a - x * c) / whole;
        }
        dispatchEvent(new PointerEvent("pointermove", { isPrimary: true, pointerType: "mouse", clientX: px, clientY: py }));
      }
      if (game.times.count === count) continue;
      count = game.times.count;
      const { events = [] } = parts;
      sinceBig++, sinceBite++;
      if (events.includes("gulp big")) sinceBig = 0;
      if (events.includes("gulp")) sinceBite = 0;
      if (events.includes("bitten")) ended = now;
      const all = game.times.script[(count - 1) % game.times.script.length], short = (v) => +(v ?? 0).toFixed(1);
      rows.push({ all: short(all), body: short(parts.body), juice: short(parts.juice), picture: short(parts.picture), rest: short(all - (parts.body ?? 0) - (parts.juice ?? 0) - (parts.picture ?? 0)), gap: short(now - last), second: short((now - start) / 1000), where: `${game.truth.phase}${ended ? ` ${Math.round(now - ended)} ms after the bite` : sinceBig < 60 ? ` ${sinceBig} after the big one` : sinceBite < 20 ? ` ${sinceBite} after a bite` : ""}`, events: events.join() });
      last = now;
    }
    return rows;
  }, seed);
  const over = rows.filter((row) => row.all > 6).length;
  console.log(kind, "seed", seed, "length", length, rows.length, "pictures,", over, "over 6 ms,", rows.filter((row, i) => i > 1 && row.gap > 20).length, "came late");
  console.table(rows.sort((a, b) => b.all - a.all).slice(0, 8));
  await page.close();
}
await browser.close();
