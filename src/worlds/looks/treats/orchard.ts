import { angleFromTop, hill, LEAF, mixed, smooth, STALK, TURN } from "../../../picture/kinds";
import { poured } from "../../../picture/poured";
import { Shape, type Point } from "../../../picture/shape";
import type { Served } from "./served";

const FLESH: Point = [255, 190, 120], CHEEK: Point = [252, 104, 96];

/** A ripe peach, and somebody has let honey run over it. */
export const treat: Served = {
  like: [0.80, 0.17, 78],
  make({ own, random }) {
    const a = TURN * random(), at = (x: number, y: number, z: number): Point => {
      const cleft = 0.15 * hill(x + 0.10 * z, 0.15) * smooth(-0.5, 0.3, 0.6 * y + z), out = 1 - cleft - 0.18 * hill(angleFromTop(y), 0.28);
      return [1.06 * x * out, 0.96 * y * out - 0.04, 1.04 * z * out];
    };
    const jelly = new Shape().ball([0, 0, 0], at, { rows: 40, round: 60, paint: (x, y, z) => ({ dye: mixed(FLESH, CHEEK, 0.85 * smooth(-0.5, 0.85, 0.75 * x - 0.35 * y + 0.3 * z)), milk: 0.30, matt: 0.25 }) });
    poured(jelly, [0, 0, 0], at, (turn) => 0.96 + 0.22 * Math.sin(3 * turn + a) + 0.34 * Math.max(0, Math.sin(5 * turn + 2 * a)) ** 2 + 0.16 * Math.sin(8 * turn), 0.085, { dye: mixed(own, [255, 178, 30], 0.35), milk: 0.16, glow: 0.10 });
    return { jelly, plant: new Shape().stalk([[0, 0.70, 0], [0.03, 0.96, -0.04], [0.12, 1.16, -0.14]], STALK, 0.07).leaf([0.02, 0.92, -0.02], -0.75, 0.95, LEAF, 0.30) };
  },
};
