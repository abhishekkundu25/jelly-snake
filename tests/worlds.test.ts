import { expect, test } from "vitest";
import { build } from "../src/picture/kinds";
import { FRUITS } from "../src/picture/colours";
import { lookOf } from "../src/worlds/looks";
import { faults } from "../src/worlds/looks/mend";

const FAMILIES = ["orchard", "midnight", "sweets"] as const, SEEDS = Array.from({ length: 1000 }, (_, i) => i + 1);

test.each(FAMILIES)("a thousand worlds of %s: fruits and snake stand out from the ground, and no two juices look alike", (family) => {
  const wrong = SEEDS.flatMap((seed) => faults(lookOf(family, seed)).map((fault) => ({ seed, ...fault })));
  expect(wrong).toEqual([]);
  expect(SEEDS.filter((seed) => lookOf(family, seed).moods.length !== 5)).toEqual([]);
});

test.each(FAMILIES)("%s is whole, and the same again for the same seed", (family) => {
  for (const seed of SEEDS.slice(0, 100)) {
    const look = lookOf(family, seed);
    expect(look).toEqual(lookOf(family, seed));
    expect(look.colours).toHaveLength(FRUITS + 1);
    expect(look.fruits).toHaveLength(FRUITS + 1);
    expect(look.ink).toHaveLength(5);
    expect(new Set(look.fruits.map(({ kind }) => kind)).size).toBe(look.fruits.length);
  }
});

test.each(FAMILIES)("about one in fifty of %s is rare, and the rest are of many kinds", (family) => {
  const looks = SEEDS.map((seed) => lookOf(family, seed)), rare = looks.filter((look) => look.rare).length;
  expect(rare).toBeGreaterThan(8);
  expect(rare).toBeLessThan(40);
  expect(new Set(looks.map(({ title, fruits }) => `${title} ${fruits.map(({ kind }) => kind)}`)).size).toBeGreaterThan(400);
});

test("every fruit is a closed skin of about its size", () => {
  const seen = new Set<string>();
  for (const family of FAMILIES) for (const seed of SEEDS.slice(0, 60)) {
    const { fruits, colours } = lookOf(family, seed);
    fruits.forEach((recipe, i) => {
      if (seen.has(recipe.kind)) return;
      seen.add(recipe.kind);
      const { jelly: { position, index, seams } } = build(recipe, colours[i]!.dye), edges = new Map<string, number>();
      expect(position.every(Number.isFinite), recipe.kind).toBe(true);
      const most = Math.max(...position.filter((_, k) => k % 3 !== 1).map(Math.abs)), low = Math.min(...position.filter((_, k) => k % 3 === 1));
      expect(most, recipe.kind).toBeGreaterThan(0.75);
      expect(most, recipe.kind).toBeLessThan(1.75);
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
