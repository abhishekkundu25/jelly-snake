// People of code at human speed: node tests/players.ts [rounds] [name] [width by height of the screen]
import type { GameEvent, Rules } from "../src/contract.ts";
import { createHand, type ToTable } from "../src/hand/index.ts";
import { clampInto, fromEdge } from "../src/rules/dish.ts";
import { createRules, NUMBERS, wrap } from "../src/rules/index.ts";
import { createRandom } from "../src/rules/random.ts";
import { createStay } from "./stay.ts";
import { measureRoom, type Room } from "../src/rules/room.ts";

const PICTURE = 1 / 60, GLANCE = 1 / 30, LONGEST = 400;
/** Points of the screen for a width. */
const POINTS = 52;
const toTable: ToTable = (x, y) => ({ x: x / POINTS, z: y / POINTS });

interface Skill {
  /** Seconds from seeing to moving. */
  readonly late: readonly [number, number];
  /** Degrees by which the hand misses. */
  readonly off: number;
  /** How often somebody forgets the snake and goes straight for the fruit. */
  readonly blind: number;
  /** Widths that are kept free beside the middle of the head. */
  readonly clear: number;
  /** How much of its own way somebody foresees while the hand is still on its way. */
  readonly foresees: number;
  /** Seconds that somebody thinks ahead. */
  readonly ahead: number;
}
export const SKILLS: Record<string, Skill> = {
  beginner: { late: [0.32, 0.45], off: 9, blind: 0.16, clear: 1.05, foresees: 0.55, ahead: 0.9 },
  normal: { late: [0.25, 0.4], off: 6, blind: 0.06, clear: 1.2, foresees: 0.85, ahead: 1.5 },
  careful: { late: [0.25, 0.35], off: 4, blind: 0.015, clear: 1.35, foresees: 1, ahead: 2.2 },
};

type Aim = (rules: Rules, time: number) => { x: number; z: number } | null;

interface Spot { x: number; z: number }
interface Going extends Spot { heading: number }

/** The head after `time` seconds, if it goes towards the goal as the rules let it. */
function goOn(from: Going, goal: Spot, speed: number, time: number): Going {
  const { x: gx, z: gz } = goal;
  let { x, z, heading } = from;
  for (let left = time; left > 0; left -= GLANCE) {
    const dt = Math.min(GLANCE, left), most = (speed / NUMBERS.turn) * dt;
    if (Math.hypot(gx - x, gz - z) > 0.8) heading += Math.max(-most, Math.min(most, wrap(Math.atan2(gz - z, gx - x) - heading)));
    x += Math.cos(heading) * speed * dt;
    z += Math.sin(heading) * speed * dt;
  }
  return { x, z, heading };
}

/** Sees, thinks and moves the hand `late` seconds after. Chooses among a few ways what looks best a second ahead. */
export function person(skill: Skill, seed: number): Aim {
  const random = createRandom(seed * 7919 + 13), between = ([a, b]: readonly [number, number]) => a + random() * (b - a);
  /** The treat that they go for, if they think that they get there in time. */
  let sweet = 0, isTempted = false;
  const cursor = { x: 0, z: 0 }, plans: (Spot & { at: number })[] = [];
  let next = 0, goal: Spot | null = null, blindUntil = 0, seen: number | undefined;
  return ({ truth: all }, time) => {
    const { treat, head: { x, z, speed } } = all;
    if (treat && treat.id !== sweet) sweet = treat.id, isTempted = random() < 0.9 && (1.25 * Math.hypot(treat.x - x, treat.z - z) + 2) / Math.max(5, speed) < 5.5;
    const truth = treat && isTempted ? { ...all, fruit: treat } : all;
    // A new fruit catches the eye.
    if (truth.fruit?.id !== seen) next = Math.min(next, time + 0.05), seen = truth.fruit?.id;
    if (time >= next) {
      const late = between(skill.late), { head } = truth;
      next = time + 0.16 + random() * 0.12;
      if (random() < skill.blind * 0.22) blindUntil = time + 0.5;
      const then = goOn(head, plans.at(-1) ?? goal ?? { x: head.x + 50 * Math.cos(head.heading), z: head.z + 50 * Math.sin(head.heading) }, Math.max(head.speed, NUMBERS.start.speed), late * skill.foresees);
      const target = plan(truth, then, late, skill, time < blindUntil);
      const turned = ((random() + random() - 1) * skill.off * Math.PI) / 180, dx = target.x - then.x, dz = target.z - then.z;
      plans.push({ at: time + late, x: then.x + dx * Math.cos(turned) - dz * Math.sin(turned), z: then.z + dx * Math.sin(turned) + dz * Math.cos(turned) });
    }
    while (plans.length && plans[0]!.at <= time) goal = plans.shift()!;
    if (!goal) return null;
    const part = 1 - Math.exp(-PICTURE / 0.06);
    cursor.x += (goal.x - cursor.x) * part;
    cursor.z += (goal.z - cursor.z) * part;
    return cursor;
  };
}

function plan(truth: Rules["truth"], then: Going, late: number, { clear, ahead: most }: Skill, isBlind: boolean): Spot {
  const { way, count, spacing, length, dish, fruit } = truth, speed = Math.max(truth.head.speed, NUMBERS.start.speed);
  if (isBlind && fruit) return fruit;
  const body: number[] = [];
  for (let i = Math.ceil(1 / spacing); i < Math.min(count, length / spacing); i += 4) body.push(way[i * 2]!, way[i * 2 + 1]!);
  // By the time one gets anywhere the last of the tail is gone.
  const lasting = body.slice(0, Math.max(0, 2 * Math.ceil((length - 1 - speed * (late + 0.4)) * (1 / spacing / 4))));
  const field = fruit ? measureRoom(dish, lasting, 0.95, fruit.x, fruit.z) : null;
  const choices: Spot[] = [];
  if (fruit) choices.push(fruit);
  if (field) choices.push(...seenOnTheWay(field, then));
  for (let i = 0; i < 20; i++) {
    const angle = then.heading + (i / 20) * 2 * Math.PI;
    choices.push(clampInto(dish, then.x + Math.cos(angle) * 5, then.z + Math.sin(angle) * 5, 0.6));
  }
  let best = choices[0]!, least = Infinity;
  for (const choice of choices) {
    let at = then, cost = 0;
    for (let ahead = 0.1; ahead <= most; ahead += 0.1) {
      const isThere: boolean = Math.hypot(choice.x - at.x, choice.z - at.z) < 0.9;
      if (isThere) {
        if (choice === fruit) cost -= 2;
        break;
      }
      at = goOn(at, choice, speed, 0.1);
      const beside = fromEdge(dish, at.x, at.z);
      if (beside < 0.75) cost += (0.75 - beside) * 25 * (1.3 - (0.9 * ahead) / most);
      const last = 2 * Math.ceil((length - speed * (late + ahead)) * (1 / spacing / 4));
      let near = 9;
      for (let i = 0; i < last && i < body.length; i += 2) near = Math.min(near, Math.hypot(body[i]! - at.x, body[i + 1]! - at.z));
      if (near < clear) cost += (clear - near) * 25 * (1.3 - (0.9 * ahead) / most);
    }
    const far = field ? field.far[field.at(at.x, at.z)]! : 0;
    cost += choice === fruit && Math.hypot(choice.x - at.x, choice.z - at.z) < 0.9 ? 0 : Math.min(far, 45);
    if (cost < least) least = cost, best = choice;
  }
  return best;
}

/** Places along the shortest way to the fruit, as far as one sees them straight from here. */
function seenOnTheWay(room: Room, from: Spot): Spot[] {
  let cell = room.at(from.x, from.z);
  const spots: Spot[] = [];
  for (let i = 0; i < 60 && room.far[cell]! > 0; i++) {
    const column = cell % room.columns, row = Math.floor(cell / room.columns);
    let next = cell;
    for (let r = Math.max(0, row - 1); r <= Math.min(room.rows - 1, row + 1); r++)
      for (let c = Math.max(0, column - 1); c <= Math.min(room.columns - 1, column + 1); c++) if (room.far[c + r * room.columns]! < room.far[next]!) next = c + r * room.columns;
    if (next === cell) break;
    cell = next;
    const spot = { x: room.x(cell), z: room.z(cell) };
    if (i % 4 === 3 && isOpen(room, from, spot)) spots.push(spot);
  }
  return spots;
}
function isOpen(room: Room, from: Spot, to: Spot): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.4);
  for (let i = 1; i < steps; i++) if (room.far[room.at(from.x + ((to.x - from.x) * i) / steps, from.z + ((to.z - from.z) * i) / steps)] === Infinity) return false;
  return true;
}

const circle = (radius: number): Aim => (_, time) => {
  const angle = (time * 7) / radius;
  return { x: Math.sin(angle) * radius, z: -Math.cos(angle) * radius };
};
function wild(seed: number): Aim {
  const random = createRandom(seed + 5), at = { x: 0, z: 0 }, to = { x: 0, z: 0 };
  let next = 0;
  return (_, time) => {
    if (time > next) next = time + 0.1 + random() * 0.4, to.x = (random() - 0.5) * 28, to.z = (random() - 0.5) * 18;
    at.x += (to.x - at.x) * 0.25;
    at.z += (to.z - at.z) * 0.25;
    return at;
  };
}
export const LAZY: Record<string, (seed: number) => Aim> = {
  "mouse never moved": () => () => null,
  "one direction": (seed) => () => ({ x: Math.cos(seed) * 40, z: Math.sin(seed) * 40 }),
  "small circles": () => circle(1.2),
  "middle circles": () => circle(3.5),
  "large circles": () => circle(6.3),
  "wild mouse": wild,
};

export interface Round { readonly seconds: number; readonly score: number; readonly bites: number[]; readonly feast: number; readonly against: string; readonly passed: boolean; readonly stays: number }

export function play(aim: Aim, seed: number, aspect = 1.6): Round {
  const rules = createRules({ seed, aspect }), hand = createHand(), bites: number[] = [], stay = createStay();
  let feast = Infinity, against = "nothing", passed = false, time = 0;
  rules.restart(seed, true);
  hand.mouse(0, 0, 0);
  for (; time < LONGEST && rules.truth.phase === "running"; time += PICTURE) {
    const now = 1000 * (time + PICTURE), at = aim(rules, time);
    if (at) hand.mouse(at.x * POINTS, at.z * POINTS, now);
    for (const event of rules.step(PICTURE, hand.wish(now, rules.truth, toTable)) as readonly GameEvent[]) {
      if (event.kind === "gulp" && !event.fruit.treat) bites.push(time), (event.fruit.big && (feast = Math.min(feast, time)));
      if (event.kind === "bitten") ({ against } = event);
      if (event.kind === "best") passed = true;
    }
    stay.see(rules, time);
  }
  return { seconds: time, score: rules.truth.score, bites, feast, against, passed, stays: stay.longest };
}

export const middle = (values: readonly number[], part = 0.5) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * part)]!;

if (import.meta.main) {
  const rounds = Number(process.argv[2] ?? 200), only = process.argv[3], aspect = Number(process.argv[4] ?? 1.6);
  const table: Record<string, Record<string, string | number>> = {};
  const people = Object.entries(SKILLS).map(([name, skill]) => [name, (seed: number) => person(skill, seed)] as const);
  for (const [name, make] of [...people, ...Object.entries(LAZY)]) {
    if (only && name !== only) continue;
    const all = Array.from({ length: rounds }, (_, i) => play(make(i + 1), i + 1, aspect)), seconds = all.map((round) => round.seconds);
    const gaps = all.flatMap(({ bites }) => bites.slice(1).map((at, i) => at - bites[i]!));
    let news = 0;
    for (let i = 0; i + 5 <= rounds; i += 5) if (all.slice(i + 1, i + 5).some((round, j) => round.score > Math.max(...all.slice(i, i + 1 + j).map((r) => r.score)))) news++;
    table[name] = {
      seconds: Math.round(middle(seconds)), "10%": Math.round(middle(seconds, 0.1)), "90%": Math.round(middle(seconds, 0.9)), "under 15 s": all.filter((r) => r.seconds < 15).length,
      score: middle(all.map((r) => r.score)), top: Math.max(...all.map((r) => r.score)), rim: all.filter((r) => r.against === "rim").length, self: all.filter((r) => r.against === "self").length,
      "first bite": +middle(all.map((r) => r.bites[0] ?? 99)).toFixed(1), "in 10 s": middle(all.map((r) => r.bites.filter((at) => at < 10).length)),
      gap: +middle(gaps.length ? gaps : [99]).toFixed(1), "gap 95%": +middle(gaps.length ? gaps : [99], 0.95).toFixed(1), "over 6 s": `${((100 * gaps.filter((gap) => gap > 6).length) / (gaps.length || 1)).toFixed(1)}%`,
      "stays 2 s": all.filter((r) => r.stays > 2).length, feast: Math.round(middle(all.map((r) => r.feast))), "new best in 5": `${Math.round((100 * news) / Math.floor(rounds / 5))}%`,
    };
  }
  console.table(table);
}
