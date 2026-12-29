import { WHITE, vivid } from "../../../picture/fresh";
import { scoop } from "../../../picture/frozen";
import { LEAF, mixed } from "../../../picture/kinds";
import { Shape, type Point } from "../../../picture/shape";
import { halved } from "../families/tea-fruits";
import type { Served } from "./served";

const HUSK: Point = [156, 104, 74], GUAVA: Point = [255, 128, 158];

/** Half a coconut with three balls of ice cream in it: mango, coconut and guava. */
export const treat: Served = {
  like: [0.78, 0.165, 68],
  make({ own, random }) {
    const jelly = halved(new Shape(), {
      rim: 0.94, lean: 0.10, rows: 14, round: 60, deep: 0.92, high: (out) => -0.22 * (out < 0.76 ? 1 : 0),
      face: (out) => ({ dye: out < 0.76 ? [255, 250, 236] : mixed([255, 253, 246], HUSK, out > 0.92 ? 0.8 : 0), milk: 0.85, matt: 0.3 }),
      skin: (_down, angle) => ({ dye: mixed(HUSK, [206, 158, 112], 0.5 + 0.5 * Math.sin(15 * angle)), milk: 0.75, matt: 0.7 }),
    });
    const ball = (x: number, y: number, z: number, size: number, dye: Point) => scoop(jelly, [x, y, z], size, { dye, milk: 0.90, glow: 0.20, matt: 0.5 }, random, 0.5, 0.72);
    ball(-0.34, 0.20, -0.26, 0.54, WHITE), ball(0.38, 0.22, -0.18, 0.54, GUAVA), ball(0.0, 0.34, 0.28, 0.58, vivid(own, 0.7));
    return { jelly, plant: new Shape().leaf([0.02, 0.74, -0.30], -1.1, 0.80, LEAF, 0.40).leaf([0.02, 0.74, -0.30], -2.2, 0.66, LEAF, 0.40) };
  },
};
