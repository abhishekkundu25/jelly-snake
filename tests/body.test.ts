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

let worst = 0, checked = 0;
test("never explodes, whatever the way does", { timeout: 60_000 }, () => {
  for (const [seed, dt, length] of [[1, 1 / 60, 4], [2, 1 / 120, 20], [3, 1 / 30, 80], [4, 0.09, 40]] as const) {
    const rules = createRules({ seed, length }), body = createBody(), hand = wild(seed);
    rules.restart(seed, true);
    for (let t = 0, round = seed; t < 40; t += dt) {
      const events = rules.step(dt, hand(t));
      body.step(dt, rules.truth, rules.lumps, events);
      const { skin } = body;
      for (let i = 0; i < 3 * skin.vertices; i++) if (!(Math.abs(skin.position[i]!) < 40)) throw new Error(`point ${i} at ${skin.position[i]} after ${t} s, seed ${seed}`);
      // The ring of the skin around the middle of the head is where the hand has it. An open mouth is drawn in from there.
      if (rules.truth.phase === "running" && Math.abs(body.face.mouth) < 0.004) {
        let x = 0, z = 0, count = 0;
        for (let i = 0; i < skin.vertices; i++) if (Math.abs(skin.rest[3 * i]!) < 1e-4) x += skin.position[3 * i]!, z += skin.position[3 * i + 2]!, count++;
        worst = Math.max(worst, Math.hypot(x / count - rules.truth.head.x, z / count - rules.truth.head.z));
        if (count) checked++;
      }
      if (rules.truth.phase === "over") rules.restart((round += 10), true);
    }
  }
  expect(worst).toBeLessThan(0.02);
  expect(checked).toBeGreaterThan(1000);
});

test("the pieces at the end are whole and stay in the dish", () => {
  for (const seed of [3, 8, 15]) {
    const rules = createRules({ seed, length: 40 }), body = createBody();
    rules.restart(seed, true);
    const { halfWidth, halfDepth } = rules.truth.dish;
    let seen = 0, wide = 0, out = -Infinity;
    // Straight into the rim.
    for (let i = 0; i < 400; i++) {
      const events = rules.step(1 / 60, null);
      body.step(1 / 60, rules.truth, rules.lumps, events);
      for (const { id, position } of body.pieces) {
        if (id > 0) continue;
        seen++;
        for (let k = 0; k < position.length; k++) {
          wide = Math.max(wide, Math.abs(position[k]! - position[(k + 90) % position.length]!));
          if (k % 3 !== 1) out = Math.max(out, Math.abs(position[k]!) - (k % 3 ? halfDepth : halfWidth));
        }
      }
    }
    expect(wide).toBeLessThan(4);
    expect(out).toBeLessThan(0.2);
    expect(seen).toBeGreaterThan(100);
  }
});
