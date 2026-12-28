// Usage: node src/juice/look/film.mjs <name> [--length 30] [--frames 90] [--every 2] [--do "0:3 40:big1 60:fall"] [--size 1440x900] [--ratio 1] [--from 0] [--columns 4]
// Plays the page headless, picture by picture, and writes a film and a sheet of it to .builds/juice/<name>.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "../../../scripts/silent.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const name = args[0], [width, height] = option("--size", "1440x900").split("x").map(Number), frames = Number(option("--frames", 90)), every = Number(option("--every", 2)), from = Number(option("--from", 0));
const acts = option("--do", "0:3").split(" ").filter(Boolean).map((one) => one.split(":"));
const out = `.builds/juice/${name}`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
// To try something in a shader before asking for it: --try patch.mjs, which exports [path end, old, new] lists.
const patches = args.includes("--try") ? (await import(`${process.cwd()}/${option("--try")}`)).default : [];
const patched = { name: "patched", enforce: "pre", async load(id) {
  const mine = patches.filter(([end]) => id.split("?")[0].endsWith(end));
  if (mine.length === 0) return;
  let text = readFileSync(id.split("?")[0], "utf8");
  for (const [end, old, now] of mine) text.includes(old) ? (text = text.replace(old, now)) : console.log(`not found in ${end}: ${old}`);
  return `export default ${JSON.stringify(text)}`;
} };
const server = await createServer({ plugins: [patched], server: { port: 5214, strictPort: true, hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(option("--ratio", 1)) });
  page.on("pageerror", (error) => console.log("error:", error.stack));
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && console.log(message.text().slice(0, 2000)));
  await page.goto(`http://localhost:5214/src/juice/look/index.html?still&length=${option("--length", 30)}`);
  // The picture begins with a simple jelly, and goes over to the full one only when nobody plays.
  await page.waitForFunction(() => window.look);
  await page.evaluate(async () => {
    const { look } = window, { truth } = look.actor, { phase } = truth;
    truth.phase = "waiting";
    for (let i = 0; i < 60; i++) look.draw(0), await new Promise((done) => setTimeout(done, 40));
    truth.phase = phase;
  });
  const times = [];
  for (let frame = 0; frame < frames; frame++) {
    const now = acts.filter(([at]) => Number(at) === frame).map(([, act]) => act);
    const [took, told] = await page.evaluate(([now, seen]) => {
      const { look } = window;
      for (const what of now) look.act(what);
      const took = look.step(1 / 60);
      if (seen) look.draw();
      return [took, look.events.map(({ kind }) => kind)];
    }, [now, frame >= from]);
    times.push(took);
    if (told.length > 0) console.log(frame, told.join(" "));
    if (frame >= from) await page.screenshot({ path: `${out}/${String(frame - from).padStart(4, "0")}.png` });
  }
  console.log(`ready in ${(await page.evaluate(() => window.look.ready)).toFixed(0)} ms`);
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
