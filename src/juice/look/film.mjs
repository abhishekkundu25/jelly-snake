// Usage: node src/juice/look/film.mjs <name> [--length 30] [--frames 90] [--every 2] [--do "0:eat 40:big 60:fall"] [--size 1440x900] [--close] [--ratio 1] [--from 0] [--columns 4]
// Plays the page headless, picture by picture, and writes a film and a sheet of it to .builds/juice/<name>.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "../../../scripts/silent.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const name = args[0], [width, height] = option("--size", "1440x900").split("x").map(Number), frames = Number(option("--frames", 90)), every = Number(option("--every", 2)), from = Number(option("--from", 0));
const acts = option("--do", "0:eat").split(" ").filter(Boolean).map((one) => one.split(":"));
const out = `.builds/juice/${name}`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 5214, strictPort: true, hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(option("--ratio", 1)) });
  page.on("pageerror", (error) => console.log("error:", error.stack));
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && console.log(message.text().slice(0, 2000)));
  await page.goto(`http://localhost:5214/src/juice/look/index.html?still&length=${option("--length", 30)}${args.includes("--close") ? "&close=1" : ""}`);
  await page.waitForFunction(() => window.look);
  const times = [];
  for (let frame = 0; frame < frames; frame++) {
    const now = acts.filter(([at]) => Number(at) === frame).map(([, act]) => act);
    times.push(await page.evaluate(([now, seen]) => {
      const { look } = window;
      for (const act of now) {
        if (act.startsWith("eat")) look.actor.eat(false, false, Number(act.slice(3) || 3));
        if (act.startsWith("big")) look.actor.eat(true, false, Number(act.slice(3) || 1));
        if (act === "rare") look.actor.eat(false, true);
        if (act === "best") look.actor.events.push({ kind: "best" });
        if (act === "fall") look.actor.fall();
      }
      const took = look.step(1 / 60);
      if (seen) look.draw();
      return took;
    }, [now, frame >= from]));
    if (frame >= from) await page.screenshot({ path: `${out}/${String(frame - from).padStart(4, "0")}.png` });
  }
  const sorted = [...times].sort((a, b) => a - b);
  console.log(`step ms: middle ${sorted[sorted.length >> 1].toFixed(2)}, 95% ${sorted[Math.floor(0.95 * sorted.length)].toFixed(2)}, worst ${sorted.at(-1).toFixed(2)}`);
} finally {
  await browser.close();
  await server.close();
}
const run = (...rest) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "60", "-i", `${out}/%04d.png`, ...rest]);
run("-pix_fmt", "yuv420p", "-crf", "16", `${out}.mp4`);
const columns = Number(option("--columns", 4)), rows = Math.ceil((frames - from) / every / columns);
run("-vf", `select=not(mod(n\\,${every})),scale=${option("--wide", 640)}:-1,tile=${columns}x${rows}`, "-frames:v", "1", "-fps_mode", "vfr", `${out}.png`);
console.log(`${out}.mp4 ${out}.png`);
