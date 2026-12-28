// What one wins at the arcade: the fruits of its reels, and soft jellies.
import { cherries, citrus, deeper, grapes, mixed, paler, raspberry, spun, strawberry } from "../../../picture/fresh";
import { smooth, TURN, type Asked, type Built, type Kinds } from "../../../picture/kinds";
import { Shape, type Point } from "../../../picture/shape";
import { wedge } from "./ice-fruits";
import { mandarin, plum } from "./lava-fruits";

const EDGE: Point = [255, 246, 214];

/** A citrus fruit cut across, with the light behind it. */
const half = ({ own, leaf, seed, random }: Asked): Built => {
  const jelly = new Shape();
  citrus(jelly, { rind: own, flesh: own, parts: 8 + Math.floor(3 * random()), seed: seed % 97, light: 0.16 });
  return { jelly, plant: leaf ? new Shape().leaf([-0.70, -0.30, -0.70], -2.5, 0.85, leaf, 0.40) : new Shape() };
};

const melon = ({ own }: Asked): Built => {
  const jelly = new Shape();
  wedge(jelly, own, spun(-0.35));
  return { jelly, plant: new Shape() };
};

/** A soft ring in two juices that run into each other. */
const ring = ({ own, other, sugar = 0, random }: Asked): Built => {
  const turn = TURN * random(), second = (other?.dye ?? EDGE) as Point;
  return {
    jelly: new Shape().skin(34, 90, (row, around) => {
      const a = TURN * row, b = TURN * around, out = 0.76 + 0.44 * Math.cos(a);
      return [out * Math.cos(b), -0.54 + 0.45 * Math.sin(a), out * Math.sin(b)];
    }, (x, y, z) => ({ dye: mixed(own, second, smooth(-0.35, 0.35, Math.cos(Math.atan2(z, x) - turn) + 0.4 * y)), sugar }), { isRing: true }),
    plant: new Shape(),
  };
};

/** A plump heart of clear jelly with a paler one in it. */
const heart = ({ own }: Asked): Built => ({
  jelly: new Shape().ball([0, -0.36, 0.08], (x, y, z) => {
    const flat = Math.hypot(x, z), t = Math.atan2(x, -z), hx = Math.sin(t) ** 3, hz = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
    return [1.18 * hx * flat, 0.64 * y * (1 - 0.30 * Math.exp(-((x / 0.22) ** 2)) * Math.exp(-(((z + 0.35) / 0.45) ** 2))), 1.12 * hz * flat - 0.05];
  }, { rows: 40, round: 96, paint: (x, y, z) => ({ dye: mixed(own, paler(own, 0.35), y > 0 ? smooth(0.62, 0.50, Math.hypot(x, z)) : 0) }) }),
  plant: new Shape(),
});

/** Three clear cubes, one upon the others. */
const cubes = ({ own, other, random }: Asked): Built => {
  const jelly = new Shape(), second = (other?.dye ?? paler(own, 0.3)) as Point, S = 0.50;
  for (const [x, y, z, lean, dye] of [[-0.54, -0.50, 0.30, 0.25, own], [0.56, -0.50, 0.22, -0.30, own], [0.02, 0.22, -0.16, 0.6 + 0.4 * random(), second]] as const) {
    const turn = spun(lean);
    jelly.ball([x, y, z], (a, b, c) => ((l) => turn((S * a) / l, (S * b) / l, (S * c) / l))((Math.abs(a) ** 6 + Math.abs(b) ** 6 + Math.abs(c) ** 6) ** (1 / 6)), { rows: 26, round: 44, paint: () => ({ dye }) });
  }
  return { jelly, plant: new Shape() };
};

/** A round of clear boiled sugar, with a swirl as fine as a groove in a record. */
const swirl = ({ own, other, random }: Asked): Built => {
  const ARMS = 4, CELLS = 14, ROUND = ARMS * CELLS, ROWS = 48, second = (other?.dye ?? EDGE) as Point, turns = 0.9 + 0.4 * random();
  return {
    jelly: new Shape().skin(ROWS, ROUND, (row, turn) => {
      const top = row < 0.62, part = top ? row / 0.62 : (row - 0.62) / 0.38, out = top ? Math.sin((part * Math.PI) / 2) ** 0.8 : Math.cos((part * Math.PI) / 2), a = TURN * (turn + turns * (top ? out : 1));
      const groove = top ? 0.04 * Math.cos(TURN * ARMS * turn) * smooth(0.05, 0.3, out) : 0, high = 0.42 * Math.sqrt(Math.max(0, 1 - out * out)) ** 0.7;
      return [1.10 * out * Math.cos(a), -0.52 + (top ? high + groove : -high), 1.10 * out * Math.sin(a) - 0.14];
    }, (_row, turn) => ((k) => ({ dye: k < CELLS / 2 ? own : second, milk: k < CELLS / 2 ? 0 : 0.25 }))(Math.round(turn * ROUND) % CELLS), { painted: (row, turn) => [row, turn, 0] }),
    plant: new Shape().stalk([[0.28, -0.60, 0.70], [0.50, -0.64, 1.18], [0.70, -0.68, 1.66]], [1.1, 1.05, 1.1], 0.07),
  };
};

/** A whole lemon that shines like a lamp. */
const lemon = ({ own, leaf }: Asked): Built => {
  const turn = spun(-0.42), at = (x: number, y: number, z: number): Point => turn(1.02 * x + 0.24 * Math.sign(x) * Math.abs(x) ** 12, 0.84 * y - 0.14, 0.84 * z), pore = (x: number, y: number, z: number): number => 1 + 0.008 * Math.sin(21 * x + 4 * z) * Math.sin(19 * z - 5 * y) * Math.sin(17 * y + 3 * x);
  return {
    jelly: new Shape().ball([0, 0, 0], (x, y, z) => ((k) => at(x * k, y * k, z * k))(pore(x, y, z)), { rows: 40, round: 60, paint: (x, _y, z) => ({ dye: mixed(deeper(own, 0.15), paler(own, 0.25), smooth(-0.3, 0.9, 0.5 * x + 0.8 * z)) }) }),
    plant: leaf ? new Shape().leaf([1.02, -0.02, -0.42], -1.0, 0.9, leaf, 0.40).stalk([[1.05, -0.14, -0.46], [1.20, -0.08, -0.54], [1.30, 0.02, -0.64]], [0.30, 0.22, 0.10], 0.055) : new Shape(),
  };
};

export const PRIZES: Kinds = { cherry: cherries, half, melon, ring, heart, cubes, swirl, lemon, grape: grapes, raspberry, strawberry, plum, mandarin };
