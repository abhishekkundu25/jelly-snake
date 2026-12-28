import { expect, test } from "vitest";
import { createRandom } from "../src/rules/random.ts";
import { createJourney, openedBy, WAY } from "../src/worlds/journey.ts";

const nobody = { fruits: 0, opened: 0 };

test("begins in the orchard and stays there while there is nothing else", () => {
  const journey = createJourney(nobody);
  expect(journey.opened).toBe(1);
  expect(journey.toNext).toBe(40);
  expect(journey.next("orchard", Math.random)).toBe("orchard");
});

test("opens at an end once enough was eaten, one at a time, and tells it once", () => {
  const journey = createJourney(nobody);
  journey.eaten(39);
  expect(journey.toNext).toBe(1);
  expect(journey.arrive()).toBe(null);
  journey.eaten(200);
  expect(journey.arrive()).toBe("midnight");
  expect(journey.arrive()).toBe("sweets");
  expect(journey.arrive()).toBe(null);
  expect(journey.toNext).toBe(Infinity);
});

test("fruits never get fewer", () => {
  const journey = createJourney({ fruits: 50, opened: 2 });
  journey.eaten(3);
  expect(journey.fruits).toBe(50);
  expect(journey.missing(2)).toBe(60);
});

test("what was opened stays open, even if the fruits were lost, and more than there is does no harm", () => {
  expect(createJourney({ fruits: 0, opened: 2 }).opened).toBe(2);
  expect(createJourney({ fruits: 0, opened: 99 }).opened).toBe(WAY.length);
});

test("whoever left in the middle of a round finds the new world at the next end", () => {
  expect(createJourney({ fruits: 45, opened: 0 }).arrive()).toBe("midnight");
});

test("never the same world twice, and the newest most often", () => {
  const journey = createJourney({ fruits: 120, opened: 3 }), random = createRandom(4), often: Record<string, number> = {};
  let last = journey.next("orchard", random);
  for (let i = 0; i < 3000; i++) {
    const next = journey.next(last, random);
    expect(next).not.toBe(last);
    often[(last = next)] = (often[next] ?? 0) + 1;
  }
  expect(often.sweets).toBeGreaterThan(often.orchard! * 1.15);
  expect(often.orchard).toBeGreaterThan(700);
});

test("counts how many are open for so many fruits", () => {
  expect([0, 39, 40, 109, 110, 1e9].map(openedBy)).toEqual([1, 1, 2, 2, 3, 3]);
});
