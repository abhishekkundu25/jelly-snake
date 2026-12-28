// node tests/sound.mjs [--webkit] [--spectrum]
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import { chromium, webkit } from "../scripts/silent.mjs";
import { createBody } from "../src/body/index.ts";
import { createRules } from "../src/rules/index.ts";

const rate = 48000;
const engine = process.argv.includes("--webkit") ? webkit : chromium;

async function bundle(entry) {
  const [result] = await build({
    configFile: false, publicDir: false, logLevel: "error",
    build: { write: false, lib: { entry, name: "snake", formats: ["iife"] } },
  });
  return result.output[0].code;
}

function record(seed) {
  const game = createRules({ seed, best: 6 }), frames = [];
  game.restart(seed, true);
  const { truth } = game, body = createBody();
  for (let i = 0; i < 5400; i++) {
    const { head, fruit } = truth;
    const events = game.step(1 / 60, fruit && { x: fruit.x - head.x, z: fruit.z - head.z });
    body.step(1 / 60, truth, game.lumps, events);
    const { phase, heat, length, dish, press } = truth;
    const { spineCount } = body;
    frames.push({
      truth: { phase, heat, length, dish, score: truth.score, press: { ...press }, head: { ...head } },
      lumps: game.lumps.map(l => ({ ...l })), events: [...events],
      body: { spine: Array.from(body.spine.slice(0, spineCount * 4)), spineCount, touches: body.touches.map(t => ({ ...t })) },
    });
    if (phase === "over") break;
  }
  assert.equal(truth.phase, "over");
  const events = frames.flatMap(f => f.events);
  console.log("Recorded round", { seed, seconds: frames.length / 60, score: truth.score,
    bites: events.filter(e => e.kind === "gulp").length, big: events.filter(e => e.kind === "gulp" && e.fruit.big).length,
    escapes: events.filter(e => e.kind === "escaped").length,
    selfContactFrames: frames.filter(f => f.body.touches.some(t => t.against === "self")).length,
    rare: events.filter(e => e.kind === "gulp" && e.fruit.rare).length });
  return frames;
}

function cues() {
  return Array.from({ length: 960 }, (_, i) => {
    const events = [];
    const heat = Math.min(1, i / 480);
    if (i <= 480 && !(i % 60)) events.push({ kind: "gulp", fruit: {} });
    const touches = [];
    if (i === 16) events.push({ kind: "grown", colour: 0 });
    if (i === 29) touches.push({ against: "self", speed: 3, x: 6 });
    if (i === 540) events.push({ kind: "gulp", fruit: { big: true } });
    if (i === 600) events.push({ kind: "gulp", fruit: { rare: true } });
    if (i === 660) events.push({ kind: "press", against: "self" });
    if (i === 671) events.push({ kind: "escaped" });
    if (i === 690) events.push({ kind: "grown" });
    if (i === 720) events.push({ kind: "place", step: 1 });
    if (i === 780) events.push({ kind: "gulp", fruit: {} });
    if (i === 840) events.push({ kind: "gulp", fruit: { rare: true, big: true } }, { kind: "grown", big: true },
      { kind: "press", against: "rim" }, { kind: "best" }, { kind: "place", step: 2 });
    return { events, truth: { phase: "running", heat, length: 4, dish: { halfWidth: 12 }, head: { x: 0 }, press: { depth: .96 } },
      body: { spine: [-6, 0, 0, .5], spineCount: 1, touches }, lumps: i === 12 ? [{ at: 2 }] : [] };
  });
}

async function render({ rate, frames }) {
  let seed = 247;
  Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const ctx = new OfflineAudioContext(2, (frames.length + 120) * rate / 60, rate);
  const music = window.snake.score(ctx);
  const times = [];
  for (let i = 0; i < frames.length + 120; i++) {
    const { truth, lumps, body, events } = frames[i] ?? frames.at(-1);
    const start = performance.now();
    music.hear(i / 60 + .004, 1 / 60, truth, lumps, body, i < frames.length ? events : []);
    times.push(performance.now() - start);
  }
  const slowest = times.indexOf(Math.max(...times));
  times.sort((a, b) => a - b);
  const buffer = await ctx.startRendering();
  const pcm = new Float32Array(buffer.length * 2);
  for (let c = 0; c < 2; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < channel.length; i++) pcm[2 * i + c] = channel[i];
  }
  const bytes = new Uint8Array(pcm.buffer);
  let data = "";
  for (let i = 0; i < bytes.length; i += 24576) data += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)));
  return { data, slowest, p99: times[Math.floor(times.length * .99)], worst: times.at(-1), mean: times.reduce((a, b) => a + b) / times.length };
}

function ffmpeg(pcm, args) {
  const result = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-f", "f32le", "-ar", String(rate), "-ac", "2", "-i", "-", ...args], {
    input: pcm, maxBuffer: 64 << 20,
  });
  assert.equal(result.status, 0, result.stderr.toString());
  return result;
}

function meter(pcm, filters = "") {
  const report = ffmpeg(pcm, ["-af", filters + "ebur128=peak=true", "-f", "null", "-"]).stderr.toString().split("Summary:").at(-1);
  const lufs = Number(report.match(/I:\s+([-.\d]+)/)[1]), peak = Number(report.match(/Peak:\s+([-.\d]+)/)[1]);
  assert.ok(peak <= -3.8 && lufs < -15.8 && lufs > -40, report);
  return { lufs, peak };
}

function rms(pcm, time, length) {
  const start = Math.round(time * rate) * 2, n = Math.round(length * rate) * 2;
  let power = 0;
  for (let i = start; i < start + n; i++) power += pcm[i] ** 2;
  return 10 * Math.log10(power / n);
}

function checkScale(pcm) {
  const expected = [294, 330, 370, 440, 494, 587, 659, 740, 880, 740];
  const pitches = expected.map((hz, i) => {
    const start = 2 * ((i === 9 ? 13 : i) * rate + .087 * rate);
    let peak = 0, loudest = 0;
    for (let f = 160; f <= 1050; f += 2) {
      const angle = 2 * Math.PI * f / rate;
      let x = 0, y = 0;
      for (let j = 0; j < .1 * rate; j += 4) {
        const sample = pcm[start + j * 2];
        x += sample * Math.cos(angle * j);
        y += sample * Math.sin(angle * j);
      }
      if (x * x + y * y > loudest) { loudest = x * x + y * y; peak = f; }
    }
    assert.ok(Math.abs(peak / hz - 1) < .025, [hz, peak]);
    return peak;
  });
  const pull = rms(pcm, .004, .025), pop = rms(pcm, .034, .065), big = rms(pcm, 9.034, .18);
  assert.ok(pull > -42 && pop - pull > 4 && big > rms(pcm, 8.034, .18));
  const contact = rms(pcm, .49, .06);
  assert.ok(contact > -50 && contact < pop - 10);
  console.log({ pitches, pull, pop, big, contact });
}

async function checkDevice(page) {
  await page.evaluate(() => {
    window.AudioContext = class extends AudioContext {
      constructor(options) {
        super(options);
        if (this.destination.gain?.value !== 0) throw Error("Missing silent output");
        window.device = this;
      }
    };
    localStorage.setItem("jelly-snake.muted", "1");
    const sound = window.sound = window.snake.createSound();
    if (!sound.muted || window.device) throw Error("Muted load opened a device");
    window.bite = () => sound.hear(1 / 60, { heat: 0, length: 4, dish: { halfWidth: 12 }, head: { x: 0 } }, [], {}, [{ kind: "gulp", fruit: {} }]);
    window.addEventListener("touchend", () => { sound.muted = false; sound.unlock(); window.bite(); });
  });
  const state = s => page.waitForFunction(s => window.device?.state === s, s, { timeout: 4000 });
  await page.touchscreen.tap(70, 70);
  await state("running");
  await state("suspended");
  await page.evaluate(() => window.bite());
  await state("running");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    window.bite();
  });
  await state("suspended");
  await page.evaluate(() => { delete document.hidden; window.bite(); });
  await state("running");
  await page.evaluate(() => {
    window.sound.muted = true;
    window.device.createGain = () => { throw Error("A muted event made a voice"); };
    window.bite();
    if (localStorage.getItem("jelly-snake.muted") !== "1") throw Error("Mute did not stick");
  });
  await state("suspended");
  console.log("Touch, idle sleep, hidden page, wake on bite and remembered mute passed");
}

const source = await bundle("src/sound/index.ts");
const packed = gzipSync(source).length;
assert.ok(packed < 12000);
console.log(engine === webkit ? "WebKit" : "Chromium", { packed });
const browser = await engine.launch();
try {
  const page = await browser.newPage({ hasTouch: true });
  await page.route("http://127.0.0.1:5215/", route => route.fulfill({ contentType: "text/html", body: "<!doctype html>",
    headers: { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" } }));
  await page.goto("http://127.0.0.1:5215/");
  await page.addScriptTag({ content: source });
  await checkDevice(page);
  await page.addScriptTag({ content: await bundle("src/sound/score.ts") });
  for (const [name, frames] of [["cues", cues()], ["round", record(20)]]) {
    const { data, ...ms } = await page.evaluate(render, { rate, frames });
    const raw = Buffer.from(data, "base64");
    const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    const phone = "highpass=f=300,highpass=f=300,";
    const highs = ffmpeg(raw, ["-af", "highpass=f=4000,highpass=f=4000", "-f", "f32le", "-"]).stdout;
    const seconds = pcm.length / rate / 2;
    const above4k = rms(new Float32Array(highs.buffer, highs.byteOffset, highs.length / 4), 0, seconds) - rms(pcm, 0, seconds);
    console.log(name, { ...ms, ...meter(raw), phone: meter(raw, phone), above4k });
    assert.ok(above4k < -25 && ms.p99 < .3);
    if (name === "cues") checkScale(pcm);
    if (process.argv.includes("--spectrum")) ffmpeg(raw, ["-lavfi", "showspectrumpic=s=1500x500:scale=log:stop=3000", "-frames:v", "1", "-y", "tests/sound-" + name + ".png"]);
  }
} finally {
  await browser.close();
}
