import { smooth, TURN } from "./kinds";
import type { Paint, Point, Shape } from "./shape";

/**
 * Something thick that was poured over a skin and has run down: `at` gives the skin for a place of a ball of radius 1, and `edge` how far from
 * the top it came. The rings of the mesh follow its edge, which is round and a little thicker, and then goes under the skin.
 */
export function poured(jelly: Shape, middle: Point, at: (x: number, y: number, z: number) => Point, edge: (turn: number) => number, thick: number, paint: Paint): void {
  const TOP = 34, ALL = 46;
  jelly.skin(ALL, 80, (row, round) => {
    const i = Math.round(row * ALL), a = TURN * round, t = i <= TOP ? 1 - (1 - i / TOP) ** 1.5 : 1 - (i - TOP) / (ALL - TOP), away = t * edge(Math.atan2(Math.sin(a), Math.cos(a))), s = Math.sin(away), p = at(s * Math.cos(a), Math.cos(away), s * Math.sin(a));
    const out = i <= TOP ? 1 + thick * Math.sqrt(1 - t ** 14) * (1 + 0.5 * Math.exp(-(((t - 0.93) / 0.07) ** 2))) : 1 - 0.08 * smooth(1, 0.8, t);
    return [middle[0] + p[0] * out, middle[1] + p[1] * out, middle[2] + p[2] * out];
  }, () => paint);
}
