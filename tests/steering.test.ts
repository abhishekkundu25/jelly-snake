import { expect, test } from "vitest";
import type { GameEvent, Rules } from "../src/contract";
import { curl, CURLS } from "./curls";
import { createHand, type Hand, type ToTable } from "../src/hand";
import { createRules, wrap } from "../src/rules";

const POINTS = 50, PICTURE = 1 / 60;
const toTable: ToTable = (x, y) => ({ x: x / POINTS, z: y / POINTS });

/** A round with a hand, picture by picture. */
function table(kind: "a" | "b" = "a", length = 4) {
  const seed = 3, rules = createRules({ seed, length }), hand = createHand(kind);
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
  expect(rules.truth.head.heading - before).toBeGreaterThan(0.1);
});

test("the head points exactly at the pointer as soon as it is round, wherever that is", () => {
  for (const [x, z] of [[8, 4], [8, -5], [0, 6], [0, -6], [-9, 3]] as const) {
    const { rules, go, at } = table();
    go(0.2);
    at(x, z);
    go(0.65);
    expect(off(rules, x, z)).toBeLessThan(0.05);
  }
});

test("over a pointer that lies still the snake goes on straight, and does not circle", () => {
  for (const [x, z] of [[2, 0.3], [2, 2], [1, -2]] as const) {
    const { rules, go, at } = table();
    at(x, z);
    let turned = 0, last = rules.truth.head.heading;
    go(0.8, ({ truth: { head } }) => (turned += Math.abs(wrap(head.heading - last)), (last = head.heading)));
    expect(turned).toBeLessThan(4);
    const { heading } = rules.truth.head;
    go(0.1);
    expect(rules.truth.head.heading).toBeCloseTo(heading, 1);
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
    const angle = now / 450;
    x = head.x + Math.cos(angle) * 1.5;
    z = head.z + Math.sin(angle) * 1.5;
    hand.mouse(x * POINTS, z * POINTS, now);
  });
  expect(Math.abs(wrap(rules.truth.head.heading - 2400 / 450))).toBeLessThan(0.35);
});

test("a pointer beyond the edge leads along it", () => {
  const { rules, go } = table();
  go(1.9, (_, hand, now) => hand.mouse(POINTS * Math.min(11, now / 100), POINTS * 20, now));
  expect(rules.truth.phase).toBe("running");
  expect(rules.truth.head.z).toBeGreaterThan(6);
});

test("keys: a tap turns all the way, two go slanted, the last of two let go together does not count", () => {
  const { rules, go, key } = table();
  key("KeyS", true);
  key("KeyS", false);
  go(0.4);
  expect(rules.truth.head.heading).toBeCloseTo(Math.PI / 2, 1);
  key("ArrowUp", true);
  key("ArrowRight", true);
  go(0.5);
  expect(rules.truth.head.heading).toBeCloseTo(-Math.PI / 4, 1);
  key("ArrowUp", false);
  go(0.03);
  key("ArrowRight", false);
  go(0.2);
  expect(rules.truth.head.heading).toBeCloseTo(-Math.PI / 4, 1);
});

test("a mouse that is only knocked does not take over from the keys, one that moves does", () => {
  const { rules, go, key, at } = table();
  key("ArrowDown", true);
  at(0.1, 0.1);
  go(0.3);
  expect(rules.truth.head.heading).toBeCloseTo(Math.PI / 2, 1);
  at(8, 1);
  go(0.4);
  expect(off(rules, 8, 1)).toBeLessThan(0.05);
});

test("a finger steers the way it is dragged, from anywhere, and the course holds when it is lifted", () => {
  const { rules, go, hand } = table();
  hand.touch("down", 900, 900, 1);
  let y = 900;
  go(0.4, (_, hand, now) => hand.touch("move", 900, (y -= 3), now));
  expect(rules.truth.head.heading).toBeCloseTo(-Math.PI / 2, 1);
  hand.touch("up", 900, y, 500);
  go(0.15);
  expect(rules.truth.head.heading).toBeCloseTo(-Math.PI / 2, 1);
});

test("only a tap, a click or a key asks for a new round", () => {
  const { hand } = table();
  hand.take();
  hand.touch("down", 10, 10, 1000);
  hand.touch("move", 60, 10, 1050);
  hand.touch("up", 60, 10, 1100);
  expect(hand.take()?.kind).toBe("slide");
  hand.touch("down", 10, 10, 2000);
  hand.touch("up", 12, 10, 2100);
  expect(hand.take()).toEqual({ kind: "press", since: 2000 });
});

test("a hand that is drawn back over the snake does not turn it round", () => {
  const { rules, go, at } = table();
  at(2, 0);
  go(0.8);
  at(0.6, 0.3);
  go(0.5);
  expect(Math.abs(rules.truth.head.heading)).toBeLessThan(0.1);
});

test("a loop to something behind leaves room beside the own neck", () => {
  const { rules, go, at } = table("a", 14);
  let deepest = 0;
  at(-9, -1);
  go(1.4, ({ truth }) => (deepest = Math.max(deepest, truth.press.depth)));
  expect(deepest).toBe(0);
  expect(off(rules, -9, -1)).toBeLessThan(0.2);
});

test("whoever rolls up gets out by steering, or it ends: nobody stays in there", async () => {
  const run = await curl(new URL("..", import.meta.url).pathname);
  for (const name of Object.keys(CURLS))
    for (let length = 5; length < 15; length += 1) for (const amount of [0, 0.25, 0.5, 0.75, 1]) expect(run(name, length, amount).stays, `${name}, ${length} long, ${amount}`).toBeLessThan(2);
});

test("a snake that nobody steers ends at the edge", () => {
  for (const [x, z] of [[8, 0], [3, 6], [2, -4]] as const) {
    const { rules, go, at } = table();
    at(x, z);
    go(4);
    expect(rules.truth.phase).not.toBe("running");
  }
});

test("pushed: only the way of the mouse counts, and a hand that rests or trembles holds the course", () => {
  const { rules, go } = table("b");
  let y = 500;
  go(0.45, (_, hand, now) => hand.mouse(900, (y -= 12), now));
  expect(Math.abs(rules.truth.head.heading + Math.PI / 2)).toBeLessThan(0.15);
  go(0.2, (_, hand, now) => hand.mouse(900 + (now % 5), y + (now % 4), now));
  expect(Math.abs(rules.truth.head.heading + Math.PI / 2)).toBeLessThan(0.15);
  let x = 900;
  go(0.35, (_, hand, now) => hand.mouse((x -= 12), y, now));
  expect(Math.abs(rules.truth.head.heading)).toBeGreaterThan(2.9);
});

test("pushed: a short push is the whole new direction", () => {
  for (const points of [35, 80]) {
    const { rules, go } = table("b");
    const push = (dx: number, dy: number, from: { x: number; y: number }) => {
      let left = 6;
      return go(0.45, (_, hand, now) => {
        if (left-- > 0) hand.mouse((from.x += (dx * points) / 6), (from.y += (dy * points) / 6), now);
      });
    };
    const from = { x: 500, y: 500 };
    for (const [dx, dy, want] of [[0, 1, Math.PI / 2], [-1, 0, Math.PI], [0, -1, -Math.PI / 2], [1, 0, 0]] as const) {
      push(dx, dy, from);
      expect(Math.abs(wrap(rules.truth.head.heading - want))).toBeLessThan(0.3);
    }
  }
});

test("a pointer that is put on a fruit once, and rests there, is swum to at once, wherever it is", () => {
  let slowest = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const rules = createRules({ seed }), hand = createHand();
    rules.restart(seed, true);
    hand.mouse(0, 0, 0);
    let from = { x: 0, z: 0 }, to = { x: 0, z: 0 }, id = 0, seen = 0, time = 0, far = 0;
    for (; time < 25 && rules.truth.length < 14 && rules.truth.phase === "running"; time += PICTURE) {
      const { fruit, head } = rules.truth;
      if (fruit && fruit.id !== id) {
        if (id) slowest = Math.max(slowest, time - seen - far / head.speed);
        from = to;
        to = { x: fruit.x, z: fruit.z };
        id = fruit.id;
        seen = time;
        far = Math.hypot(fruit.x - head.x, fruit.z - head.z);
      }
      // Sees it after 0.3 s, moves the hand in 0.25 s.
      const part = Math.max(0, Math.min(1, (time - seen - 0.3) / 0.25));
      hand.mouse((from.x + (to.x - from.x) * part) * POINTS, (from.z + (to.z - from.z) * part) * POINTS, 1000 * (time + PICTURE));
      rules.step(PICTURE, hand.wish(1000 * (time + PICTURE), rules.truth, toTable));
    }
    expect(time - seen, `seed ${seed} waits for a fruit`).toBeLessThan(6);
  }
  expect(slowest).toBeLessThan(2.5);
});

test("a pointer set close beside or behind the head is come round to, once", () => {
  for (const [x, z] of [[-2, 0.9], [-2.3, -0.6], [-4, 0.5], [-5, -2]] as const) {
    const { rules, go, at } = table();
    at(x, z);
    let nearest = 9, turned = 0, last = rules.truth.head.heading;
    go(2.6, ({ truth: { head } }) => {
      nearest = Math.min(nearest, turned > 1 ? Math.hypot(head.x - x, head.z - z) : 9);
      turned += Math.abs(wrap(head.heading - last));
      last = head.heading;
    });
    expect(nearest).toBeLessThan(0.7);
    expect(turned).toBeLessThan(8);
  }
});

test("pushed: a quick push back turns it round, a hand that gives a little does not", () => {
  const { rules, go } = table("b");
  let x = 500, left = 7;
  go(0.6, (_, hand, now) => left-- > 0 && hand.mouse((x -= 11), 500, now));
  expect(Math.abs(rules.truth.head.heading)).toBeGreaterThan(2.8);
  // 40 points in 0.25 s.
  left = 15;
  go(0.5, (_, hand, now) => left-- > 0 && hand.mouse((x += 40 / 15), 500, now));
  expect(Math.abs(rules.truth.head.heading)).toBeGreaterThan(2.8);
});

test("a press is never lost for a hand that goes on moving, or for a second press", () => {
  const { hand } = table();
  hand.take();
  hand.click(1000);
  for (let i = 1; i < 30; i++) hand.mouse(100 + 20 * i, 80, 1000 + i);
  hand.key("ArrowUp", true, 1040);
  expect(hand.take()).toEqual({ kind: "press", since: 1000 });
  hand.click(2000);
  hand.click(2090);
  expect(hand.take()).toEqual({ kind: "press", since: 2090 });
  expect(hand.take()).toBeNull();
});

test("a hasty tap may slip, a slide is none", () => {
  const { hand } = table();
  hand.take();
  hand.touch("down", 100, 100, 1000);
  hand.touch("move", 115, 112, 1060);
  hand.touch("up", 125, 115, 1120);
  expect(hand.take()).toEqual({ kind: "press", since: 1000 });
  hand.touch("down", 100, 100, 2000);
  hand.touch("move", 180, 100, 2100);
  hand.touch("up", 180, 100, 2200);
  expect(hand.take()?.kind).toBe("slide");
});

test("a tap turns the snake towards the place", () => {
  const { rules, go, hand, now } = table();
  go(0.1);
  hand.touch("down", 0, 5 * POINTS, now + 110);
  hand.touch("up", 2, 5 * POINTS, now + 170);
  const { x, z } = rules.truth.head;
  go(0.6);
  expect(Math.abs(wrap(rules.truth.head.heading - Math.atan2(5 - z, 0 - x)))).toBeLessThan(0.3);
});

test("thrown back from the edge it goes on the new way, and not at once into the edge again", () => {
  for (const how of ["mouse", "key", "finger"]) {
    const rules = createRules({ seed: 3, spares: true }), hand = createHand();
    rules.restart(3, true);
    hand.mouse(0, 0, 0);
    let now = 0, thrown = 0;
    if (how === "mouse") hand.mouse(0, -7.2 * POINTS, 5);
    if (how === "key") hand.key("ArrowUp", true, 5), hand.key("ArrowUp", false, 60);
    if (how === "finger") hand.touch("down", 100, 400, 5), hand.touch("move", 100, 340, 30);
    for (let i = 0; i < 400 && rules.truth.phase === "running" && (!thrown || now - thrown < 1300); i++) {
      now += 1000 * PICTURE;
      for (const event of rules.step(PICTURE, hand.wish(now, rules.truth, toTable))) if (event.kind === "thrown") hand.yield(toTable), (thrown = now);
    }
    expect(thrown, how).toBeGreaterThan(0);
    expect(rules.truth.phase, how).toBe("running");
    expect(rules.truth.head.z, how).toBeGreaterThan(-6.5);
  }
});
