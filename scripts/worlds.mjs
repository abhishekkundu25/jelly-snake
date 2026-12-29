// Worlds side by side, to be looked at and measured. For scripts/picture.mjs:
// WHAT=sheet node scripts/picture.mjs scripts/worlds.mjs --size 720x450 --query "length=30" --out .builds/worlds
//   sheet     20 worlds of each family, with a snake of 30, a lump, a fruit and a big fruit each
//   fruits    all kinds of fruits of each family, large
//   table     each of WORLDS as one eats it: its fruits large, the snake among them, a feast and the end picture
//   contrast  how far the fruits of 20 worlds of each family are from the ground, in every mood, as it is drawn
//   ends      what is left on the ground at the end of a round
//   treats    what melts in each of WORLDS, fresh, half gone, nearly gone and as a puddle, each row a world
//   still     one picture of each world in WORLDS, such as midnight:0,sweets:12
// FAMILIES, FROM and COUNT say which.
const { WHAT = "sheet", FAMILIES = "", FROM = "3000", COUNT = "20", WORLDS = "orchard:0,midnight:0,sweets:0", MOOD = "0" } = process.env;
const seeds = Array.from({ length: Number(COUNT) }, (_, i) => Number(FROM) + 37 * i);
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
  const families = FAMILIES ? FAMILIES.split(",") : await page.evaluate(() => window.look.worlds.families);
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
    await page.evaluate((family) => {
      const { lookOf } = window.look.worlds, found = new Map();
      let first;
      // The first of each kind that chance brings, in the juice it has there.
      for (let seed = 1; seed < 400; seed++) {
        const { fruits, colours, title } = lookOf(family, seed);
        fruits.forEach((recipe, i) => !found.has(recipe.kind) && found.set(recipe.kind, { recipe, colour: colours[i] }));
      }
      first = lookOf(family, 0);
      const all = [...found.values()], columns = Math.ceil(Math.sqrt(all.length * 1.7));
      window.look.basket(first, all, columns, 24 / columns, 7 / columns);
    }, family);
    await settle(), await shoot(`fruits-${family}`);
  }
  if (WHAT === "treats") {
    const shots = [], seconds = (process.env.SECONDS_ ?? "0.03,0.9,2.6,3.9,5,5.8,6.6").split(",").map(Number), { height } = page.viewportSize(), wide = Number(process.env.WIDE ?? 0.42) * width, high = 0.62 * wide;
    let label = "";
    await page.exposeFunction("drawn", async () => {
      await settle();
      shots.push({ label, data: await page.screenshot({ clip: { x: width / 2 - wide / 2, y: height / 2 - 0.5 * high, width: wide, height: high } }) }), (label = "");
    });
    for (const world of WORLDS.split(",")) {
      const [family, seed] = world.split(":");
      label = world;
      await page.evaluate(([family, seed, mood, seconds]) => window.look.melt(family, seed, mood, seconds, () => new Promise((done) => requestAnimationFrame(() => window.drawn().then(done)))), [family, Number(seed), Number(MOOD), seconds]);
    }
    await sheet("treats", shots, { columns: seconds.length, wide: Number(process.env.EACH ?? 300) });
  }
  if (WHAT === "table") for (const world of WORLDS.split(",")) {
    const [family, seed] = world.split(":"), shots = [];
    const take = async (label) => (await settle(), shots.push({ label, data: await shoot() }));
    await page.evaluate(([family, seed]) => {
      const { look } = window, own = look.worlds.lookOf(family, seed);
      look.basket(own, own.fruits.slice(0, 6).map((recipe, i) => ({ recipe, colour: own.colours[i] })), 3, 7, 2.3);
    }, [family, Number(seed)]);
    await take(world);
    await pose(page, family, Number(seed), 1, 4), await take("");
    // A round of its own up to the first big fruit, and straight on into the edge a little later.
    await page.evaluate(([family, seed]) => {
      const { look } = window, until = (kind, isWanted = () => true) => { for (let i = 0; i < 60 * 90; i++) if (look.step(1 / 60).some((event) => event.kind === kind && isWanted(event))) return; };
      look.truth = null, look.hand = null, look.worn = null, look.enter(family, seed);
      look.rules.restart(5, true);
      until("gulp", ({ fruit }) => fruit.big);
      for (let i = 0; i < 26; i++) look.step(1 / 60), look.draw(1 / 60);
    }, [family, Number(seed)]);
    await take("");
    await page.evaluate(() => {
      const { look } = window;
      for (let i = 0; i < 100; i++) look.step(1 / 60);
      look.hand = () => null;
      for (let i = 0; i < 60 * 20; i++) if (look.step(1 / 60).some(({ kind }) => kind === "bitten")) break;
      for (let i = 0; i < 240; i++) look.step(1 / 60), look.draw(1 / 60);
    });
    await take("");
    await sheet(`table-${family}-${seed}`, shots, { columns: 2, wide: 960 });
  }
  if (WHAT === "ends") for (const family of families) {
    const shots = [];
    for (const seed of seeds) {
      const label = await page.evaluate(([family, seed]) => {
        const { look } = window, { rules } = look;
        look.enter(family, seed), look.truth = null, look.hand = null;
        rules.restart(seed, true), look.step(1 / 60, [{ kind: "start" }]);
        // It wears what there is, swims for a while, and then goes straight on until it is bitten.
        for (let i = 0; i < 90; i++) look.step(1 / 60);
        const { x, z } = rules.truth.head, away = Math.hypot(x, z) || 1;
        look.hand = () => ({ x: x / away, z: z / away });
        for (let i = 0, since = 0; i < 1800 && since < 330; i++) {
          look.step(1 / 60);
          if (rules.truth.phase !== "running") since++;
          if (i % 12 === 0 || since > 325) look.draw(since > 325 ? 0.3 : 1 / 60);
        }
        look.hand = null;
        const { title, rare } = look.worlds.lookOf(family, seed);
        return `${family} ${seed} ${title}${rare ? ", rare" : ""}`;
      }, [family, seed]);
      await settle(), shots.push({ label, data: await shoot() });
    }
    await sheet(`ends-${family}`, shots, { columns: 4, wide: 720 });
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
