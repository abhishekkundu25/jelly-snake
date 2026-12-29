import { boxy, deeper, mixed, paler, spun } from "../../../picture/fresh";
import { smooth, TURN } from "../../../picture/kinds";
import { Shape, type Point } from "../../../picture/shape";
import type { Served } from "./served";

const WAX: Point = [255, 206, 104];

/** A piece of honeycomb, each cell full to the brim, and honey that runs over its edge. */
export const treat: Served = {
  like: [0.86, 0.16, 84],
  make({ own, random }) {
    const jelly = new Shape(), turn = spun(0.25 + 0.3 * random()), PITCH = 0.47, HIGH = 0.44, honey = mixed(own, [255, 176, 30], 0.35);
    // The comb is six-sided too, with a soft edge.
    const six = (angle: number): number => 1 / Math.cos((((angle % (TURN / 6)) + TURN / 6) % (TURN / 6)) - TURN / 12);
    const slab = (x: number, y: number, z: number): Point => {
      const flat = Math.hypot(x, z), a = Math.atan2(z, x), out = 1.13 * Math.min(1, (1.06 * flat) ** 0.55) * (0.90 + 0.10 * six(a)) * (1 + 0.02 * Math.cos(12 * a + 0.4));
      return turn(out * Math.cos(a), HIGH * boxy(y, 0.4) - 0.56, out * Math.sin(a));
    };
    jelly.ball([0, 0, 0], slab, { rows: 26, round: 72, paint: () => ({ dye: WAX, milk: 0.62, glow: 0.12, matt: 0.2 }) });
    for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
      if (Math.abs(q + r) > 2) continue;
      const x = PITCH * (q + r / 2), z = PITCH * r * Math.sqrt(0.75), light = random();
      const [mx, , mz] = turn(x, 0, z);
      jelly.ball([mx, HIGH - 0.58, mz], (a, b, c) => {
        const angle = Math.atan2(c, a), out = 0.205 * Math.hypot(a, c) ** 0.7 * six(angle + TURN / 12), p = turn(out * Math.cos(angle), 0, out * Math.sin(angle));
        return [p[0], 0.13 * b, p[2]];
      }, { rows: 10, round: 24, paint: () => ({ dye: light > 0.5 ? paler(honey, 0.35 * (light - 0.5)) : deeper(honey, 0.6 * (0.5 - light)), milk: 0.05, glow: 0.22 }) });
    }
    // It runs over the edge in front, in three tongues.
    for (const [at, wide, long] of [[1.05, 0.19, 0.95], [1.62, 0.25, 1.12], [2.20, 0.16, 0.80]] as const) {
      const cx = Math.cos(at), cz = Math.sin(at);
      jelly.roll([0.80, 1.0, 1.13, 1.20, 1.20 + 0.10 * long].map((out, i): Point => [out * cx, [-0.06, -0.05, -0.20, -0.52, -0.92][i]!, out * cz]), (t) => wide * Math.min(1, (6 * t) ** 0.5) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 2)) * (0.70 + 0.45 * smooth(0.5, 0.85, t)), { rows: 26, round: 18, paint: () => ({ dye: honey, milk: 0.05, glow: 0.22 }) });
    }
    return { jelly, plant: new Shape() };
  },
};
