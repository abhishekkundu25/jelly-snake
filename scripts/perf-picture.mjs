// Compares two builds (scripts/perf-build.mjs) on the same frozen moments, pixel by pixel, then their cost in turns.
// node scripts/perf-picture.mjs <old> <new> [webkit] [cost] [look] [same] [only=long,feast] [size=phone] [detail=0] [world=midnight:0] [rounds=7] [walk=200]
// `cost` measures the graphics chip, one picture after the other, and `same` leaves out the pixels.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, webkit } from "./silent.mjs";
import { option, serve } from "./perf-serve.mjs";

const [old, now, ...rest] = process.argv.slice(2), only = option("only")?.split(","), rounds = Number(option("rounds", 7)), walk = Number(option("walk", 0));
/** Whoever else uses the chip only makes a turn longer, so the quicker ones tell the truth. */
const quiet = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 5)];
/** So many pictures of each are in a typical minute: 5 seconds of waiting, 47 of a round that gets longer, 8 of its end. */
const MINUTE = { waiting: 75, short: 600, bite: 300, middle: 900, feast: 300, long: 720, ending: 180, over: 240 };
const SIZES = { phone: [390, 844, 3], desk: [1440, 900, 2] };
const server = await serve(Number(option("port", 5231))), browser = await (rest.includes("webkit") ? webkit : chromium).launch();
const keep = (folder, name, url) => (mkdirSync(`.builds/perf/${folder}`, { recursive: true }), writeFileSync(`.builds/perf/${folder}/${name}.png`, Buffer.from(url.split(",")[1], "base64")));
try {
  for (const [size, shape] of Object.entries(SIZES)) {
    if (option("size", size) !== size) continue;
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on("pageerror", (error) => (console.error(error.message), (process.exitCode = 1)));
    page.on("console", (message) => ["error", "warning"].includes(message.type()) && (console.error(message.text().slice(0, 600)), (process.exitCode = 1)));
    await page.goto(server.url);
    const names = await page.evaluate(async ({ builds, shape, detail }) => {
      window.sides = [];
      for (const name of builds) {
        const side = document.createElement("iframe");
        side.style.cssText = `position:fixed;left:0;top:0;border:0;width:${shape[0]}px;height:${shape[1]}px`;
        side.src = `/${name}/moments/scripts/perf.html`;
        document.body.append(side);
        await new Promise((done) => (side.onload = done));
        while (!side.contentWindow.names) await new Promise((next) => setTimeout(next, 20));
        side.contentWindow.size(...shape);
        await side.contentWindow.prepare(detail);
        sides.push(side.contentWindow);
      }
      return sides[0].names;
    }, { builds: [old, now], shape, detail: Number(option("detail", 0)) });
    const world = option("world")?.split(":");
    if (world) await page.evaluate(([family, seed]) => Promise.all(sides.map((side) => side.enter?.(family, Number(seed)))), world);
    const total = [0, 0], minute = [0, 0];
    let most = 0;
    for (const [at, name] of [...names.filter((name) => (only ? only.includes(name) : true)), ...Array(walk).fill("walk")].entries()) {
      const label = `${size}-${name}${name === "walk" ? at : ""}`;
      const { urls, ...result } = await page.evaluate(({ name, isSame, look }) => {
        const [a, b] = sides.map((side) => side.show(name));
        if (a.width !== b.width || a.height !== b.height) return { size: [a.width, a.height, b.width, b.height] };
        const looks = look ? sides.map((side) => (side.show("same"), side.document.querySelector("canvas").toDataURL())) : [];
        if (isSame) return { urls: [undefined, ...looks] };
        let worst = 0, off = 0, far = 0, light = 0, x0 = Infinity, x1 = -1, y0 = Infinity, y1 = -1;
        const sheet = Object.assign(document.createElement("canvas"), { width: a.width, height: a.height }), pen = sheet.getContext("2d"), image = pen.createImageData(a.width, a.height);
        for (let i = 0; i < a.pixels.length; i += 4) {
          let d = 0;
          for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(a.pixels[i + c] - b.pixels[i + c])), (light += a.pixels[i + c]);
          const x = (i / 4) % a.width, y = a.height - 1 - Math.floor(i / 4 / a.width), at = 4 * (y * a.width + x);
          if (d > 2) off++, (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
          worst = Math.max(worst, d), far += d > 8;
          image.data[at] = Math.min(255, d * 24), (image.data[at + 1] = b.pixels[i + 1] / 3), (image.data[at + 2] = b.pixels[i + 2] / 3), (image.data[at + 3] = 255);
        }
        pen.putImageData(image, 0, 0);
        return { worst, off, "over 2 %": +((400 * off) / a.pixels.length).toFixed(3), "over 8 %": +((400 * far) / a.pixels.length).toFixed(3), mean: +((light / a.pixels.length) * (4 / 3)).toFixed(1), box: off ? [x0, y0, x1, y1] : undefined, errors: a.error || b.error || undefined, urls: [off ? sheet.toDataURL() : undefined, ...looks] };
      }, { name, isSame: rest.includes("same"), look: rest.includes("look") });
      if (urls?.[0]) keep("off", `${now}-${label}`, urls[0]);
      if (urls?.[1]) keep("look", `${label}-${old}`, urls[1]), keep("look", `${label}-${now}`, urls[2]);
      if (name === "walk") {
        most = Math.max(most, result.worst ?? 255);
        if (result.off || result.size) console.log(size, "walk", at, JSON.stringify(result));
        continue;
      }
      let cost = "";
      if (rest.includes("cost")) {
        const times = await page.evaluate(async (rounds) => {
          const times = sides.map(() => ({ graphics: [], script: [] }));
          // The chip gets quicker while it has much to do, so it is kept busy first.
          for (let i = 0; i < 12; i++) await sides[i % 2].cost(24);
          for (let round = 0; round < rounds; round++) for (const i of round % 2 ? [0, 1] : [1, 0]) {
            const { graphics, script } = await sides[i].cost(24);
            times[i].graphics.push(graphics), times[i].script.push(script);
          }
          return times;
        }, rounds);
        const [a, b] = times.map((one) => quiet(one.graphics)), change = b / a - 1, [c, d] = times.map((one) => quiet(one.script));
        total[0] += a, total[1] += b;
        minute[0] += (MINUTE[name] ?? 0) * a, minute[1] += (MINUTE[name] ?? 0) * b;
        cost = ` graphics ${a.toFixed(2)} -> ${b.toFixed(2)} ms (${(100 * change).toFixed(1)} %), script ${c.toFixed(2)} -> ${d.toFixed(2)}`;
      }
      console.log(size, name.padEnd(12), JSON.stringify(result), cost);
    }
    if (walk) console.log(size, "walk of", walk, "pictures, worst", most);
    if (total[0]) console.log(size, "all of them", `${total[0].toFixed(1)} -> ${total[1].toFixed(1)} ms (${(100 * (total[1] / total[0] - 1)).toFixed(1)} %)`);
    if (total[0] && !only) console.log(size, "a typical minute", `${minute[0].toFixed(0)} -> ${minute[1].toFixed(0)} ms (${(100 * (minute[1] / minute[0] - 1)).toFixed(0)} %)`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
