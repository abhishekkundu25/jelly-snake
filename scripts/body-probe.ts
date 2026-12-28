// Usage: node scripts/body-probe.ts [length]
// Drives the body round one bend of 90 degrees in Node, and prints how far some places of it stand beside the way, and how wide and stretched they are.
import { createBody } from "../src/body/index.ts";
import type { GameEvent, Lump, Truth } from "../src/contract.ts";

const length = Number(process.argv[2] ?? 14), SPACING = 1 / 8, dt = 1 / 60, speed = 8;
const places = [2, 4, 7, 11].filter((s) => s < length);

/** A straight way with one turn in it. The head is `gone` widths past the start of the turn. */
function onWay(gone: number): [number, number, number] {
  const r = 0.8, arc = (Math.PI / 2) * r;
  if (gone < 0) return [gone, 0, 0];
  if (gone < arc) return [r * Math.sin(gone / r), r * (1 - Math.cos(gone / r)), gone / r];
  return [r, r + gone - arc, Math.PI / 2];
}

export function truthAt(gone: number, moving = speed): Truth {
  const count = Math.ceil((length + 3) / SPACING), way = new Float32Array(2 * count);
  for (let i = 0; i < count; i++) way.set(onWay(gone - i * SPACING).slice(0, 2), 2 * i);
  const [x, z, heading] = onWay(gone);
  return {
    phase: "running", dish: { halfWidth: 60, halfDepth: 60, corner: 3 }, way, count, spacing: SPACING, head: { x, z, heading, speed: moving }, length,
    score: 0, best: 0, heat: 0, colours: Array(length).fill(0), fruit: null, press: { depth: 0, against: "none", x: 0, z: 0 },
  };
}

const body = createBody(), events: GameEvent[] = [];
const rows: string[] = [];
let lumps: Lump[] = [];
for (let i = 0; i < 240; i++) {
  const gone = -6 + i * dt * speed, truth = truthAt(gone);
  // A bite once the bend is behind the tail.
  const since = i * dt - 2.9;
  lumps = since > 0 && since * 20 < length ? [{ at: since * 20, radius: 0.42, colour: 1, big: false }] : [];
  body.step(dt, truth, lumps, events);
  if (i < 40) continue;
  const line = places.map((s) => {
    const j = Math.round(s * 4), x = body.spine[4 * j]!, z = body.spine[4 * j + 2]!, half = body.spine[4 * j + 3]!, y = body.spine[4 * j + 1]!;
    const [px, pz, heading] = onWay(gone - s), aside = (x - px) * -Math.sin(heading) + (z - pz) * Math.cos(heading);
    return `${aside.toFixed(2).padStart(5)} ${half.toFixed(2)} ${y.toFixed(2)} ${body.spineStretch[j]!.toFixed(2)}`;
  });
  if (i % 3 === 0) rows.push(`${(i * dt).toFixed(2)}  ${line.join(" | ")}`);
}
console.log(`time  ${places.map((s) => `at ${s}: aside half height stretch`).join(" | ")}`);
console.log(rows.join("\n"));
