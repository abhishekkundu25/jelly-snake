import { deeper } from "../../../picture/fresh";
import { LEAF, mixed, smooth, TURN } from "../../../picture/kinds";
import { poured } from "../../../picture/poured";
import { Shape, type Point } from "../../../picture/shape";
import type { Served } from "./served";

const MOON: Point = [255, 240, 206];

/** Cream as it slips out of the mould, pale as the moon, under a sauce of dark berries. */
export const treat: Served = {
  like: [0.52, 0.19, 285],
  make({ own, random }) {
    const a = TURN * random(), at = (x: number, y: number, z: number): Point => {
      const flat = Math.hypot(x, z), out = Math.min(1, 1.25 * flat ** 0.8) * (0.86 + 0.24 * smooth(0.7, -0.9, y)), turn = Math.atan2(z, x), folds = 1 + 0.035 * Math.cos(10 * turn) * smooth(0.6, 0.1, y);
      return [out * folds * (x / (flat || 1)), 0.74 * Math.sign(y) * Math.abs(y) ** 0.75 - 0.26, out * folds * (z / (flat || 1))];
    };
    const jelly = new Shape().ball([0, 0, 0], at, { rows: 34, round: 80, paint: () => ({ dye: MOON, milk: 0.90, glow: 0.62, matt: 0.1 }) });
    poured(jelly, [0, 0, 0], at, (turn) => 0.86 + 0.14 * Math.sin(3 * turn + a) + 0.42 * Math.max(0, Math.sin(4 * turn + 2 * a)) ** 2 + 0.10 * Math.sin(7 * turn), 0.07, { dye: deeper(mixed(own, [150, 40, 170], 0.35), 0.7), milk: 0.40, glow: 0.16 });
    for (const [x, z, size, dye] of [[-0.30, 0.10, 0.32, [96, 104, 236]], [0.27, 0.20, 0.31, [236, 36, 84]], [0.0, -0.30, 0.30, [255, 196, 60]]] as const) jelly.ball([x, 0.62, z], (p, q, r) => ((out) => [out * p, out * q, out * r])(size * (1 - 0.16 * Math.exp(-((Math.acos(Math.min(1, q)) / 0.4) ** 2)))), { rows: 16, round: 24, paint: () => ({ dye, milk: 0.12, glow: 0.25 }) });
    return { jelly, plant: new Shape().leaf([0.16, 0.70, -0.30], -0.5, 0.66, LEAF, 0.42).leaf([-0.16, 0.70, -0.30], 3.6, 0.58, LEAF, 0.42) };
  },
};
