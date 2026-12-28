// What one eats at the ice bar: lollies, sorbet, frozen berries, and fruit in clear cubes.
import { blueberries, boxy, cherries, citrus, grapes, half, ICE, mixed, PITH, raspberry, slice, spun, strawberry, vivid, WHITE, WOOD } from "../../../picture/fresh";
import { CREAM, LEAF, smooth, TURN, type Asked, type Built, type Kinds } from "../../../picture/kinds";
import { Shape, type Paint, type Point } from "../../../picture/shape";

const LEAN = -0.95;

/**
 * An ice lolly that lies there with its stick to the lower right. `paint` is asked with how far up it goes, from -1 at the stick to 1, and how
 * far across, both as one sees them.
 */
function lolly(jelly: Shape, plant: Shape, paint: (along: number, across: number, isTop: boolean) => Paint, { wide = 0.68, high = 0.40, long = 1.12, grooves = 0.10, bite = false } = {}): void {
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

/** Two juices that run into each other. */
const pop = ({ own, other, random }: Asked): Built => {
  const jelly = new Shape(), plant = new Shape(), second = (other?.dye ?? PITH) as Point, edge = -0.25 + 0.3 * random(), wave = TURN * random();
  lolly(jelly, plant, (a, b) => {
    const part = smooth(edge - 0.10, edge + 0.10, a + 0.10 * Math.sin(5 * b + wave));
    return { dye: mixed(second, own, part), milk: 0.22, glow: 0.12, sugar: 0.10 };
  });
  return { jelly, plant };
};

/** Slices of strawberry. */
const BERRY: Point = [255, 52, 84];
/** Ice with a little of its juice, and slices of fruit in it. */
const fruitpop = ({ own, random }: Asked): Built => {
  const jelly = new Shape(), plant = new Shape(), side = random() < 0.5 ? 1 : -1, turn = spun(LEAN), isGreen = random() < 0.5, kind = isGreen ? "kiwi" : "citrus", second: Point = isGreen ? [140, 214, 60] : [255, 158, 40];
  lolly(jelly, plant, () => ({ dye: mixed(ICE, own, 0.30), milk: 0.50, glow: 0.22, matt: 0.55 }), { grooves: 0 });
  for (const [along, across, r, isOwn] of [[0.60, 0.04, 0.38, true], [0.00, 0.28, 0.30, false], [-0.02, -0.36, 0.25, true], [-0.62, -0.20, 0.32, false], [-0.58, 0.38, 0.23, true]] as const) {
    const [x, , z] = turn(side * across, 0, -along * 1.12 - 0.10);
    slice(jelly, [x, -0.215, z], r, isOwn ? BERRY : second, isOwn ? "berry" : kind, 2.2 + 3 * along);
  }
  return { jelly, plant };
};

/** A slice of watermelon. `turn` lays it down. */
export function wedge(jelly: Shape, own: Point, turn: ReturnType<typeof spun>): void {
  const HIGH = 0.36;
  // A wedge with the rind up and its point down.
  jelly.skin(40, 72, (row, round) => {
    const top = row < 0.62, out = top ? row / 0.62 : 1 - Math.max(0, (row - 0.72) / 0.28), a = TURN * round, x = Math.cos(a), z = Math.sin(a);
    // A square in the angles of the wedge.
    const m = Math.max(Math.abs(x), Math.abs(z)), k = (Math.abs(x) ** 6 + Math.abs(z) ** 6) ** (1 / 6) / m, u = (out * x) / m / k, v = (out * z) / m / k, far = 0.5 + 0.5 * v, angle = 0.60 * u, long = 1.80 * (0.10 + 0.90 * far);
    const up = top ? HIGH * (1 - 0.35 * out ** 8) : row < 0.72 ? HIGH * (0.65 - 1.3 * ((row - 0.62) / 0.10)) : -HIGH * (1 - 0.35 * out ** 8);
    return turn(long * Math.sin(angle), -1 + HIGH + 0.02 + up, 0.98 - long * Math.cos(angle));
  }, (row, round) => {
    const top = row < 0.62, out = top ? row / 0.62 : 1 - Math.max(0, (row - 0.72) / 0.28), a = TURN * round, x = Math.cos(a), z = Math.sin(a), m = Math.max(Math.abs(x), Math.abs(z)), k = (Math.abs(x) ** 6 + Math.abs(z) ** 6) ** (1 / 6) / m, far = 0.5 + (0.5 * out * z) / m / k;
    if (far > 0.925) return { dye: [36, 160, 74], milk: 0.2 };
    if (far > 0.84) return { dye: mixed([246, 255, 224], [120, 214, 110], smooth(0.885, 0.925, far)), milk: 0.6, matt: 0.4 };
    return { dye: mixed(own, [255, 246, 228], 0.8 * smooth(0.77, 0.84, far)), milk: 0.12, matt: 0.4 };
  }, { painted: (row, round) => [row, round, 0] });
  for (const [x, z] of [[-0.38, -0.34], [0.0, -0.42], [0.38, -0.34], [-0.19, 0.04], [0.19, 0.04], [0.0, 0.42]] as const) {
    const [px, , pz] = turn(x, 0, z);
    jelly.ball([px, -1 + 2 * HIGH + 0.02, pz], (a, b, c) => [0.045 * a, 0.022 * b, 0.075 * c], { rows: 7, round: 10, paint: () => ({ dye: [66, 34, 40], milk: 0.8, matt: 0 }) });
  }
}

/** One on a stick. */
const melon = ({ own }: Asked): Built => {
  const turn = spun(-0.55), jelly = new Shape(), plant = new Shape();
  wedge(jelly, own, turn);
  const from = turn(0, -0.70, 0.72), to = turn(0, -0.80, 1.62), [ax, , az] = turn(1, 0, 0);
  plant.sheet(12, 10, (t, v) => {
    const end = 0.13 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)) * v;
    return { at: [from[0] + (to[0] - from[0]) * t + ax * end, from[1] + (to[1] - from[1]) * t + 0.05 * Math.sqrt(1 - v * v), from[2] + (to[2] - from[2]) * t + az * end], look: [0.5 * v, 0.86, 0], colour: WOOD, vein: 1.8 };
  });
  return { jelly, plant };
};

/** A clear cube of ice that melts around three berries. */
const cube = ({ own, leaf = LEAF, random }: Asked): Built => {
  const S = 0.94, HIGH = 0.72, turn = spun(0.35 + 0.3 * random()), TOP = 14, SIDE = 22, start = TURN * random();
  const square = (x: number, z: number): number => 1 / (Math.abs(x) ** 9 + Math.abs(z) ** 9) ** (1 / 9);
  const berries = [0, 1, 2].map((i) => turn(0.45 * Math.cos(start + (TURN * i) / 3), 0, 0.45 * Math.sin(start + (TURN * i) / 3))), R = 0.40;
  const jelly = new Shape().skin(TOP + SIDE, 72, (row, round) => {
    const i = Math.round(row * (TOP + SIDE)), a = TURN * round, x = Math.cos(a), z = Math.sin(a), wide = S * square(x, z) * (1 + 0.025 * Math.sin(3 * a + 1) + 0.015 * Math.sin(5 * a));
    if (i <= TOP) return turn(x * wide * 0.92 * (i / TOP), HIGH - 0.21 + 0.02 * Math.sin(4 * x * i / TOP) * Math.cos(3 * z * i / TOP), z * wide * 0.92 * (i / TOP));
    // Its edges have melted round.
    const b = (Math.PI * (i - TOP)) / SIDE, up = boxy(Math.cos(b), 0.35), out = i === TOP + SIDE ? 0 : wide * Math.max(Math.sin(b) ** 0.35, i < TOP + SIDE / 2 ? 0.93 : 0);
    return turn(x * out, -0.21 + HIGH * up, z * out);
  }, (_x, y) => ({ dye: ICE, matt: y > 0.45 ? 0.45 : 0 }));
  for (const [x, , z] of berries) jelly.ball([x, HIGH - 0.13, z], (a, b, c) => [R * a, R * b, R * c], { rows: 20, round: 30, paint: (a, b, c) => ({ dye: mixed(vivid(own, 0.8), WHITE, 0.15 * smooth(0, 1, 0.5 * a + 0.2 * b + 0.7 * c)), milk: 0.2 }) });
  return { jelly, plant: new Shape().leaf([0.05, 0.90, -0.30], -0.9, 0.72, leaf, 0.42) };
};

/** A ball of ice cream as it comes out of the spoon: with folds, and a torn hem. */
function scoop(jelly: Shape, middle: Point, size: number, paint: Paint, random: () => number, hem = 1): void {
  const a = TURN * random(), b = TURN * random();
  jelly.ball(middle, (x, y, z) => {
    const turn = Math.atan2(z, x), low = Math.exp(-(((y + 0.42) / 0.20) ** 2)), flat = 1 - y * y, grain = 0.022 * Math.sin(8 * y + 2.4 * flat * Math.sin(2 * turn + a)) + 0.012 * Math.sin(15 * y + 4 * x + 3 * z + b) + 0.010 * Math.sin(23 * x + 9 * z + a) * Math.sin(19 * z - 7 * y);
    const out = 1 + grain + hem * low * (0.11 + 0.05 * Math.sin(7 * turn + a) + 0.03 * Math.sin(12 * turn + b));
    return [size * x * out, size * (y < -0.45 ? -0.45 + 0.4 * (y + 0.45) : y) * (1 + 0.5 * grain), size * z * out];
  }, { rows: 40, round: 66, paint: () => paint });
}

/** Sorbet in the shell of the fruit that it was made of. */
const sorbet = ({ own, other, leaf = LEAF, random }: Asked): Built => {
  const jelly = new Shape();
  citrus(jelly, { middle: [0, -0.10, 0.06], size: 1.0, rind: own, flesh: other?.dye ?? own, deep: 0.88 });
  scoop(jelly, [0, 0.36, -0.02], 0.70, { dye: vivid(own, 0.9), milk: 0.94, glow: 0.24, matt: 0.7, sugar: 0.12 }, random, 0.7);
  return { jelly, plant: new Shape().leaf([0.10, 0.98, -0.16], -0.5, 0.62, leaf, 0.44).leaf([0.08, 0.98, -0.16], -2.3, 0.52, leaf, 0.44) };
};

/** A crisp cone with two balls, lying there. */
const cone = ({ own, other, random }: Asked): Built => {
  const jelly = new Shape(), turn = spun(-0.72), LONG = 1.55, second = (other?.dye ?? CREAM) as Point;
  jelly.skin(46, 64, (row, round) => {
    const t = row, r = 0.05 + 0.56 * t ** 0.92, end = t === 1 || t === 0 ? 0 : r, a = TURN * round, net = Math.abs(Math.sin(11 * t + 4 * a)) * Math.abs(Math.sin(11 * t - 4 * a));
    const out = end * (1 - 0.10 * net ** 0.6);
    return turn(out * Math.cos(a), -0.38 + out * Math.sin(a), 1.50 - LONG * Math.min(t, 0.985));
  }, (t, round) => {
    const a = TURN * round, net = Math.abs(Math.sin(11 * t + 4 * a)) * Math.abs(Math.sin(11 * t - 4 * a));
    return { dye: mixed([255, 208, 128], [244, 160, 72], smooth(0.05, 0.5, net)), milk: 0.85, matt: 0.5 };
  }, { painted: (row, round) => [row, round, 0] });
  const [ax, , az] = turn(0.02, 0, -0.20), [bx, , bz] = turn(0, 0, -0.86);
  const ball = (x: number, y: number, z: number, size: number, dye: Point): void => scoop(jelly, [x, y, z], size, { dye, milk: 0.92, glow: 0.24, matt: 0.6 }, random, 0.55);
  ball(ax, -0.32, az, 0.70, vivid(second, 0.6)), ball(bx, -0.26, bz, 0.66, vivid(own, 0.8));
  return { jelly, plant: new Shape() };
};

export const FROZEN: Kinds = { pop, fruitpop, melon, cube, sorbet, cone, half, strawberry, blueberries, raspberry, grape: grapes, cherry: cherries };
