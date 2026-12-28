import { expect, test } from "vitest";
import { melodyOf, scaleAt } from "../src/worlds/melodies";

const families = ["orchard", "midnight", "sweets", "lagoon", "tea", "jungle", "ice", "lava", "ink", "arcade", "treasure", "galaxy"] as const;

test("each family has its own voice and heat scale", () => {
  const worlds = families.map(family => melodyOf(family, 20));
  expect(new Set(worlds.map(m => m.instrument)).size).toBe(families.length);
  expect(new Set(worlds.map(m => m.scale.join())).size).toBe(families.length);
});

for (const family of families) {
  test(family + " repeats by seed and stays in tune through all five moods", () => {
    const scores = new Set<string>(), roots = new Set<number>();
    for (let seed = 0; seed < 1000; seed++) {
      const melody = melodyOf(family, seed);
      expect(melodyOf(family, seed)).toEqual(melody);
      expect(melody.delays).toHaveLength(melody.tune.length);
      expect(melody.delays.every(t => t > .07 && t < .6)).toBe(true);
      roots.add(melody.roots[0]);
      scores.add(JSON.stringify(melody));
      expect(melody.roots).toHaveLength(5);
      for (const [place, root] of melody.roots.entries()) {
        const scale = scaleAt(melody, place);
        expect(scale).toHaveLength(9);
        expect(scale.every((d, i) => i ? d > scale[i - 1] : d === 0)).toBe(true);
        expect(melody.tune.every(d => Number.isFinite(scale[d]))).toBe(true);
        expect(root > 100 && root * 2 ** (scale[8] / 12) < 1350).toBe(true);
      }
    }
    expect(roots.size).toBeGreaterThan(2);
    expect(scores.size).toBe(1000);
  });
}
