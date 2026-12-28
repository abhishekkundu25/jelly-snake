import { expect, test } from "vitest";
import type { GameEvent, Rules } from "../src/contract";
import { createHand, type Hand, type ToTable } from "../src/hand";
import { createRules, NUMBERS, wrap } from "../src/rules";

const POINTS = 50, PICTURE = 1 / 60;
const toTable: ToTable = (x, y) => ({ x: x / POINTS, z: y / POINTS });

/** A round with a hand, picture by picture. */
function table(seed = 3) {
  const rules = createRules({ seed }), hand = createHand();
  let now = 0;
  rules.restart(seed, true);
  hand.mouse(0, 0, 0);
  const go = (seconds: number, each?: (rules: Rules, hand: Hand, now: number) => void): GameEvent[] => {
    const events: GameEvent[] = [];
    for (let i = Math.round(seconds / PICTURE); i > 0; i--) {
      now += 1000 * PICTURE;
      each?.(rules, hand, now);
      events.push(...rules.step(PICTURE, hand.wish(now, rules.truth, toTable)));
    }
    return events;
  };
  return { rules, hand, go, at: (x: number, z: number) => hand.mouse(x * POINTS, z * POINTS, now + 1), key: (code: string, isDown: boolean) => hand.key(code, isDown, now + 1), get now() { return now; } };
}
const off = ({ truth: { head } }: Rules, x: number, z: number) => Math.abs(wrap(Math.atan2(z - head.z, x - head.x) - head.heading));

test("the head answers the mouse in the same picture and without a button", () => {
  const { rules, go, at } = table();
  go(0.2);
  const before = rules.truth.head.heading;
  at(0, 6);
  go(PICTURE);
  expect(rules.truth.head.heading - before).toBeCloseTo((NUMBERS.start.speed / NUMBERS.turn) * PICTURE, 1);
});

test("the head points exactly at the pointer as soon as it is round, wherever that is", () => {
  for (const [x, z] of [[8, 4], [8, -5], [0, 6], [0, -6], [-9, 3]] as const) {
    const { rules, go, at } = table();
    go(0.2);
    at(x, z);
    go(0.55);
    expect(off(rules, x, z)).toBeLessThan(0.01);
  }
});

test("over a pointer that lies still the snake goes on straight, and does not circle", () => {
  for (const [x, z] of [[2, 0.3], [1, 3], [-1, -3], [-2, 0.9], [-2.3, -0.6]] as const) {
    const { rules, go, at } = table();
    at(x, z);
    let turned = 0, last = rules.truth.head.heading;
    go(1, ({ truth: { head } }) => (turned += Math.abs(wrap(head.heading - last)), (last = head.heading)));
    expect(turned).toBeLessThan(4);
    const { heading } = rules.truth.head;
    go(0.1);
    expect(rules.truth.press.depth).toBe(0);
    expect(rules.truth.head.heading).toBeCloseTo(heading, 3);
  }
});

test("a trembling pointer that lies on the head does not turn it", () => {
  const { rules, go, at } = table();
  at(1, 0);
  go(0.7);
  const { heading } = rules.truth.head;
  go(0.6, (_, hand, now) => hand.mouse(POINTS + (now % 3) - 1, (now % 2) - 1, now));
  expect(rules.truth.head.heading).toBeCloseTo(heading, 3);
});

test("a pointer led just in front of the head leads it, however slowly", () => {
  const { rules, go } = table();
  let x = 0, z = 0;
  go(2.4, ({ truth: { head } }, hand, now) => {
    const angle = now / 700;
    x = head.x + Math.cos(angle) * 1.5;
    z = head.z + Math.sin(angle) * 1.5;
    hand.mouse(x * POINTS, z * POINTS, now);
  });
  expect(Math.abs(wrap(rules.truth.head.heading - 2400 / 700))).toBeLessThan(0.35);
});

test("a pointer beside the dish leads along the rim", () => {
  const { rules, go } = table();
  go(1.9, (_, hand, now) => hand.mouse(POINTS * Math.min(11, now / 100), POINTS * 20, now));
  expect(rules.truth.phase).toBe("running");
  expect(rules.truth.head.z).toBeGreaterThan(6.2);
});

test("keys: a tap turns all the way, two go slanted, the last of two let go together does not count", () => {
  const { rules, go, key } = table();
  key("KeyS", true);
  key("KeyS", false);
  go(0.4);
  expect(rules.truth.head.heading).toBeCloseTo(Math.PI / 2, 2);
  key("ArrowUp", true);
  key("ArrowRight", true);
  go(0.5);
  expect(rules.truth.head.heading).toBeCloseTo(-Math.PI / 4, 2);
  key("ArrowUp", false);
  go(0.03);
  key("ArrowRight", false);
  go(0.2);
  expect(rules.truth.head.heading).toBeCloseTo(-Math.PI / 4, 2);
});

test("a mouse that is only knocked does not take over from the keys, one that moves does", () => {
  const { rules, go, key, at } = table();
  key("ArrowDown", true);
  at(0.1, 0.1);
  go(0.3);
  expect(rules.truth.head.heading).toBeCloseTo(Math.PI / 2, 2);
  at(8, 1);
  go(0.4);
  expect(off(rules, 8, 1)).toBeLessThan(0.01);
});

test("a finger steers the way it is dragged, from anywhere, and the course holds when it is lifted", () => {
  const { rules, go, hand } = table();
  hand.touch("down", 900, 900, 1);
  let y = 900;
  go(0.4, (_, hand, now) => hand.touch("move", 900, (y -= 3), now));
  expect(rules.truth.head.heading).toBeCloseTo(-Math.PI / 2, 1);
  hand.touch("up", 900, y, 500);
  go(0.3);
  expect(rules.truth.head.heading).toBeCloseTo(-Math.PI / 2, 1);
});

test("only a tap, a click or a key asks for a new round", () => {
  const { hand } = table();
  hand.take();
  hand.touch("down", 10, 10, 1000);
  hand.touch("move", 60, 10, 1050);
  hand.touch("up", 60, 10, 1100);
  expect(hand.take()?.kind).toBe("move");
  hand.touch("down", 10, 10, 2000);
  hand.touch("up", 12, 10, 2100);
  expect(hand.take()).toEqual({ kind: "press", since: 2000 });
});
