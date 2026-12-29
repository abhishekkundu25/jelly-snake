import { deeper, WHITE } from "../../../picture/fresh";
import { mixed, smooth, TURN } from "../../../picture/kinds";
import { poured } from "../../../picture/poured";
import { Shape, type Point } from "../../../picture/shape";
import type { Served } from "./served";

const GLAZE: Point = [70, 128, 190];

/** A hill of shaved ice under a syrup of blossoms, in a small blue bowl, with three rice cakes at its foot. */
export const treat: Served = {
  like: [0.80, 0.14, 0],
  make({ own, random }) {
    const a = TURN * random(), jelly = new Shape(), line: [number, number][] = [[0, -0.62], [0.80, -0.60], [1.02, -0.36], [1.08, -0.26], [1.14, -0.28], [1.12, -0.42], [0.98, -0.72], [0.62, -0.94], [0.50, -0.99], [0, -0.99]];
    jelly.turned(line, (x, y, z) => ({ dye: mixed(WHITE, GLAZE, y > -0.32 ? 0 : 0.9 * smooth(0.2, 0.5, Math.abs(Math.sin(6 * Math.atan2(z, x))))), milk: 0.75 }), 60);
    const hill = (x: number, y: number, z: number, snow = 1.02): Point => [0.94 * x * snow, (y > 0 ? 1.16 * y ** 1.05 : 0.2 * y) * snow - 0.40, 0.94 * z * snow];
    const at = (x: number, y: number, z: number): Point => hill(x, y, z, 1 + 0.022 * Math.sin(9 * x + a) * Math.sin(8 * z + 3 * y) + 0.018 * Math.sin(17 * x + 5 * y) * Math.sin(19 * z + a));
    jelly.ball([0, 0, 0], at, { rows: 40, round: 60, paint: () => ({ dye: [246, 251, 255], milk: 0.92, glow: 0.18, matt: 0.7, sugar: 0.35 }) });
    poured(jelly, [0, 0, 0], hill, (turn) => 0.92 + 0.20 * Math.sin(3 * turn + a) + 0.16 * Math.sin(5 * turn + 2 * a) + 0.08 * Math.sin(9 * turn), 0.045, { dye: deeper(mixed(own, [252, 70, 130], 0.4), 0.3), milk: 0.55, glow: 0.18 });
    for (const [way, dye] of [[0.75, [255, 206, 214]], [1.40, WHITE], [2.05, [198, 224, 140]]] as const) jelly.ball([0.84 * Math.cos(way), -0.10, 0.84 * Math.sin(way)], (x, y, z) => [0.25 * x, 0.22 * y, 0.25 * z], { rows: 14, round: 22, paint: () => ({ dye, milk: 0.80, glow: 0.1 }) });
    return { jelly, plant: new Shape() };
  },
};
