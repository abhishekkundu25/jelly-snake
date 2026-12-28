// node tests/sound.mjs [--webkit] [--spectrum]
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import { chromium, webkit } from "../scripts/silent.mjs";

const rate = 48000;
const engine = process.argv.includes("--webkit") ? webkit : chromium;

async function bundle(entry) {
  const [result] = await build({
    configFile: false, publicDir: false, logLevel: "error",
    build: { write: false, lib: { entry, name: "snake", formats: ["iife"] } },
  });
  return result.output[0].code;
}

function cues() {
  return Array.from({ length: 1320 }, (_, i) => {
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
    if (i === 1080 || i === 1200) events.push({ kind: "bitten", against: "self", time: i === 1080 ? .75 : 1.4 });
    return { events, truth: { phase: i < 1080 ? "running" : "bitten", heat, length: 4, score: 4, dish: { halfWidth: 12 }, head: { x: 0 }, press: i >= 660 && i < 671 ? { depth: .96, against: "self", x: 0 } : { depth: 0, against: "none" } },
      body: { spine: [-6, 0, 0, .5], spineCount: 1, touches }, lumps: i === 12 || i === 1020 ? [{ at: 2 }] : [] };
  });
}

function moments() {
  return Array.from({ length: 660 }, (_, i) => {
    const events = [];
    if (i === 0 || i === 630) events.push({ kind: "start" });
    if (i === 56) events.push({ kind: "grown", colour: 2 });
    if (i === 60) events.push({ kind: "gulp", fruit: { big: true } });
    if (i === 180 || i === 300) events.push({ kind: "best" });
    if (i === 438) events.push({ kind: "press", against: "self" });
    if (i === 450) events.push({ kind: "escaped" });
    if (i === 540) events.push({ kind: "bitten", against: "rim", time: .75 });
    if (i === 585) events.push({ kind: "over", isBest: false });
    const depth = i >= 360 && i < 372 ? .25 : i >= 438 && i < 450 ? .9 : i >= 450 && i < 456 ? .16 : 0;
    const press = { depth, against: depth ? "self" : "none", x: i < 400 ? -9 : 9 };
    const phase = i < 540 || i >= 630 ? "running" : i < 585 ? "bitten" : "over";
    const length = i < 216 ? 33 : i < 300 ? 37 : 9;
    const spine = [];
    for (let j = 0; j <= 4 * length; j++) spine.push(20 * j / (4 * length) - 10, 0, 0, .5);
    return { events, truth: { phase, heat: 0, length, score: 5, dish: { halfWidth: 12 }, head: { x: 0 }, press },
      body: { spine, spineCount: spine.length / 4, touches: [] }, lumps: [] };
  });
}

function transitions() {
  return Array.from({ length: 300 }, (_, i) => ({
    family: i === 30 ? "midnight" : i === 210 ? "sweets" : undefined,
    events: i === 90 || i === 210 ? [{ kind: "start" }] : i === 120 || i === 240 ? [{ kind: "gulp", fruit: {} }] : [],
    truth: { phase: i < 90 || (i >= 180 && i < 210) ? "over" : "running", heat: 0, length: 4, score: 0,
      dish: { halfWidth: 12 }, head: { x: 0 }, press: { depth: 0, against: "none" } },
    body: { spineCount: 0, touches: [] }, lumps: [],
  }));
}

function solos() {
  return Array.from({ length: 1020 }, (_, i) => ({
    family: i === 0 ? "ink" : i === 540 ? "midnight" : i === 660 || i === 780 ? "galaxy" : undefined,
    events: i <= 660 && i % 60 === 0 ? [{ kind: "gulp", fruit: {} }] : [],
    truth: { phase: i >= 750 ? "over" : "running", heat: 0, length: 4, dish: { halfWidth: 12 }, head: { x: 0 }, press: { depth: 0, against: "none" } },
    body: { spineCount: 0, touches: [] }, lumps: [],
  }));
}

async function render({ rate, take, family, worldSeed }) {
  if (!Array.isArray(take) && window.round?.summary.seed !== take) window.round = window.snake.record(take);
  const { frames, summary } = Array.isArray(take) ? { frames: take } : window.round;
  let seed = 247;
  Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const ctx = new OfflineAudioContext(2, (frames.length + 120) * rate / 60, rate);
  const music = window.snake.score(ctx);
  const entering = performance.now();
  if (family) music.enter(window.snake.melodyOf(family, worldSeed));
  const entry = performance.now() - entering;
  const times = [];
  for (let i = 0; i < frames.length + 120; i++) {
    const { truth, lumps, body, events } = frames[i] ?? frames.at(-1);
    const previous = frames[i - 1]?.truth.phase ?? "waiting";
    const start = performance.now();
    if (frames[i]?.family) music.enter(window.snake.melodyOf(frames[i].family, 0));
    music.hear(i / 60 + .004, 1 / 60, truth, lumps, body, i < frames.length ? events : [], previous);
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
  return { data, summary, entry, slowest, p99: times[Math.floor(times.length * .99)], worst: times.at(-1), mean: times.reduce((a, b) => a + b) / times.length };
}

function ffmpeg(pcm, args) {
  const result = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-f", "f32le", "-ar", String(rate), "-ac", "2", "-i", "-", ...args], {
    input: pcm, maxBuffer: 64 << 20,
  });
  assert.equal(result.status, 0, result.stderr.toString());
  return result;
}

function meter(pcm) {
  const report = ffmpeg(pcm, ["-af", "ebur128=peak=true", "-f", "null", "-"]).stderr.toString().split("Summary:").at(-1);
  const lufs = Number(report.match(/I:\s+([-.\d]+)/)[1]), peak = Number(report.match(/Peak:\s+([-.\d]+)/)[1]);
  assert.ok(peak < -2 && lufs > -40, report);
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
  const pull = rms(pcm, .004, .025), pop = rms(pcm, .034, .065), big = rms(pcm, 9.084, .18);
  assert.ok(pull > -42 && pop - pull > 4 && big > rms(pcm, 8.034, .18));
  console.log({ pitches, pull, pop, big });
}

function checkBalance(pcm) {
  const bite = rms(pcm, 1.034, .12), tail = rms(pcm, 11.505, .075);
  const gurgle = rms(pcm, 17.005, .056), contact = rms(pcm, .49, .06);
  console.log({ bite, tail, gurgle, contact });
  assert.ok(bite > -20 && tail > -30 && tail > gurgle + 4 && gurgle > -45);
  assert.ok(contact > -50 && contact < bite - 10);
}

function checkCount(pcm) {
  for (const [start, duration] of [[18, .75], [20, 1.4]]) {
    for (let i = 0; i < 5; i++) {
      const at = start + i * duration / 5;
      const pop = rms(pcm, at, .03);
      assert.ok(pop > -21 && pop > rms(pcm, at - .06, .03) + 6, `Missing pop at ${at}`);
    }
    assert.ok(rms(pcm, start + duration, .06) < -36);
  }
}

function checkMoments(pcm) {
  function side(time) {
    let left = 0, right = 0;
    const start = Math.round(time * rate);
    for (let i = start; i < start + rate * .065; i++) {
      left += pcm[2 * i] ** 2;
      right += pcm[2 * i + 1] ** 2;
    }
    return 10 * Math.log10(right / left);
  }
  assert.equal(rms(pcm, 0, .3), -Infinity, "first start is quiet");
  assert.ok(rms(pcm, .956, .03) > -34, "tail sounding before the feast");
  assert.equal(rms(pcm, 1.004, .08), -Infinity, "the entire hold is silent");
  assert.ok(rms(pcm, 1.089, .08) > -17);
  assert.ok(side(2.1) > 4, "the feast finishes on the right");
  assert.ok(side(3.05) < -4 && side(4.14) > 4, "best follows the spine");
  for (const [start, length] of [[3, 37], [5, 9]]) {
    const tail = start + (length + 1) / 34;
    assert.ok(rms(pcm, tail + .025, .065) > -27 && rms(pcm, tail + .32, .06) < -50);
  }
  const graze = rms(pcm, 6.22, .12), close = rms(pcm, 7.62, .12);
  assert.ok(close - graze > 9 && close - graze < 13);
  assert.ok(side(6.22) < -4 && side(7.62) > 4);
  assert.ok(rms(pcm, 7.55, .045) < close - 20, "wait for the coil to spring free");
  const crossings = start => {
    let n = 0;
    for (let i = Math.round(start * rate); i < (start + .04) * rate; i++) if (pcm[i * 2] < 0 && pcm[i * 2 + 2] >= 0) n++;
    return n;
  };
  assert.ok(crossings(10.6) > crossings(10.51) + 3, "restart rises");
  console.log({ graze, close, feastTailPanDb: side(2.1), bestHeadPanDb: side(3.05), bestTailPanDb: side(4.14) });
}

function width(pcm, time, duration) {
  let side = 0;
  for (let i = Math.round(time * rate); i < (time + duration) * rate; i++) side += (pcm[i * 2] - pcm[i * 2 + 1]) ** 2;
  return 10 * Math.log10(side / (duration * rate));
}

function checkSolos(pcm) {
  const inkGrowth = rms(pcm, 8.18, .45) - rms(pcm, .18, .45);
  const spread = width(pcm, 11.12, .6) - width(pcm, 9.12, .6);
  console.log({ inkGrowth, spread });
  assert.ok(inkGrowth > 6, "the felt piano fills in over nine bites at fixed heat");
  assert.ok(spread > 3, "Galaxy spreads wider than Midnight");
  assert.ok(rms(pcm, 15.1, .15) > -32, "Galaxy still opening after two seconds");
  assert.equal(rms(pcm, 17.5, .3), -Infinity);
}

function checkTransitions(pcm) {
  assert.equal(rms(pcm, 0, .49), -Infinity);
  assert.ok(rms(pcm, .52, .05) > -34 && rms(pcm, .74, .05) > -34, "unlock sounds across the phrase");
  assert.equal(rms(pcm, 1.2, .25), -Infinity, "unlock plays once");
  assert.ok(width(pcm, 1.5, .24) < -90, "staying in the opened family gives only the centred bloop");
  assert.ok(width(pcm, 3.5, .24) > -52, "wash crosses the field");
  assert.ok(width(pcm, 2.07, .15) > -44 && width(pcm, 4.07, .15) < -90, "only the centred glass bite rings in stereo");
  assert.equal(rms(pcm, 5.5, .4), -Infinity);
}

async function checkRhythm(page) {
  // Same D and same wet bite. The large leap in the second tune brings the reply forward.
  const take = Array.from({ length: 30 }, (_, i) => ({
    events: i === 0 ? [{ kind: "gulp", fruit: {} }] : [],
    truth: { phase: "running", heat: 0, length: 4, dish: { halfWidth: 12 }, head: { x: 0 }, press: { depth: 0, against: "none" } },
    body: { spineCount: 0, touches: [] }, lumps: [],
  }));
  const first = async worldSeed => {
    const { data } = await page.evaluate(render, { rate, take, family: "orchard", worldSeed });
    const bytes = Buffer.from(data, "base64");
    return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  };
  const a = await first(0), b = await first(12);
  const difference = a.map((sample, i) => sample - b[i]);
  assert.equal(rms(difference, 0, .15), -Infinity);
  assert.ok(rms(difference, .16, .05) > -32, "the seed changes the answering rhythm in the same key");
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
    sound.hear(1 / 60, { phase: "over" }, [], {}, []);
    window.addEventListener("touchend", () => {
      sound.muted = false;
      sound.unlock();
      const create = window.device.createOscillator.bind(window.device);
      window.device.createOscillator = () => { window.restarted = true; return create(); };
      sound.hear(1 / 60, { phase: "running", heat: 0, length: 4, dish: { halfWidth: 12 }, head: { x: 0 },
        press: { depth: 0, against: "none" } }, [], { touches: [] }, [{ kind: "start" }]);
    });
  });
  const state = s => page.waitForFunction(s => window.device?.state === s, s, { timeout: 4000 });
  await page.touchscreen.tap(70, 70);
  await state("running");
  assert.ok(await page.evaluate(() => window.restarted), "the first gesture can be a restart");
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
assert.ok(packed < 16000);
console.log(engine === webkit ? "WebKit" : "Chromium", { packed });
const browser = await engine.launch();
try {
  const page = await browser.newPage({ hasTouch: true });
  await page.route("http://127.0.0.1:5223/", route => route.fulfill({ contentType: "text/html", body: "<!doctype html>",
    headers: { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" } }));
  await page.goto("http://127.0.0.1:5223/");
  await page.addScriptTag({ content: source });
  await checkDevice(page);
  await page.addScriptTag({ content: await bundle("tests/sound-round.mjs") });
  await checkRhythm(page);
  const families = ["orchard", "midnight", "sweets", "lagoon", "tea", "jungle", "ice", "lava", "ink", "arcade", "treasure", "galaxy"];
  const allocations = await page.evaluate(families => {
    const ctx = new OfflineAudioContext(2, 1, 48000);
    const make = ctx.createBuffer.bind(ctx);
    let count = 0;
    ctx.createBuffer = (...args) => { count++; return make(...args); };
    const music = window.snake.score(ctx);
    const start = count;
    for (const family of families) {
      music.enter(window.snake.melodyOf(family, 0));
      music.enter(window.snake.melodyOf(family, 1));
    }
    return [start, count - start];
  }, families);
  assert.deepEqual(allocations, [2, families.length * 2], "pull and noise first, two registers per instrument on entry");
  const rounds = families.flatMap(family => [247, 0, 1, 20].map(seed => [family + "-" + seed, 20, family, seed]));
  for (const family of families) rounds.push([family + "-long", 2, family, 2]);
  for (const [name, take, family, worldSeed] of [["solos", solos()], ["transitions", transitions()], ["cues", cues()], ["moments", moments()], ...rounds]) {
    const { data, ...ms } = await page.evaluate(render, { rate, take, family, worldSeed });
    const raw = Buffer.from(data, "base64");
    const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    const phone = ffmpeg(raw, ["-af", "highpass=f=300,highpass=f=300", "-f", "f32le", "-"]).stdout;
    const highs = ffmpeg(raw, ["-af", "highpass=f=4000,highpass=f=4000", "-f", "f32le", "-"]).stdout;
    const seconds = pcm.length / rate / 2;
    const above4k = rms(new Float32Array(highs.buffer, highs.byteOffset, highs.length / 4), 0, seconds) - rms(pcm, 0, seconds);
    const levels = meter(raw);
    console.log(name, levels.lufs, levels.peak, meter(phone), "above 4 kHz", above4k.toFixed(1),
      "entry", ms.entry.toFixed(3), "p99", ms.p99.toFixed(3), "worst", ms.worst.toFixed(3));
    assert.ok(above4k < -25 && ms.p99 < .3);
    if (name === "cues") {
      checkScale(pcm);
      checkCount(pcm);
      checkBalance(pcm);
      checkBalance(new Float32Array(phone.buffer, phone.byteOffset, phone.length / 4));
    } else if (name === "moments") checkMoments(pcm);
    else if (name === "solos") checkSolos(pcm);
    else if (name === "transitions") checkTransitions(pcm);
    else assert.ok(levels.lufs >= -18 && levels.lufs <= -16);
    if (process.argv.includes("--spectrum")) ffmpeg(raw, ["-lavfi", "showspectrumpic=s=1500x500:scale=log:stop=3000", "-frames:v", "1", "-y", "tests/sound-" + name + ".png"]);
  }
} finally {
  await browser.close();
}
