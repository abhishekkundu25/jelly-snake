// Every way we know to roll a snake up. Counts who stays rolled up: node tests/curls.ts [folder of another version]
import { pathToFileURL } from "node:url";
import type { Rules } from "../src/contract.ts";

const PICTURE = 1 / 60, POINTS = 58;
const toTable = (x: number, y: number) => ({ x: x / POINTS, z: y / POINTS });
type Hand = { mouse(x: number, y: number, now: number): void; key(code: string, isDown: boolean, now: number): boolean; touch(kind: "down" | "move" | "up", x: number, y: number, now: number): void };
/** Moves the hand in each picture, in widths. `amount` goes from 0 to 1 over the tries. */
type Curl = (hand: Hand, rules: Rules, time: number, amount: number, now: number) => void;

const KEYS = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
const beside = ({ truth: { head } }: Rules, far: number, angle: number) => [(head.x + Math.cos(head.heading + angle) * far) * POINTS, (head.z + Math.sin(head.heading + angle) * far) * POINTS] as const;
/** Rolls up until it has just touched itself, and then does something else. */
const UP = 0.75;
const after = (then: Curl): Curl => (hand, rules, time, amount, now) => (time < UP ? CURLS["circles round the head"]!(hand, rules, time, 0.6, now) : then(hand, rules, time, amount, now));
let restX = 0, restZ = 0;
export const CURLS: Record<string, Curl> = {
  "rests in the middle of the ring": (hand, { truth: { head } }, time, amount, now) => {
    if (time < PICTURE) (restX = head.x), (restZ = head.z + 0.5 + amount);
    hand.mouse(restX * POINTS, restZ * POINTS, now);
  },
  "circles round the head": (hand, rules, time, amount, now) => hand.mouse(...beside(rules, 2.8, 0.9 + 1.6 * amount + 0 * time), now),
  "circles by itself": (hand, _, time, amount, now) => hand.mouse(POINTS * (-1 + (0.6 + 2 * amount) * Math.cos(time * 5)), POINTS * (0.6 + 2 * amount) * Math.sin(time * 5), now),
  "rests on the head": (hand, rules, _, amount, now) => hand.mouse(...beside(rules, 0.6 * amount, 2), now),
  "rests on the neck": (hand, rules, _, amount, now) => hand.mouse(...beside(rules, 0.8 + 2 * amount, 2.6), now),
  "keys in turns": (hand, _, time, amount, now) => {
    const each = 0.08 + 0.25 * amount, at = Math.floor(time / each), before = Math.floor((time - PICTURE) / each);
    if (at !== before) hand.key(KEYS[((before % 4) + 4) % 4]!, false, now), hand.key(KEYS[at % 4]!, true, now);
  },
  "finger in circles": (hand, _, time, amount, now) => {
    const angle = time * (4 + 10 * amount);
    hand.touch(time < PICTURE ? "down" : "move", 300 + 40 * Math.cos(angle), 300 + 40 * Math.sin(angle), now);
  },
  "rolls up, then the pointer rests far away": after((hand, _, time, amount, now) => hand.mouse(POINTS * Math.cos(amount * 6.28) * 7 * Math.min(1, (time - UP) * 5), POINTS * Math.sin(amount * 6.28) * 6 * Math.min(1, (time - UP) * 5), now)),
  "rolls up, then lets go": after(() => {}),
  "rolls up, then the pointer rests in it": after((hand, { truth: { head } }, time, amount, now) => {
    if (time < UP + PICTURE * 1.5) (restX = head.x + amount - 0.5), (restZ = head.z + 0.5);
    hand.mouse(restX * POINTS, restZ * POINTS, now);
  }),
};

/** The longest time that somebody touched themselves or an edge without getting anywhere. */
export function createStay() {
  let x = 0, z = 0, since = 0, touched = 0, longest = 0;
  return {
    see({ truth: { head, press, phase } }: Rules, time: number) {
      if (phase !== "running" || Math.hypot(head.x - x, head.z - z) > 2) (x = head.x), (z = head.z), (since = time), (touched = 0);
      if (press.depth > 0) touched += PICTURE;
      if (touched > 0.5 * (time - since)) longest = Math.max(longest, time - since);
    },
    get longest() { return longest; },
  };
}

export async function curl(tree: string) {
  const load = (file: string) => import(pathToFileURL(`${tree}/${file}`).href);
  const { createRules } = await load("src/rules/index.ts"), { createHand } = await load("src/hand/index.ts");
  return (name: string, length: number, amount: number) => {
    const rules: Rules = createRules({ seed: 1, length }), hand = createHand(), stay = createStay();
    rules.restart(1, true);
    hand.mouse(-2 * POINTS, 0, 0);
    let time = 0, out = Infinity, upX = 0, upZ = 0;
    for (; time < 12 && rules.truth.phase === "running"; time += PICTURE) {
      const now = 1000 * (time + PICTURE);
      CURLS[name]!(hand, rules, time, amount, now);
      rules.step(PICTURE, hand.wish(now, rules.truth, toTable));
      stay.see(rules, time);
      const { head } = rules.truth;
      if (time < UP) (upX = head.x), (upZ = head.z);
      else if (rules.truth.phase === "running" && Math.hypot(head.x - upX, head.z - upZ) > 4) out = Math.min(out, time);
    }
    return { stays: stay.longest, out, time, isBitten: rules.truth.phase !== "running" };
  };
}

if (import.meta.main) {
  const run = await curl(process.argv[2] ?? new URL("..", import.meta.url).pathname), table: Record<string, object> = {};
  for (const name of Object.keys(CURLS)) {
    const all = Array.from({ length: 10 * 9 }, (_, i) => run(name, 5 + (i % 10), Math.floor(i / 10) / 8));
    table[name] = { tries: all.length, "stuck over 1.5 s": all.filter((r) => r.stays > 1.5).length, longest: +Math.max(...all.map((r) => r.stays)).toFixed(1), bitten: all.filter((r) => r.isBitten).length, "gets out": all.filter((r) => r.out < Infinity).length };
  }
  console.table(table);
}
