import { vivid } from "../../../picture/fresh";
import { scoop } from "../../../picture/frozen";
import { TURN } from "../../../picture/kinds";
import { poured } from "../../../picture/poured";
import { Shape, type Point } from "../../../picture/shape";
import type { Served } from "./served";

const PULP: Point = [255, 214, 60], BED: Point = [0.26, 0.62, 0.12];

/** Two balls of dragon fruit ice on fresh leaves, with passion fruit over them. */
export const treat: Served = {
  like: [0.64, 0.24, 342],
  make({ own, random }) {
    const a = TURN * random(), jelly = new Shape(), ice = { dye: vivid(own, 0.6), milk: 0.88, glow: 0.22, matt: 0.5 };
    scoop(jelly, [-0.46, -0.26, 0.16], 0.72, ice, random, 0.8, 0.85), scoop(jelly, [0.44, -0.20, -0.12], 0.80, ice, random, 0.8, 0.85);
    const middle: Point = [0.44, -0.20, -0.12], over = (x: number, y: number, z: number): Point => [0.81 * x, 0.81 * y, 0.81 * z], edge = (turn: number): number => 0.98 + 0.22 * Math.sin(3 * turn + a) + 0.18 * Math.sin(5 * turn) + 0.08 * Math.sin(8 * turn);
    poured(jelly, middle, over, edge, 0.075, { dye: PULP, milk: 0.10, glow: 0.12 });
    for (let i = 0; i < 13; i++) {
      const away = 0.16 + 0.62 * Math.sqrt((i + 0.4) / 13), turn = i * 2.39996 + a, p = over(Math.sin(away) * Math.cos(turn), Math.cos(away), Math.sin(away) * Math.sin(turn)), cx = Math.cos(turn), cz = Math.sin(turn);
      jelly.ball([middle[0] + 1.07 * p[0], middle[1] + 1.07 * p[1], middle[2] + 1.07 * p[2]], (x, y, z) => [0.075 * x * cx - 0.045 * z * cz, 0.035 * y, 0.075 * x * cz + 0.045 * z * cx], { rows: 7, round: 10, paint: () => ({ dye: [66, 44, 48], milk: 0.8 }) });
    }
    const plant = new Shape();
    for (const [turn, long] of [[-0.35, 1.05], [0.95, 0.95], [2.3, 1.05], [3.45, 1.0], [4.6, 0.85]] as const) plant.leaf([0.55 * Math.cos(turn), -0.90, 0.40 * Math.sin(turn)], turn, long, BED, 0.46, { rise: 0.20, bend: 0.22 });
    return { jelly, plant };
  },
};
