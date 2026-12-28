// Prints what stands for the game elsewhere, from its own picture: the icons, or the picture for links out of a real round.
// node scripts/picture.mjs scripts/art.mjs --size 1024x1024 --ratio 1 --port 5216 --query length=4
// node scripts/picture.mjs scripts/art.mjs --size 1200x630 --ratio 2 --port 5216 --query length=4
import { writeFileSync } from "node:fs";

const save = (name, address) => writeFileSync(`public/${name}`, Buffer.from(address.split(",")[1], "base64"));

/** A round whose fourth feast is well placed. When the rules change, look for another. */
const ROUND = 114;

export default async function ({ page, width, height }) {
  if (width !== height) return save("preview.jpg", await page.evaluate(async (seed) => {
    const { look } = window, { rules } = look;
    rules.restart(seed, true);
    // A quarter of a second after the big fruit its juice stands highest.
    for (let i = 0, since = 0; since < 17 && i < 9000; i++) {
      const events = look.step(1 / 60, i ? [] : [{ kind: "start" }]);
      if (since || events.some(({ kind, fruit }) => kind === "gulp" && fruit.big && rules.truth.score >= 30)) since++;
      if (i % 20 === 0 || since) look.draw(1 / 60);
    }
    look.draw(0);
    const small = document.createElement("canvas"), pen = small.getContext("2d");
    small.width = 1200, small.height = 630;
    pen.imageSmoothingQuality = "high", pen.drawImage(document.getElementById("scene"), 0, 0, 1200, 630);
    return small.toDataURL("image/jpeg", 0.9);
  }, ROUND));
  const icons = await page.evaluate(() => {
    const { look } = window, { body, juice, picture, rules } = look, canvas = document.getElementById("scene");
    // It comes towards the eye out of a bend, and has eaten.
    const spacing = 1 / 16, count = 400, way = new Float32Array(2 * count);
    let x = 0.10, z = 0.50, back = -1.38;
    for (let i = 0; i < count; i++) {
      way[2 * i] = x, way[2 * i + 1] = z;
      const s = i * spacing;
      back += spacing * (s < 0.7 ? 0 : s < 3.3 ? -1.06 : 0.1);
      x += Math.cos(back) * spacing, z += Math.sin(back) * spacing;
    }
    const truth = { ...rules.truth, phase: "running", way, count, spacing, head: { x: way[0], z: way[1], heading: Math.atan2(way[1] - way[9], way[0] - way[8]), speed: 0 }, length: 14, heat: 0, colours: [6, 0, 2, 1, 5, 4, 0, 3, 2, 0, 5, 1, 4, 0], fruit: null, press: { depth: 0, against: "none", x: 0, z: 0 } };
    picture.resize(1024, 1024, 1), picture.setDetail(0);
    // Only the picture is that small: the snake needs its room.
    const near = { ...truth, dish: { halfWidth: 1.32, halfDepth: 1.32, corner: 0 } };
    for (let i = 0; i < 90; i++) {
      const events = i ? [] : [{ kind: "start" }];
      body.step(1 / 60, truth, [], events), juice.step(1 / 60, truth, [], body, events), picture.draw(1 / 60, near, [], body, juice, events);
    }
    picture.draw(0, near, [], body, juice, []);
    return Object.fromEntries([48, 180, 192, 512].map((size) => {
      const icon = document.createElement("canvas"), pen = icon.getContext("2d");
      icon.width = icon.height = size;
      pen.imageSmoothingQuality = "high", pen.drawImage(canvas, 0, 0, size, size);
      return [`icon-${size}.png`, icon.toDataURL()];
    }));
  });
  for (const [name, address] of Object.entries(icons)) save(name, address);
}
