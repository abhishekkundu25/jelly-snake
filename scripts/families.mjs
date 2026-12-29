// Every world that this build has, in the built page: begun in by `?world=`, opened by really playing, without a net, on a
// line so slow that a look is not there when its world should open, and with a look that does not load:
// node scripts/families.mjs <folder with a build> [chromium|webkit|both] [only these, with commas between]
import assert from "node:assert/strict";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import * as browsers from "./silent.mjs";

const [site, which = "both", only] = process.argv.slice(2);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".webmanifest": "application/json" };
/** Which files are held back until told otherwise, and which are lost. */
const line = { slow: null, lost: null, isDown: false, waiting: [], asked: 0 };
const server = createServer(({ url, socket }, answer) => {
  const name = url.split("?")[0], path = join(site, name.replace(/\/$/, "/index.html"));
  const send = () => {
    if (!existsSync(path) || !statSync(path).isFile()) return answer.writeHead(404).end();
    answer.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream", "cache-control": "no-store" });
    createReadStream(path).pipe(answer);
  };
  if (line.isDown) return socket.destroy();
  if (line.lost?.test(name)) return line.asked++, answer.writeHead(503).end();
  if (line.slow?.test(name)) return line.waiting.push(send);
  send();
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const release = () => ((line.slow = null), line.waiting.splice(0).forEach((send) => send()));
const PAGE = `http://localhost:${server.address().port}/`;
const fileOf = (family) => new RegExp(`/assets/${family}-`);

for (const kind of which === "both" ? ["chromium", "webkit"] : [which]) {
  const browser = await browsers[kind].launch();
  const open = async (query = "", { mayMiss = false } = {}) => {
    const context = await browser.newContext({ viewport: { width: 1000, height: 640 } }), page = await context.newPage(), errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => message.type() === "error" && !(mayMiss && /Failed to load resource/.test(message.text())) && errors.push(message.text()));
    // A page that waits for a file has not loaded for every browser.
    await page.goto(PAGE + query, { waitUntil: "commit" });
    return { page, done: async () => (assert.deepEqual(errors, []), await context.close()) };
  };
  const starts = (page) => page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"), undefined, { timeout: 15000, polling: 50 });
  const world = (page) => page.evaluate(() => window.jellysnake.world.family);
  const phase = (page, wanted, timeout = 60000) => page.waitForFunction((wanted) => window.jellysnake.truth.phase === wanted, wanted, { timeout, polling: "raf" });
  /** A round from the click on: straight for each fruit until there are so many, and then into an edge. */
  const play = async (page, least) => {
    await page.keyboard.press("Space");
    await phase(page, "running", 3000);
    await page.evaluate((least) => {
      const { jellysnake: { truth, picture } } = window, from = picture.toTable(0, 0), to = picture.toTable(innerWidth, innerHeight), point = innerWidth / (to.x - from.x);
      clearInterval(window.auto);
      window.auto = setInterval(() => {
        const { fruit, score, head } = truth, at = score >= least || !fruit ? { x: 100, z: head.z } : fruit;
        if (truth.phase === "running") document.getElementById("scene").dispatchEvent(new PointerEvent("pointermove", { bubbles: true, isPrimary: true, pointerType: "mouse", clientX: (at.x - from.x) * point, clientY: (at.z - from.z) * point }));
      }, 30);
    }, least);
    await phase(page, "over");
    return page.evaluate(() => (clearInterval(window.auto), window.jellysnake.truth.score));
  };
  const opens = (page, family, timeout = 8000) => page.waitForFunction((family) => window.jellysnake.world.family === family && /world: /.test(document.getElementById("line").textContent), family, { timeout, polling: "raf" });

  const first = await open();
  await starts(first.page);
  const all = await first.page.evaluate(() => window.jellysnake.way.map((one) => ({ ...one }))), files = await first.page.evaluate(async (families) => {
    const text = await (await fetch("./sw.js")).text();
    return families.filter((family) => text.includes(`assets/${family}-`));
  }, all.map(({ family }) => family));
  await first.done();
  const way = all.filter(({ family }) => !only || only.split(",").includes(family)), late = way.filter(({ family }) => files.includes(family));
  console.log(kind, "worlds:", all.map(({ family, after }) => `${family} ${after}${files.includes(family) ? " (later)" : ""}`).join(", "));

  for (const { family } of way) {
    const { page, done } = await open(`?world=${family}`);
    await starts(page);
    assert.equal(await world(page), family);
    await play(page, 2);
    assert.equal(await world(page), family);
    await done();
  }
  console.log(kind, "begins in each: ok");

  for (const { family, after } of way.slice(way[0].after ? 0 : 1)) {
    const { page, done } = await open(`?fruits=${after - 3}`);
    await starts(page);
    assert.ok((await play(page, 3)) >= 3, `three fruits before ${family}`);
    assert.notEqual(await world(page), family, "the end is seen first");
    await opens(page, family);
    await page.waitForTimeout(1200);
    await play(page, 1);
    assert.equal(await world(page), family);
    await done();
  }
  console.log(kind, "each opens after its number: ok");

  if (late.length) {
    const { page, done } = await open("", { mayMiss: true });
    await starts(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      while (!navigator.serviceWorker.controller) await new Promise((done) => setTimeout(done, 50));
    });
    line.isDown = true;
    for (const { family, after } of late) {
      await page.evaluate(([fruits, worlds]) => (localStorage.setItem("jelly-snake.fruits", fruits), localStorage.setItem("jelly-snake.worlds", worlds)), [after - 1, all.filter((one) => one.after < after).map((one) => one.family).join()]);
      await page.reload();
      await starts(page);
      await play(page, 1);
      await opens(page, family);
      await page.goto(`${PAGE}?world=${family}`);
      await starts(page);
      assert.equal(await world(page), family);
    }
    line.isDown = false;
    await done();
    console.log(kind, "without a net after the first visit: ok");
  }

  for (const { family, after } of late) {
    line.slow = fileOf(family);
    {
      const { page, done } = await open(`?fruits=${after - 1}`);
      await starts(page);
      await play(page, 1);
      await page.waitForTimeout(2500);
      assert.notEqual(await world(page), family, "it is not there yet");
      release();
      await page.waitForTimeout(500);
      await play(page, 0);
      await opens(page, family);
      await done();
    }
    line.slow = fileOf(family);
    {
      const { page, done } = await open(`?world=${family}`);
      await page.waitForTimeout(2000);
      assert.ok(await page.evaluate(() => !window.jellysnake && !!document.getElementById("wake")), "the loading snake waits");
      release();
      await starts(page);
      assert.equal(await world(page), family);
      await done();
    }
  }
  if (late.length) console.log(kind, "on a slow line: ok");

  for (const { family, after } of late) {
    line.lost = fileOf(family);
    {
      const { page, done } = await open(`?world=${family}`, { mayMiss: true });
      await starts(page);
      assert.equal(await world(page), "orchard", "begins where it can");
      await play(page, 1);
      await page.waitForTimeout(500);
      await play(page, 0);
      await done();
    }
    const { page, done } = await open(`?fruits=${after - 1}`, { mayMiss: true });
    await starts(page);
    await play(page, 1);
    await page.waitForTimeout(2500);
    assert.notEqual(await world(page), family);
    line.lost = null;
    // It is asked for again after a while.
    await page.waitForTimeout(10500);
    await play(page, 0);
    const isBack = await opens(page, family, 4000).then(() => true, () => false);
    // The first moment of the last world is not for going there.
    await page.waitForTimeout(600);
    await play(page, 0);
    await done();
    console.log(kind, family, "did not load: the game goes on,", isBack ? "and it opens once the line is back" : "BUT IT STAYS AWAY UNTIL THE PAGE IS LOADED AGAIN");
  }
  await browser.close();
}
server.close();
