// Plays whole rounds in the real page, with mouse, keys and touch: node scripts/page.mjs [chromium|webkit] [address]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import * as browsers from "./silent.mjs";

const [kind = "chromium", address = "http://localhost:5213/"] = process.argv.slice(2);
process.chdir(new URL("..", import.meta.url).pathname);
mkdirSync(".shots", { recursive: true });
const browser = await browsers[kind].launch();
const truth = (page) => page.evaluate(() => {
  const { phase, head, length, score, best, fruit, press } = window.jellysnake.truth;
  return { phase, head: { ...head }, length, score, best, fruit, press: { ...press } };
});
const phase = (page, wanted, timeout = 30000) => page.waitForFunction((wanted) => window.jellysnake?.truth.phase === wanted, wanted, { timeout, polling: "raf" });
const open = async (settings, query = "?seed=5") => {
  const context = await browser.newContext(settings), page = await context.newPage(), errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto(address + query);
  await phase(page, "waiting");
  await page.waitForTimeout(500);
  return { page, errors, context };
};
const wide = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };

{
  const { page, errors, context } = await open(wide);
  await page.mouse.move(700, 450);
  for (let i = 0; i < 20; i++) await page.mouse.move(700 + (i % 3), 450 + (i % 2)), await page.waitForTimeout(25);
  assert.equal((await truth(page)).phase, "waiting", "a trembling mouse starts nothing");
  await page.screenshot({ path: `.shots/${kind}-first.png` });
  await page.mouse.move(800, 480, { steps: 20 });
  assert.equal((await truth(page)).phase, "waiting", "a mouse that moves starts nothing either");
  assert.equal(await page.textContent("#next"), "Click to play");
  await page.mouse.down();
  await page.mouse.up();
  // From here on the mouse goes to the fruit by itself, as a hand would, and no button is touched.
  await phase(page, "running", 1000);
  await page.evaluate(() => {
    const { picture } = window.jellysnake, canvas = document.getElementById("scene");
    const place = (x, z) => {
      let px = innerWidth / 2, py = innerHeight / 2;
      for (let i = 0; i < 12; i++) {
        const at = picture.toTable(px, py), right = picture.toTable(px + 1, py), below = picture.toTable(px, py + 1);
        const a = right.x - at.x, b = below.x - at.x, c = right.z - at.z, d = below.z - at.z, whole = a * d - b * c;
        px += ((x - at.x) * d - (z - at.z) * b) / whole;
        py += ((z - at.z) * a - (x - at.x) * c) / whole;
      }
      return [px, py];
    };
    window.steer = (x, z) => {
      const [clientX, clientY] = place(x, z);
      canvas.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, isPrimary: true, pointerType: "mouse", clientX, clientY }));
    };
    window.auto = setInterval(() => {
      const { fruit } = window.jellysnake.truth;
      if (fruit) window.steer(fruit.x, fruit.z);
    }, 100);
  });
  await page.waitForFunction(() => window.jellysnake.truth.score >= 6 || window.jellysnake.truth.phase !== "running", undefined, { timeout: 40000 });
  await page.screenshot({ path: `.shots/${kind}-running.png` });
  const eaten = await truth(page);
  assert.ok(eaten.score >= 3, `the mouse alone eats, got ${eaten.score}`);
  await page.evaluate(() => clearInterval(window.auto));
  await page.keyboard.down("ArrowRight");
  await phase(page, "bitten");
  await page.keyboard.up("ArrowRight");
  assert.equal(await page.evaluate(() => localStorage.getItem("jelly-snake.edge")), "1", "the edge has thrown it back once");
  await phase(page, "over");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `.shots/${kind}-over.png` });
  assert.equal(await page.textContent("#line"), "New best");
  assert.equal(await page.textContent("#next"), "Space for another");
  assert.equal(await page.textContent("#score b"), String((await truth(page)).score));
  await page.mouse.move(300, 300, { steps: 10 });
  await page.waitForTimeout(100);
  assert.equal((await truth(page)).phase, "over", "moving the mouse starts nothing");
  await page.mouse.down();
  await page.mouse.up();
  await phase(page, "running", 500);
  assert.equal(await page.evaluate(() => Number(localStorage.getItem("jelly-snake.best"))), (await truth(page)).best);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(kind, "mouse: ok, ate", eaten.score);
}
{
  const { page, errors, context } = await open(wide);
  await page.keyboard.press("ArrowDown");
  await phase(page, "running", 1000);
  await page.waitForTimeout(250);
  assert.ok(Math.abs((await truth(page)).head.heading - Math.PI / 2) < 0.1, "a tap on a key turns all the way");
  await page.keyboard.down("d");
  await page.keyboard.down("w");
  await page.waitForTimeout(600);
  assert.ok(Math.abs((await truth(page)).head.heading + Math.PI / 4) < 0.1, "two keys go slanted");
  await page.keyboard.up("d");
  await page.keyboard.up("w");
  await page.keyboard.down("ArrowUp");
  await phase(page, "bitten");
  await page.keyboard.up("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await phase(page, "over");
  await page.keyboard.press("Space");
  await phase(page, "running", 500);
  await page.waitForTimeout(150);
  assert.ok(Math.abs((await truth(page)).head.heading) < 0.01, "an arrow from the last round counts for nothing");
  assert.deepEqual(errors, []);
  await context.close();
  console.log(kind, "keys: ok");
}
{
  const { page, errors, context } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await page.screenshot({ path: `.shots/${kind}-phone.png` });
  const finger = (type, x, y) => page.evaluate(([type, clientX, clientY]) => document.getElementById("scene").dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerType: "touch", pointerId: 7, clientX, clientY })), [type, x, y]);
  await finger("pointerdown", 100, 600);
  for (let i = 1; i < 8; i++) await finger("pointermove", 100 + i * 8, 600), await page.waitForTimeout(16);
  await phase(page, "running", 500);
  await page.waitForTimeout(200);
  const { heading } = (await truth(page)).head;
  assert.ok(Math.abs(heading) < 0.05, `the finger steers, got ${heading}`);
  await page.waitForTimeout(100);
  await finger("pointerup", 160, 600);
  await page.keyboard.down("ArrowRight");
  await phase(page, "over");
  await page.keyboard.up("ArrowRight");
  await page.waitForTimeout(450);
  await finger("pointerdown", 100, 600);
  for (let i = 1; i < 8; i++) await finger("pointermove", 100 + i * 8, 600);
  await finger("pointerup", 160, 600);
  await page.waitForTimeout(100);
  assert.equal((await truth(page)).phase, "over", "a swipe starts nothing");
  await finger("pointerdown", 100, 600);
  await finger("pointerup", 101, 600);
  await phase(page, "running", 500);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(kind, "touch: ok");
}
{
  const { page, errors, context } = await open(wide, "?seed=5&hand=b");
  await page.mouse.move(700, 450);
  await page.mouse.move(700, 350, { steps: 8 });
  await page.waitForTimeout(150);
  assert.equal((await truth(page)).phase, "waiting", "a push starts nothing before the click");
  assert.equal(await page.textContent("#next"), "Click to play");
  await page.mouse.down();
  await page.mouse.up();
  await phase(page, "running", 1000);
  let x = 700, y = 350;
  for (const [dx, dy, want] of [[0, -1, -90], [-1, 0, 180], [0, 1, 90], [1, 0, 0]]) {
    for (let i = 0; i < 8; i++) await page.mouse.move((x += dx * 5), (y += dy * 5)), await page.waitForTimeout(12);
    await page.waitForTimeout(350);
    const { head } = await truth(page), off = Math.abs(((((head.heading * 180) / Math.PI - want) % 360) + 540) % 360 - 180);
    assert.ok(off < 20, `a push of 40 points goes to ${want}, got ${(head.heading * 180) / Math.PI} at ${head.x}, ${head.z}`);
  }
  const isLocked = await page.evaluate(() => !!document.pointerLockElement);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(kind, "pushed: ok, locked:", isLocked);
}
{
  const { page, errors, context } = await open(wide);
  const rest = await page.evaluate(async () => {
    const { times } = window.jellysnake, before = times.count;
    await new Promise((done) => setTimeout(done, 1000));
    return times.count - before;
  });
  assert.ok(rest <= 33, `at most 30 pictures a second at rest, got ${rest}`);
  const late = await page.evaluate(async () => {
    const { truth } = window.jellysnake;
    dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowUp" }));
    let pictures = 0;
    while (truth.head.heading === 0 && pictures < 20) await new Promise(requestAnimationFrame), pictures++;
    return pictures;
  });
  assert.ok(late <= 2, `the head answers in the next picture out of rest, got ${late}`);
  const away = await page.evaluate(async () => {
    const { truth } = window.jellysnake, wait = (time) => new Promise((done) => setTimeout(done, time)), at = () => [truth.head.x, truth.head.z].join();
    dispatchEvent(new Event("blur"));
    const left = at();
    await wait(700);
    const still = at() === left;
    dispatchEvent(new Event("focus"));
    await wait(500);
    const waits = at() === left;
    await wait(800);
    return { still, waits, goes: at() !== left };
  });
  assert.deepEqual(away, { still: true, waits: true, goes: true });
  assert.deepEqual(errors, []);
  await context.close();
  console.log(kind, "rest and pause: ok, pictures in a second at rest", rest);
}
await browser.close();
