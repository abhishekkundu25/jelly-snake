// Worlds side by side, to be looked at and measured. For scripts/picture.mjs:
// WHAT=sheet node scripts/picture.mjs scripts/worlds.mjs --size 720x450 --query "length=30" --out .builds/worlds
//   sheet     20 worlds of each family, with a snake of 30, a lump, a fruit and a big fruit each
//   fruits    all kinds of fruits of each family, large
//   contrast  how far the fruits of 20 worlds of each family are from the ground, in every mood, as it is drawn
//   still     one picture of each world in WORLDS, such as midnight:0,sweets:12
// FAMILIES, FROM and COUNT say which.
const { WHAT = "sheet", FAMILIES = "orchard,midnight,sweets", FROM = "3000", COUNT = "20", WORLDS = "orchard:0,midnight:0,sweets:0", MOOD = "0" } = process.env;
const families = FAMILIES.split(","), seeds = Array.from({ length: Number(COUNT) }, (_, i) => Number(FROM) + 37 * i);
const KINDS = {
  orchard: ["cherry", "strawberry", "raspberry", "apple", "orange", "half", "plum", "lemon", "pear", "blueberry", "grape"],
  midnight: ["thorn", "lantern", "star", "raspberry", "moonplum", "grape", "crescent", "ringed", "seeds", "pear"],
  sweets: ["wrapped", "drop", "lolly", "slice", "ring", "doughnut", "bean", "heart", "cube", "cane", "cherry", "strawberry"],
};

/** Lets the snake lie there. Only sets of colours that follow each other show what a world is like. */
const pose = (page, family, seed, fruit, big, mood = 0) => page.evaluate(([family, seed, fruit, big, mood]) => {
  const { look } = window, order = [0, 3, 1, 4, 2, 5].map((k) => (k + fruit) % 6);
  look.enter(family, seed);
  look.worn = Array.from({ length: 30 }, (_, k) => (k < 3 ? 6 : order[Math.floor((k - 3) / 3) % 6]));
  look.pose(120, fruit, false, mood, big);
  const { title, rare } = look.worlds.lookOf(family, seed);
  return `${family} ${seed} ${title}${rare ? ", rare" : ""}`;
}, [family, seed, fruit, big, mood]);

export default async ({ page, width, shoot, sheet }) => {
  const settle = () => page.waitForTimeout(40);
  if (WHAT === "still") for (const [i, world] of WORLDS.split(",").entries()) {
    const [family, seed] = world.split(":");
    await pose(page, family, Number(seed), i % 6, (i + 3) % 6, Number(MOOD)), await settle();
    await shoot(`${family}-${seed}-${width}${MOOD === "0" ? "" : `-mood${MOOD}`}`);
  }
  if (WHAT === "sheet") for (const family of families) {
    const shots = [];
    for (const [i, seed] of seeds.entries()) {
      const label = await pose(page, family, seed, i % 6, (i + 3) % 6);
      await settle(), shots.push({ label, data: await shoot() });
    }
    await sheet(`sheet-${family}`, shots, { columns: 4, wide: 720 });
  }
  if (WHAT === "fruits") for (const family of families) {
    await page.evaluate(([family, kinds]) => {
      const { lookOf, juice } = window.look.worlds, world = lookOf(family, 0), cream = juice("cream", 0.97, 0.03, 90), leaf = family === "sweets" ? [0.10, 0.42, 0.14] : world.fruits[0].leaf;
      const own = { orchard: () => ({}), midnight: (i) => ({ glow: 0.9, other: world.colours[(i + 2) % 6], leaf }), sweets: (i, kind) => ({ other: cream, sugar: ["slice", "ring", "cube", "cherry", "strawberry"].includes(kind) ? 0.7 : 0, leaf: kind === "wrapped" ? undefined : leaf }) }[family];
      window.look.basket(world, kinds.map((kind, i) => ({ colour: world.colours[i % 6], recipe: { kind, seed: i + 3, ...own(i, kind) } })), 4, 4.6, 1.4);
    }, [family, KINDS[family]]);
    await settle(), await shoot(`fruits-${family}`);
  }
  if (WHAT === "contrast") for (const family of families) {
    const all = [];
    for (const seed of seeds) all.push(...await page.evaluate(([family, seed]) => {
      const { look } = window, { lookOf, even, apart, blind } = look.worlds, world = lookOf(family, seed), scene = document.getElementById("scene"), found = [];
      const pen = Object.assign(document.createElement("canvas"), { width: scene.width, height: scene.height }).getContext("2d", { willReadFrequently: true }), GAP = 4.4, STEP = 0.07;
      const linear = (byte) => ((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))(byte / 255);
      for (let mood = 0; mood < 5; mood++) {
        look.basket({ ...world, moods: [world.moods[mood], ...world.moods.slice(1)] }, world.fruits.map((recipe, i) => ({ recipe, colour: world.colours[i % 6] })), 4, GAP, 0.88);
        pen.drawImage(scene, 0, 0);
        const from = look.picture.toTable(0, 0), to = look.picture.toTable(innerWidth, innerHeight), { data } = pen.getImageData(0, 0, scene.width, scene.height);
        const at = (x, z) => ((q) => [linear(data[q]), linear(data[q + 1]), linear(data[q + 2])])(4 * (Math.round(((z - from.z) / (to.z - from.z)) * scene.height) * scene.width + Math.round(((x - from.x) / (to.x - from.x)) * scene.width)));
        const ground = at(0, 6.2), whole = even(ground), weak = blind(ground);
        for (let i = 0; i < 6; i++) {
          // Not of the middle colour but of each point of it, or stripes would come out as the ground between them.
          let sum = 0, poor = 0, count = 0;
          for (let dx = -0.6; dx <= 0.6; dx += STEP) for (let dz = -0.6; dz <= 0.6; dz += STEP) {
            const seen = at(((i % 4) - 1.5) * GAP + dx, (Math.floor(i / 4) - 0.5) * GAP + dz), far = apart(even(seen), whole);
            // A crescent leaves some of the ground open.
            if (far < 0.03) continue;
            sum += far, poor += Math.min(...blind(seen).map((one, k) => apart(one, weak[k]))), count++;
          }
          found.push({ far: sum / count, poor: poor / count, share: count, name: `${world.fruits[i].kind} of ${world.colours[i].name} in ${seed} (${world.title}), mood ${mood}` });
        }
      }
      return found;
    }, [family, seed]));
    const least = (key) => [...all].sort((a, b) => a[key] - b[key]), [first] = least("far"), [weak] = least("poor");
    console.log(`${family}: ${all.length} fruits, distance from the ground ${least("far")[all.length >> 1].far.toFixed(2)} in the middle, least ${least("far").slice(0, 4).map(({ far, name }) => `${far.toFixed(3)} ${name}`).join("; ")}; for the colour blind least ${weak.poor.toFixed(3)} ${weak.name}${first.far < 0.07 ? "  <- TOO NEAR" : ""}`);
  }
};
