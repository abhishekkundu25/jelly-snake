import { deeper } from "../../../picture/fresh";
import { scoop } from "../../../picture/frozen";
import { hill, LEAF, STALK, TURN } from "../../../picture/kinds";
import { poured } from "../../../picture/poured";
import { Shape, type Point } from "../../../picture/shape";
import type { Served } from "./served";

const VANILLA: Point = [255, 238, 200], CHOCOLATE: Point = [92, 52, 44];

/** Vanilla ice with a warm golden syrup over it, a line of dark chocolate as from a brush, and a cherry. */
export const treat: Served = {
  like: [0.75, 0.14, 68],
  make({ own, random }) {
    const a = TURN * random(), jelly = new Shape(), MIDDLE: Point = [0, -0.16, 0.04], SIZE = 0.98, at = (x: number, y: number, z: number): Point => [SIZE * x, SIZE * y, SIZE * z];
    scoop(jelly, MIDDLE, SIZE, { dye: VANILLA, milk: 0.90, glow: 0.10, matt: 0.55 }, random, 0.8);
    poured(jelly, MIDDLE, at, (turn) => 0.86 + 0.20 * Math.sin(3 * turn + a) + 0.20 * Math.sin(5 * turn + 2 * a) + 0.08 * Math.sin(8 * turn), 0.075, { dye: deeper(own, 0.35), milk: 0.42, glow: 0.08 });
    const line: Point[] = [];
    for (let i = 0; i <= 8; i++) {
      const x = -0.76 + 0.19 * i, wide = Math.sqrt(1 - x * x), z = (i % 2 ? 0.56 : -0.44) * wide;
      for (const [part, to] of [[1, z], [0.5, z * 0.1]] as const) if (part === 1 || i < 8) {
        const px = x + (part === 1 ? 0 : 0.095), pz = to, py = Math.sqrt(Math.max(0, 1 - px * px - pz * pz));
        line.push([MIDDLE[0] + 1.14 * SIZE * px, MIDDLE[1] + 1.14 * SIZE * py, MIDDLE[2] + 1.14 * SIZE * pz]);
      }
    }
    // As a brush draws it: thick and thin.
    jelly.roll(line, (t) => (0.066 + 0.020 * Math.sin(37 * t)) * Math.min(1, 12 * t, 12 * (1 - t)), { rows: 130, round: 8, paint: () => ({ dye: CHOCOLATE, milk: 0.80, matt: 0 }) });
    jelly.ball([0.02, 0.98, -0.02], (x, y, z) => ((out) => [out * x, out * y, out * z])(0.30 * (1 - 0.20 * hill(Math.acos(Math.min(1, y)), 0.4))), { rows: 18, round: 26, paint: () => ({ dye: [236, 40, 56], milk: 0.05 }) });
    return { jelly, plant: new Shape().stalk([[0.02, 1.20, -0.02], [0.14, 1.50, -0.22], [0.40, 1.62, -0.55]], STALK, 0.04).leaf([0.36, 1.58, -0.52], -0.2, 0.60, LEAF, 0.40) };
  },
};
