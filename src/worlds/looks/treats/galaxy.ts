import { mixed, vivid } from "../../../picture/fresh";
import { strewn } from "../../../picture/frozen";
import { smooth, TURN } from "../../../picture/kinds";
import { Shape, type Point } from "../../../picture/shape";
import type { Served } from "./served";

const DOUGH: Point = [255, 204, 128], NIGHT: Point = [84, 84, 250], ROSE: Point = [255, 132, 214], STARS: readonly Point[] = [[255, 252, 232], [255, 226, 110], [170, 236, 255]];
const RING = 0.74, THICK = 0.46;

/** A ring of soft dough under a glaze like a mirror, in which the colours of the night run into each other, with sugar stars. */
export const treat: Served = {
  like: [0.62, 0.24, 312],
  make({ own, random }) {
    const jelly = new Shape(), a = TURN * random(), glaze = vivid(own, 0.3);
    const at = (angle: number, tube: number, thick: number): Point => {
      const out = RING + thick * Math.cos(tube);
      return [out * Math.cos(angle), thick * 0.86 * Math.sin(tube) - 0.58, out * Math.sin(angle)];
    };
    jelly.skin(60, 26, (row, round) => at(TURN * row, TURN * round, THICK * (1 + 0.012 * Math.sin(7 * TURN * row))), () => ({ dye: DOUGH, milk: 0.82, glow: 0.34, matt: 0.5 }), { isRing: true });
    // How far down it has run, outside and in the hole.
    const outer = (angle: number): number => 0.16 + 0.16 * Math.sin(3 * angle + a) + 0.34 * Math.max(0, Math.sin(5 * angle + 2 * a)) ** 2 + 0.08 * Math.sin(9 * angle), inner = (angle: number): number => 0.10 + 0.10 * Math.sin(4 * angle);
    jelly.skin(96, 26, (row, round) => {
      const angle = TURN * row, over = round < 0.72, t = over ? round / 0.72 : 1 - (round - 0.72) / 0.28, from = -outer(angle), to = Math.PI + inner(angle), edge = Math.min(t, 1 - t);
      return at(angle, from + (to - from) * t, THICK * (0.985 + (over ? 0.145 * Math.min(1, edge / 0.07) ** 0.5 : -0.05 * Math.min(1, edge / 0.1))));
    }, (row, round) => {
      const angle = TURN * row, t = round < 0.72 ? round / 0.72 : 1 - (round - 0.72) / 0.28, flow = 0.5 + 0.5 * Math.sin(2 * angle + 4.2 * t + 1.4 * Math.sin(3 * angle + a) + a), fine = 0.5 + 0.5 * Math.sin(3 * angle - 5 * t + 1.8 * Math.sin(2 * angle + 2 * a));
      return { dye: mixed(mixed(glaze, NIGHT, smooth(0.45, 0.75, flow)), ROSE, 0.85 * smooth(0.72, 0.92, fine)), milk: 0.45, glow: 0.38 };
    }, { isRing: true, painted: (row, round) => [row, round, 0] });
    strewn(jelly, 26, (i) => ({ place: at(i * 2.39996 + a, 0.55 + 2.0 * ((i * 0.618) % 1), THICK * 1.14), turn: TURN * random() }), STARS, 0.042, 1.3);
    return { jelly, plant: new Shape() };
  },
};
