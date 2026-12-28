// How worlds open and follow each other, in the real page by mouse, keys and touch on three screens:
// node scripts/journey.mjs [chromium|webkit] [address]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import * as browsers from "./silent.mjs";

const [kind = "chromium", address = "http://localhost:5222/"] = process.argv.slice(2);
process.chdir(new URL("..", import.meta.url).pathname);
mkdirSync(".shots", { recursive: true });
const browser = await browsers[kind].launch();
const SCREENS = {
  wide: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  lying: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};
/** What the page kept from another day. */
const open = async (screen, query = "", kept = {}, { broken = false, sound = "", ...more } = {}) => {
  const context = await browser.newContext({ ...SCREENS[screen], ...more }), page = await context.newPage(), errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await context.addInitScript(([kept, broken]) => {
    if (broken) Object.defineProperty(window, "localStorage", { get() { throw new DOMException("No", "SecurityError"); } });
    else if (!sessionStorage.visited) for (const [key, value] of Object.entries(kept)) localStorage.setItem(`jelly-snake.${key}`, value);
    if (!broken) sessionStorage.visited = 1;
  }, [kept, broken]);
  if (sound) await context.addInitScript((sound) => {
    window.heard = [];
    if (sound === "without a device") return void (window.AudioContext = class { constructor() { throw new DOMException("No", "NotSupportedError"); } });
    const start = AudioScheduledSourceNode.prototype.start, pan = Object.getOwnPropertyDescriptor(AudioParam.prototype, "value"), make = BaseAudioContext.prototype.createStereoPanner;
    AudioScheduledSourceNode.prototype.start = function (...all) { window.heard.push({ at: performance.now() }); return start.apply(this, all); };
    // Where a sound comes from tells which one it is.
    BaseAudioContext.prototype.createStereoPanner = function () {
      const panner = make.call(this), put = panner.pan;
      Object.defineProperty(put, "value", { get: () => pan.get.call(put), set: (value) => (window.heard.push({ at: performance.now(), pan: value }), pan.set.call(put, value)) });
      return panner;
    };
  }, sound);
  await page.goto(address + query);
  await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"), undefined, { polling: 50 });
  return { page, context, errors, name: screen };
};
const look = (page) => page.evaluate(() => {
  const text = (id) => document.getElementById(id).textContent, { truth, world } = window.jellysnake;
  return { phase: truth.phase, score: truth.score, world: world.family, seed: world.seed, line: text("line"), next: text("next"), name: text("name"), number: document.querySelector("#score b").textContent, open: document.querySelectorAll("#row .open").length, isRow: !document.getElementById("row").hidden, isWashing: window.jellysnake.wash.isOn };
});
const phase = (page, wanted, timeout = 30000) => page.waitForFunction((wanted) => window.jellysnake.truth.phase === wanted, wanted, { timeout, polling: "raf" });
const kept = (page) => page.evaluate(() => Object.fromEntries(["best", "fruits", "worlds"].map((key) => [key, localStorage.getItem(`jelly-snake.${key}`)])));
/** Eats at least so many, straight for each fruit, then goes for an edge. */
const eat = (page, least) => page.evaluate((least) => {
  const { jellysnake: { truth, picture } } = window, from = picture.toTable(0, 0), to = picture.toTable(innerWidth, innerHeight), point = innerWidth / (to.x - from.x);
  clearInterval(window.auto);
  window.auto = setInterval(() => {
    const { fruit, score } = truth;
    const at = score >= least || !fruit ? { x: 100, z: truth.head.z } : fruit;
    if (truth.phase === "running") document.getElementById("scene").dispatchEvent(new PointerEvent("pointermove", { bubbles: true, isPrimary: true, pointerType: "mouse", clientX: (at.x - from.x) * point, clientY: (at.z - from.z) * point }));
  }, 30);
}, least);
async function round(page, least) {
  if ((await look(page)).phase === "waiting") await page.keyboard.press("Space");
  await phase(page, "running", 2000);
  await eat(page, least);
  await phase(page, "over", 60000);
  await page.evaluate(() => clearInterval(window.auto));
  return look(page);
}
const press = (page, x, y) => (page.isTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
const done = async ({ context, errors, name }, what) => {
  assert.deepEqual(errors, []);
  await context.close();
  console.log(kind, name + ":", what);
};

for (const screen of ["wide", "phone", "lying"]) {
  // Somebody who was here before there were worlds.
  const one = await open(screen, "?fruits=38"), { page } = one;
  page.isTouch = screen !== "wide";
  const [x, y] = [SCREENS[screen].viewport.width * 0.7, SCREENS[screen].viewport.height * 0.75];
  let now = await look(page);
  assert.equal(now.world, "orchard"), assert.equal(now.isRow, false), assert.equal(now.name, "");
  assert.equal(now.line, "Eat. Grow. Don't bite yourself or the edge."), assert.equal(now.next, screen === "wide" ? "Click to play" : "Slide to play");
  now = await round(page, 2);
  assert.equal(now.world, "orchard", "the end is seen first"), assert.equal(now.line, "New best"), assert.equal(now.isRow, false), assert.equal(now.name, "");
  await page.waitForFunction(() => window.jellysnake.world.family === "midnight", undefined, { timeout: 3000, polling: "raf" });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `.shots/${kind}-${screen}-opening.png` });
  await page.waitForTimeout(2600);
  now = await look(page);
  assert.equal(now.line, "New world: Midnight"), assert.equal(now.isWashing, false), assert.equal(now.open, 2), assert.match(now.next, /^(Click|Space) to go there$/);
  if (page.isTouch) {
    // A finger that only rests there asks for nothing, but it is spoken to in its own words.
    for (const type of ["pointerdown", "pointerup"]) await page.evaluate((type) => document.getElementById("scene").dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerType: "touch", pointerId: 9, clientX: 100, clientY: 200 })), type), await page.waitForTimeout(500);
    now = await look(page);
    assert.equal(now.phase, "over"), assert.equal(now.next, "Tap to go there");
  }
  await page.screenshot({ path: `.shots/${kind}-${screen}-opened.png` });
  const { seed } = now;
  await press(page, x, y);
  await phase(page, "running", 500);
  now = await look(page);
  assert.equal(now.world, "midnight"), assert.equal(now.seed, seed, "the world that was seen is the one that is played");
  now = await round(page, 1);
  assert.match(now.name, /^Midnight/), assert.equal(now.isRow, true);
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `.shots/${kind}-${screen}-over.png` });
  // Everything has room.
  const boxes = await page.evaluate(() => ["name", "line", "next", "row", "save", "sound"].map((id) => {
    const { left, top, right, bottom } = document.getElementById(id).getBoundingClientRect(), range = document.createRange();
    range.selectNodeContents(document.getElementById(id));
    const own = id === "row" || id === "save" || id === "sound" ? { left, top, right, bottom } : range.getBoundingClientRect();
    return { id, left: own.left, top: own.top, right: own.right, bottom: own.bottom };
  }).concat({ id: "b", ...(({ left, right, top, bottom }) => ({ left, right, top: top + 0.12 * (bottom - top), bottom: bottom - 0.12 * (bottom - top) }))(document.querySelector("#score b").getBoundingClientRect()) }));
  for (const a of boxes) {
    assert.ok(a.left >= 0 && a.top >= 0 && a.right <= SCREENS[screen].viewport.width && a.bottom <= SCREENS[screen].viewport.height, `${a.id} is on the screen`);
    for (const b of boxes) if (a.id < b.id) assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top + 1 || b.bottom <= a.top + 1, `${a.id} and ${b.id} lie over each other: ${JSON.stringify([a, b])}`);
  }
  // A dark one tells, and starts nothing. An open one is entered.
  const drop = async (nth) => {
    const { x, y, width, height } = await page.locator("#row button").nth(nth).boundingBox();
    await press(page, x + width / 2, y + height / 2);
  };
  await drop(2);
  await page.waitForTimeout(120);
  now = await look(page);
  assert.equal(now.phase, "over"), assert.match(now.line, /^\d+ fruits to a new world$/);
  await drop(1);
  await phase(page, "running", 500);
  assert.equal((await look(page)).world, "midnight", "the same world again, if one wants it");
  // One stays there, also with a press outside the row, until one picks another.
  now = await round(page, 1);
  await page.waitForTimeout(450);
  assert.equal(await page.locator("#row button").nth(1).getAttribute("aria-current"), "true");
  await press(page, x, y);
  await phase(page, "running", 500);
  now = await look(page);
  assert.equal(now.world, "midnight"), assert.notEqual(now.seed, seed, "but it is another night"), assert.equal(now.isWashing, true);
  await round(page, 1);
  await page.waitForTimeout(900);
  await drop(0);
  await phase(page, "running", 500);
  now = await look(page);
  assert.equal(now.world, "orchard"), assert.equal(now.isWashing, true);
  await page.waitForTimeout(900);
  assert.equal((await look(page)).isWashing, false);
  assert.deepEqual(await kept(page), { best: null, fruits: null, worlds: null }, "a made-up memory is not kept");
  await done(one, "a world opens, is entered and left, and the row works");
}
{
  // Keys, and who does not wait for the opening.
  const one = await open("wide", "?fruits=39"), { page } = one;
  await round(page, 1);
  await page.waitForTimeout(450);
  await page.keyboard.press("Space");
  await phase(page, "running", 500);
  let now = await look(page);
  assert.equal(now.world, "midnight"), assert.equal(now.isWashing, true);
  now = await round(page, 1);
  await page.waitForTimeout(1300);
  assert.match((await look(page)).next, /for another$/);
  await page.locator("#row button").first().focus();
  await page.keyboard.press("Enter");
  await phase(page, "running", 500);
  assert.equal((await look(page)).world, "orchard");
  await done(one, "keys: ok");
}
{
  // Whoever clicks before the last piece has burst loses nothing.
  const one = await open("wide", "", { fruits: "39" }), { page } = one;
  await page.keyboard.press("Space");
  await eat(page, 1);
  await phase(page, "bitten");
  await page.waitForTimeout(430);
  const { score } = await look(page);
  await page.mouse.click(300, 300);
  await phase(page, "running", 200);
  assert.equal((await look(page)).world, "midnight"), assert.deepEqual(await kept(page), { best: String(score), fruits: String(39 + score), worlds: "orchard,midnight" });
  assert.equal(await page.textContent("#score i"), `best ${score}`);
  await done(one, "a click before the end: ok");
}
{
  // In the middle of the washing a click is as quick as ever.
  const one = await open("wide", "?fruits=39"), { page } = one;
  await round(page, 1);
  await page.waitForFunction(() => window.jellysnake.wash.isOn, undefined, { timeout: 3000, polling: "raf" });
  await page.waitForTimeout(150);
  await page.mouse.click(300, 300);
  await phase(page, "running", 200);
  await page.waitForTimeout(600);
  const now = await look(page);
  assert.equal(now.world, "midnight"), assert.equal(now.isWashing, false);
  await done(one, "a click in the middle of the opening: ok");
}
{
  // What is kept: an old visitor, a second visit, and somebody who leaves in the middle.
  const one = await open("wide", "", { best: "31" }), { page } = one;
  assert.equal(await page.textContent("#score i"), "best 31");
  let now = await round(page, 2);
  assert.equal(now.world, "orchard"), assert.match(now.line, /^\d+ more for your best$/);
  const first = Number((await kept(page)).fruits);
  assert.ok(first >= 2 && first <= now.score);
  await page.keyboard.press("Space");
  await phase(page, "running", 500);
  await eat(page, 100);
  await page.waitForFunction(() => window.jellysnake.truth.phase === "running" && window.jellysnake.truth.score >= 1, undefined, { timeout: 20000 });
  await page.evaluate(() => dispatchEvent(new Event("blur")));
  assert.ok(Number((await kept(page)).fruits) > first, "what was eaten counts for whoever leaves");
  await page.evaluate(() => (localStorage.setItem("jelly-snake.fruits", "41")));
  await page.reload();
  await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"));
  assert.equal((await look(page)).world, "orchard");
  await round(page, 1);
  await page.waitForFunction(() => window.jellysnake.world.family === "midnight", undefined, { timeout: 3000 });
  assert.equal((await kept(page)).worlds, "midnight,orchard"), assert.equal((await kept(page)).best, "31");
  await page.reload();
  await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"));
  now = await look(page);
  assert.equal(now.world, "orchard"), assert.equal(now.isRow, false);
  now = await round(page, 1);
  assert.equal(now.open, 2), assert.match(now.name, /^Orchard/);
  await done(one, "kept: ok");
}
for (const [what, before, more] of [["nonsense", { best: "x", fruits: "-3e999", worlds: "{},,<b>,MIDNIGHT" }, {}], ["none at all", {}, { broken: true }]]) {
  const one = await open("wide", "", before, more), { page } = one;
  const now = await round(page, 1);
  assert.equal(now.world, "orchard"), assert.equal(now.line, "New best");
  await page.waitForTimeout(450);
  await page.keyboard.press("Space");
  await phase(page, "running", 500);
  await done(one, `memory of ${what}: ok`);
}
{
  // Without a pick it goes on in another one, and never in the same twice.
  const one = await open("wide", "?fruits=120"), { page } = one, seen = [];
  for (let i = 0; i < 6; i++) {
    await round(page, 0);
    seen.push((await look(page)).world);
    await page.waitForTimeout(450);
    await page.mouse.click(300, 300);
    await phase(page, "running", 500);
  }
  assert.ok(seen.every((family, i) => family !== seen[i - 1]) && new Set(seen).size > 1, seen.join());
  await done(one, `from one to the next, ${seen.join(", ")}: ok`);
}
{
  // An old visitor of the first three worlds has them all.
  const one = await open("wide", "", { opened: "3", fruits: "130", best: "20" });
  assert.equal((await round(one.page, 0)).open, 3);
  await done(one, "three worlds from before: ok");
}
const all = await (async () => {
  const { page, context } = await open("wide"), all = await page.evaluate(() => document.querySelectorAll("#row button").length);
  await context.close();
  return all;
})();
if (all === 12) for (const screen of ["wide", "phone", "lying"]) {
  // The end of the way.
  const one = await open(screen, "?fruits=3799"), { page } = one, letters = () => page.evaluate(() => Number(getComputedStyle(document.getElementById("score")).opacity));
  page.isTouch = screen !== "wide";
  await round(page, 1);
  await page.waitForTimeout(500);
  // In a hurry one gets there sooner, but not past it.
  await press(page, 100, 300);
  await page.waitForTimeout(900);
  let now = await look(page);
  assert.equal(now.phase, "over"), assert.equal(now.world, "galaxy"), assert.equal(await letters(), 0);
  await page.screenshot({ path: `.shots/${kind}-${screen}-last.png` });
  await page.waitForFunction(() => !window.jellysnake.wash.isOn, undefined, { timeout: 5000 });
  await page.waitForTimeout(4200);
  now = await look(page);
  assert.equal(now.line, "The last world: Galaxy"), assert.equal(now.open, 12), assert.equal(await letters(), 1);
  await page.screenshot({ path: `.shots/${kind}-${screen}-twelve.png` });
  const drops = await page.evaluate(() => [...document.querySelectorAll("#row button")].map((drop) => (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(drop.getBoundingClientRect())));
  for (const { left, top, right, bottom } of drops) assert.ok(right - left > 40 && bottom - top >= 44 && left >= 0 && right <= SCREENS[screen].viewport.width - 44, "room for a finger");
  for (const nth of [3, 11]) {
    const { left, top, right, bottom } = drops[nth];
    await press(page, (left + right) / 2, (top + bottom) / 2);
    await phase(page, "running", 500);
    assert.equal((await look(page)).world, ["orchard", "midnight", "sweets", "lagoon", "tea", "jungle", "ice", "lava", "ink", "arcade", "treasure", "galaxy"][nth]);
    await round(page, 0);
    await page.waitForTimeout(1300);
  }
  await done(one, "the last world, and twelve drops: ok");
}
for (const how of ["heard", "muted", "without a device"]) {
  // Four notes as a world opens, water as another one washes in, and nothing breaks where there is no sound.
  const one = await open("wide", "?fruits=39", how === "muted" ? { muted: "1" } : {}, { sound: how }), { page } = one;
  const heard = () => page.evaluate(() => window.heard.splice(0));
  await round(page, 1);
  await page.waitForTimeout(1000);
  await heard();
  const opening = await page.evaluate(async () => {
    while (window.jellysnake.world.family === "orchard") await new Promise(requestAnimationFrame);
    const seen = performance.now();
    await new Promise((done) => setTimeout(done, 300));
    return window.heard.splice(0).map(({ at, ...rest }) => ({ ...rest, late: at - seen }));
  });
  const isHeard = how === "heard", pans = (all) => [...new Set(all.filter(({ pan }) => pan !== undefined).map(({ pan }) => +pan.toFixed(2)))];
  if (isHeard) assert.deepEqual(pans(opening), [-0.48, -0.16, 0.16, 0.48], "four notes from left to right"), assert.ok(opening.every(({ late }) => Math.abs(late) < 40), "with the first picture of it");
  else assert.deepEqual(opening, []);
  await page.waitForTimeout(400);
  await page.keyboard.press("Space");
  await phase(page, "running", 500);
  await page.waitForTimeout(60);
  const into = await heard();
  assert.equal(into.length > 0, isHeard), assert.ok(!into.some(({ pan }) => pan === -0.75), "no water where nothing washes in");
  await round(page, 1);
  await page.waitForTimeout(450);
  await heard();
  await page.keyboard.press("Space");
  await phase(page, "running", 500);
  await page.waitForTimeout(60);
  assert.equal((await heard()).some(({ pan }) => pan === -0.75), isHeard, "water crosses the field with the wash");
  await done(one, `sound ${how}: ok`);
}
{
  // The line when the next world is near, and `?world=`.
  const one = await open("wide", "?fruits=100&best=60"), { page } = one;
  assert.match((await round(page, 1)).line, /^\d fruits? to a new world$/);
  await done(one, "near: ok");
  const two = await open("wide", "?world=sweets&seed=5&fruits=0");
  assert.equal((await look(two.page)).world, "sweets");
  await two.page.screenshot({ path: `.shots/${kind}-sweets.png` });
  const now = await round(two.page, 1);
  assert.match(now.name, /^Sweet shop/), assert.equal(now.isRow, false);
  await two.page.waitForTimeout(450);
  await two.page.mouse.click(300, 300);
  await phase(two.page, "running", 500);
  assert.equal((await look(two.page)).world, "sweets");
  await done(two, "looking at one world: ok");
  const three = await open("wide", "?fruits=39", {}, { reducedMotion: "reduce" });
  await round(three.page, 1);
  await three.page.waitForFunction(() => window.jellysnake.world.family === "midnight", undefined, { timeout: 3000 });
  await three.page.waitForTimeout(700);
  assert.equal((await look(three.page)).isWashing, false);
  await done(three, "less motion: ok");
}
await browser.close();
