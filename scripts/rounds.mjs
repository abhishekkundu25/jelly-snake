// Whole rounds in the real page on every shape of screen, by mouse and by finger, with the screen turned between two
// rounds and the window changed in the middle of one: node scripts/rounds.mjs [chromium|webkit] [address]
import assert from "node:assert/strict";
import { rolldown } from "rolldown";
import * as browsers from "./silent.mjs";

const [kind = "chromium", address = "http://localhost:5213/"] = process.argv.slice(2);
process.chdir(new URL("..", import.meta.url).pathname);
const bundle = await rolldown({ input: "tests/players.ts", platform: "browser", logLevel: "silent" });
const { output: [{ code }] } = await bundle.generate({ format: "iife", name: "players" });
const browser = await browsers[kind].launch();
/** Size, whether it is played by finger, and the size after the first round and in the middle of the second. */
const SCREENS = [
  [[1440, 900], false, [1440, 900], [1000, 820]], [[1920, 1080], false, [1920, 1080], [1300, 1000]], [[390, 844], true, [844, 390], [390, 844]],
  [[844, 390], true, [390, 844], [844, 390]], [[820, 1180], true, [1180, 820], [820, 1180]],
];
for (const [first, isTouch, second, third] of SCREENS) {
  const size = ([width, height]) => ({ width, height });
  const context = await browser.newContext({ viewport: size(first), deviceScaleFactor: 1, ...(isTouch && { hasTouch: true, isMobile: kind === "chromium" }) }), page = await context.newPage(), errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  // A clock of its own, so that a round of a minute takes a few seconds.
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
    window.send = (type, x, y, pointerType) => {
      const event = new PointerEvent(type, { bubbles: true, isPrimary: true, pointerType, clientX: x, clientY: y });
      Object.defineProperty(event, "timeStamp", { value: now });
      document.getElementById("scene").dispatchEvent(event);
    };
  });
  await page.goto(address);
  await page.waitForFunction(() => (window.advance(1000 / 60), window.jellysnake && !document.getElementById("wake")), null, { polling: 5 });
  await page.addScriptTag({ content: code });
  await page.evaluate((isTouch) => {
    const { jellysnake: game, players } = window, by = 1000 / 60;
    let aim = null, time = 0, x = innerWidth / 2, y = innerHeight / 2, isDown = false;
    window.place = () => {
      const { left, top, width, height } = document.getElementById("field").getBoundingClientRect(), from = game.picture.toTable(left, top), to = game.picture.toTable(left + width, top + height);
      return { from, to, px: (at) => left + ((at.x - from.x) / (to.x - from.x)) * width, py: (at) => top + ((at.z - from.z) / (to.z - from.z)) * height, point: width / (to.x - from.x) };
    };
    window.play = (seconds, seed) => {
      if (seed) (aim = players.person(players.SKILLS.normal, seed)), (time = 0);
      const wrong = [];
      let last = -1;
      for (let i = 0; i < seconds * 60 && game.truth.phase === "running"; i++) {
        const { truth } = game, at = aim(game, (time += 1 / 60)), { px, py, point } = window.place();
        if (at && isTouch) {
          // The finger is dragged the way it wants to go, and put down again in the middle when it comes to the edge of the screen.
          const dx = at.x - truth.head.x, dz = at.z - truth.head.z, far = Math.hypot(dx, dz) || 1;
          if (!isDown || x < 20 || y < 20 || x > innerWidth - 20 || y > innerHeight - 20) {
            if (isDown) window.send("pointerup", x, y, "touch");
            (x = innerWidth / 2), (y = innerHeight / 2), (isDown = true);
            window.send("pointerdown", x, y, "touch");
          }
          if (far > 1) (x += (dx / far) * 4), (y += (dz / far) * 4);
          window.send("pointermove", x, y, "touch");
        } else if (at) window.send("pointermove", (x = px(at)), (y = py(at)), "mouse");
        window.advance(by);
        const { fruit, head } = game.truth;
        if (px(head) < -1 || py(head) < -1 || px(head) > innerWidth + 1 || py(head) > innerHeight + 1) wrong.push(`the head is off the screen at ${px(head)}, ${py(head)}`);
        if (fruit && fruit.id !== last) {
          last = fruit.id;
          for (const id of ["corner", "sound"]) {
            const { left, top, right, bottom } = document.getElementById(id).getBoundingClientRect(), r = fruit.radius * point;
            if (seed && px(fruit) + r > left && px(fruit) - r < right && py(fruit) + r > top && py(fruit) - r < bottom) wrong.push(`a fruit lies under ${id}`);
          }
        }
      }
      if (isDown) window.send("pointerup", x, y, "touch"), (isDown = false);
      const { phase, score, dish } = game.truth;
      return { wrong: wrong.slice(0, 3), phase, score, time, aspect: dish.halfWidth / dish.halfDepth, field: window.place() };
    };
    window.rest = (seconds) => {
      for (let i = 0; i < seconds * 60; i++) window.advance(by);
    };
    window.again = () => {
      window.send("pointerdown", innerWidth / 2, innerHeight / 2, isTouch ? "touch" : "mouse");
      window.send("pointerup", innerWidth / 2, innerHeight / 2, isTouch ? "touch" : "mouse");
      window.advance(by);
      return game.truth.phase;
    };
  }, isTouch);
  const ends = [];
  const round = async (seconds, seed) => {
    const all = await page.evaluate(([seconds, seed]) => window.play(seconds, seed), [seconds, seed]);
    assert.deepEqual(all.wrong, [], first.join(" x "));
    return all;
  };
  /** The field and the screen have the same shape, and the one fills the other. */
  const fits = async ([width, height], { aspect }) => {
    assert.ok(Math.abs(aspect / (width / height) - 1) < 0.02, `the field has the shape of ${width} x ${height}, got ${aspect}`);
    const { from, dish } = await page.evaluate(() => ({ from: window.place().from, dish: window.jellysnake.truth.dish }));
    assert.ok(Math.abs(from.x + dish.halfWidth) < 0.12 && Math.abs(from.z + dish.halfDepth) < 0.12, "the corner of the screen is the corner of the field");
  };
  /** The page is told of it only in a picture of the browser itself. */
  const turn = async (to) => {
    const isOther = (await page.evaluate(() => innerWidth)) !== to[0];
    await page.evaluate(() => ((window.told = false), addEventListener("resize", () => (window.told = true), { once: true })));
    await page.setViewportSize(size(to));
    if (isOther) await page.waitForFunction(() => window.told, null, { polling: 20 });
  };
  assert.equal(await page.evaluate(() => (window.rest(0.5), window.again())), "running");
  const one = await round(200, 1);
  await fits(first, one);
  ends.push(one);
  await page.evaluate(() => window.rest(2));
  // Turned over, or left as it is.
  await turn(second);
  await page.evaluate(() => window.rest(0.3));
  assert.equal(await page.evaluate(() => window.again()), "running", "again after the screen was turned");
  const before = await round(4, 2);
  await fits(second, before);
  // In the middle of a round.
  await turn(third);
  await page.evaluate(() => window.advance(1000 / 60));
  const two = await round(200);
  assert.equal(two.aspect, before.aspect, "the field stays as it is until the round is over");
  ends.push(two);
  await page.evaluate(() => window.rest(2));
  assert.equal(await page.evaluate(() => window.again()), "running");
  const three = await round(200, 3);
  await fits(third, three);
  ends.push(three);
  assert.deepEqual(errors, []);
  for (const { phase } of ends) assert.notEqual(phase, "running", "every round ends");
  console.log(kind, first.join(" x "), isTouch ? "finger" : "mouse", "->", second.join(" x "), "->", third.join(" x "), ends.map(({ score, time }) => `${score} in ${time.toFixed(0)} s`).join(", "));
  await context.close();
}
await browser.close();
