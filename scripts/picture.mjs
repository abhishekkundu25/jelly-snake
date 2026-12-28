// Usage: node scripts/picture.mjs <play.mjs> [--size 1440x900] [--ratio 2] [--out .builds/picture] [--port 5212] [--query length=30] [--browser chromium|webkit]
// Opens the picture alone (src/picture/look) in a headless browser and hands it to a script, a function of { page, play, shoot, sheet }.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { createServer } from "vite";
import { chromium, webkit } from "./silent.mjs";

const args = process.argv.slice(2);
const option = (name, usual) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : usual);
const [width, height] = option("--size", "1440x900").split("x").map(Number), ratio = Number(option("--ratio", 2)), out = resolve(option("--out", ".builds/picture"));
const port = Number(option("--port", 5212)), query = option("--query", ""), kind = option("--browser", "chromium");
const { default: act } = await import(resolve(args[0]));
const server = await createServer({ root: resolve(import.meta.dirname, ".."), configFile: false, logLevel: "error", cacheDir: ".builds/vite-picture", server: { port, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = kind === "webkit" ? await webkit.launch() : await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio });
  const said = new Set();
  const say = (text) => said.has(text) || (said.add(text), console.log(text));
  page.on("pageerror", (error) => say(`error: ${error.stack}`));
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && say(message.text().slice(0, 3000)));
  await page.goto(`http://localhost:${port}/src/picture/look/index.html?${query}`);
  await page.waitForFunction(() => window.look?.picture.isReady, null, { timeout: 60000 });
  mkdirSync(out, { recursive: true });
  /** Goes on by so many pictures of 1/60 s and draws the last few. Returns all events. */
  const play = (frames, drawn = 1) => page.evaluate(([frames, drawn]) => {
    const all = [];
    for (let i = 0; i < frames; i++) {
      all.push(...window.look.step(1 / 60).map((event) => ({ frame: i, ...event })));
      if (i >= frames - drawn) window.look.draw(1 / 60);
    }
    return new Promise((done) => requestAnimationFrame(() => (window.look.step(0), window.look.draw(0), setTimeout(() => done(all), 20))));
  }, [frames, drawn]);
  const shoot = (name, options = {}) => page.screenshot({ ...(name && { path: join(out, `${name}.png`) }), ...options });
  /** Several pictures side by side in one file, each { label, data }. */
  const sheet = async (name, shots, { columns = 3, wide = 640 } = {}) => {
    const board = await browser.newPage({ viewport: { width: columns * wide, height: 100 } });
    await board.setContent(`<style>body{margin:0;background:#000;display:grid;grid-template-columns:repeat(${columns},${wide}px)}figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:8px;top:6px;font:15px system-ui;color:#fff;text-shadow:0 0 4px #000}</style>${shots.map(({ label, data }) => `<figure><img src="data:image/png;base64,${data.toString("base64")}"><figcaption>${label}</figcaption></figure>`).join("")}`);
    await board.waitForFunction(() => [...document.images].every((image) => image.complete));
    await board.screenshot({ path: join(out, `${name}.png`), fullPage: true });
    await board.close();
  };
  await act({ page, browser, width, height, ratio, out, play, shoot, sheet });
} finally {
  await browser.close();
  await server.close();
}
