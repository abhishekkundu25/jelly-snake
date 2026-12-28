import { beforeEach, expect, test, vi } from "vitest";
import { createRandom } from "../src/rules/random.ts";

/** All twelve, whatever this build has by now, or only some. */
async function load(there: (family: string) => boolean = () => true) {
  vi.resetModules();
  vi.doMock("../src/worlds/looks", () => ({ isThere: there }));
  return import("../src/worlds/journey.ts");
}
let all: Awaited<ReturnType<typeof load>>;
beforeEach(async () => (all = await load()));
const nobody = { fruits: 0, worlds: [] };

test("begins in the orchard and stays there while there is nothing else", () => {
  const journey = all.createJourney(nobody);
  expect(journey.open).toEqual(["orchard"]);
  expect(journey.toNext).toBe(40);
  expect(journey.next("orchard", Math.random)).toBe("orchard");
});

test("opens all twelve after the numbers of the table, one at each end", () => {
  const journey = all.createJourney(nobody), at: number[] = [];
  for (let fruits = 0; fruits <= 4000; fruits++) {
    journey.eaten(fruits);
    if (journey.arrive()) at.push(fruits);
  }
  expect(at).toEqual([40, 110, 200, 320, 480, 700, 1000, 1400, 1950, 2700, 3800]);
  expect(journey.open.at(-1)).toBe(all.LAST);
  expect(journey.toNext).toBe(Infinity);
  expect(journey.following).toBe(null);
  expect(journey.part).toBe(1);
});

test("whoever has eaten more already gets one at each end, and none is lost", () => {
  const journey = all.createJourney({ fruits: 900, worlds: ["orchard", "midnight", "sweets"] });
  expect([1, 2, 3, 4, 5].map(() => journey.arrive())).toEqual(["lagoon", "tea", "jungle", "ice", null]);
});

test("a world without a look is left out, keeps what follows, and opens once it is there", async () => {
  const some = await load((family) => family !== "tea"), journey = some.createJourney({ fruits: 500, worlds: ["orchard", "midnight", "sweets", "lagoon"] });
  expect(journey.arrive()).toBe("jungle");
  expect(journey.arrive()).toBe(null);
  const later = (await load()).createJourney({ fruits: journey.fruits, worlds: journey.worlds });
  expect(later.arrive()).toBe("tea");
  expect(later.open).toEqual(["orchard", "midnight", "sweets", "lagoon", "tea", "jungle"]);
});

test("a world that this build does not know is neither shown nor forgotten", async () => {
  const some = await load((family) => family !== "lagoon"), journey = some.createJourney({ fruits: 0, worlds: ["lagoon", "midnight"] });
  expect(journey.open).toEqual(["orchard", "midnight"]);
  for (let i = 0; i < 50; i++) expect(journey.next("orchard", Math.random)).toBe("midnight");
  expect(journey.worlds).toContain("lagoon");
});

test("fruits never get fewer, and the next one tells how near it is", () => {
  const journey = all.createJourney({ fruits: 75, worlds: ["midnight"] });
  journey.eaten(3);
  expect(journey.fruits).toBe(75);
  expect(journey.toNext).toBe(35);
  expect(journey.part).toBe(0.5);
});

test("never the same twice, the newest most often, and none is missed for long", () => {
  const journey = all.createJourney({ fruits: 1100, worlds: all.openedBy(1100) }), random = createRandom(4), often = new Map<string, number>(), seen = new Map<string, number>(), waits: number[] = [];
  let last = journey.next("orchard", random);
  for (let i = 0; i < 8000; i++) {
    const next = journey.next(last, random);
    expect(next).not.toBe(last);
    journey.played((last = next));
    often.set(next, (often.get(next) ?? 0) + 1);
    waits.push(i - (seen.get(next) ?? i));
    seen.set(next, i);
  }
  const others = [...often].filter(([family]) => family !== "lava").map(([, count]) => count);
  expect(often.size).toBe(8);
  expect(often.get("lava")!).toBeGreaterThan(1.4 * Math.max(...others));
  expect(Math.max(...others) / Math.min(...others)).toBeLessThan(1.2);
  waits.sort((a, b) => a - b);
  expect(waits[Math.floor(0.99 * waits.length)]).toBeLessThan(26);
});

test("counts what is open for so many fruits", () => {
  expect([0, 39, 40, 109, 110, 1e9].map((fruits) => all.openedBy(fruits).length)).toEqual([1, 1, 2, 2, 3, 12]);
});
