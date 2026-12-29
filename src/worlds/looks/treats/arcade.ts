import { mixed, spun, WOOD } from "../../../picture/fresh";
import { smooth, TURN } from "../../../picture/kinds";
import { Shape, type Point } from "../../../picture/shape";
import type { Served } from "./served";

const LEMON: Point = [255, 226, 50], SODA: Point = [70, 214, 255];

/** A rocket of ice in three colours that shine, one step wider than the other, with fins. */
export const treat: Served = {
  like: [0.64, 0.25, 338], glow: 0.55,
  make({ own }) {
    const jelly = new Shape(), plant = new Shape(), turn = spun(-0.95), LONG = 2.55, HEAD = 1.42, low = -0.36;
    const wide = (t: number): number => (t < 0.30 ? 0.60 * Math.sin((t / 0.30) * (Math.PI / 2)) ** 0.8 : t < 0.62 ? 0.60 + 0.06 * smooth(0.30, 0.34, t) : 0.66 + 0.07 * smooth(0.62, 0.66, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.94) / 0.06) ** 2));
    jelly.skin(84, 72, (row, round) => {
      const a = TURN * round, groove = 1 - 0.045 * (0.5 + 0.5 * Math.cos(12 * a)) * smooth(0.25, 0.36, row) - 0.10 * Math.exp(-(((row - 0.315) / 0.014) ** 2)) - 0.09 * Math.exp(-(((row - 0.635) / 0.014) ** 2));
      const fin = 1 + 0.42 * smooth(0.70, 0.92, row) * Math.max(0, Math.cos(4 * a)) ** 6, r = wide(row) * groove * fin;
      return turn(r * Math.cos(a), low + Math.max(-0.62, 0.96 * r * Math.sin(a)), LONG * row - HEAD);
    }, (row) => ({ dye: mixed(mixed(own, LEMON, smooth(0.30, 0.33, row)), SODA, smooth(0.62, 0.65, row)), milk: 0.30, glow: 0.42, matt: 0.1 }), { painted: (row, round) => [row, round, 0] });
    const from = turn(0, -0.42, 0.90), to = turn(0, -0.50, 1.72), [ax, , az] = turn(1, 0, 0);
    plant.sheet(12, 10, (t, v) => {
      const end = 0.14 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)) * v;
      return { at: [from[0] + (to[0] - from[0]) * t + ax * end, from[1] + (to[1] - from[1]) * t + 0.05 * Math.sqrt(1 - v * v), from[2] + (to[2] - from[2]) * t + az * end], look: [0.5 * v, 0.86, 0], colour: WOOD, vein: 1.8 };
    });
    return { jelly, plant };
  },
};
