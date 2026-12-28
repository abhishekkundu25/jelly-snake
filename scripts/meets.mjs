// Clicks at any time by a mouse that never rests, where rounds, worlds, drops and washes meet. None may be lost, and none may
// count twice: node scripts/meets.mjs [chromium|webkit] [address] [clicks]
import assert from "node:assert/strict";
import * as browsers from "./silent.mjs";

const [kind = "chromium", address = "http://localhost:5222/", clicks = "200"] = process.argv.slice(2), count = Number(clicks);
const browser = await browsers[kind].launch(), errors = [];
const ALL = "orchard,midnight,sweets,lagoon,tea,jungle,ice,lava,ink,arcade,treasure,galaxy".split(",");

/** A page on a clock of its own, in which the mouse goes on in every picture. `kept` is what it kept from another day. */
async function open(query = "", kept = {}) {
  const context = await browser.newContext({ viewport: { width: 900, height: 620 } }), page = await context.newPage();
  page.on("pageerror", (error) => errors.push(String(error)));
  await context.addInitScript((kept) => {
    for (const [key, value] of Object.entries({ edge: "1", ...kept })) localStorage.setItem(`jelly-snake.${key}`, value);
    let now = 0, next = [], turn = 0, busy = null;
    performance.now = () => now;
    window.requestAnimationFrame = (call) => next.push(call);
    const at = { x: 400, y: 300 };
    const tell = (type, x, y, late) => {
      const event = new PointerEvent(type, { bubbles: true, isPrimary: true, pointerType: "mouse", pointerId: 1, clientX: x, clientY: y });
      Object.defineProperty(event, "timeStamp", { value: now + late });
      (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(event);
    };
    Object.assign(window, {
      advance(pictures = 1) {
        for (let i = 0; i < pictures; i++) {
          if (!busy) for (const late of [3, 9]) (turn += 0.21), tell("pointermove", (at.x = 450 + 300 * Math.sin(turn)), (at.y = 250 + 150 * Math.cos(1.7 * turn)), late);
          now += 1000 / 60;
          const calls = next;
          next = [];
          for (const call of calls) call(now);
        }
      },
      /** The hand is on its way while it presses, and lets go somewhere else. */
      click(x = at.x, y = at.y, late = 5) {
        tell("pointermove", x - 9, y - 4, late), tell("pointerdown", x, y, late + 0.1), tell("pointermove", x + 14, y + 6, late + 0.4), tell("pointerup", x + 31, y + 12, late + 0.6), tell("pointermove", x + 40, y + 16, late + 0.9);
      },
      phase: () => window.jellysnake.truth.phase,
      world: () => window.jellysnake.world.family,
      lose() {
        const press = (type) => {
          const event = new KeyboardEvent(type, { bubbles: true, code: "ArrowUp" });
          Object.defineProperty(event, "timeStamp", { value: now + 1 });
          window.dispatchEvent(event);
        };
        // The keys steer, or the mouse would take over again.
        busy = true;
        for (let i = 0; i < 3000 && window.phase() === "running"; i++) i % 30 === 0 && press("keydown"), window.advance();
        press("keyup"), (busy = null);
      },
      /** What fades in does so on the clock of the browser. */
      shown: () => document.getAnimations().forEach((animation) => animation.effect.getTiming().iterations === Infinity || animation.finish()),
      middle(drop) {
        const { left, top, width, height } = document.querySelectorAll("#row button")[drop].getBoundingClientRect();
        return [left + width / 2, top + height / 2];
      },
    });
  }, kept);
  await page.goto(address + query);
  await page.waitForFunction(() => (window.advance(), window.jellysnake && !document.getElementById("wake")), null, { polling: 5 });
  await page.evaluate(() => {
    const { body } = window.jellysnake, step = body.step.bind(body);
    window.starts = 0;
    body.step = (dt, truth, lumps, events) => {
      for (const { kind } of events) if (kind === "start") window.starts++;
      step(dt, truth, lumps, events);
    };
  });
  // Looks of other worlds arrive on the clock of the net, and their grounds are compiled on that of the chip.
  const settle = () => page.evaluate(async () => { for (let i = 0; i < 30; i++) window.advance(4), await new Promise((done) => setTimeout(done, 5)); });
  return { page, settle, close: () => context.close() };
}
const spread = (i, most) => Math.floor(most * ((i * 0.618034) % 1));
const report = (what, faults, all) => {
  assert.deepEqual(faults.slice(0, 5), [], `${what}: ${faults.length} of ${all}`);
  console.log(kind, `${what}:`, all, "of", all, "count, and count once");
};

{
  // Each end opens a world, and the click comes before, while and after it washes in.
  const faults = [];
  let done = 0;
  while (done < count) {
    const { page, settle, close } = await open("", { fruits: "9000", worlds: "orchard" });
    await settle();
    await page.evaluate(() => (window.click(), window.advance(3)));
    for (let opened = 1; opened < 11 && done < count; opened++, done++) {
      await page.evaluate(() => window.lose());
      const wait = spread(done, 260), isDouble = done % 3 === 0;
      // Half of them long enough for the looks to come, as with real people.
      const told = await page.evaluate(async ([wait, isDouble]) => {
        const before = window.starts;
        for (let i = 0; i < wait; i++) window.advance(), i % 12 === 0 && (await new Promise((done) => setTimeout(done, 4)));
        const phase = window.phase(), early = window.starts - before;
        window.click();
        if (isDouble) window.advance(6), window.click();
        let took = 0;
        for (; took < 40 && window.phase() !== "running"; took++) window.advance();
        const world = window.world();
        window.advance(90);
        return { phase, early, took, world, starts: window.starts - before, isRunning: window.phase() === "running" };
      }, [wait, isDouble]);
      if (told.early || told.took >= 40 || told.starts !== 1 || told.world !== ALL[opened]) faults.push({ wait, isDouble, wanted: ALL[opened], ...told });
      await settle();
    }
    await close();
  }
  report("clicks as a world opens", faults, done);
}
{
  // Drops, in all worlds, and what lies between them.
  const { page, settle, close } = await open("?fruits=9000"), faults = [];
  await settle();
  await page.evaluate(() => (window.click(), window.advance(3)));
  for (let i = 0; i < count; i++) {
    const wanted = (i * 5) % 12, told = await page.evaluate(async ([wanted, wait]) => {
      window.lose();
      const before = window.starts;
      while (window.phase() !== "over") window.advance();
      window.advance(50 + wait), window.shown();
      const [x, y] = window.middle(wanted);
      window.click(x + 5, y - 3);
      let took = 0;
      for (; took < 5 && window.phase() !== "running"; took++) window.advance();
      const world = window.world();
      // Once more while it washes over: that one is not for the next round.
      window.advance(10), window.click(), window.advance(20);
      const running = window.phase();
      window.lose();
      while (window.phase() !== "over") window.advance();
      window.advance(60);
      return { took, world, running, starts: window.starts - before, after: window.phase() };
    }, [wanted, spread(i, 200)]);
    if (told.took >= 5 || told.world !== ALL[wanted] || told.starts !== 1 || told.running !== "running" || told.after !== "over") faults.push({ wanted: ALL[wanted], ...told });
    await page.evaluate(() => (window.click(), window.advance(3)));
  }
  await close();
  report("clicks on a drop, and one more in the wash", faults, count);
}
{
  // The dots that nobody has reached yet are ground like any other. The next one tells, and starts nothing.
  const { page, settle, close } = await open("?fruits=130"), faults = [];
  await settle();
  await page.evaluate(() => (window.click(), window.advance(3)));
  for (let i = 0; i < count; i++) {
    const drop = 3 + (i % 9), told = await page.evaluate(([drop, wait]) => {
      window.lose();
      const before = window.starts;
      while (window.phase() !== "over") window.advance();
      window.advance(wait);
      // Before the row is seen a press there is one for the game.
      const isSeen = wait >= 60;
      if (isSeen) window.shown();
      window.click(...window.middle(drop)), window.advance(26);
      const { textContent: line } = document.getElementById("line"), starts = window.starts - before;
      if (window.phase() !== "running") window.click(), window.advance(26);
      return { isSeen, line, starts, after: window.phase() };
    }, [drop, spread(i, 200)]);
    const isTold = drop === 3 && told.isSeen;
    if (told.starts !== (isTold ? 0 : 1) || (isTold && !/to a new world$/.test(told.line)) || told.after !== "running") faults.push({ drop, ...told });
  }
  await close();
  report("clicks on dots and on the next drop", faults, count);
}
{
  // The last world opens once: in its first moment a click only brings it sooner, and after that it goes there.
  const faults = [];
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < count) {
      const i = next++, wait = spread(i, 420), isDouble = i % 3 === 0;
      const { page, settle, close } = await open("", { fruits: "9000", worlds: ALL.slice(0, 11).join() });
      await settle();
      const told = await page.evaluate(async ([wait, isDouble]) => {
        const rest = () => new Promise((done) => setTimeout(done, 4)), opened = () => window.world() === "galaxy";
        window.click(), window.advance(3), window.lose();
        const before = window.starts;
        let since = -1;
        for (let k = 0; k < wait; k++) window.advance(), opened() && since++, k % 12 === 0 && (await rest());
        const late = since > 24, isBetween = since > 20 && since < 29;
        window.click();
        if (isDouble) window.advance(6), window.click();
        let took = 0;
        for (; took < 200 && !(late ? window.phase() === "running" : opened()); took++) window.advance(), took % 12 === 0 && (await rest());
        window.advance(2);
        const first = window.phase(), isOn = window.jellysnake.wash.isOn, starts = window.starts - before;
        // And one more, once one has seen what happens.
        if (first !== "running") window.advance(30), window.click(), window.advance(2);
        const second = window.phase();
        window.advance(60);
        return { late, isBetween, took, first, isOn, starts, second, world: window.world(), all: window.starts - before };
      }, [wait, isDouble]);
      // Just at the end of its first moment both are right.
      const isRight = told.isBetween || told.late ? told.first === "running" && told.took < 5 : told.first === "over" && told.isOn && told.starts === 0 && told.took < 130;
      if (!isRight || told.second !== "running" || told.world !== "galaxy" || told.all !== 1) faults.push({ wait, isDouble, ...told });
      await close();
    }
  }));
  report("clicks as the last world opens", faults, count);
}
assert.deepEqual(errors, []);
await browser.close();
