import { mixed, spun, vivid } from "../../../picture/fresh";
import { strewn, wafer } from "../../../picture/frozen";
import { CREAM, smooth, TURN } from "../../../picture/kinds";
import { Shape, type Point } from "../../../picture/shape";
import type { Served } from "./served";

const SPRINKLES: readonly Point[] = [[255, 214, 40], [70, 190, 255], [255, 80, 130], [120, 220, 90], [255, 255, 255]];

/** Soft ice in two flavours, turned around each other, in a crisp cone with sprinkles. */
export const treat: Served = {
  like: [0.72, 0.19, 345],
  make({ own, random }) {
    const jelly = new Shape(), turn = spun(-0.72), flavour = vivid(own, 0.5), LONG = 1.72, TURNS = 3.6, ROUND = 56, a = random();
    wafer(jelly, turn, { from: 1.62, long: 1.35, wide: 0.52 });
    // Each coil a little smaller than the last, up to a tip that leans over.
    const wide = (t: number): number => 0.86 * Math.min(1, (t / 0.05) ** 0.5) * (1 - t) ** 0.62 * (1 - 0.12 * smooth(0.12, 0, t));
    const at = (row: number, round: number, out = 1): Point => {
      const angle = TURN * round, ridge = 0.5 + 0.5 * Math.cos(TURN * (TURNS * row * (1 + 0.35 * row) - round + a)), r = out * wide(row) * (0.84 + 0.20 * ridge ** 0.6);
      return turn(r * Math.cos(angle) + 0.18 * smooth(0.8, 1, row), -0.26 + 0.98 * r * Math.sin(angle), 0.52 - LONG * row);
    };
    jelly.skin(64, ROUND, (row, round) => at(row, round), (row, round) => {
      const part = 0.5 + 0.5 * Math.cos(TURN * (2 * round + 0.8 * TURNS * row));
      return { dye: mixed(CREAM, flavour, smooth(0.42, 0.58, part)), milk: 0.88, glow: 0.20, matt: 0.45 };
    }, { painted: (row, round) => [row, round, 0] });
    strewn(jelly, 22, (i) => ({ place: at(0.06 + 0.72 * ((i * 0.618) % 1), 0.10 + 0.30 * ((i * 0.381 + 0.2 * random()) % 1), 1.0), turn: TURN * random() }), SPRINKLES);
    return { jelly, plant: new Shape() };
  },
};
