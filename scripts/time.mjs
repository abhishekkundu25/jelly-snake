// Time for each picture of a long snake that is steered by a player of code: node scripts/time.mjs [chromium|webkit] [address]
import * as browsers from "./silent.mjs";

const [kind = "chromium", address = "http://localhost:5213/"] = process.argv.slice(2);
const browser = await browsers[kind].launch();
for (const [name, settings] of [["1440 x 900 double", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ["phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 }]])
  for (const length of [4, 30, 80]) {
    const page = await browser.newPage(settings), start = Date.now();
    await page.goto(`${address}?seed=3&length=${length}`);
    await page.waitForFunction(() => window.jellysnake?.times.count > 1);
    const ready = Date.now() - start;
    const numbers = await page.evaluate(async () => {
      const { jellysnake: game } = window, gaps = [], script = [], graphics = [];
      dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
      let last = 0, count = game.times.count;
      const until = performance.now() + 6000;
      let turn = 0;
      while (performance.now() < until && game.truth.phase !== "over") {
        const now = await new Promise(requestAnimationFrame);
        if (last) gaps.push(now - last);
        last = now;
        // Round and round in the open half, so that the whole snake is on the move.
        if (now > turn) dispatchEvent(new KeyboardEvent("keydown", { code: ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"][Math.floor(now / 420) % 4] })), (turn = now + 420);
        if (game.times.count > count) script.push(game.times.script[(game.times.count - 1) % game.times.script.length]), (count = game.times.count);
        if (script.length % 10 === 0) {
          const before = performance.now();
          game.picture.finish();
          graphics.push(performance.now() - before);
        }
      }
      const at = (list, part) => +[...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * part)].toFixed(1);
      return { pictures: gaps.length, "gap 50%": at(gaps, 0.5), "gap 99%": at(gaps, 0.99), script: at(script, 0.5), "script 95%": at(script, 0.95), "script most": at(script, 1), graphics: at(graphics, 0.5), phase: game.truth.phase };
    });
    console.log(kind, name, "length", length, "ready ms", ready, JSON.stringify(numbers));
    await page.close();
  }
await browser.close();
