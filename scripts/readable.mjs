// Letters, the glint at the edge and the dimmed ground outside the field, measured in every world and mood, wide and upright,
// and laid side by side for the eye: node scripts/readable.mjs [address] [wide|upright|both]
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "./silent.mjs";

const [address = "http://localhost:5222/", which = "both"] = process.argv.slice(2);
process.chdir(new URL("..", import.meta.url).pathname);
mkdirSync(".shots", { recursive: true });
const SHAPES = { wide: { size: [1000, 640], other: [700, 640], key: "ArrowUp" }, upright: { size: [390, 700], other: [390, 460], key: "ArrowLeft" } };
/** Least contrast of letters, by a tenth of their points, and how much lighter or darker the glint and the ground outside have to be. */
const LEAST = { letters: 4.5, glint: 0.09, outside: 0.08 };
const pixels = (png) => {
  const { stdout } = spawnSync("ffmpeg", ["-loglevel", "error", "-i", "-", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { input: png, maxBuffer: 1e9 });
  return stdout;
};
const linear = Array.from({ length: 256 }, (_, v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
const light = (all, i) => 0.2126 * linear[all[3 * i]] + 0.7152 * linear[all[3 * i + 1]] + 0.0722 * linear[all[3 * i + 2]];
/** As bright as the eye finds it, 0 to 1. */
const bright = (all, i) => Math.cbrt(light(all, i));
const part = (list, share) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * share)] ?? NaN;
const browser = await chromium.launch(), faults = [];
const context = await browser.newContext({ deviceScaleFactor: 1 });
await context.addInitScript(() => {
  let now = 0, next = [];
  performance.now = () => now;
  window.requestAnimationFrame = (call) => next.push(call);
  window.advance = (pictures = 1) => {
    for (let i = 0; i < pictures; i++) {
      now += 1000 / 60;
      const calls = next;
      next = [];
      for (const call of calls) call(now);
    }
  };
  window.press = (code) => {
    const event = new KeyboardEvent("keydown", { bubbles: true, code });
    Object.defineProperty(event, "timeStamp", { value: now + 1 });
    window.dispatchEvent(event);
  };
});
const page = await context.newPage();
page.on("pageerror", (error) => faults.push(String(error)));
const shot = async (style = "") => {
  const own = style && (await page.addStyleTag({ content: style })), png = await page.screenshot();
  if (own) await own.evaluate((node) => node.remove());
  return png;
};
/** How much letters stand out from what lies around them just where they are: their halo, and the ground through it. */
const letters = async (id) => {
  const { box, ink } = await page.evaluate((id) => { const range = document.createRange(), node = document.getElementById(id); range.selectNodeContents(node); const { left, top, right, bottom } = range.getBoundingClientRect(); return { box: { left, top, right, bottom }, ink: getComputedStyle(node).color.match(/[\d.]+/g).slice(0, 3).map(Number) }; }, id), { width } = page.viewportSize();
  const still = `* { transition: none !important; animation: none !important } .over #next { opacity: 1 }`, a = pixels(await shot(still)), b = pixels(await shot(`${still} #field * { color: transparent !important }`)), ratios = [];
  for (let y = Math.max(0, Math.floor(box.top)); y < box.bottom; y++) for (let x = Math.max(0, Math.floor(box.left)); x < Math.min(width, box.right); x++) {
    const i = x + y * width;
    // Only what is letter and nothing else, not its soft rim.
    if (ink.some((v, k) => Math.abs(a[3 * i + k] - v) > 12)) continue;
    const [low, high] = [light(a, i), light(b, i)].sort((p, q) => p - q);
    ratios.push((high + 0.05) / (low + 0.05));
  }
  return ratios.length < 20 ? 1 : part(ratios, 0.05);
};
for (const shape of which === "both" ? Object.keys(SHAPES) : [which]) {
  const { size: [width, height], other, key } = SHAPES[shape], sheets = { start: [], edge: [], outside: [] };
  let worst = { letters: 99, glint: 99, outside: 99 };
  await page.setViewportSize({ width, height });
  await page.goto(address);
  await page.waitForFunction(() => (window.advance(), window.jellysnake), null, { polling: 5 });
  for (const { family } of await page.evaluate(() => window.jellysnake.way.map(({ family }) => ({ family })))) for (const [mood, length] of [4, 25, 50, 75, 100].entries()) {
    await page.setViewportSize({ width, height });
    await page.goto(`${address}?world=${family}&seed=${mood}&length=${length}&best=${length + 1}`);
    await page.waitForFunction(() => (window.advance(), window.jellysnake && !document.getElementById("wake")), null, { polling: 5 });
    const told = { family, mood };
    // The room turns to its mood within four seconds.
    await page.evaluate(() => window.advance(300));
    [told.line, told.next] = [await letters("line"), await letters("next")];
    sheets.start.push([`${family} ${mood}`, await shot()]);
    await page.evaluate((key) => {
      window.press("Space"), window.advance(2), window.press(key);
      for (let i = 0; i < 400 && window.jellysnake.truth.phase === "running" && !(Number(document.getElementById("glint").style.opacity) > 0.7); i++) window.advance();
    }, key);
    told.score = await letters("score");
    {
      const a = pixels(await shot()), b = pixels(await shot("#glint { visibility: hidden }")), all = [];
      for (let i = 0; i < width * height; i++) { const off = Math.abs(bright(a, i) - bright(b, i)); if (off > 0.02) all.push(off); }
      // The brightest line of it, and that there is enough of it.
      told.glint = all.length > 300 ? part(all, 0.9) : 0;
      sheets.edge.push([`${family} ${mood}`, await shot()]);
    }
    // Another shape of the page in the middle of the round.
    await page.setViewportSize({ width: other[0], height: other[1] });
    await page.waitForFunction((width) => innerWidth === width, other[0]);
    await new Promise((done) => setTimeout(done, 60));
    await page.evaluate(() => window.advance(2));
    const wall = await page.evaluate(() => (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(document.getElementById("wall").getBoundingClientRect()));
    if (wall.right - wall.left > 50) {
      const a = pixels(await shot()), b = pixels(await shot("#wall { visibility: hidden }")), all = [], beside = (x, y) => all.push(Math.abs(bright(a, x + y * other[0]) - bright(b, x + y * other[0])));
      for (let x = 0; x < other[0]; x += 3) for (let y = 0; y < other[1]; y += 3) if (x < wall.left - 5 || x > wall.right + 5 || y < wall.top - 5 || y > wall.bottom + 5) beside(x, y);
      told.outside = all.length ? part(all, 0.1) : NaN;
      sheets.outside.push([`${family} ${mood}`, await shot()]);
    }
    worst = { letters: Math.min(worst.letters, told.line, told.next, told.score), glint: Math.min(worst.glint, told.glint), outside: Math.min(worst.outside, told.outside ?? 99) };
    if (Math.min(told.line, told.next, told.score) < LEAST.letters || told.glint < LEAST.glint || !(told.outside >= LEAST.outside)) {
      for (const [name, value] of Object.entries(told)) if (typeof value === "number" && name !== "mood") told[name] = +value.toFixed(2);
      faults.push(JSON.stringify(told));
    }
  }
  console.log(shape, "worst:", JSON.stringify(worst, (_, value) => (typeof value === "number" ? +value.toFixed(2) : value)));
  const sheet = await context.newPage();
  await sheet.setViewportSize({ width: 2000, height: 1200 });
  for (const [name, shots] of Object.entries(sheets)) {
    await sheet.setContent(`<body style="margin:0;background:#000;color:#fff;font:12px system-ui;display:grid;grid-template-columns:repeat(${shape === "wide" ? 5 : 10},1fr);gap:3px">${shots.map(([text, png]) => `<div>${text}<br><img style="width:100%" src="data:image/png;base64,${png.toString("base64")}"></div>`).join("")}`);
    await sheet.screenshot({ path: `.shots/readable-${shape}-${name}.jpg`, type: "jpeg", quality: 85, fullPage: true });
  }
  await sheet.close();
}
await browser.close();
console.log(faults.join("\n"));
assert.equal(faults.length, 0);
