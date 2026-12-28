// What it costs to go from one world to the next: node scripts/change.mjs [chromium|webkit] [address]
// Milliseconds from the click to the first picture of the round, the longest time between two pictures in the second after it,
// and the dearest script, for a round in the same world, in another one, and for a world that opens.
import * as browsers from "./silent.mjs";

const [kind = "chromium", address = "http://localhost:5222/"] = process.argv.slice(2);
const browser = await browsers[kind].launch();
for (const [name, settings] of [["1440 x 900 double", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ["390 x 844", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 }]]) {
  const page = await browser.newPage(settings);
  // All of what the game does in a picture, also what comes before the parts that it measures itself.
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    window.spent = [];
    window.requestAnimationFrame = (call) => ask((now) => {
      const before = performance.now();
      call(now);
      window.spent.push([before, performance.now() - before]);
    });
  });
  await page.goto(`${address}?fruits=39`);
  await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"));
  await page.evaluate(() => {
    const { jellysnake: game } = window;
    window.key = (code) => dispatchEvent(new KeyboardEvent("keydown", { code }));
    window.end = async () => {
      while (game.truth.score < 1) await new Promise(requestAnimationFrame);
      window.key("ArrowUp"), setTimeout(() => dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowUp" })), 50);
      while (game.truth.phase !== "over") await new Promise(requestAnimationFrame);
    };
    /** Watches the pictures from now on, or from when this comes true. */
    window.watch = async (press, comes) => {
      const gaps = [];
      let last = await new Promise(requestAnimationFrame), first = 0;
      while (comes && !comes()) last = await new Promise(requestAnimationFrame);
      const start = performance.now();
      press?.();
      while (performance.now() - start < 1000) {
        const now = await new Promise(requestAnimationFrame);
        gaps.push(now - last), (last = now);
        if (!first && game.truth.phase === "running") game.picture.finish(), (first = performance.now() - start);
      }
      return { first: Math.round(first), "longest gap": Math.round(Math.max(...gaps)), "dearest script": +Math.max(...window.spent.filter(([at]) => at > start - 20).map(([, time]) => time)).toFixed(1) };
    };
  });
  const rows = {};
  await page.evaluate(() => (window.key("Space"), window.end()));
  rows["a world opens"] = await page.evaluate(() => window.watch(null, () => !document.getElementById("old").hidden || window.jellysnake.world.family !== "orchard"));
  await page.waitForTimeout(1500);
  for (const [what, pick] of [["same world", 1], ["same world, again", 1], ["another world", 0], ["another world, again", 1]]) {
    if (pick !== undefined && what !== "same world") await page.evaluate(() => window.end()), await page.waitForTimeout(1200);
    rows[what] = await page.evaluate((pick) => window.watch(() => document.querySelectorAll("#row button")[pick].click()), pick);
  }
  console.log(kind, name);
  console.table(rows);
  await page.close();
}
await browser.close();
