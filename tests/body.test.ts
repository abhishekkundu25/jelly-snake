import { expect, test } from "vitest";
import { createBody } from "../src/body/index.ts";
import { createRules } from "../src/rules/index.ts";

/** A hand that never means anything by it. */
function wild(seed: number) {
  let angle = seed, next = 0;
  return (time: number) => {
    if (time > next) next = time + 0.25, (angle += Math.sin(seed * 12.9 + time * 78.2) * 2.6);
    return { x: Math.cos(angle), z: Math.sin(angle) };
  };
}

let worst = 0;
test("never explodes, whatever the way does", { timeout: 60_000 }, () => {
  for (const [seed, dt, length] of [[1, 1 / 60, 4], [2, 1 / 120, 20], [3, 1 / 30, 80], [4, 0.09, 40]] as const) {
    const rules = createRules({ seed, length }), body = createBody(), hand = wild(seed);
    rules.restart(seed, true);
    for (let t = 0, round = seed; t < 40; t += dt) {
      const events = rules.step(dt, hand(t));
      body.step(dt, rules.truth, rules.lumps, events);
      const { skin } = body;
      for (let i = 0; i < 3 * skin.vertices; i++) if (!(Math.abs(skin.position[i]!) < 40)) throw new Error(`point ${i} at ${skin.position[i]} after ${t} s, seed ${seed}`);
      if (rules.truth.phase === "running") {
        // The ring of the skin around the middle of the head is where the hand has it.
        let x = 0, z = 0, count = 0;
        for (let i = 0; i < skin.vertices; i++) if (Math.abs(skin.rest[3 * i]!) < 1e-4) x += skin.position[3 * i]!, z += skin.position[3 * i + 2]!, count++;
        worst = Math.max(worst, Math.hypot(x / count - rules.truth.head.x, z / count - rules.truth.head.z));
      }
      if (rules.truth.phase === "over") rules.restart((round += 10), true);
    }
  }
  expect(worst).toBeLessThan(0.15);
});
