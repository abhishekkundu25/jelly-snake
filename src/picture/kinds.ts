// All fruits, each built from a few skins and leaves. As large as a ball of radius 1 that stands on the ground, and made to be
// known from above and in front, at the size of a finger nail.
import type { FruitRecipe } from "../worlds/world";
import { Shape, type Paint, type Point } from "./shape";

/** How a fruit is put together, from what a recipe says of it. */
export type Kinds = Readonly<Record<string, (asked: Asked) => Built>>;
export interface Built { readonly jelly: Shape; readonly plant: Shape }
export interface Asked extends FruitRecipe { readonly own: Point; readonly random: () => number }

export const LEAF: Point = [0.07, 0.30, 0.035], STALK: Point = [0.20, 0.10, 0.045], PAPER: Point = [1.15, 1.10, 1.04];
export const CREAM: Point = [250, 246, 232];
export const TURN = 2 * Math.PI;

export const angleFromTop = (y: number): number => Math.acos(Math.min(1, Math.max(-1, y)));
export const hill = (x: number, wide: number): number => Math.exp(-((x / wide) ** 2));
export const smooth = (from: number, to: number, x: number): number => ((t) => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (x - from) / (to - from))));
export const round = (x: number, y: number, z: number): Point => [x, y, z];
export const scaled = (size: number, at: (x: number, y: number, z: number) => Point) => (x: number, y: number, z: number): Point => at(x, y, z).map((v) => size * v) as unknown as Point;
/** Presses the top of a ball in, as where a stalk grows. */
export const dimple = (deep: number, wide: number) => (x: number, y: number, z: number): Point => {
  const out = 1 - deep * hill(angleFromTop(y), wide);
  return [x * out, y * out, z * out];
};
/** Longer along x, with a nipple at each end. */
const citrus = (long: number, thin: number, tip: number) => (x: number, y: number, z: number): Point => [long * x + tip * Math.sign(x) * Math.abs(x) ** 14, thin * y, thin * z];
export const mixed = (a: Point, b: Point, part: number): Point => [0, 1, 2].map((k) => a[k]! + (b[k]! - a[k]!) * part) as unknown as Point;

const KINDS: Kinds = {
  /* The orchard */
  cherry: ({ leaf = LEAF, stalk = STALK }) => ({
    jelly: new Shape().ball([-0.56, -0.34, 0.18], scaled(0.68, dimple(0.20, 0.42))).ball([0.56, -0.34, -0.10], scaled(0.68, dimple(0.20, 0.42))),
    plant: new Shape().stalk([[-0.56, 0.20, 0.18], [-0.42, 0.75, 0.0], [0.02, 1.15, -0.55]], stalk).stalk([[0.56, 0.20, -0.10], [0.42, 0.72, -0.25], [0.02, 1.15, -0.55]], stalk).leaf([0.02, 1.13, -0.55], -0.25, 1.15, leaf),
  }),
  orange: ({ leaf = LEAF, stalk = STALK }) => ({
    jelly: new Shape().ball([0, 0, 0], dimple(0.10, 0.30)),
    plant: new Shape().stalk([[0, 0.84, 0], [0.02, 1.0, 0], [0.08, 1.12, 0]], stalk, 0.08).leaf([0, 0.94, 0], 0.5, 0.95, leaf).leaf([0, 0.94, 0], 3.5, 0.62, leaf),
  }),
  lemon: ({ leaf = LEAF, stalk = STALK }) => ({
    jelly: new Shape().ball([0, -0.14, 0], citrus(1.02, 0.86, 0.26)),
    plant: new Shape().stalk([[-1.22, -0.14, 0], [-1.36, -0.10, -0.02], [-1.46, -0.02, -0.06]], stalk, 0.06).leaf([-1.24, -0.06, 0], -0.75, 1.0, leaf),
  }),
  /** Half a fruit with the cut upwards: a whole lime is only a green ball from above. */
  half: ({ own, other, milk = 0, random }) => {
    const parts = 9 + Math.floor(3 * random()), flesh: Point = other?.dye ?? [205, 246, 96], pith = milk ? mixed([252, 250, 228], flesh, 0.22) : ([250, 253, 226] as const), light = mixed(flesh, [255, 255, 255], 0.22), matt = milk && 0.72, CUT = 0.12, FACE = 20, WALL = 0.034;
    const line: [number, number][] = [];
    for (let i = 0; i <= FACE; i++) line.push([(0.96 * i) / FACE, CUT]);
    line.push([1.0, CUT - 0.04]);
    for (let i = 1; i <= 14; i++) {
      const angle = (i / 14) * (Math.PI / 2);
      line.push([Math.cos(angle), CUT - 0.04 - (1 + CUT - 0.04) * Math.sin(angle)]);
    }
    // The mesh has its lines where the walls end, so that those are straight and as wide at the middle as at the rim.
    const COLUMNS = [0, WALL, 1.7 * WALL], EACH = 12, one = TURN / parts;
    const angleAt = (column: number, out: number): number => {
      const part = Math.floor(column / EACH), i = column - part * EACH, back = i > EACH / 2, k = back ? EACH - i : i, edge = Math.min(0.46 * one, COLUMNS[2]! / Math.max(out, 0.02));
      const off = k < 3 ? Math.min(0.46 * one, COLUMNS[k]! / Math.max(out, 0.02)) : edge + ((0.5 * one - edge) * (k - 2)) / (EACH / 2 - 2);
      return one * part + (back ? one - off : off);
    };
    return {
      jelly: new Shape().skin(line.length - 1, parts * EACH, (row, turn) => {
        const [out, up] = line[Math.round(row * (line.length - 1))]!, column = Math.round(turn * parts * EACH), angle = out < 0.97 && row <= FACE / (line.length - 1) ? angleAt(column, out) : (one * column) / EACH, k = Math.min(column % EACH, EACH - (column % EACH));
        // Each piece swells a little out of its walls.
        const swells = milk && row < FACE / (line.length - 1) ? 0.030 * smooth(1, 5, k) * smooth(0.10, 0.35, out) * smooth(0.88, 0.72, out) : 0;
        return [out * Math.cos(angle), up + swells, out * Math.sin(angle)];
      }, (row, turn) => {
        const at = Math.round(row * (line.length - 1)), out = line[at]![0], column = Math.round(turn * parts * EACH), k = Math.min(column % EACH, EACH - (column % EACH));
        if (at >= FACE) return { dye: own };
        // Small bags of juice, longer towards the middle.
        const bag = 0.5 + 0.5 * Math.sin(2.6 * column + 9 * out) * Math.sin(17 * out + 1.7 * column);
        return out > 0.85 || out < 0.07 || k < 2 ? { dye: pith, milk, matt } : { dye: milk ? mixed(flesh, light, bag) : flesh, milk: 0.75 * milk, matt };
      }, { painted: (row, turn) => [row, turn, 0] }),
      plant: new Shape(),
    };
  },
  blueberry: ({ leaf = LEAF }) => ({
    jelly: new Shape().ball([0, -0.05, 0], (x, y, z) => {
      const away = angleFromTop(y), out = 1 + 0.17 * hill(away - 0.46, 0.11) * (0.55 + 0.45 * Math.cos(5 * Math.atan2(z, x))) - 0.20 * hill(away, 0.32);
      return [x * out, 0.93 * y * out, z * out];
    }, { rows: 34, round: 50 }),
    plant: new Shape().leaf([-0.55, 0.55, -0.55], -2.3, 0.95, leaf),
  }),
  grape: ({ own, leaf = LEAF, stalk = STALK }) => {
    // Dark ones have bloom on them.
    const jelly = new Shape(), bloom = own[1] < 150 ? 0.28 : 0;
    for (const [x, y, z] of [[-0.62, -0.5, -0.48], [0, -0.5, -0.56], [0.62, -0.5, -0.48], [-0.34, -0.5, 0.06], [0.34, -0.5, 0.06], [0, -0.5, 0.60], [-0.32, 0.12, -0.42], [0.32, 0.12, -0.42], [0, 0.10, 0.12], [0, 0.46, -0.30]] as const)
      jelly.ball([1.05 * x, y, 1.05 * z], (a, b, c) => [0.45 * a, 0.46 * b, 0.47 * c], { rows: 24, round: 36, paint: (a, b, c) => ({ dye: mixed(own, [226, 232, 255], bloom * smooth(0.35, 0.95, 0.5 + 0.35 * b + 0.3 * Math.sin(4 * a + 9 * x) * Math.sin(3 * c + 7 * z))) }) });
    return { jelly, plant: new Shape().stalk([[0, 0.55, -0.62], [0.02, 0.85, -0.95], [0.20, 0.95, -1.2]], stalk, 0.065).leaf([0.02, 0.80, -0.92], -0.35, 1.05, leaf, 0.5) };
  },
  apple: ({ leaf = LEAF, stalk = STALK }) => ({
    jelly: new Shape().ball([0, -0.02, 0], (x, y, z) => {
      const out = 1.04 - 0.34 * hill(angleFromTop(y), 0.40), slim = 1 - 0.10 * (1 - y) / 2;
      return [x * out * slim, y * out, z * out * slim];
    }, { rows: 28, round: 40 }),
    plant: new Shape().stalk([[0, 0.66, 0], [0.04, 0.95, 0], [0.16, 1.22, -0.04]], stalk, 0.06).leaf([0.05, 0.96, 0], -0.4, 1.0, leaf),
  }),
  /** Lies on its side, its neck to the upper right. */
  pear: ({ leaf = LEAF, stalk = STALK }) => ({
    jelly: new Shape().roll([[-0.98, -0.16, 0.42], [-0.2, -0.16, 0.10], [0.62, -0.30, -0.24], [1.10, -0.38, -0.44]], (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) ** 0.9 * (0.98 - 0.50 * smooth(0.28, 0.80, t)), { rows: 44, round: 30 }),
    plant: new Shape().stalk([[1.05, -0.36, -0.42], [1.25, -0.22, -0.56], [1.42, -0.02, -0.62]], stalk, 0.06).leaf([1.12, -0.22, -0.48], -2.2, 0.85, leaf),
  }),
  /** With seeds, and a crown of leaves. Its point is towards the eye. */
  strawberry: ({ leaf = LEAF, stalk = STALK }) => {
    const at = (x: number, y: number, z: number): Point => {
      const down = 0.5 + 0.5 * z, slim = 1.04 - 0.50 * smooth(0.35, 1.05, down) - 0.16 * (1 - down) ** 3;
      return [0.98 * x * slim, 0.80 * y * slim - 0.20, 1.12 * z - 0.02];
    };
    const jelly = new Shape().ball([0, 0, 0], at, { rows: 26, round: 38 }), plant = new Shape();
    for (let row = 0; row < 5; row++) for (let i = 0; i < 5 + (row % 2); i++) {
      const z = -0.52 + 0.31 * row, across = ((i - (4 + (row % 2)) / 2) / 3) * 0.95, x = across * Math.sqrt(1 - z * z), y = Math.sqrt(Math.max(0, 1 - z * z - x * x));
      jelly.ball(at(1.0 * x, 1.0 * y, z), (a, b, c) => [0.045 * a, 0.05 * b, 0.075 * c], { rows: 6, round: 8, paint: () => ({ dye: [252, 232, 128], milk: 0.8 }) });
    }
    for (let i = 0; i < 6; i++) plant.leaf([0, 0.10, -0.86], (TURN * (i + 0.3)) / 6, i % 2 ? 0.72 : 0.62, leaf, 0.36, { rise: 0.35, bend: 0.75 });
    return { jelly, plant: plant.stalk([[0, 0.10, -0.86], [0.03, 0.30, -1.05], [0.14, 0.42, -1.25]], stalk, 0.06) };
  },
  /** Many small balls, close together. */
  raspberry: ({ leaf = LEAF, stalk = STALK }) => {
    const jelly = new Shape().ball([0, -0.25, 0], scaled(0.70, round), { rows: 18, round: 28 }), plant = new Shape();
    for (let i = 0; i < 26; i++) {
      const y = 1 - (1.35 * (i + 0.5)) / 26, out = Math.sqrt(1 - y * y), turn = i * 2.39996;
      jelly.ball([0.70 * out * Math.cos(turn), 0.78 * y - 0.25, 0.74 * out * Math.sin(turn)], scaled(0.27, round), { rows: 18, round: 26 });
    }
    for (let i = 0; i < 5; i++) plant.leaf([0, 0.42, -0.62], 3.3 + (Math.PI * 1.2 * i) / 4, 0.62, leaf, 0.30);
    return { jelly, plant: plant.stalk([[0, 0.40, -0.62], [0.05, 0.70, -0.85], [0.16, 0.82, -1.05]], stalk) };
  },
  /** A plum or a peach: with a crease, and lighter on one cheek. */
  plum: ({ own, other, leaf = LEAF, stalk = STALK }) => ({
    jelly: new Shape().ball([0, -0.05, 0], (x, y, z) => {
      const crease = 0.11 * hill(z, 0.13) * smooth(-0.2, 0.6, y + 0.6 * x), out = 1 - crease - 0.16 * hill(angleFromTop(y), 0.30);
      return [1.06 * x * out, 0.95 * y * out, 0.98 * z * out];
    }, { rows: 30, round: 48, paint: (x, _y, z) => (other ? { dye: mixed(own, other.dye, smooth(-0.1, 1.1, 0.7 * x + 0.7 * z)) } : {}) }),
    plant: new Shape().stalk([[0, 0.70, 0], [0.03, 0.95, -0.02], [0.12, 1.16, -0.08]], stalk, 0.06).leaf([0.04, 0.90, 0], 2.7, 1.05, leaf, 0.36),
  }),

  /** Lies with its crown to the upper right, in a net of soft lozenges. */
  pineapple: ({ own, leaf = LEAF }) => {
    const turn = -0.62, cx = Math.cos(turn), cz = Math.sin(turn), plant = new Shape();
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 5 - ring; i++) plant.leaf([0.80 * cx + 0.10 * ring * cx, -0.05 + 0.10 * ring, 0.80 * cz + 0.10 * ring * cz], turn + (i - (4 - ring) / 2) * (0.62 - 0.10 * ring), 0.78 - 0.08 * ring, leaf, 0.24, { rise: 0.55 + 0.2 * ring, bend: 0.55 });
    return {
      jelly: new Shape().ball([-0.22 * cx, -0.18, -0.22 * cz], (a, along, b) => {
        const round = Math.atan2(b, a), way = 4.5 * Math.asin(Math.max(-1, Math.min(1, along))), net = Math.abs(Math.sin(way + 4 * round)) * Math.abs(Math.sin(way - 4 * round)), out = 0.92 + 0.13 * net ** 0.6 * Math.sqrt(1 - along * along);
        const x = 1.08 * along, y = 0.80 * a * out, z = 0.80 * b * out;
        return [cx * x - cz * z, y, cz * x + cx * z];
      }, {
        rows: 60, round: 96, paint: (a, along, b) => {
          // Deeper in the grooves, and a greener dot in the middle of each lozenge.
          const round = Math.atan2(b, a), way = 4.5 * Math.asin(Math.max(-1, Math.min(1, along))), net = Math.abs(Math.sin(way + 4 * round)) * Math.abs(Math.sin(way - 4 * round));
          return { dye: mixed(mixed(own, [232, 128, 24], 0.55 * smooth(0.35, 0.05, net)), [255, 250, 170], 0.45 * smooth(0.55, 0.95, net)), milk: 0.32 };
        },
      }),
      plant,
    };
  },
  /** Like an egg that leans over, with a blush on one end. */
  mango: ({ own, other, leaf = LEAF, stalk = STALK }) => ({
    jelly: new Shape().ball([0, -0.16, 0.04], (x, y, z) => [1.12 * x + 0.16 * z * z, 0.84 * y, (0.80 - 0.14 * x) * z - 0.16 * x * x + 0.06], {
      rows: 28, round: 44, paint: (x, y, z) => (other ? { dye: mixed(own, other.dye, 0.9 * smooth(-0.1, 1, -0.8 * x + 0.35 * y - 0.3 * z)) } : {}),
    }),
    plant: new Shape().stalk([[1.12, -0.10, -0.06], [1.26, 0.02, -0.12], [1.36, 0.16, -0.22]], stalk, 0.06).leaf([1.18, -0.02, -0.10], -2.3, 0.9, leaf, 0.30),
  }),
  /** Half a kiwi: rays around a pale middle, and small dark seeds. */
  kiwi: ({ own, other, milk = 0.55 }) => {
    const CUT = 0.12, FACE = 16, SEEDS = 22, line: [number, number][] = [];
    for (let i = 0; i <= FACE; i++) line.push([(0.95 * i) / FACE, CUT + 0.03 * hill(i / FACE, 0.5)]);
    line.push([1.0, CUT - 0.05]);
    for (let i = 1; i <= 14; i++) line.push([Math.cos((i / 14) * (Math.PI / 2)), CUT - 0.05 - (1 + CUT - 0.05) * Math.sin((i / 14) * (Math.PI / 2))]);
    const flesh = other?.dye ?? own, pale: Point = [250, 252, 222], jelly = new Shape().turned(line, (x, y, z) => {
      const out = Math.hypot(x, z), ray = 0.5 + 0.5 * Math.cos(SEEDS * Math.atan2(z, x));
      if (y < CUT - 0.03 || out > 0.94) return { dye: own, milk: 0.2 };
      return { dye: mixed(pale, flesh, smooth(0.20, 0.42 + 0.10 * ray, out)), milk, matt: 0.85 };
    }, 88);
    for (let i = 0; i < SEEDS; i++) {
      const turn = (TURN * i) / SEEDS, out = i % 2 ? 0.50 : 0.60, cx = Math.cos(turn), cz = Math.sin(turn);
      jelly.ball([out * cx, CUT + 0.03, out * cz], (x, y, z) => [0.075 * x * cx - 0.036 * z * cz, 0.03 * y, 0.075 * x * cz + 0.036 * z * cx], { rows: 6, round: 7, paint: () => ({ dye: [74, 62, 66], milk: 1 }) });
    }
    return { jelly, plant: new Shape() };
  },

  /** A slice of star fruit: clear flesh in a thin firm skin, and five small seeds. */
  star: ({ own, random }) => {
    // Five arms with straight sides: how far it reaches at an angle from the tip of the nearest one.
    const R = 1.42, IN = 0.66 + 0.10 * random(), STEP = Math.PI / 5, flesh = mixed(own, [255, 255, 236], 0.45);
    const off = (angle: number): number => Math.abs(((((angle + Math.PI / 2) % (2 * STEP)) + 3 * STEP) % (2 * STEP)) - STEP), arm = (angle: number): number => 1 - off(angle) / STEP;
    // Its tips are round.
    const reach = (angle: number): number => ((far) => far - 0.22 * Math.max(0, far - 1.12) - 0.05 * hill(off(angle), 0.10))((IN * R * Math.sin(STEP)) / (R * Math.sin(off(angle)) + IN * Math.sin(STEP - off(angle))));
    const jelly = new Shape().ball([0, -0.60, 0], (x, y, z) => {
      const flat = Math.hypot(x, z), angle = Math.atan2(z, x), out = Math.min(1, flat ** 0.75 * 1.02), far = reach(angle);
      return [far * out * Math.cos(angle), 0.30 * Math.sign(y) * Math.abs(y) ** 0.45 - (y > 0 ? 0.045 * hill(1 - arm(angle), 0.10) * smooth(0.2, 0.5, out) * smooth(0.95, 0.75, out) : 0), far * out * Math.sin(angle)];
    }, {
      rows: 44, round: 120, paint: (x, y, z) => {
        const out = Math.min(1, Math.hypot(x, z) ** 0.75 * 1.02), one = arm(Math.atan2(z, x)), vein = Math.max(hill(1 - one, 0.05), hill(out - 0.30, 0.03) * 0.7) * smooth(0.08, 0.2, out);
        return y > 0 && out < 0.93 ? { dye: mixed(flesh, own, 0.65 * vein + 0.35 * smooth(0.7, 0.93, out)), milk: 0.12 } : { milk: 0.05 };
      },
    });
    for (let i = 0; i < 5; i++) {
      const angle = -Math.PI / 2 + (i + 0.5) * 2 * STEP, cx = Math.cos(angle), cz = Math.sin(angle);
      jelly.ball([0.34 * cx, -0.31, 0.34 * cz], (a, b, c) => [0.085 * a * cx - 0.036 * c * cz, 0.025 * b, 0.085 * a * cz + 0.036 * c * cx], { rows: 8, round: 10, paint: () => ({ dye: [178, 128, 92], milk: 0.7 }) });
    }
    return { jelly, plant: new Shape() };
  },
  /** Half a fig: a dark skin, a rim of cream, and rosy flesh that gets deeper towards the middle, with small golden seeds in it. */
  fig: ({ own, random, leaf = LEAF, stalk = STALK }) => {
    const CUT = 0.16, FACE = 26, start = TURN * random(), line: [number, number][] = [];
    for (let i = 0; i <= FACE; i++) line.push([(0.93 * i) / FACE, CUT - 0.10 * hill(i / FACE, 0.30) + 0.05 * hill(i / FACE - 0.62, 0.22)]);
    line.push([0.985, CUT - 0.05]);
    for (let i = 1; i <= 14; i++) line.push([1.0 * Math.cos((i / 14) * (Math.PI / 2)), CUT - 0.05 - (1 + CUT - 0.05) * Math.sin((i / 14) * (Math.PI / 2))]);
    // Drawn out towards the stalk.
    const pulled = ([x, y, z]: Point): Point => [x * (1 - 0.22 * smooth(0.2, 1.2, -z)), y, z < 0 ? z * (1 + 0.34 * smooth(0.45, 1, -z) * (1 - Math.min(1, Math.abs(x) * 1.3))) : z];
    const cream: Point = [252, 240, 214], rose: Point = [250, 128, 136], deep: Point = [226, 58, 84], jelly = new Shape();
    jelly.skin(line.length - 1, 132, (row, turn) => {
      const [out, up] = line[Math.round(row * (line.length - 1))]!, angle = TURN * turn;
      return pulled([out * Math.cos(angle), up + (out < 0.80 ? 0.022 * Math.sin(21 * angle) * smooth(0.12, 0.45, out) : 0), out * Math.sin(angle)]);
    }, (row, turn) => {
      const out = line[Math.round(row * (line.length - 1))]![0], strand = 0.5 + 0.5 * Math.sin(21 * TURN * turn), wavy = out + 0.035 * Math.sin(5 * TURN * turn + start) + 0.03 * strand;
      if (row > FACE / (line.length - 1)) return { milk: 0 };
      if (wavy > 0.84) return { dye: mixed(cream, own, smooth(0.90, 0.95, out)), milk: 0.7, matt: 0.5 };
      return { dye: mixed(mixed(deep, rose, smooth(0.10, 0.62, wavy) * (0.55 + 0.45 * strand)), cream, 0.75 * smooth(0.72, 0.86, wavy)), milk: 0.42, matt: 0.45 };
    }, { painted: (row, turn) => [row, turn, 0] });
    for (let i = 0; i < 34; i++) {
      const out = 0.20 + 0.52 * Math.sqrt((i + 0.5) / 34), turn = i * 2.39996 + start, [x, , z] = pulled([out * Math.cos(turn), 0, out * Math.sin(turn)]), cx = Math.cos(turn), cz = Math.sin(turn);
      jelly.ball([x, CUT + 0.028, z], (a, b, c) => [0.036 * a * cx - 0.020 * c * cz, 0.016 * b, 0.036 * a * cz + 0.020 * c * cx], { rows: 6, round: 7, paint: () => ({ dye: [252, 218, 140], milk: 0.9 }) });
    }
    return { jelly, plant: new Shape().stalk([[0, -0.10, -1.24], [0.03, -0.02, -1.40], [0.10, 0.08, -1.52]], stalk, 0.075).leaf([0.02, -0.04, -1.34], -0.5, 0.85, leaf, 0.40) };
  },
  /** An opened pomegranate: ruby kernels, close together and wet, between thin walls of cream. */
  pomegranate: ({ own, random }) => {
    const CUT = 0.06, start = TURN * random(), line: [number, number][] = [], jelly = new Shape();
    for (let i = 0; i <= 10; i++) line.push([0.086 * i, CUT - 0.10 * Math.cos((i / 10) * (Math.PI / 2))]);
    line.push([0.93, CUT + 0.07], [1.0, CUT]);
    for (let i = 1; i <= 14; i++) line.push([1.02 * Math.cos((i / 14) * (Math.PI / 2)), CUT - (1 + CUT) * Math.sin((i / 14) * (Math.PI / 2))]);
    jelly.turned(line, (x, y, z) => (y > CUT - 0.2 && Math.hypot(x, z) < 0.92 ? (Math.hypot(x, z) > 0.86 ? { dye: [253, 232, 196], milk: 0.75, matt: 0.6 } : { dye: mixed(own, [252, 120, 120], 0.3), milk: 0.3, matt: 0.4 }) : {}), 60);
    const ruby: Point = mixed(own, [250, 60, 80], 0.35);
    // Row by row from the rim inwards, each kernel against the next, with juice in between and a thin wall now and then.
    for (const [out, count, big] of [[0.735, 18, 0.158], [0.47, 11, 0.160], [0.20, 5, 0.155]] as const) for (let i = 0; i < count; i++) {
      const turn = (TURN * (i + 0.25 * (random() - 0.5) + (out < 0.5 ? 0.5 : 0))) / count + start, cx = Math.cos(turn), cz = Math.sin(turn), long = 1.10 + 0.10 * random(), high = 0.03 * random();
      jelly.ball([out * cx, CUT + 0.01 + high, out * cz], (a, b, c) => {
        // A kernel is a drop with soft corners, its thick end outwards.
        const x = big * long * a, w = big * (0.96 + 0.14 * a) * c * (1 + 0.12 * (1 - c * c));
        return [x * cx - w * cz, 0.92 * big * b, x * cz + w * cx];
      }, { rows: 18, round: 24, paint: (a, b) => ({ dye: mixed(ruby, [255, 206, 198], 0.34 * smooth(0.0, -1, a) * smooth(-0.2, 0.6, b)) }) });
    }
    return { jelly, plant: new Shape() };
  },
  /** A peach: velvet with a crease and a blush. */
  peach: ({ own, other, leaf = LEAF, stalk = STALK, random }) => {
    const red: Point = other?.dye ?? mixed(own, [250, 70, 90], 0.75), side = 0.5 + 0.5 * random();
    return {
      jelly: new Shape().ball([0, -0.05, 0], (x, y, z) => {
        const crease = 0.13 * hill(z, 0.11) * smooth(-0.3, 0.5, y + 0.5 * x), out = 1 - crease - 0.20 * hill(angleFromTop(y), 0.26), tip = 0.05 * hill(Math.hypot(x - 0.95, z), 0.25);
        return [1.03 * x * out + tip, 0.95 * y * out, 1.03 * z * out];
      }, {
        rows: 44, round: 72, paint: (x, y, z) => {
          const cheek = smooth(-0.35, 0.95, side * z + 0.55 * x - 0.25 * y + 0.10 * Math.sin(7 * x + 3 * y) * Math.sin(5 * z));
          return { dye: mixed(own, red, 0.9 * cheek), milk: 0.18, matt: 0.35 };
        },
      }),
      plant: new Shape().stalk([[0, 0.66, 0], [0.02, 0.84, -0.02], [0.08, 0.98, -0.07]], stalk, 0.07).leaf([0.02, 0.80, 0], 2.75, 1.15, leaf, 0.32).leaf([0.02, 0.80, 0], 3.75, 0.80, leaf, 0.32),
    };
  },
  /** Three together, with bloom on them. */
  blueberries: ({ own, leaf = LEAF, sugar = 0, random }) => {
    const jelly = new Shape(), bloom = mixed(own, [214, 224, 255], 0.42);
    // Three crowns that look at you are three eyes: one shows its own from the side, the others have turned theirs away.
    for (const [x, z, size, crown] of [[-0.50, 0.22, 0.66, [-0.55, 0.66, 0.52]], [0.54, 0.30, 0.60, [0.55, -0.80, 0.20]], [0.05, -0.52, 0.62, [0.1, -0.85, -0.5]]] as const) {
      const turn = TURN * random(), long = Math.hypot(...crown), [u, v, w] = crown.map((k) => k / long) as [number, number, number], flat = Math.hypot(u, w);
      const seen = (a: number, b: number, c: number): { away: number; star: number } => {
        const side = (a * w - c * u) / flat, up = b * flat - (v * (a * u + c * w)) / flat;
        return { away: angleFromTop(a * u + b * v + c * w), star: 0.5 + 0.5 * Math.cos(5 * (Math.atan2(side, up) + turn)) };
      };
      jelly.ball([x, size - 1, z], (a, b, c) => {
        const { away, star } = seen(a, b, c), out = 1 + 0.10 * hill(away - 0.30 - 0.12 * star, 0.09) * (0.15 + 0.85 * star) - 0.08 * hill(away, 0.24);
        return [size * a * out, 0.94 * size * b * out, size * c * out];
      }, {
        ...(crown[1] > 0 ? { rows: 56, round: 76 } : { rows: 26, round: 38 }), paint: (a, b, c) => {
          const { away, star } = seen(a, b, c), much = smooth(0.25, 0.9, 0.5 + 0.35 * Math.sin(3 * a + turn) * Math.sin(4 * c + 1) + 0.25 * b), inside = smooth(0.25 + 0.17 * star, 0.20 + 0.17 * star, away);
          return { dye: mixed(mixed(own, bloom, much), mixed(own, [0, 0, 0], 0.26 - 0.20 * hill(away, 0.12)), inside), milk: 0.28 * much * (1 - inside), sugar: sugar * (1 - inside) };
        },
      });
    }
    return { jelly, plant: new Shape().leaf([0.10, -0.30, -0.95], -1.1, 0.95, leaf, 0.42).leaf([-0.05, -0.30, -0.90], -2.5, 0.80, leaf, 0.42) };
  },
  /** Half a dragon fruit: white flesh, or one as red as wine, with fine seeds in a rosy skin, whose tips are green. */
  dragonfruit: ({ own, other, random }) => {
    const CUT = 0.14, FACE = 16, line: [number, number][] = [], jelly = new Shape(), plant = new Shape(), start = TURN * random();
    for (let i = 0; i <= FACE; i++) line.push([(0.88 * i) / FACE, CUT + 0.05 * hill(i / FACE, 0.7)]);
    line.push([0.97, CUT - 0.03]);
    for (let i = 1; i <= 14; i++) line.push([Math.cos((i / 14) * (Math.PI / 2)), CUT - 0.03 - (0.97 + CUT) * Math.sin((i / 14) * (Math.PI / 2))]);
    const pink = mixed(own, [255, 120, 190], 0.25), long = (z: number): number => 1.16 * z;
    jelly.skin(line.length - 1, 80, (row, turn) => {
      const [out, up] = line[Math.round(row * (line.length - 1))]!;
      return [0.94 * out * Math.cos(TURN * turn), up, long(out * Math.sin(TURN * turn))];
    }, (row) => {
      const out = line[Math.round(row * (line.length - 1))]![0], isFace = row <= FACE / (line.length - 1);
      return isFace && out < 0.86 ? { dye: mixed(other?.dye ?? [255, 250, 250], other ? mixed(pink, [255, 236, 240], 0.6) : pink, smooth(0.74, 0.84, out)), milk: 0.72, matt: 0.55 } : { dye: pink, milk: 0.25 };
    }, { painted: (row) => [row, 0, 0] });
    for (let i = 0; i < 46; i++) {
      const out = 0.70 * Math.sqrt((i + 0.6) / 46), turn = i * 2.39996 + start + 0.3 * random();
      jelly.ball([0.94 * out * Math.cos(turn), CUT + 0.055 * hill(out / 0.88, 0.7), long(out * Math.sin(turn))], scaled(0.020, round), { rows: 5, round: 6, paint: () => ({ dye: [70, 60, 74], milk: 1 }) });
    }
    for (let i = 0; i < 9; i++) {
      const turn = (TURN * (i + 0.3 * random())) / 9 + start, x = 0.80 * Math.cos(turn), z = long(0.84 * Math.sin(turn));
      plant.leaf([x, -0.14, z], turn + 0.35, 0.52, i % 2 ? [0.85, 0.20, 0.38] : [0.50, 0.62, 0.16], 0.34, { rise: 0.35, bend: 0.25 });
    }
    return { jelly, plant };
  },
  /** Half a passion fruit: golden pulp in soft hills, wet, with a few dark seeds half sunk in it. */
  passionfruit: ({ other, random }) => {
    const CUT = 0.05, FACE = 24, start = TURN * random(), line: [number, number][] = [], gold: Point = other?.dye ?? [255, 200, 48], pale = mixed(gold, [255, 244, 190], 0.5);
    const seeds = Array.from({ length: 13 }, (_, i) => ((out, turn) => [out * Math.cos(turn), out * Math.sin(turn), turn + random()] as const)(0.60 * Math.sqrt((i + 0.4) / 13), i * 2.39996 + start));
    const hills = (x: number, z: number): number => Math.max(...seeds.map(([a, b]) => hill(Math.hypot(x - a, z - b), 0.13)));
    for (let i = 0; i <= FACE; i++) line.push([(0.84 * i) / FACE, CUT - 0.05 * Math.cos((i / FACE) * (Math.PI / 2))]);
    line.push([0.90, CUT + 0.05], [0.99, CUT]);
    for (let i = 1; i <= 14; i++) line.push([1.01 * Math.cos((i / 14) * (Math.PI / 2)), CUT - (1 + CUT) * Math.sin((i / 14) * (Math.PI / 2))]);
    const jelly = new Shape().skin(line.length - 1, 96, (row, turn) => {
      const [out, up] = line[Math.round(row * (line.length - 1))]!, x = out * Math.cos(TURN * turn), z = out * Math.sin(TURN * turn);
      return [x, up + (out < 0.80 && row < 0.65 ? 0.085 * hills(x, z) : 0), z];
    }, (x, y, z) => {
      const out = Math.hypot(x, z);
      if (y < CUT - 0.12 || out > 0.93) return {};
      return out > 0.80 ? { dye: [254, 242, 218], milk: 0.75, matt: 0.6 } : { dye: mixed(gold, pale, hills(x, z)), milk: 0.30 };
    });
    for (const [x, z, way] of seeds) {
      const cx = Math.cos(way), cz = Math.sin(way);
      jelly.ball([x, CUT + 0.028, z], (a, b, c) => [0.075 * a * cx - 0.045 * (1 - 0.3 * a) * c * cz, 0.035 * b, 0.075 * a * cz + 0.045 * (1 - 0.3 * a) * c * cx], { rows: 10, round: 14, paint: () => ({ dye: [84, 54, 44], milk: 0.9, matt: 0.4 }) });
    }
    return { jelly, plant: new Shape() };
  },

  /* The sweet shop */
  /** Boiled sugar with stripes that twist, in paper. */
  wrapped: ({ own, other, leaf = PAPER, milk = 0, random }) => {
    const plant = new Shape(), stripes = 5 + Math.floor(3 * random()), turn = -0.35 - 0.3 * random(), cx = Math.cos(turn), cz = Math.sin(turn), stripe = (other?.dye ?? CREAM) as Point;
    // Turned so that the paper goes from the lower left to the upper right.
    const jelly = new Shape().ball([0, -0.16, 0], (a, along, b) => {
      const x = 0.98 * along, y = 0.84 * a, z = 0.84 * b;
      return [cx * x - cz * z, y, cz * x + cx * z];
    }, { rows: 26, round: stripes * 10, twist: 0.42 });
    let i = 0;
    for (let row = 0; row <= 26; row++) for (let k = 0; k <= stripes * 10; k++) jelly.paint[i++] = Math.floor((k + 2) / 5) % 2 ? { dye: stripe, milk: 0.85 } : { dye: own, milk };
    const dark: Point = [leaf[0] * 0.80, leaf[1] * 0.80, leaf[2] * 0.80];
    for (const end of [-1, 1]) plant.sheet(10, 40, (t, v) => {
      // A fan with folds, tight where the paper is twisted.
      const spread = 0.10 + 0.62 * t ** 0.8, along = end * (0.90 + 0.62 * t * (1 - 0.12 * v * v)), fold = Math.sin(v * 15), across = v * spread, y = -0.18 + 0.14 * t * fold + 0.12 * t;
      const slope = Math.cos(v * 15) * 0.9;
      return { at: [cx * along - cz * across, y, cz * along + cx * across], look: [cz * slope * 0.8, 0.75, -cx * slope * 0.8], colour: Math.abs((v * 4.5 + 9) % 2 - 1) > 0.55 ? leaf : dark, vein: 1.8 };
    });
    return { jelly, plant };
  },
  /** A gum drop out of a mould. */
  drop: ({ sugar = 1, milk = 0 }) => ({
    jelly: new Shape().ball([0, -1, 0], (x, y, z) => {
      // As it comes out of a mould: folds all around, and a step below the top.
      const up = Math.max(0, y), angle = Math.atan2(z, x), folds = 1 + 0.085 * Math.cos(8 * angle) * smooth(0.95, 0.5, up), out = 1.10 * (up < 0.05 ? 1 : 1 - 0.30 * up ** 1.3) * folds;
      return [x * out, y > 0 ? 0.08 + 1.40 * up ** 0.75 - 0.20 * hill(angleFromTop(y), 0.42) : 0.08 + 0.08 * y, z * out];
    }, { rows: 36, round: 80, paint: () => ({ sugar, milk }) }),
    plant: new Shape(),
  }),
  /** A flat swirl on a stick. */
  lolly: ({ own, other, stalk = PAPER, milk = 0.35, random }) => {
    const arms = 3 + Math.floor(3 * random()), CELLS = 12, round = arms * 2 * CELLS / 2, second = (other?.dye ?? CREAM) as Point, turns = 0.75 + 0.5 * random();
    const jelly = new Shape().skin(44, round, (row, turn) => {
      // The mesh turns with the swirl, so that its lines are the edges of the colours.
      const top = row < 0.62, part = top ? row / 0.62 : (row - 0.62) / 0.38, out = top ? Math.sin((part * Math.PI) / 2) ** 0.8 : Math.cos((part * Math.PI) / 2), angle = TURN * (turn + turns * (top ? out : 1));
      const groove = top ? 0.045 * Math.cos(TURN * arms * turn * 1) * smooth(0.05, 0.3, out) : 0, high = 0.32 * Math.sqrt(Math.max(0, 1 - out * out)) ** 0.7;
      return [1.12 * out * Math.cos(angle), -0.55 + (top ? high + groove : -high), 1.12 * out * Math.sin(angle) - 0.18];
    });
    for (let i = 0; i < jelly.paint.length; i++) jelly.paint[i] = (Math.floor(((i % (round + 1)) / CELLS) * 2) % 2 ? { dye: second, milk: 0.9 } : { dye: own, milk });
    return { jelly, plant: new Shape().stalk([[0.30, -0.62, 0.70], [0.52, -0.66, 1.25], [0.74, -0.70, 1.82]], stalk, 0.075) };
  },
  /** A slice of orange made of sugar. */
  slice: ({ own, sugar = 0.8, random }) => {
    const turn = -0.25 - 0.3 * random(), cx = Math.cos(turn), cz = Math.sin(turn);
    return {
      jelly: new Shape().ball([0, -0.55, 0], (x, y, z) => {
        // A thick half circle with a straight side.
        const flat = Math.hypot(x, z) || 1e-6, angle = Math.atan2(z, x), out = 1.28 * Math.min(1, flat ** 0.7), px = out * Math.cos(angle), pz = (z > 0 ? 1 : 0.12) * out * Math.sin(angle) - 0.50, high = 0.46 * Math.sign(y) * Math.abs(y) ** 0.42;
        return [cx * px - cz * pz, high, cz * px + cx * pz];
      }, {
        rows: 40, round: 84, paint: (x, y, z) => {
          const flat = Math.hypot(x, z), out = Math.min(1, flat ** 0.7), angle = Math.atan2(z, x), part = (angle / Math.PI) * 5, wall = Math.abs(part - Math.round(part)) * (Math.PI / 5) * out;
          const isPith = y > 0 && z > 0 && ((out > 0.76 && out < 0.88) || (out <= 0.8 && wall < 0.05));
          return isPith ? { dye: CREAM, milk: 0.8, sugar: 0.5 * sugar } : { dye: own, sugar };
        },
      }),
      plant: new Shape(),
    };
  },
  /** A soft ring in two colours. */
  ring: ({ own, other, sugar = 0.9, milk = 0, random }) => {
    const turn = TURN * random(), second = other?.dye ?? CREAM;
    return {
      jelly: new Shape().skin(24, 60, (row, around) => {
        const a = TURN * row, b = TURN * around, out = 0.76 + 0.42 * Math.cos(a);
        return [out * Math.cos(b), -0.56 + 0.42 * Math.sin(a), out * Math.sin(b)];
      }, (x, y, z) => ({ dye: mixed(own, second, smooth(-0.12, 0.12, Math.cos(Math.atan2(z, x) - turn) + 0.4 * y)), sugar, milk }), { isRing: true }),
      plant: new Shape(),
    };
  },
  /** Baked, with icing and sprinkles on it. */
  doughnut: ({ own, milk = 0.75, random }) => {
    const jelly = new Shape().skin(60, 96, (row, around) => {
      const a = TURN * row, b = TURN * around, out = 0.76 + 0.44 * Math.cos(a);
      return [out * Math.cos(b), -0.56 + 0.43 * Math.sin(a), out * Math.sin(b)];
    }, (x, y, z) => {
      // Icing that has run down in tongues.
      const angle = Math.atan2(z, x), icing = smooth(-0.02, 0.02, y + 0.50 - 0.07 * Math.sin(5 * angle) - 0.04 * Math.sin(9 * angle + 1));
      return icing === 1 ? { dye: own, milk } : { dye: mixed([252, 214, 142], own, icing), milk: 0.9 };
    }, { isRing: true });
    const inks: Point[] = [[255, 255, 255], [255, 226, 70], [120, 226, 246], [255, 118, 160], [168, 240, 120]];
    for (let i = 0; i < 22; i++) {
      const b = i * 2.39996, a = 1.55 + 1.7 * (random() - 0.5), out = 0.76 + 0.45 * Math.cos(a), lean = TURN * random(), cx = Math.cos(lean), cz = Math.sin(lean);
      jelly.ball([out * Math.cos(b), -0.56 + 0.45 * Math.sin(a), out * Math.sin(b)], (x, y, z) => [0.11 * x * cx - 0.04 * z * cz, 0.04 * y, 0.11 * x * cz + 0.04 * z * cx], { rows: 6, round: 7, paint: () => ({ dye: inks[i % inks.length]!, milk: 1 }) });
    }
    return { jelly, plant: new Shape() };
  },
  /** A jelly bean. */
  bean: ({ milk = 0.88 }) => ({
    jelly: new Shape().roll([[-1.12, -0.42, 0.42], [-0.62, -0.42, -0.12], [0.12, -0.42, -0.26], [0.78, -0.42, -0.02], [1.14, -0.42, 0.50]], (t) => 0.60 * Math.max(0, 1 - Math.abs(2 * t - 1) ** 3.2) ** 0.5, { rows: 72, round: 44, paint: () => ({ milk }) }),
    plant: new Shape(),
  }),
  heart: ({ sugar = 0, milk = 0.2 }) => ({
    jelly: new Shape().ball([0, -0.42, 0.10], (x, y, z) => {
      const flat = Math.hypot(x, z), t = Math.atan2(x, -z), hx = Math.sin(t) ** 3, hz = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
      return [1.16 * hx * flat, 0.58 * y * (1 - 0.35 * hill(x, 0.22) * hill(z + 0.35, 0.45)), 1.14 * hz * flat - 0.05];
    }, { rows: 30, round: 72, paint: () => ({ sugar, milk }) }),
    plant: new Shape(),
  }),
  /** Layers of coconut, side by side. */
  cube: ({ own, other, sugar = 0.35, milk = 0.8, random }) => {
    const second = (other?.dye ?? CREAM) as Point, turn = 0.35 + 0.35 * random(), cx = Math.cos(turn), cz = Math.sin(turn);
    return {
      jelly: new Shape().ball([0, 0, 0], (x, y, z) => {
        const long = (Math.abs(x) ** 7 + Math.abs(y) ** 7 + Math.abs(z) ** 7) ** (1 / 7), px = (0.84 * x) / long, py = (0.80 * y) / long, pz = (0.84 * z) / long;
        return [cx * px - cz * pz, py - 0.18, cz * px + cx * pz];
      }, {
        rows: 48, round: 64, paint: (x, y, z) => {
          const long = (Math.abs(x) ** 7 + Math.abs(y) ** 7 + Math.abs(z) ** 7) ** (1 / 7);
          const part = smooth(0.46, 0.30, Math.abs(x / long));
          return { dye: part ? mixed(own, second, part) : own, milk: milk + (1 - milk) * part, sugar };
        },
      }),
      plant: new Shape(),
    };
  },
  /** A stick with a crook, striped. */
  cane: ({ own, other, milk = 0.35, random }) => {
    const second = (other?.dye ?? CREAM) as Point, ROUND = 24, turns = 3.4 + random();
    const jelly = new Shape().roll([[0.66, -0.68, 1.42], [0.34, -0.68, 0.60], [-0.02, -0.68, -0.30], [-0.34, -0.68, -1.02], [-0.92, -0.68, -1.10], [-1.06, -0.68, -0.56]], (t) => 0.32 * Math.min(1, Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** 14))), { rows: 70, round: ROUND, twist: turns });
    for (let i = 0; i < jelly.paint.length; i++) jelly.paint[i] = i % (ROUND + 1) >= ROUND / 2 ? { dye: second, milk: 1 } : { dye: own, milk };
    return { jelly, plant: new Shape() };
  },
};

/** Builds one. What the recipe says of sugar, light and cream goes for all points that say nothing of it themselves. */
export function build(recipe: FruitRecipe, own: Point, kinds: Kinds = {}): Built & { paintOf(point: number): Required<Paint> & { isOwn: boolean } } {
  let seed = (recipe.seed % 2147483646) + 1;
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  random();
  const { sugar = 0, glow = 0, milk = 0 } = recipe, make = kinds[recipe.kind] ?? KINDS[recipe.kind], built = make!({ ...recipe, own, random });
  return {
    ...built,
    paintOf(point) {
      const paint = built.jelly.paint[point]!;
      return { dye: paint.dye ?? own, isOwn: !paint.dye || paint.dye === own, sugar: paint.sugar ?? sugar, glow: paint.glow ?? (glow && 0.25 * glow), milk: paint.milk ?? milk, matt: paint.matt ?? 0 };
    },
  };
}
