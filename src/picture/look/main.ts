// The picture by itself: a round that plays without a hand, one step at a time. See scripts/picture.mjs.
import type { GameEvent, Truth, Wish } from "../../contract";
import { createBody } from "../../body";
import { createJuice } from "../../juice";
import { createRules } from "../../rules";
import { COLOURS, createPicture } from "..";
import { createStiffBody } from "./body";

const query = new URLSearchParams(location.search), number = (name: string, usual: number): number => Number(query.get(name) ?? usual);
const picture = createPicture(document.getElementById("scene") as HTMLCanvasElement);
const rules = createRules({ seed: number("seed", 3), upright: innerHeight > innerWidth, best: number("best", 0), length: number("length", 30) });
const juice = createJuice(COLOURS.map(({ dye: [r, g, b] }) => [r / 255, g / 255, b / 255] as const));
const body = query.has("stiff") ? createStiffBody() : createBody();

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

let events: GameEvent[] = [];
function step(dt: number, told: readonly GameEvent[] = []): GameEvent[] {
  events = [...rules.step(dt, steer(rules.truth)), ...told];
  const truth = window.look.truth ?? rules.truth;
  body.step(dt, truth, rules.lumps, events);
  juice.step(dt, truth, rules.lumps, body, events);
  return events;
}
function draw(dt: number): void {
  const truth = window.look.truth ?? rules.truth;
  picture.draw(dt, truth, rules.lumps, body, juice, events);
}

declare global {
  interface Window { look: { step: typeof step; draw: typeof draw; picture: typeof picture; rules: typeof rules; body: typeof body; truth: Truth | null } }
}
window.look = { step, draw, picture, rules, body, truth: null };
picture.resize(innerWidth, innerHeight, devicePixelRatio);
rules.restart(number("seed", 3), true);
