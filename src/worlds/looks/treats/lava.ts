import { deeper } from "../../../picture/fresh";
import { mixed, smooth, TURN } from "../../../picture/kinds";
import { poured } from "../../../picture/poured";
import { Shape, type Point } from "../../../picture/shape";
import type { Served } from "./served";

const CAKE: Point = [150, 78, 48], CRUST: Point = [112, 54, 36];

/** A small warm chocolate cake, just broken open: what is in it runs down its sides and glows. */
export const treat: Served = {
  like: [0.83, 0.16, 72],
  make({ own, random }) {
    const a = TURN * random(), at = (x: number, y: number, z: number): Point => {
      const flat = Math.hypot(x, z), turn = Math.atan2(z, x), out = Math.min(1, 1.2 * flat ** 0.9) * (0.88 + 0.20 * smooth(0.6, -0.9, y)) * (1 + 0.030 * Math.cos(14 * turn) * smooth(0.7, 0.2, y)), low = (1 - Math.min(1, flat / 0.7) ** 2) * (y > 0 ? 0.10 : 0);
      return [out * (x / (flat || 1)), 0.70 * Math.sign(y) * Math.abs(y) ** 0.7 - 0.30 - low, out * (z / (flat || 1))];
    };
    const jelly = new Shape().ball([0, 0, 0], at, { rows: 34, round: 70, paint: (x, y, z) => ({ dye: mixed(CAKE, CRUST, 0.5 + 0.5 * Math.sin(9 * x + a) * Math.sin(8 * z + 5 * y)), milk: 0.72, matt: 0.55, glow: 0.05 }) });
    poured(jelly, [0, 0, 0], at, (turn) => 0.62 + 0.95 * smooth(0.45, 1, Math.cos(turn - 1.3)) + 0.75 * smooth(0.75, 1, Math.cos(turn - 2.5)) + 0.60 * smooth(0.6, 1, Math.cos(turn + 0.2)) + 0.13 * Math.sin(5 * turn + a) + 0.07 * Math.sin(8 * turn), 0.075, { dye: mixed(own, [255, 118, 12], 0.72), milk: 0.10, glow: 0.30 });
    // Two berries on its rim.
    for (const [way, r] of [[2.7, 0.24], [3.3, 0.21]] as const) for (let i = 0; i < 12; i++) {
      const up = 1 - (1.7 * (i + 0.5)) / 12, out = Math.sqrt(1 - up * up), turn = i * 2.39996;
      jelly.ball([0.60 * Math.cos(way) + 0.72 * r * out * Math.cos(turn), 0.52 + 0.85 * r * up, 0.60 * Math.sin(way) + 0.72 * r * out * Math.sin(turn)], (x, y, z) => [0.42 * r * x, 0.42 * r * y, 0.42 * r * z], { rows: 8, round: 12, paint: () => ({ dye: deeper([250, 62, 98], 0.1), milk: 0.12, glow: 0.12 }) });
    }
    return { jelly, plant: new Shape() };
  },
};
