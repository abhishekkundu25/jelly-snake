// The picture by itself: a round that plays without a hand, one step at a time. See scripts/picture.mjs.
import type { GameEvent, Truth, Wish } from "../../contract";
import { createBody } from "../../body";
import { createJuice } from "../../juice";
import { createRules } from "../../rules";
import { COLOURS, createPicture } from "..";

const query = new URLSearchParams(location.search), number = (name: string, usual: number): number => Number(query.get(name) ?? usual);
const picture = createPicture(document.getElementById("scene") as HTMLCanvasElement);
const rules = createRules({ seed: number("seed", 3), upright: innerHeight > innerWidth, best: number("best", 0), length: number("length", 30) });
const juice = createJuice(COLOURS.map(({ dye: [r, g, b] }) => [r / 255, g / 255, b / 255] as const));
const body = createBody();

let aim = 0;
/** Swims to the fruit, and away from what lies ahead. */
function steer({ head, way, count, length, spacing, fruit, dish }: Truth): Wish {
  let best = -Infinity, wish: Wish = null;
  for (let turn = -8; turn <= 8; turn++) {
    const angle = head.heading + (turn * Math.PI) / 9, x = Math.cos(angle), z = Math.sin(angle);
    let free = 6;
    for (let far = 0.6; far < 6; far += 0.3) {
      const px = head.x + x * far, pz = head.z + z * far;
      let hit = Math.abs(px) > dish.halfWidth - 0.7 || Math.abs(pz) > dish.halfDepth - 0.7;
      for (let i = Math.ceil(2.4 / spacing); !hit && i < Math.min(count, length / spacing); i += 4) hit = Math.hypot(way[2 * i]! - px, way[2 * i + 1]! - pz) < 1.02;
      if (hit) { free = far; break; }
    }
    const to = fruit ? Math.hypot(fruit.x - head.x, fruit.z - head.z) || 1 : 1, aim = fruit ? ((fruit.x - head.x) * x + (fruit.z - head.z) * z) / to : 0;
    const good = 1.6 * free + 3.2 * aim * Math.min(1, free / Math.min(to, 5)) - 0.06 * Math.abs(turn);
    if (good > best) best = good, wish = { x, z };
  }
  // As a hand does it: never at once.
  const { x, z } = wish!, off = Math.atan2(Math.sin(Math.atan2(z, x) - head.heading), Math.cos(Math.atan2(z, x) - head.heading)), most = head.speed * 0.016;
  aim += Math.max(-0.12, Math.min(0.12, Math.max(-most, Math.min(most, 0.1 * off)) * 1.3 - aim)) * 0.35;
  return { x: Math.cos(head.heading + aim), z: Math.sin(head.heading + aim) };
}

function bite({ head, way, length, spacing }: Truth): Wish {
  const at = 2 * Math.floor((0.55 * length) / spacing), x = way[at]! - head.x, z = way[at + 1]! - head.z, far = Math.hypot(x, z) || 1;
  return { x: x / far, z: z / far };
}

let events: GameEvent[] = [];
function step(dt: number, told: readonly GameEvent[] = []): GameEvent[] {
  events = [...rules.step(dt, window.look.blind ? bite(rules.truth) : steer(rules.truth)), ...told];
  const truth = window.look.truth ?? rules.truth;
  body.step(dt, truth, rules.lumps, events);
  juice.step(dt, truth, rules.lumps, body, events);
  return events;
}
function draw(dt: number): void {
  const truth = window.look.truth ?? rules.truth;
  picture.draw(dt, truth, rules.lumps, body, juice, events);
}

/** A snake of 30 that lies there for a picture: two coils that touch, six colours, a lump and a fruit. */
function pose(frames: number, colour = 1, rare = false, mood = 0): void {
  const { dish } = rules.truth, isWide = dish.halfWidth > dish.halfDepth, spacing = 1 / 16, length = 30;
  const turns: [number, number][] = [[-1.5, -3.6], [2.5, -4.4], [6.6, -4.2], [8.0, -2.0], [6.2, 0.0], [2.4, 0.1], [-1.6, -0.5], [-5.4, -0.6], [-7.6, 0.9], [-6.8, 3.1], [-3.6, 3.9], [0.4, 3.0], [4.0, 3.3], [8.2, 4.4]];
  const spots = turns.map(([x, z]) => (isWide ? [x, z] : [-z * 1.15, x * 1.05]) as [number, number]), way = new Float32Array(2 * 1200), path: number[] = [];
  for (let i = 0; i + 1 < spots.length; i++) for (let k = 0; k < 200; k++) {
    const [p, q, r, s] = [spots[Math.max(0, i - 1)]!, spots[i]!, spots[i + 1]!, spots[Math.min(spots.length - 1, i + 2)]!], f = k / 200;
    for (const axis of [0, 1]) path.push(0.5 * (2 * q[axis]! + (r[axis]! - p[axis]!) * f + (2 * p[axis]! - 5 * q[axis]! + 4 * r[axis]! - s[axis]!) * f * f + (3 * q[axis]! - p[axis]! - 3 * r[axis]! + s[axis]!) * f ** 3));
  }
  let count = 0, walked = 0, from = 0;
  while (count < 1200 && 2 * from + 3 < path.length) {
    way[2 * count] = path[2 * from]!, way[2 * count + 1] = path[2 * from + 1]!, count++;
    for (walked = 0; walked < spacing && 2 * from + 3 < path.length; from++) walked += Math.hypot(path[2 * from + 2]! - path[2 * from]!, path[2 * from + 3]! - path[2 * from + 1]!);
  }
  const heading = Math.atan2(way[1]! - way[9]!, way[0]! - way[8]!), worn = [6, 6, 6, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 0, 0, 1, 2, 2, 3, 4, 4, 5, 0, 1, 1, 2, 3, 5];
  const fruit = { id: 7 + colour + (rare ? 10 : 0), x: isWide ? -5.6 : 3.4, z: isWide ? -3.9 : -6.5, radius: 0.55, colour, big: false, rare }, lumps = [{ at: 9.4, radius: 0.42, colour: 0, big: false }];
  const truth: Truth = { ...rules.truth, phase: "running", way, count, spacing, head: { x: way[0]!, z: way[1]!, heading, speed: 0 }, length, heat: 0, colours: worn, fruit, press: { depth: 0, against: "none", x: 0, z: 0 } };
  window.look.truth = truth;
  for (let i = 0; i < frames; i++) {
    events = i === 0 ? [{ kind: "start" }, ...(mood > 0 ? [{ kind: "place", step: mood as 1 } as const] : [])] : i === frames - 40 ? [{ kind: "gulp", fruit: { ...fruit, id: 6, colour: 0, rare: false } }] : [];
    const now = i > frames - 40 ? [{ ...lumps[0]!, at: Math.min(9.4, (i - frames + 40) * 0.4) }] : [];
    body.step(1 / 60, truth, now, events);
    juice.step(1 / 60, truth, now, body, events);
    picture.draw(1 / 60, truth, now, body, juice, events);
  }
}

declare global {
  interface Window { look: { juice: typeof juice; step: typeof step; pose: typeof pose; draw: typeof draw; picture: typeof picture; rules: typeof rules; body: typeof body; truth: Truth | null; /** Swims into itself. */ blind: boolean } }
}
window.look = { juice, step, pose, draw, picture, rules, body, truth: null, blind: false };
picture.resize(innerWidth, innerHeight, devicePixelRatio);
rules.restart(number("seed", 3), true);
// Nothing moves until there is something to see.
(function wait() {
  if (picture.isReady) return;
  draw(0);
  requestAnimationFrame(wait);
})();
