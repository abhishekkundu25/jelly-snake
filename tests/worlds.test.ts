import { expect, test } from "vitest";
import { build } from "../src/picture/kinds";
import { FRUITS } from "../src/picture/colours";
import { fetchLook, isThere, lookOf } from "../src/worlds/looks";
import { faults } from "../src/worlds/looks/mend";
import { even, type Rgb } from "../src/worlds/looks/colour";
import { isRaw, isRipe } from "../src/worlds/looks/ripe";
import type { FamilyId } from "../src/worlds/world";

/** Those that have a look by now. */
const FAMILIES = (["orchard", "midnight", "sweets", "lagoon", "tea", "jungle", "ice", "lava", "ink", "arcade", "treasure", "galaxy"] satisfies FamilyId[]).filter(isThere);
await Promise.all(FAMILIES.map(fetchLook));
const SEEDS = Array.from({ length: 1000 }, (_, i) => i + 1);

test.each(FAMILIES)("a thousand worlds of %s: fruits and snake stand out from the ground, and no two juices look alike", { timeout: 60_000 }, (family) => {
  for (const seed of SEEDS) {
    const look = lookOf(family, seed);
    expect(faults(look), `seed ${seed}`).toEqual([]);
    expect(look.moods, `seed ${seed}`).toHaveLength(5);
  }
});

test.each(FAMILIES)("%s has a rare one, marks that can be drawn and at least six names", (family) => {
  const looks = SEEDS.map((seed) => lookOf(family, seed));
  expect(looks.every(({ marks }) => marks.length <= 2)).toBe(true);
  expect(new Set(looks.map(({ title }) => title)).size).toBeGreaterThanOrEqual(7);
});

test.each(FAMILIES)("%s is whole, and the same again for the same seed", (family) => {
  for (const seed of SEEDS.slice(0, 100)) {
    const look = lookOf(family, seed);
    expect(look).toEqual(lookOf(family, seed));
    expect(look.colours).toHaveLength(FRUITS + 1);
    expect(look.fruits).toHaveLength(FRUITS + 1);
    expect(look.ink).toHaveLength(5);
    expect(new Set(look.fruits.map(({ kind }) => kind)).size).toBeGreaterThanOrEqual(look.fruits.length - 1);
  }
});

test.each(FAMILIES)("about one in fifty of %s is rare, and the rest are of many kinds", (family) => {
  const looks = SEEDS.map((seed) => lookOf(family, seed)), rare = looks.filter((look) => look.rare).length;
  expect(rare).toBeGreaterThan(8);
  expect(rare).toBeLessThan(40);
  expect(new Set(looks.map(({ title, fruits }) => `${title} ${fruits.map(({ kind }) => kind)}`)).size).toBeGreaterThan(200);
});

test("no fruit has a colour that it cannot have when it is ripe", () => {
  for (const family of FAMILIES) for (const seed of SEEDS.slice(0, 300)) {
    const { fruits, colours } = lookOf(family, seed);
    fruits.slice(0, FRUITS).forEach(({ kind }, i) => {
      const [, a, b] = even(colours[i]!.absorb.map((v) => Math.exp(-v)) as unknown as Rgb), hue = (Math.atan2(b, a) * 180) / Math.PI;
      // The juices were moved apart a little after the fruits were chosen.
      expect([-20, 0, 20].some((off) => isRipe(kind, hue + off)), `${kind} of ${colours[i]!.name} in ${family} ${seed}, ${hue.toFixed(0)}`).toBe(true);
    });
  }
});

test("no juices lie there like raw meat: red beside pale pink, or salmon", () => {
  for (const family of ["orchard", "midnight", "sweets", "lagoon", "jungle", "ice", "lava", "galaxy"] as const) for (const seed of [0, ...SEEDS.slice(0, 300)])
    expect(isRaw(lookOf(family, seed).colours), `${family} ${seed}`).toBe(false);
}, 60_000);

const MOST_POINTS = 10000;
test("every fruit and every treat is a closed skin of about its size", { timeout: 60_000 }, () => {
  const seen = new Set<string>();
  for (const family of FAMILIES) for (const seed of SEEDS.slice(0, 60)) {
    const { fruits, colours, kinds: own, treat } = lookOf(family, seed);
    [...fruits, treat.recipe].forEach((recipe, i) => {
      const kinds = recipe === treat.recipe ? treat.kinds : own, name = kinds?.[recipe.kind] ? `${family} ${recipe.kind}` : recipe.kind;
      if (seen.has(name)) return;
      seen.add(name);
      const { jelly: { position, index, seams } } = build(recipe, colours[recipe === treat.recipe ? treat.colour : i]!.dye, kinds), edges = new Map<string, number>();
      expect(position.every(Number.isFinite), recipe.kind).toBe(true);
      // What melts gets a new shape in each picture.
      if (recipe === treat.recipe) expect(position.length / 3, `${family} treat`).toBeLessThan(MOST_POINTS);
      const most = Math.max(...position.filter((_, k) => k % 3 !== 1).map(Math.abs)), low = Math.min(...position.filter((_, k) => k % 3 === 1));
      expect(most, recipe.kind).toBeGreaterThan(0.75);
      expect(most, recipe.kind).toBeLessThan(1.8);
      expect(low, recipe.kind).toBeGreaterThan(-1.2);
      seams.forEach((to, from) => { for (let d = 0; d < 3; d++) expect(position[3 * from + d], recipe.kind).toBeCloseTo(position[3 * to + d]!, 3); });
      // Each edge is passed once in each direction.
      for (let k = 0; k < index.length; k += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
        const p = seams[index[k + a]!]!, q = seams[index[k + b]!]!, name = p < q ? `${p} ${q}` : `${q} ${p}`;
        edges.set(name, (edges.get(name) ?? 0) + Math.sign(q - p));
      }
      expect([...edges.values()].filter(Boolean), recipe.kind).toEqual([]);
    });
  }
  expect(seen.size).toBeGreaterThan(25);
});
