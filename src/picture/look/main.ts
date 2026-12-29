// The picture by itself: a round that plays without a hand, one step at a time. See scripts/picture.mjs.
import type { Fruit, GameEvent, Truth, Wish } from "../../contract";
import { createBody } from "../../body";
import { createJuice } from "../../juice";
import { createRules, NUMBERS } from "../../rules";
import { treatAt } from "../../rules/treat";
import { createPicture } from "..";
import { fetchLook, isThere, lookOf } from "../../worlds/looks";
import { even, juice as mix } from "../../worlds/looks/colour";
import * as seen from "../../worlds/looks/seen";
import type { Colour } from "../colours";
import type { FamilyId, FruitRecipe, Look } from "../../worlds/world";

const query = new URLSearchParams(location.search), number = (name: string, usual: number): number => Number(query.get(name) ?? usual);
const picture = createPicture(document.getElementById("scene") as HTMLCanvasElement);
const rules = createRules({ seed: number("seed", 3), aspect: innerWidth / innerHeight, best: number("best", 0), length: number("length", 30) });
const first = (query.get("family") ?? "orchard") as FamilyId, families = ["orchard", "midnight", "sweets", "lagoon", "tea", "jungle", "ice", "lava", "ink", "arcade", "treasure", "galaxy"].filter(isThere);
await Promise.all(families.map(fetchLook));
let look = lookOf(first, number("world", 0));
picture.enter(look);
const juice = createJuice(look.colours.map(({ dye: [r, g, b] }) => [r / 255, g / 255, b / 255] as const));
const body = createBody(), second = createBody();

let aim = 0;
/** Swims to the fruit, and away from what lies ahead. */
function steer({ head, way, count, length, spacing, fruit, dish }: Truth): Wish {
  let best = -Infinity, wish: Wish = null;
  for (let turn = -8; turn <= 8; turn++) {
    const angle = head.heading + (turn * Math.PI) / 9, x = Math.cos(angle), z = Math.sin(angle);
    let free = 6;
    for (let far = 0.6; far < 6; far += 0.3) {
      const px = head.x + x * far, pz = head.z + z * far;
      let hit = Math.abs(px) > dish.halfWidth - 0.7 || Math.abs(pz) > dish.halfDepth - 0.7;
      for (let i = Math.ceil(2.4 / spacing); !hit && i < Math.min(count, length / spacing); i += 4) hit = Math.hypot(way[2 * i]! - px, way[2 * i + 1]! - pz) < 1.02;
      if (hit) { free = far; break; }
    }
    const to = fruit ? Math.hypot(fruit.x - head.x, fruit.z - head.z) || 1 : 1, aim = fruit ? ((fruit.x - head.x) * x + (fruit.z - head.z) * z) / to : 0;
    const good = 1.6 * free + 3.2 * aim * Math.min(1, free / Math.min(to, 5)) - 0.06 * Math.abs(turn);
    if (good > best) best = good, wish = { x, z };
  }
  // As a hand does it: never at once.
  const { x, z } = wish!, off = Math.atan2(Math.sin(Math.atan2(z, x) - head.heading), Math.cos(Math.atan2(z, x) - head.heading)), most = head.speed * 0.016;
  aim += Math.max(-0.12, Math.min(0.12, Math.max(-most, Math.min(most, 0.1 * off)) * 1.3 - aim)) * 0.35;
  return { x: Math.cos(head.heading + aim), z: Math.sin(head.heading + aim) };
}

let events: GameEvent[] = [];
function step(dt: number, told: readonly GameEvent[] = []): GameEvent[] {
  events = [...rules.step(dt, (window.look.hand ?? steer)(rules.truth)), ...told];
  const truth = window.look.truth ?? rules.truth;
  body.step(dt, truth, rules.lumps, events);
  juice.step(dt, truth, rules.lumps, body, events);
  return events;
}
function draw(dt: number): void {
  const truth = window.look.truth ?? rules.truth;
  picture.draw(dt, truth, rules.lumps, body, juice, events);
}

/** Another world from now on. */
function enter(family: FamilyId, seed: number): void {
  look = lookOf(family, seed);
  picture.enter(look), juice.paint(look.colours.map(({ dye: [r, g, b] }) => [r / 255, g / 255, b / 255] as const), true);
}

/** A snake of 30 that lies there for a picture: two coils that touch, six colours, a lump, a fruit and a big one. */
function pose(frames: number, colour = 1, rare = false, mood = 0, big = 4): void {
  const { dish } = rules.truth, isWide = dish.halfWidth > dish.halfDepth, spacing = 1 / 16, length = 30;
  const turns: [number, number][] = [[-1.5, -3.6], [2.5, -4.4], [6.6, -4.2], [8.0, -2.0], [6.2, 0.0], [2.4, 0.1], [-1.6, -0.5], [-5.4, -0.6], [-7.6, 0.9], [-6.8, 3.1], [-3.6, 3.9], [0.4, 3.0], [4.0, 3.3], [8.2, 4.4]];
  const spots = turns.map(([x, z]) => (isWide ? [x, z] : [-z * 1.15, x * 1.05]) as [number, number]), way = new Float32Array(2 * 1200), path: number[] = [];
  for (let i = 0; i + 1 < spots.length; i++) for (let k = 0; k < 200; k++) {
    const [p, q, r, s] = [spots[Math.max(0, i - 1)]!, spots[i]!, spots[i + 1]!, spots[Math.min(spots.length - 1, i + 2)]!], f = k / 200;
    for (const axis of [0, 1]) path.push(0.5 * (2 * q[axis]! + (r[axis]! - p[axis]!) * f + (2 * p[axis]! - 5 * q[axis]! + 4 * r[axis]! - s[axis]!) * f * f + (3 * q[axis]! - p[axis]! - 3 * r[axis]! + s[axis]!) * f ** 3));
  }
  let count = 0, walked = 0, from = 0;
  while (count < 1200 && 2 * from + 3 < path.length) {
    way[2 * count] = path[2 * from]!, way[2 * count + 1] = path[2 * from + 1]!, count++;
    for (walked = 0; walked < spacing && 2 * from + 3 < path.length; from++) walked += Math.hypot(path[2 * from + 2]! - path[2 * from]!, path[2 * from + 3]! - path[2 * from + 1]!);
  }
  const heading = Math.atan2(way[1]! - way[9]!, way[0]! - way[8]!), worn = window.look.worn ?? [6, 6, 6, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 0, 0, 1, 2, 2, 3, 4, 4, 5, 0, 1, 1, 2, 3, 5];
  const fruit = { id: 7 + colour + (rare ? 10 : 0), x: isWide ? -5.6 : 3.4, z: isWide ? -3.9 : -6.5, radius: 0.55, colour, big: false, rare }, lumps = [{ at: 9.4, radius: 0.42, colour: 0, big: false }];
  const truth: Truth = { ...rules.truth, phase: "running", way, count, spacing, head: { x: way[0]!, z: way[1]!, heading, speed: 0 }, length, heat: 0, colours: worn, fruit, press: { depth: 0, against: "none", x: 0, z: 0 } };
  const large = { ...fruit, id: 900 + big, x: isWide ? 2.6 : -3.6, z: isWide ? 5.0 : 6.4, radius: 0.88, colour: big, big: true, rare: false }, isShown = big >= 0;
  const both = Object.create(body, { pieces: { get: () => (isShown ? [...body.pieces, ...second.pieces] : body.pieces) } });
  window.look.truth = truth;
  for (let i = 0; i < frames; i++) {
    events = i === 0 ? [{ kind: "start" }, ...(mood > 0 ? [{ kind: "place", step: mood as 1 } as const] : [])] : i === frames - 40 ? [{ kind: "gulp", fruit: { ...fruit, id: 6, colour: 0, rare: false } }] : [];
    const now = i > frames - 40 ? [{ ...lumps[0]!, at: Math.min(9.4, (i - frames + 40) * 0.4) }] : [];
    body.step(1 / 60, truth, now, events);
    juice.step(1 / 60, truth, now, body, events);
    if (isShown) second.step(1 / 60, { ...truth, fruit: large }, [], events);
    if (i > frames - 3) picture.draw(1 / 60, truth, now, both, juice, i === frames - 2 && mood > 0 ? [{ kind: "place", step: mood as 1 }] : []);
  }
  // The lights have come to rest.
  picture.draw(10, truth, lumps, both, juice, []), picture.draw(0, truth, lumps, both, juice, []);
}

/** A treat of this world from when it falls on, drawn at each of these seconds after it has landed, by whoever is called. */
async function melt(family: FamilyId, seed: number, mood: number, seconds: readonly number[], drawn: () => Promise<unknown>): Promise<void> {
  enter(family, seed);
  const { dish } = rules.truth, spacing = 1 / 16, way = Float32Array.from({ length: 400 }, (_, i) => (i % 2 ? -dish.halfDepth + 1.2 : dish.halfWidth - 1.5 - (i / 2) * spacing));
  const fruit: Fruit = { id: 5000 + seed, x: -2.6, z: 1, radius: 0.45, colour: (look.treat!.colour + 1) % 6, big: false, rare: false }, land = 0.42;
  let next = 0;
  for (let i = 0; next < seconds.length; i++) {
    const age = i / 60 - land, treat = age < NUMBERS.treat.melts ? { ...fruit, id: fruit.id + 1, x: 0, z: 0.4, colour: look.treat!.colour, ...treatAt(age) } : null;
    const truth: Truth = { ...rules.truth, phase: "running", way, count: 200, spacing, head: { x: way[0]!, z: way[1]!, heading: 0, speed: 0 }, length: 8, colours: [6, 6, 6, 0, 1, 2, 3, 4], fruit, treat, heat: 0, press: { depth: 0, against: "none", x: 0, z: 0 } };
    const told: GameEvent[] = i === 0 ? [{ kind: "start" }, { kind: "treat", fruit: treat! }, ...(mood ? [{ kind: "place", step: mood as 1 } as const] : [])] : !treat && window.look.truth?.treat ? [{ kind: "melted", fruit: window.look.truth.treat }] : [];
    window.look.truth = truth;
    body.step(1 / 60, truth, [], told), juice.step(1 / 60, truth, [], body, told);
    if (i === 0) picture.draw(0, truth, [], body, juice, told), picture.draw(10, truth, [], body, juice, []);
    picture.draw(1 / 60, truth, [], body, juice, told);
    if (age >= seconds[next]!) next++, await drawn();
  }
}

/** All fruits of a list side by side, without a snake. */
function basket(world: Look, fruits: readonly { recipe: FruitRecipe; colour: Colour }[], columns: number, gap = 3.1, radius = 0.88): void {
  picture.enter({ ...world, fruits: [...fruits.map(({ recipe }) => recipe), fruits[0]!.recipe], colours: [...fruits.map(({ colour }) => colour), world.colours.at(-1)!] });
  const { truth: { dish } } = rules, big: Fruit = { id: 900, x: 0, z: 0, radius, colour: 0, big: true, rare: false }, now: Truth = { ...rules.truth, fruit: big, phase: "running" };
  for (let i = 0; i < 90; i++) second.step(1 / 60, { ...now, fruit: { ...big, x: dish.halfWidth - 2, z: dish.halfDepth - 2 } }, [], i ? [] : [{ kind: "start" }]);
  const [one] = second.pieces, rows = Math.ceil(fruits.length / columns);
  const pieces = fruits.map((_, i) => {
    const position = one!.position.slice(), x = ((i % columns) - (columns - 1) / 2) * gap, z = (Math.floor(i / columns) - (rows - 1) / 2) * gap;
    for (let k = 0; k < position.length; k += 3) position[k]! += x - dish.halfWidth + 2, position[k + 2]! += z - dish.halfDepth + 2;
    return { ...one!, id: 2000 + i, colour: i, position };
  });
  const bare = Object.create(second, { pieces: { value: pieces }, skin: { value: { ...second.skin, indices: 0 } } });
  for (const dt of [10, 0, 0]) picture.draw(dt, { ...now, fruit: null }, [], bare, null, []);
}

declare global {
  interface Window { look: { melt: typeof melt; enter: typeof enter; basket: typeof basket; worlds: { families: FamilyId[]; lookOf: typeof lookOf; juice: typeof mix; even: typeof even } & typeof seen; juice: typeof juice; step: typeof step; pose: typeof pose; draw: typeof draw; picture: typeof picture; rules: typeof rules; body: typeof body; truth: Truth | null; /** Of the snake that lies still. */ worn: number[] | null; /** Steers in the place of the one that finds fruit. */ hand: ((truth: Truth) => Wish) | null } }
}
window.look = { melt, enter, basket, worlds: { families, lookOf, juice: mix, even, ...seen }, juice, step, pose, draw, picture, rules, body, truth: null, worn: null, hand: null };
picture.resize(innerWidth, innerHeight, devicePixelRatio);
rules.restart(number("seed", 3), true);
// Nothing moves until there is something to see.
(function wait() {
  if (picture.isReady) return;
  draw(0);
  requestAnimationFrame(wait);
})();
