// The way from the first picture into the first round. Builds nothing: node scripts/loading.mjs <folder with the built game> [film|time|check] [port]
//   film   .shots/loading-<shape>-<line>.mp4 and stills of each, on this machine as it is and on a slow one
//   time   when what is seen, how long the page stands still, and what is loaded, in the middle of several visits
//   check  touch, failures, no net, less motion, in Chromium and WebKit
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium, webkit } from "./silent.mjs";

const [folder, what = "check", port = "5216"] = process.argv.slice(2), home = `http://localhost:${port}/`;
const types = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json" };
// Packed as on a real host.
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(request.url.split("?")[0])), file = path.endsWith("/") ? `${path}index.html` : path;
  try {
    const body = readFileSync(join(folder, file)), isText = /html|js|manifest/.test(extname(file));
    response.writeHead(200, { "content-type": types[extname(file)] ?? "text/plain", "cache-control": "max-age=600", ...(isText && { "content-encoding": "gzip" }) }).end(isText ? gzipSync(body) : body);
  } catch { response.writeHead(404).end(); }
});
await new Promise((done) => server.listen(Number(port), done));

const SHAPES = { wide: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } };
/** 1.6 Mbit/s with 150 ms there and back, and a processor 6 times slower. */
const LINES = { quick: null, slow: { rate: 6, down: 1.6e6 / 8, up: 7.5e5 / 8, latency: 150 } };
async function open(browser, shape, line, more = {}) {
  const context = await browser.newContext({ ...SHAPES[shape], serviceWorkers: "block", ...more }), page = await context.newPage(), errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  if (!LINES[line]) return { context, page, errors };
  const { rate, down, up, latency } = LINES[line], session = await context.newCDPSession(page);
  await session.send("Network.enable");
  await session.send("Emulation.setCPUThrottlingRate", { rate });
  await session.send("Network.emulateNetworkConditions", { offline: false, latency, downloadThroughput: down, uploadThroughput: up });
  return { context, page, errors };
}
/** Notes when what happens. */
const watch = (page) => page.addInitScript(() => {
  window.told = { parts: [], long: [] };
  new PerformanceObserver((list) => list.getEntries().forEach(({ startTime, duration }) => told.long.push([Math.round(startTime), Math.round(duration)]))).observe({ type: "longtask", buffered: true });
  let loading;
  Object.defineProperty(window, "loading", {
    configurable: true, get: () => loading,
    set(to) {
      told.shown = performance.now();
      loading = { arrived() { to.arrived(); told.parts.push(Math.round(performance.now())); }, done() { to.done(); told.done = performance.now(); } };
    },
  });
  new MutationObserver((_, all) => {
    if (!told.shown || document.getElementById("wake")) return;
    told.gone = performance.now(), all.disconnect();
  }).observe(document, { subtree: true, childList: true });
});

async function film() {
  const browser = await chromium.launch();
  for (const shape of ["wide", "phone"]) for (const line of ["quick", "slow"]) {
    const { context, page, errors } = await open(browser, shape, line), session = await context.newCDPSession(page), frames = [], name = `loading-${shape}-${line}`;
    session.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
      frames.push([metadata.timestamp, data]);
      session.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });
    await watch(page);
    const { width, height } = SHAPES[shape].viewport;
    await session.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: width, maxHeight: height });
    await page.goto(`${home}?seed=5`, { waitUntil: "commit" });
    await page.waitForFunction(() => window.told?.gone, null, { timeout: 60000 });
    await page.waitForTimeout(600);
    // Into the first round: ahead to the first fruit, and on.
    await page.evaluate(() => dispatchEvent(new KeyboardEvent("keydown", { code: innerWidth > innerHeight ? "ArrowRight" : "ArrowUp" })));
    await page.waitForTimeout(1700);
    await page.evaluate(() => dispatchEvent(new KeyboardEvent("keydown", { code: innerWidth > innerHeight ? "ArrowDown" : "ArrowRight" })));
    await page.waitForTimeout(700);
    await session.send("Page.stopScreencast");
    const told = await page.evaluate(() => window.told), work = `.builds/film-${name}`;
    rmSync(work, { recursive: true, force: true }), mkdirSync(work, { recursive: true });
    frames.sort((a, b) => a[0] - b[0]);
    writeFileSync(`${work}/list.txt`, frames.map(([time, data], i) => {
      writeFileSync(`${work}/${i}.jpg`, Buffer.from(data, "base64"));
      return `file ${i}.jpg\nduration ${Math.max(0.001, (frames[i + 1]?.[0] ?? time + 0.05) - time).toFixed(4)}`;
    }).join("\n"));
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-i", `${work}/list.txt`, "-vf", `fps=60,scale=${width}:-2`, "-pix_fmt", "yuv420p", "-crf", "17", `.shots/${name}.mp4`]);
    assert.deepEqual(errors, []);
    console.log(name, frames.length, "pictures", JSON.stringify(told));
    await context.close();
  }
  await browser.close();
}

async function time() {
  const browser = await chromium.launch(), middle = (list) => list.toSorted((a, b) => a - b)[list.length >> 1];
  for (const shape of ["wide", "phone"]) for (const line of ["quick", "slow"]) {
    const visits = [];
    for (let i = 0; i < (line === "slow" ? 3 : 7); i++) {
      const { context, page } = await open(browser, shape, line);
      await watch(page);
      await page.goto(home);
      await page.waitForFunction(() => window.told.gone, null, { timeout: 60000 });
      visits.push(await page.evaluate(() => {
        const sum = performance.getEntriesByType("resource").concat(performance.getEntriesByType("navigation")).reduce((all, { transferSize }) => all + transferSize, 0);
        return { "first picture": performance.getEntriesByName("first-contentful-paint")[0].startTime, playable: told.done, "loading gone": told.gone, "longest stop": Math.max(0, ...told.long.map(([, long]) => long)), kB: sum / 1000 };
      }));
      await context.close();
    }
    console.log(shape, line, JSON.stringify(Object.fromEntries(Object.keys(visits[0]).map((key) => [key, Math.round(middle(visits.map((visit) => visit[key])))]))));
  }
  await browser.close();
}

async function check() {
  for (const [kind, engine] of Object.entries({ chromium, webkit })) {
    const browser = await engine.launch(), still = async (page, name) => kind === "chromium" && page.screenshot({ path: `.shots/loading-${kind}-${name}.png` });
    for (const shape of ["wide", "phone"]) {
      const { context, page, errors } = await open(browser, shape, "quick"), held = [];
      await page.route("**/assets/*.js", async (route) => (await new Promise((go) => held.push(go)), route.continue()));
      await page.goto(`${home}?seed=5`, { waitUntil: "commit" });
      await page.waitForFunction(() => window.loading && document.querySelector("#wake canvas").style.left);
      await still(page, `${shape}-0`);
      const look = () => page.evaluate(() => {
        const canvas = document.querySelector("#wake canvas"), { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
        let sum = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) sum += (i / 4) % 9973;
        return sum;
      });
      // (WebKit takes no pictures of a page whose files are held back.)
      // A finger drawn across it makes it wobble at once.
      const { x, y } = await page.evaluate(() => {
        const box = document.querySelector("#wake canvas").getBoundingClientRect(), up = innerHeight > innerWidth;
        return { x: up ? box.left + box.width * 0.44 : box.left + box.width * 0.24, y: up ? box.top + box.height * 0.76 : box.top + box.height * 0.44 };
      });
      const before = await look();
      for (let i = -3; i <= 3; i++) await page.mouse.move(x + (shape === "phone" ? 12 * i : 0), y + (shape === "phone" ? 0 : 12 * i));
      await page.waitForTimeout(60);
      await still(page, `${shape}-touched`);
      assert.notEqual(await look(), before, "it wobbles when touched");
      for (let i = 1; i <= 4; i++) {
        for (let wait = 0; !held.length && wait < 40; wait++) await page.waitForTimeout(25);
        held.shift()?.();
        await page.waitForTimeout(450);
        if (i < 4) assert.equal(await page.getAttribute("#wake", "aria-valuenow"), String(Math.round((100 * i) / 8)), "one drop for each file");
        if (i < 4) await still(page, `${shape}-${i}`);
      }
      await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"));
      assert.equal(await page.evaluate(() => jellysnake.truth.phase), "waiting", "what was done to the loading snake starts nothing");
      await still(page, `${shape}-ready`);
      assert.deepEqual(errors, []);
      await context.close();
    }
    for (const [name, spoil, told] of [
      ["file", (page) => page.route("**/assets/solver-*.js", (route) => route.fulfill({ status: 503 })), /did not arrive/],
      ["graphics", (page) => page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type.startsWith("webgl") && !sessionStorage.getItem("again") ? null : get.call(this, type, ...rest); };
      }), /cannot draw the jelly/],
    ]) {
      const { context, page } = await open(browser, "phone", "quick");
      await spoil(page);
      await page.goto(home);
      await page.locator("#trouble a").waitFor();
      assert.match(await page.locator("#trouble").innerText(), told);
      await still(page, `failed-${name}`);
      await page.unrouteAll();
      await page.evaluate(() => sessionStorage.setItem("again", "1"));
      await page.locator("#trouble a").click();
      await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"));
      await context.close();
    }
    {
      const { context, page, errors } = await open(browser, "wide", "quick", { reducedMotion: "reduce" });
      await page.goto(home);
      await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"));
      assert.deepEqual(errors, []);
      await context.close();
    }
    {
      const { context, page, errors } = await open(browser, "wide", "quick", { serviceWorkers: "allow" });
      await page.goto(home);
      await page.waitForFunction(() => window.jellysnake);
      await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === "activated" && (await caches.keys()).length === 1);
      // The host is gone: only what was kept is left.
      const listeners = server.listeners("request");
      server.removeAllListeners("request"), server.on("request", (request) => request.destroy());
      await page.goto(`${home}?again`);
      await page.waitForFunction(() => window.jellysnake && !document.getElementById("wake"));
      server.removeAllListeners("request"), listeners.forEach((one) => server.on("request", one));
      assert.deepEqual(errors, []);
      await context.close();
    }
    await browser.close();
    console.log(kind, "loading: stages, touch, failures and trying again, less motion, no net: ok");
  }
}

process.chdir(new URL("..", import.meta.url).pathname);
mkdirSync(".shots", { recursive: true });
try { await { film, time, check }[what](); } finally { server.closeAllConnections(), server.close(); }
