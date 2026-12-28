// Somebody at a mouse, who looks at the fruit and moves the hand there, and does not plan. Counts what they did not want:
// node tests/mouser.ts [rounds] [a|b] [folder of another version]
import { pathToFileURL } from "node:url";
import { createStay } from "./curls.ts";
import type { GameEvent, Rules, Truth } from "../src/contract.ts";

const PICTURE = 1 / 60, LONGEST = 300;
/** Points of the screen for a width, at 1440 x 900. */
const POINTS = 58;
const toTable = (x: number, y: number) => ({ x: x / POINTS, z: y / POINTS });
const wrap = (angle: number) => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

export interface Person {
  /** Seconds from a bite to the start of the hand, and what a movement takes. */
  readonly late: readonly [number, number];
  readonly takes: readonly [number, number];
  /** Part of the way by which the hand goes too far. */
  readonly over: readonly [number, number];
  /** How often it pulls back after having got there. */
  readonly back: number;
  /** Points by which it trembles at rest. */
  readonly trembles: readonly [number, number];
  /** How often somebody sees in time that their body is in the way. */
  readonly sees: number;
}
export const PERSONS: Record<string, Person> = {
  beginner: { late: [0.3, 0.45], takes: [0.4, 0.65], over: [0.05, 0.12], back: 0.25, trembles: [3, 6], sees: 0.65 },
  normal: { late: [0.25, 0.4], takes: [0.3, 0.6], over: [0.05, 0.1], back: 0.15, trembles: [2, 5], sees: 0.85 },
};

interface Move { x0: number; y0: number; x1: number; y1: number; from: number; takes: number; isAim: boolean }

/** The hand on the mouse: smooth movements one after the other, in points, and a tremble on top. */
function arm(person: Person, random: () => number) {
  const between = ([a, b]: readonly [number, number]) => a + random() * (b - a);
  let x = 0, y = 0, now = 0, queue: Move[] = [], phase = random() * 9;
  const trembles = between(person.trembles);
  /** When an aim was last begun: a turn after it was wanted. */
  let aimed = -9;
  return {
    between,
    get aimed() { return aimed; },
    get isBusy() { return queue.length > 0; },
    get x() { return x; },
    get y() { return y; },
    go(toX: number, toY: number, from: number, isAim = true) {
      queue = queue.filter((move) => move.from <= now && now < move.from + move.takes);
      const far = Math.hypot(toX - x, toY - y), takes = between(person.takes) * Math.min(1, 0.55 + far / 900), over = between(person.over);
      const overX = toX + (toX - x) * over, overY = toY + (toY - y) * over;
      queue.push({ x0: NaN, y0: 0, x1: overX, y1: overY, from, takes, isAim });
      // Most see that it went too far and put it right, some let it lie.
      if (random() < 0.6 && far > 80) queue.push({ x0: NaN, y0: 0, x1: toX, y1: toY, from: from + takes + 0.08 + 0.12 * random(), takes: 0.18, isAim: false });
      if (random() < person.back && far > 60) {
        const part = 0.08 + 0.17 * random();
        queue.push({ x0: NaN, y0: 0, x1: toX + (x - toX) * part, y1: toY + (y - toY) * part, from: from + takes + 0.35 + 0.3 * random(), takes: 0.25, isAim: false });
      }
    },
    /** Where the pointer is at this time. */
    at(time: number): [number, number] {
      now = time;
      for (;;) {
        const move = queue[0];
        if (!move || move.from > time) break;
        if (Number.isNaN(move.x0)) {
          move.x0 = x, move.y0 = y;
          if (move.isAim) aimed = time;
        }
        const u = Math.min(1, (time - move.from) / move.takes), s = u * u * u * (10 - 15 * u + 6 * u * u);
        x = move.x0 + (move.x1 - move.x0) * s;
        y = move.y0 + (move.y1 - move.y0) * s;
        // The next movement cuts this one short.
        if (u < 1 && !(queue[1] && queue[1].from <= time)) break;
        queue.shift();
      }
      phase += PICTURE;
      return [x + trembles * 0.6 * Math.sin(phase * 47) * Math.sin(phase * 3.1), y + trembles * 0.6 * Math.sin(phase * 53 + 1) * Math.sin(phase * 2.3)];
    },
  };
}

/** How far it is from here in this direction to the body behind `from` widths, or to an edge, up to `most`. */
function isFree(truth: Truth, angle: number, most: number, from = 5): number {
  const { head, way, spacing, length, dish } = truth;
  for (let s = 0.6; s < most; s += 0.3) {
    const x = head.x + Math.cos(angle) * s, z = head.z + Math.sin(angle) * s;
    if (Math.abs(x) > dish.halfWidth - 0.4 || Math.abs(z) > dish.halfDepth - 0.4) return s;
    // The tail will be gone by then.
    for (let i = Math.ceil(from / spacing); i < (length - s) / spacing; i += 3) if (Math.hypot(way[2 * i]! - x, way[2 * i + 1]! - z) < 0.85) return s;
  }
  return most;
}

export interface Outcome { seconds: number; score: number; behind: number; against: string; wrong: number; endsWrong: boolean; feast: number; bites: number[]; held: number; stays: number }

export async function setUp(hand: "a" | "b" = "a", tree = new URL("..", import.meta.url).pathname) {
  const load = (file: string) => import(pathToFileURL(`${tree}/${file}`).href);
  const { createRules } = await load("src/rules/index.ts"), { createHand } = await load("src/hand/index.ts"), { createRandom } = await load("src/rules/random.ts");
  return (person: Person, seed: number, aspect = 1.6): Outcome => {
    const rules: Rules = createRules({ seed, aspect }), own = createHand(hand), random = createRandom(seed * 31 + 7), mouse = arm(person, random), stay = createStay();
    const { truth } = rules, turns: number[] = [], bites: number[] = [];
    let time = 0, next = 0, seen = -1, last = 0, wrong = 0, lastWrong = -9, sinceWrong = 0, feast = Infinity, detour = 0, against = "nothing", held = 0;
    rules.restart(seed, true);
    own.mouse(0, 0, 0);
    const late = () => mouse.between(person.late);
    /** The hand goes to a place in the field, or, if only pushes count, a good stroke towards it. */
    const aimAt = (x: number, z: number, from: number, isAim = true) => {
      if (hand === "a") return mouse.go(x * POINTS, z * POINTS, from, isAim);
      const ahead = Math.max(0, from - time) * truth.head.speed, hx = truth.head.x + Math.cos(truth.head.heading) * ahead, hz = truth.head.z + Math.sin(truth.head.heading) * ahead;
      const dx = x - hx, dz = z - hz, far = Math.hypot(dx, dz) || 1, stroke = 110 + 150 * random();
      mouse.go(mouse.x + (dx / far) * stroke, mouse.y + (dz / far) * stroke, from, isAim);
    };
    for (; time < LONGEST && truth.phase === "running"; time += PICTURE) {
      const { fruit, head } = truth;
      if (fruit && fruit.id !== seen) {
        // A new fruit: the hand starts for it.
        seen = fruit.id;
        detour = 0;
        const start = time + late();
        aimAt(fruit.x, fruit.z, start);
        next = start + 0.45;
      } else if (time >= next && fruit) {
        next = time + 0.25 + 0.15 * random();
        const goal = Math.atan2(fruit.z - head.z, fruit.x - head.x), far = Math.hypot(fruit.x - head.x, fruit.z - head.z);
        const open = isFree(truth, head.heading, 5.5), wants = isFree(truth, goal, Math.min(far, 9));
        if (open < 5 && random() < person.sees) {
          // Something is in the way. To the side that has more room, and later on to the fruit again.
          let best = head.heading, most = -1;
          for (let off = 0.4; off < 2.6; off += 0.35) for (const side of [1, -1]) {
            const angle = head.heading + side * off, room = isFree(truth, angle, 8) - off - 0.5 * Math.abs(wrap(angle - goal));
            if (room > most) most = room, best = angle;
          }
          aimAt(head.x + Math.cos(best) * 7, head.z + Math.sin(best) * 7, time + 0.6 * late());
          detour = time;
          next = time + 0.5;
        } else if (wants >= Math.min(far, 9) - 0.5 && !mouse.isBusy && (detour && time - detour > 0.5 || (Math.abs(wrap(goal - head.heading)) > (hand === "a" ? 0.6 : 0.16) && far > 1.5))) {
          aimAt(fruit.x, fruit.z, time + 0.6 * late());
          detour = 0;
          next = time + 0.6;
        }
      }
      const now = 1000 * (time + PICTURE), [x, y] = mouse.at(time);
      own.mouse(x, y, now);
      const events = rules.step(PICTURE, own.wish(now, truth, toTable)) as readonly GameEvent[];
      stay.see(rules, time);
      turns.push(wrap(head.heading - last));
      last = head.heading;
      if (turns.length > 30) turns.shift();
      const turned = Math.abs(turns.reduce((sum, turn) => sum + turn, 0));
      if (turned > (100 * Math.PI) / 180 && time - mouse.aimed > 1 && time - lastWrong > 0.6) wrong++, (lastWrong = time);
      sinceWrong = time - lastWrong;
      held += Number(truth.press.depth > 0.5) * PICTURE;
      for (const event of events) {
        if (event.kind === "gulp") bites.push(time), event.fruit.big && (feast = Math.min(feast, time));
        if (event.kind === "bitten") ({ against } = event);
      }
    }
    // How far behind the head it was that it bit.
    let behind = Infinity;
    if (against === "self") {
      const { way, count, spacing, press, head } = truth;
      let near = 9;
      for (let i = Math.ceil(2 / spacing); i < count; i++) {
        const away = Math.hypot(way[2 * i]! - press.x - (press.x - head.x) * 0.5, way[2 * i + 1]! - press.z - (press.z - head.z) * 0.5);
        if (away < near) near = away, (behind = i * spacing);
      }
    }
    return { seconds: time, score: truth.score, behind, against, wrong, endsWrong: against !== "nothing" && sinceWrong < 1.5, feast, bites, held, stays: stay.longest };
  };
}

export const middle = (values: readonly number[], part = 0.5) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * part)]!;

if (import.meta.main) {
  const rounds = Number(process.argv[2] ?? 200), hand = (process.argv[3] ?? "a") as "a" | "b", play = await setUp(hand, process.argv[4]);
  const table: Record<string, Record<string, string | number>> = {};
  for (const [name, person] of Object.entries(PERSONS)) {
    const all = Array.from({ length: rounds }, (_, i) => play(person, i + 1)), seconds = all.map((round) => round.seconds), minutes = seconds.reduce((a, b) => a + b, 0) / 60;
    const count = (is: (round: Outcome) => boolean) => `${Math.round((100 * all.filter(is).length) / rounds)}%`;
    table[`${hand} ${name}`] = {
      seconds: Math.round(middle(seconds)), "10%": Math.round(middle(seconds, 0.1)), "90%": Math.round(middle(seconds, 0.9)), "under 15 s": count((r) => r.seconds < 15), score: middle(all.map((r) => r.score)),
      edge: count((r) => r.against === "rim"), "neck (8)": count((r) => r.behind < 8), "body": count((r) => r.against === "self" && r.behind >= 8),
      "wrong turns a minute": +(all.reduce((sum, r) => sum + r.wrong, 0) / minutes).toFixed(2), "ends by one": count((r) => r.endsWrong),
      "stays 2 s": all.filter((r) => r.stays > 2).length, "bites apart": +middle(all.flatMap((r) => r.bites.slice(1).map((at, i) => at - r.bites[i]!))).toFixed(1), feast: Math.round(middle(all.map((r) => r.feast))),
    };
  }
  console.table(table);
}
