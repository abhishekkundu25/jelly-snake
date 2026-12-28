// Usage: node scripts/body-film.mjs <name> "<query>" [seconds] [from] [every]
// Films tests/body.html picture by picture into .shots/body/<name>.mp4, with a sheet of single pictures beside it (every so many of them).
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "./silent.mjs";

const [name, query, seconds = "6", from = "0", every = "2"] = process.argv.slice(2);
const folder = ".shots/body";
mkdirSync(folder, { recursive: true });
// Its own server, which does not load the page again when somebody saves a file.
const server = await createServer({ server: { port: 5221, hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 960, height: 640 } });
page.on("pageerror", (e) => console.log(e.message));
page.on("console", (m) => m.type() === "error" && console.log(m.text()));
await page.goto(`${server.resolvedUrls.local[0]}tests/body.html?film=1&${query}`);
await page.waitForFunction("window.advance");
const film = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", "60", "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", `${folder}/${name}.mp4`], { stdio: ["pipe", "ignore", "inherit"] });
const shots = [];
for (let i = 0; i < seconds * 60; i++) {
  const url = await page.evaluate(() => (advance(1), document.querySelector("canvas").toDataURL("image/jpeg", 0.92)));
  const picture = Buffer.from(url.split(",")[1], "base64");
  if (!film.stdin.write(picture)) await once(film.stdin, "drain");
  if (i >= from * 60 && (i - from * 60) % every === 0 && shots.length < 12) shots.push(picture);
}
film.stdin.end();
await once(film, "exit");
const costs = await page.evaluate(() => costs.slice(30).sort((a, b) => a - b));
console.log(`${name}: middle ${costs[costs.length >> 1].toFixed(2)} ms, 99 of 100 below ${costs[Math.floor(costs.length * 0.99)].toFixed(2)} ms, length ${await page.evaluate(() => rules.truth.length)}`);
shots.forEach((shot, i) => writeFileSync(`${folder}/${name}-${String(i).padStart(2, "0")}.jpg`, shot));
const sheet = spawn("ffmpeg", ["-v", "error", "-y", "-i", `${folder}/${name}-%02d.jpg`, "-vf", "scale=640:-1,tile=3x4", `${folder}/${name}.jpg`], { stdio: "inherit" });
await once(sheet, "exit");
await browser.close();
await server.close();
