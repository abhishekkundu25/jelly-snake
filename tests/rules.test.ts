import { expect, test } from "vitest";
import type { GameEvent, Rules, Wish } from "../src/contract";
import { createRules, NUMBERS } from "../src/rules";
import { fromEdge } from "../src/rules/dish";
import { treatAt } from "../src/rules/treat";
import { LAZY, middle, person, play, SKILLS } from "./players";

function run(rules: Rules, seconds: number, wish: (rules: Rules) => Wish = () => null, dt = 1 / 60): GameEvent[] {
  const events: GameEvent[] = [];
  for (let left = seconds; left > 1e-9; left -= dt) events.push(...rules.step(dt, wish(rules)));
  return events;
}
const toFruit = ({ truth: { fruit, head } }: Rules): Wish => {
  if (!fruit) return null;
  const x = fruit.x - head.x, z = fruit.z - head.z, size = Math.hypot(x, z) || 1;
  return { x: x / size, z: z / size };
};

test("the same seed and wishes give the same game, at any number of pictures", () => {
  const ends = [1 / 60, 1 / 60, 1 / 120].map((dt) => {
    const rules = createRules({ seed: 9 });
    rules.restart(9, true);
    // Decides at the same moments, whatever the number of pictures.
    let time = 0, wish: Wish = null;
    run(rules, 6, () => {
      if (Math.round((time += dt) * 120) % 12 === 0) wish = toFruit(rules);
      return wish;
    }, dt);
    return rules.truth;
  });
  expect(ends[1]!.head).toEqual(ends[0]!.head);
  expect(ends[1]!.score).toBe(ends[0]!.score);
  // Twice as many pictures see the head a hair elsewhere when they decide.
  expect(Math.abs(ends[2]!.score - ends[0]!.score)).toBeLessThan(2);
});

test("the way begins at the head, is evenly spaced and reaches past the tail", () => {
  const rules = createRules({ seed: 4 });
  rules.restart(4, true);
  for (let i = 0; i < 300 && rules.truth.phase === "running"; i++) {
    rules.step(1 / 77, toFruit(rules));
    const { way, count, spacing, head, length, press } = rules.truth;
    expect([way[0], way[1]]).toEqual([Math.fround(head.x), Math.fround(head.z)]);
    expect((count - 1) * spacing).toBeGreaterThan(length);
    if (press.depth) continue;
    for (let k = 1; k < 20; k++) expect(Math.hypot(way[k * 2]! - way[k * 2 - 2]!, way[k * 2 + 1]! - way[k * 2 - 1]!)).toBeCloseTo(spacing, 2);
  }
});

test("a fruit makes longer only when its lump has come to the tail, in time", () => {
  const rules = createRules({ seed: 2 });
  rules.restart(2, true);
  let time = 0, gulp = 0, grown = 0;
  run(rules, 2, () => {
    time += 1 / 60;
    if (!gulp && rules.lumps.length) gulp = time, expect(rules.truth.length).toBe(NUMBERS.start.length);
    if (!grown && rules.truth.length > NUMBERS.start.length) grown = time;
    return toFruit(rules);
  });
  expect(grown - gulp).toBeGreaterThan(0.1);
  expect(grown - gulp).toBeLessThan(0.95);
});

test("straight into the rim is a bite, and only after it could be felt", () => {
  const rules = createRules({ seed: 1 });
  rules.restart(1, true);
  let touched = 0, time = 0;
  const events = run(rules, 5, () => {
    time += 1 / 60;
    if (!touched && rules.truth.press.depth > 0) touched = time;
    if (rules.truth.phase === "running") expect(fromEdge(rules.truth.dish, rules.truth.head.x, rules.truth.head.z)).toBeGreaterThan(-0.02);
    return { x: 1, z: 0 };
  });
  const kinds = events.map(({ kind }) => kind).filter((kind) => kind !== "fruit" && kind !== "gulp" && kind !== "grown");
  expect(kinds).toEqual(["start", "press", "bitten", "over"]);
  expect(touched).toBeGreaterThan(1);
});

test("along the rim at a flat angle is free for as long as one likes", () => {
  const rules = createRules({ seed: 1 });
  rules.restart(1, true);
  // Always 30 degrees into the edge that is nearest.
  run(rules, 20, ({ truth: { dish, head } }) => {
    const isSide = dish.halfWidth - Math.abs(head.x) < dish.halfDepth - Math.abs(head.z), nx = isSide ? -Math.sign(head.x) : 0, nz = isSide ? 0 : -Math.sign(head.z);
    const angle = Math.atan2(nz, nx) - (Math.PI * 2) / 3;
    return { x: Math.cos(angle), z: Math.sin(angle) };
  });
  expect(rules.truth.phase).toBe("running");
});

test("a U-turn beside itself is free", () => {
  const rules = createRules({ seed: 1, length: 12 });
  rules.restart(1, true);
  run(rules, 0.6);
  const events = run(rules, 0.9, () => ({ x: -1, z: 0 }));
  expect(events.some(({ kind }) => kind === "press" || kind === "bitten")).toBe(false);
});

test("the ninth fruit is the big one, and those before it grow towards it", () => {
  const rules = createRules({ seed: 11 }), sizes: number[] = [];
  let big = 0;
  for (let round = 1; sizes.length < 9 && round < 60; round++) {
    rules.restart(round, true);
    sizes.length = 0;
    for (const event of run(rules, 40, toFruit)) if (event.kind === "gulp") sizes.push(event.fruit.radius), (big += Number(event.fruit.big && sizes.length === 9));
  }
  expect(big).toBe(1);
  expect(sizes[6]).toBeGreaterThan(sizes[5]!);
  expect(sizes[7]).toBeGreaterThan(sizes[6]!);
});

test("fruit never lies under the snake or too close to the rim", () => {
  for (let seed = 1; seed < 40; seed++) {
    const { truth } = createRules({ seed, length: 5 + seed * 2 });
    if (!truth.fruit) continue;
    const { x, z, radius } = truth.fruit;
    expect(fromEdge(truth.dish, x, z)).toBeGreaterThan(radius + 0.3);
    for (let i = 0; i < truth.length / truth.spacing; i++) expect(Math.hypot(truth.way[i * 2]! - x, truth.way[i * 2 + 1]! - z)).toBeGreaterThan(radius + 0.4);
  }
});

test("the field has the shape of any screen and about the same area", () => {
  for (const [wide, high] of [[1440, 900], [1920, 1080], [390, 763], [844, 390], [820, 1180], [1000, 1000]] as const) {
    const { halfWidth, halfDepth } = createRules({ seed: 1, aspect: wide / high }).truth.dish;
    expect(halfWidth / halfDepth).toBeCloseTo(wide / high, 5);
    expect(4 * halfWidth * halfDepth).toBeGreaterThan(375);
    expect(4 * halfWidth * halfDepth).toBeLessThan(401);
  }
});

test("no fruit under the number, on any screen", () => {
  for (const aspect of [0.51, 1.6, 2.1])
    for (let seed = 1; seed < 80; seed++) {
      const { truth } = createRules({ seed, aspect, length: 4 + (seed % 40), taken: [{ left: 0, top: 0, right: 0.3, bottom: 0.2 }] });
      if (!truth.fruit) continue;
      const { x, z, radius } = truth.fruit, { halfWidth, halfDepth } = truth.dish;
      expect(x - radius > -0.4 * halfWidth || z - radius > -0.6 * halfDepth).toBe(true);
    }
});

test("people have good rounds, lazy ones do not win", () => {
  const all = (name: string, rounds = 24) => Array.from({ length: rounds }, (_, i) => play(person(SKILLS[name]!, i + 1), i + 1));
  const beginner = all("beginner"), normal = all("normal");
  expect(middle(beginner.map((r) => r.seconds))).toBeGreaterThan(40);
  expect(middle(normal.map((r) => r.seconds))).toBeGreaterThan(45);
  expect(beginner.filter((r) => r.seconds < 15).length).toBeLessThan(4);
  for (const name of ["mouse never moved", "small circles", "middle circles", "large circles"]) expect(middle([1, 2, 3].map((seed) => play(LAZY[name]!(seed), seed).score))).toBeLessThan(8);
}, 120000);

test("whoever does not know the edge is thrown back once, and bitten the next time", () => {
  const rules = createRules({ seed: 1, spares: true });
  rules.restart(1, true);
  const kinds = run(rules, 9, () => ({ x: 1, z: 0 })).map(({ kind }) => kind).filter((kind) => kind === "thrown" || kind === "bitten");
  expect(kinds).toEqual(["thrown", "bitten"]);
  // Steering into the wall all the time, it still had to swim there again.
  rules.restart(1, true);
  expect(run(rules, 5, () => ({ x: 1, z: 0 })).some(({ kind }) => kind === "thrown")).toBe(false);
});

/** A game in which a treat begins to drop just now. */
function* withTreat(options: Partial<Parameters<typeof createRules>[0]> = {}): Generator<Rules> {
  for (let seed = 1; seed < 60; seed++) {
    const rules = createRules({ seed, ...options });
    rules.restart(seed, true, 3);
    for (let i = 0; i < 2400 && !rules.truth.treat; i++) rules.step(1 / 60, toFruit(rules));
    if (rules.truth.treat && rules.truth.phase === "running") yield rules;
  }
}

test("a treat drops with the fifth bite, melts from 5 down to 1, and is gone after six seconds without any harm", () => {
  const rules = createRules({ seed: 1 }), worths: number[] = [];
  let seen: number | null = null;
  for (let seed = 1; seed < 40 && seen === null; seed++) {
    rules.restart(seed, true, 3);
    let bites = 0;
    for (const event of run(rules, 20, toFruit)) {
      if (event.kind === "gulp" && !event.fruit.treat) bites++;
      if (event.kind === "treat") (seen ??= bites), expect(event.fruit.colour).toBe(3);
    }
  }
  expect(seen).toBe(5);
  let radius = Infinity;
  for (let age = 0; age < NUMBERS.treat.melts; age += 0.05) {
    const { treat, radius: now } = treatAt(age);
    if (worths.at(-1) !== treat.worth) worths.push(treat.worth);
    expect(now).toBeLessThanOrEqual(radius), (radius = now);
  }
  expect(worths).toEqual([5, 4, 3, 2, 1]);
});

test("a treat gives points but no length, and counts for the best", () => {
  let count = 0;
  for (const rules of withTreat({ best: 7 })) {
    const { truth } = rules, before = truth.score - truth.length - rules.lumps.length, events: GameEvent[] = [];
    while (truth.phase === "running" && truth.treat) {
      const { x, z } = truth.treat, dx = x - truth.head.x, dz = z - truth.head.z, far = Math.hypot(dx, dz);
      events.push(...rules.step(1 / 60, { x: dx / far, z: dz / far }));
    }
    const eaten = events.find((event) => event.kind === "gulp" && event.fruit.treat);
    if (eaten?.kind !== "gulp") continue;
    count++;
    // All lumps that are still on their way are fruits of one width, but for the treat.
    expect(truth.score - truth.length - (rules.lumps.length - 1) - before).toBe(eaten.fruit.treat!.worth);
    if (truth.score > 7) expect(events.some(({ kind }) => kind === "best")).toBe(true);
  }
  expect(count).toBeGreaterThan(20);
});

test("a treat lies where one gets to: clear of body, edge, fruit and number", () => {
  const taken = [{ left: 0, top: 0, right: 0.25, bottom: 0.2 }];
  let count = 0;
  for (const aspect of [0.51, 1.6]) for (let seed = 1; seed < 60; seed++) {
    const { truth } = createRules({ seed, aspect, length: 6 + (seed % 45), taken, treated: true }), { treat, fruit, dish } = truth;
    if (!treat) continue;
    count++;
    expect(fromEdge(dish, treat.x, treat.z)).toBeGreaterThan(treat.radius + 0.3);
    expect(treat.x - treat.radius > -0.5 * dish.halfWidth || treat.z - treat.radius > -0.6 * dish.halfDepth).toBe(true);
    if (fruit) expect(Math.hypot(fruit.x - treat.x, fruit.z - treat.z)).toBeGreaterThan(fruit.radius + treat.radius + 2.9);
    for (let i = 0; i < truth.length / truth.spacing; i++) expect(Math.hypot(truth.way[i * 2]! - treat.x, truth.way[i * 2 + 1]! - treat.z)).toBeGreaterThan(treat.radius + 0.8);
  }
  expect(count).toBeGreaterThan(90);
});

test("the first treat of a visitor melts at half the speed", () => {
  /** How long it lay there, for those that swim in circles until it is gone. */
  const lasted = (learns: boolean): number[] => [...withTreat({ learns })].flatMap((rules) => {
    let time = 0;
    for (; rules.truth.treat && rules.truth.phase === "running"; time += 1 / 60) if (rules.step(1 / 60, { x: Math.cos(4 * time), z: Math.sin(4 * time) }).some(({ kind }) => kind === "melted")) return [time];
    return [];
  });
  const { drops, melts, first } = NUMBERS.treat, early = lasted(true), later = lasted(false);
  expect(Math.min(early.length, later.length)).toBeGreaterThan(5);
  for (const time of early) expect(time).toBeCloseTo(drops + melts * first.slower, 0);
  for (const time of later) expect(time).toBeCloseTo(drops + melts, 0);
});
