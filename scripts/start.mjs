// The way into a round and into the next one, by clumsy hands: node scripts/start.mjs [chromium|webkit] [address] [rounds]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import * as browsers from "./silent.mjs";

const [kind = "chromium", address = "http://localhost:5213/", rounds = "200"] = process.argv.slice(2);
process.chdir(new URL("..", import.meta.url).pathname);
mkdirSync(".shots", { recursive: true });
const browser = await browsers[kind].launch(), errors = [];
async function open(width, height, isTouch, hasClock = true) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...(isTouch && { hasTouch: true, isMobile: kind === "chromium" }) }), page = await context.newPage();
  page.on("pageerror", (error) => errors.push(String(error)));
  if (!hasClock) return page;
  await context.addInitScript(() => {
    let now = 0, next = [];
    performance.now = () => now;
    window.requestAnimationFrame = (call) => next.push(call);
    const tell = (event, at) => (Object.defineProperty(event, "timeStamp", { value: at }), document.getElementById("scene").dispatchEvent(event));
    Object.assign(window, {
      advance(count = 1) {
        for (let i = 0; i < count; i++) {
          now += 1000 / 60;
          const calls = next;
          next = [];
          for (const call of calls) call(now);
        }
      },
      at: () => now,
      /** `late` is how long after the last picture it comes, in milliseconds. */
      send: (type, x, y, late = 1, pointerType = "mouse", pointerId = 1) => tell(new PointerEvent(type, { bubbles: true, isPrimary: pointerId === 1, pointerType, pointerId, clientX: x, clientY: y }), now + late),
      press: (code, isDown = true) => tell(new KeyboardEvent(isDown ? "keydown" : "keyup", { bubbles: true, code }), now + 1),
      phase: () => window.jellysnake.truth.phase,
      /** Ends the round at the edge above. */
      lose() {
        for (let i = 0; i < 3000 && window.phase() === "running"; i++) {
          if (i % 30 === 0) window.press("ArrowUp");
          window.advance();
        }
        window.press("ArrowUp", false);
      },
    });
  });
  await page.goto(address);
  await page.waitForFunction(() => (window.advance(), window.jellysnake && !document.getElementById("wake")), null, { polling: 5 });
  return page;
}
const words = (page) => page.evaluate(() => {
  const of = (id) => ((box) => ({ left: box.left, top: box.top, right: box.right, bottom: box.bottom }))(document.getElementById(id).getBoundingClientRect());
  const inner = (id) => { const range = document.createRange(); range.selectNodeContents(document.getElementById(id)); const { left, right } = range.getBoundingClientRect(); return { left, right }; };
  return { line: { ...of("line"), ...inner("line") }, next: { ...of("next"), ...inner("next") }, score: of("score"), said: [document.getElementById("line").textContent, document.getElementById("next").textContent], width: innerWidth, height: innerHeight };
});

{
  // A mouse that moves all the while the page opens.
  const page = await open(1440, 900, false, false);
  let isOpening = true;
  const moving = (async () => { for (let i = 0; isOpening; i++) await page.mouse.move(700 + 300 * Math.sin(i / 6), 450 + 200 * Math.cos(i / 9)); })();
  await page.goto(address);
  await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"));
  await page.waitForTimeout(1500);
  isOpening = false;
  await moving;
  const seen = (id) => page.evaluate((id) => Number(getComputedStyle(document.getElementById(id)).opacity), id);
  assert.equal(await page.evaluate(() => window.jellysnake.truth.phase), "waiting", "a moving mouse starts nothing");
  assert.equal(await seen("next"), 1);
  await page.mouse.click(900, 450);
  await page.waitForFunction(() => window.jellysnake.truth.phase === "running", null, { timeout: 500 });
  await page.waitForTimeout(1900);
  assert.equal(await seen("line"), 1, "the sentence is still there");
  await page.waitForTimeout(1300);
  assert.equal(await seen("line"), 0, "and then it is gone");
  await page.context().close();
}
{
  // Clicks at any time after the bite, by a mouse that never rests, single and double.
  const page = await open(1000, 700, false);
  const lost = await page.evaluate((rounds) => {
    const lost = [];
    window.send("pointermove", 500, 300), window.send("pointerdown", 500, 300), window.advance(2);
    localStorage.setItem("jelly-snake.edge", "1");
    window.lose(), window.advance(120), window.press("Space"), window.advance();
    for (let i = 0; i < rounds; i++) {
      window.lose();
      const wait = Math.floor(170 * ((i * 0.618) % 1)), late = (i * 5.3) % 14;
      let x = 200;
      const move = (at) => window.send("pointermove", 200 + ((x += 37) % 600), 200 + ((x * 3) % 300), at);
      for (let k = 0; k < wait; k++) move(3), move(9), window.advance();
      move(late), window.send("pointerdown", 400, 300, late + 0.1), window.send("pointerup", 400, 300, late + 0.2), move(late + 0.4), move(late + 0.9);
      if (i % 3 === 0) window.advance(5), move(2), window.send("pointerdown", 420, 310, 2.1), move(2.5);
      let took = 0;
      for (; took < 40 && window.phase() !== "running"; took++) window.advance(), move(4);
      if (window.phase() !== "running") lost.push(wait), window.press("Space"), window.advance(30);
    }
    return lost;
  }, Number(rounds));
  assert.deepEqual(lost, [], "clicks that were lost, in pictures after the bite");
  await page.context().close();
}
{
  const page = await open(390, 844, true);
  const said = await words(page);
  assert.deepEqual(said.said, ["Eat. Grow. Don't bite yourself or the edge.", "Slide to play"]);
  await page.screenshot({ path: `.shots/start-${kind}-phone.png` });
  const all = await page.evaluate(() => {
    const told = {}, touch = (type, x, y, late, id = 1) => window.send(type, x, y, late, "touch", id);
    localStorage.setItem("jelly-snake.edge", "1");
    const slide = (id, dx, dy, count, from = [200, 500]) => {
      touch("pointerdown", ...from, 1, id);
      for (let i = 1; i <= count; i++) touch("pointermove", from[0] + dx * i, from[1] + dy * i, 2, id), window.advance();
    };
    // A tap on the first screen starts, and shows where to.
    touch("pointerdown", 340, 200, 1), window.advance(4), touch("pointerup", 342, 201, 1), window.advance(30);
    told.tap = [window.phase(), window.jellysnake.truth.head.heading];
    // The newest thumb steers, and the other one again when that is gone.
    slide(1, 0, 6, 16, [100, 500]), window.advance(12);
    told.first = window.jellysnake.truth.head.heading;
    slide(2, -6, 0, 16, [300, 500]);
    for (let i = 0; i < 8; i++) touch("pointermove", 100, 600 + i * 6, 2, 1), window.advance();
    told.second = window.jellysnake.truth.head.heading;
    touch("pointerup", 204, 500, 1, 2);
    for (let i = 0; i < 24; i++) touch("pointermove", 100, 650 - i * 6, 2, 1), window.advance();
    told.again = window.jellysnake.truth.head.heading;
    // The slide of the last round goes on after its end and starts nothing.
    window.lose();
    for (let i = 0; i < 150; i++) touch("pointermove", 100 + (i % 60), 400, 2, 1), window.advance();
    told.old = window.phase();
    touch("pointerup", 100, 400, 1, 1), window.advance(3);
    told.lifted = window.phase();
    // Hasty taps that slip, and slides once all has been seen.
    told.slips = 0;
    for (let i = 0; i < 24; i++) {
      window.phase() === "running" && window.lose();
      window.advance(20 + i * 5);
      touch("pointerdown", 200, 500, 1), window.advance(3), touch("pointermove", 200 + 8 + i / 2, 500 + 6, 2), window.advance(2), touch("pointerup", 200 + 14 + i / 2, 500 + 9, 1), window.advance(26);
      told.slips += Number(window.phase() === "running");
    }
    window.lose(), window.advance(260);
    slide(1, 5, 0, 12), told.late = window.phase();
    return told;
  });
  const near = (angle, want) => Math.abs(Math.atan2(Math.sin(angle - want), Math.cos(angle - want))) < 0.35;
  assert.equal(all.tap[0], "running");
  assert.ok(near(all.first, Math.PI / 2), `first thumb down, got ${all.first}`);
  assert.ok(near(all.second, Math.PI), `second thumb left, got ${all.second}`);
  assert.ok(near(all.again, -Math.PI / 2), `first thumb up again, got ${all.again}`);
  assert.deepEqual([all.old, all.lifted, all.slips, all.late], ["over", "over", 24, "running"]);
  // Turned in the middle of a round: it waits, and shows the wall.
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(300);
  const turned = await page.evaluate(() => {
    const at = () => window.jellysnake.truth.head.x + "," + window.jellysnake.truth.head.z, before = at();
    window.advance(120);
    const { width, height } = document.getElementById("wall").getBoundingClientRect(), waits = at() === before, said = document.getElementById("next").textContent;
    return { waits, said, width, height };
  });
  await page.screenshot({ path: `.shots/start-${kind}-turned.png` });
  assert.ok(turned.waits && turned.said === "Touch to go on" && turned.width > 100 && turned.width < 300, JSON.stringify(turned));
  assert.ok(await page.evaluate(() => {
    const { x, z } = window.jellysnake.truth.head;
    window.send("pointerdown", 400, 200, 1, "touch"), window.advance(40);
    return x !== window.jellysnake.truth.head.x || z !== window.jellysnake.truth.head.z;
  }), "a touch lets it go on");
  await page.context().close();
}
for (const [width, height] of [[240, 320], [240, 500], [390, 844], [844, 390], [1440, 900]]) {
  // Whatever is said fits, and does not lie on something else.
  const page = await open(width, height, width < 500);
  await page.evaluate(() => localStorage.setItem("jelly-snake.best", "128"));
  const first = await words(page);
  await page.screenshot({ path: `.shots/start-${kind}-${width}x${height}.png` });
  await page.evaluate(() => (window.press("Space"), window.advance(), window.lose(), window.advance(160)));
  const last = await words(page);
  await page.screenshot({ path: `.shots/start-${kind}-${width}x${height}-over.png` });
  for (const { line, next, score, said } of [first, last]) {
    assert.ok(line.left >= 0 && line.right <= width && next.bottom <= height, `${said} fits into ${width} x ${height}`);
    assert.ok(line.bottom <= next.top + 1, `${said} do not overlap at ${width}`);
    if (said[1].endsWith("another")) assert.ok(score.bottom <= line.top + 1, "nor the number");
  }
  assert.equal(last.said[1], "Space for another");
  await page.context().close();
}
assert.deepEqual(errors, []);
console.log(kind, "start: ok,", rounds, "of", rounds, "clicks count");
await browser.close();
