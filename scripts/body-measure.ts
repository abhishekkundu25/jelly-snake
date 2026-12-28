// Usage: node scripts/body-measure.ts
// Real rounds with a hand that goes for the fruit: how much the body moves beside its way, how wide and long it gets, and what a picture costs.
import { createBody } from "../src/body/index.ts";
import { createRules } from "../src/rules/index.ts";

for (const length of [4, 12, 30, 80]) {
  const costs: number[] = [], aside: number[] = [], wide: number[] = [], drawn: number[] = [], bounce: number[] = [], deviation: number[] = [];
  for (let seed = 1; seed <= 4; seed++) {
    const rules = createRules({ seed, length }), body = createBody();
    rules.restart(seed, true);
    let aim = 0;
    for (let i = 0; i < 60 * 25; i++) {
      const { head, fruit, way, spacing } = rules.truth;
      // Looks up where to go only now and then, and never quite right.
      if (i % 14 === 0 && fruit) aim = Math.atan2(fruit.z - head.z, fruit.x - head.x) + 0.35 * Math.sin(i * 1.7 + seed);
      const events = rules.step(1 / 60, { x: Math.cos(aim), z: Math.sin(aim) }), before = performance.now();
      body.step(1 / 60, rules.truth, rules.lumps, events);
      if (i > 60) costs.push(performance.now() - before);
      if (rules.truth.phase !== "running") {
        if (rules.truth.phase === "over") rules.restart(seed * 31 + i, true);
        continue;
      }
      for (let j = 6; j < body.spineCount - 1; j += 3) {
        const k = 2 * Math.round(j / 4 / spacing), dx = way[k]! - way[k + 4]!, dz = way[k + 1]! - way[k + 5]!, size = Math.hypot(dx, dz) || 1;
        const off = ((body.spine[4 * j]! - way[k]!) * -dz + (body.spine[4 * j + 2]! - way[k + 1]!) * dx) / size;
        aside.push(Math.abs(off));
        deviation.push(Math.hypot(body.spine[4 * j]! - way[k]!, body.spine[4 * j + 2]! - way[k + 1]!));
        wide.push(body.spine[4 * j + 3]!);
        bounce.push(body.spine[4 * j + 1]!);
        drawn.push(body.spineStretch[j]!);
      }
    }
  }
  const at = (list: number[], share: number) => list.sort((a, b) => a - b)[Math.floor(share * (list.length - 1))]!.toFixed(2);
  const three = (list: number[]) => `${at(list, 0.05)} ${at(list, 0.5)} ${at(list, 0.95)}`;
  console.log(`length ${length}: aside ${at(aside, 0.5)} ${at(aside, 0.8)} ${at(aside, 0.95)} ${at(aside, 1)}, half ${three(wide)}, height ${three(bounce)}, stretch ${three(drawn)}, ms ${at(costs, 0.5)} ${at(costs, 0.99)} ${at(costs, 1)}`);
}
