// What comes out of the ice box, for whoever serves some of it.
import { boxy, mixed, spun, WOOD } from "./fresh";
import { smooth, TURN } from "./kinds";
import type { Paint, Point, Shape } from "./shape";

/** How things lie that have a stick or a cone. */
export const LEAN = -0.95;

/**
 * An ice lolly that lies there with its stick to the lower right. `paint` is asked with how far up it goes, from -1 at the stick to 1, and how
 * far across, both as one sees them.
 */
export function lolly(jelly: Shape, plant: Shape, paint: (along: number, across: number, isTop: boolean) => Paint, { wide = 0.68, high = 0.40, long = 1.12, grooves = 0.10, bite = false } = {}): void {
  const turn = spun(LEAN), MIDDLE = -1 + high;
  const side = (a: number): number => (a > 0.38 ? Math.sqrt(Math.max(0, 1 - ((a - 0.38) / 0.62) ** 2)) : a < -0.86 ? Math.sqrt(Math.max(0, 1 - ((-0.86 - a) / 0.14) ** 2)) ** 0.8 : 1);
  jelly.skin(72, 56, (row, round) => {
    const a = -Math.cos(Math.PI * row), s = side(a), c = Math.cos(TURN * round), up = Math.sin(TURN * round), across = boxy(c, 0.55) * wide * s, edge = s ** 0.45;
    const groove = up > 0 ? grooves * smooth(0.62, 0.30, a) * smooth(-0.92, -0.70, a) * (Math.exp(-(((across - 0.30) / 0.09) ** 2)) + Math.exp(-(((across + 0.30) / 0.09) ** 2))) : 0;
    // Somebody could not wait.
    const gone = bite ? 0.55 * Math.max(0, 1 - Math.hypot(a * long - 1.05, across - 0.42) / 0.62) : 0;
    return turn(across * (1 - gone), MIDDLE + high * boxy(up, 0.60) * edge - groove, -a * long + 0.12 + 0.6 * gone - 0.22);
  }, (x, y, z) => {
    const [across, , back] = spun(-LEAN)(x, y, z);
    return paint(-(back + 0.10) / long, across, y > MIDDLE);
  });
  const from = turn(0, MIDDLE - 0.05, long - 0.16), to = turn(0, MIDDLE - 0.12, long + 0.62);
  plant.sheet(12, 10, (t, v) => {
    // A flat stick with a round end.
    const end = 0.135 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)), [ax, , az] = spun(LEAN)(end * v, 0, 0);
    return { at: [from[0] + (to[0] - from[0]) * t + ax, from[1] + (to[1] - from[1]) * t + 0.05 * Math.sqrt(1 - v * v), from[2] + (to[2] - from[2]) * t + az], look: [0.5 * v, 0.86, 0], colour: WOOD, vein: 1.8 };
  });
}

/** A ball of ice cream as it comes out of the spoon: with folds, and a torn hem. */
export function scoop(jelly: Shape, middle: Point, size: number, paint: Paint, random: () => number, hem = 1, fine = 1): void {
  const a = TURN * random(), b = TURN * random();
  jelly.ball(middle, (x, y, z) => {
    const turn = Math.atan2(z, x), low = Math.exp(-(((y + 0.42) / 0.20) ** 2)), flat = 1 - y * y, grain = 0.022 * Math.sin(8 * y + 2.4 * flat * Math.sin(2 * turn + a)) + 0.012 * Math.sin(15 * y + 4 * x + 3 * z + b) + 0.010 * Math.sin(23 * x + 9 * z + a) * Math.sin(19 * z - 7 * y);
    const out = 1 + grain + hem * low * (0.11 + 0.05 * Math.sin(7 * turn + a) + 0.03 * Math.sin(12 * turn + b));
    return [size * x * out, size * (y < -0.45 ? -0.45 + 0.4 * (y + 0.45) : y) * (1 + 0.5 * grain), size * z * out];
  }, { rows: Math.round(40 * fine), round: Math.round(66 * fine), paint: () => paint });
}

/** A crisp cone that lies there with its point towards -z of `turn`, from `from` on, `long` and `wide`. */
export function wafer(jelly: Shape, turn: ReturnType<typeof spun>, { from = 1.50, long = 1.55, wide = 0.56, low = -0.38 } = {}): void {
  jelly.skin(46, 64, (row, round) => {
    const r = 0.05 + wide * row ** 0.92, end = row === 1 || row === 0 ? 0 : r, a = TURN * round, net = Math.abs(Math.sin(11 * row + 4 * a)) * Math.abs(Math.sin(11 * row - 4 * a)), out = end * (1 - 0.10 * net ** 0.6);
    return turn(out * Math.cos(a), low + out * Math.sin(a), from - long * Math.min(row, 0.985));
  }, (t, round) => {
    const a = TURN * round, net = Math.abs(Math.sin(11 * t + 4 * a)) * Math.abs(Math.sin(11 * t - 4 * a));
    return { dye: mixed([255, 208, 128], [244, 160, 72], smooth(0.05, 0.5, net)), milk: 0.85, matt: 0.5 };
  }, { painted: (row, round) => [row, round, 0] });
}

/** Small things that were strewn over it: `at` gives a place and which way it lies there. */
export function strewn(jelly: Shape, count: number, at: (i: number) => { readonly place: Point; readonly turn: number }, dyes: readonly Point[], size = 0.035, long = 2.6): void {
  for (let i = 0; i < count; i++) {
    const { place, turn } = at(i), lay = spun(turn);
    jelly.ball(place, (x, y, z) => lay(size * long * x, size * y, size * z), { rows: 8, round: 8, paint: () => ({ dye: dyes[i % dyes.length]!, milk: 0.85, glow: 0.1, sugar: 0, matt: 0 }) });
  }
}
