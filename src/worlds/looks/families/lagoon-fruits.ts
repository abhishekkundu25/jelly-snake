// What one eats at the lagoon: cold, full of water, and most of it cut open.
import { CREAM, hill, LEAF, mixed, smooth, STALK, TURN, type Kinds } from "../../../picture/kinds";
import { Shape, type Paint, type Point } from "../../../picture/shape";
import { FRUITS as TEA, halved } from "./tea-fruits";

const RIND: Point = [120, 200, 104], DARK: Point = [44, 132, 70], PALE: Point = [240, 252, 214];

/** A slab that lies there with its cut upwards: how far it reaches in each direction, how thick it is and how each place looks. */
function slab(shape: Shape, middle: Point, reach: (angle: number) => number, high: number, paint: (x: number, z: number, isTop: boolean) => Paint, { rows = 40, round = 112, swells = 0 } = {}): Shape {
  const at = (x: number, z: number): { out: number; px: number; pz: number } => {
    const angle = Math.atan2(z, x), out = Math.min(1, Math.hypot(x, z) ** 0.72 * 1.01), far = reach(angle) * out;
    return { out, px: far * Math.cos(angle), pz: far * Math.sin(angle) };
  };
  return shape.ball(middle, (x, y, z) => {
    const { out, px, pz } = at(x, z);
    return [px, high * Math.sign(y) * Math.abs(y) ** 0.40 + (y > 0 ? swells * (1 - out * out) : 0), pz];
  }, { rows, round, paint: (x, y, z) => (({ px, pz }) => paint(px, pz, y > 0.02))(at(x, z)) });
}

const turned = (turn: number) => ([x, y, z]: Point): Point => [Math.cos(turn) * x - Math.sin(turn) * z, y, Math.sin(turn) * x + Math.cos(turn) * z];
/** Pits, lying in the flesh. */
function pits(shape: Shape, places: readonly (readonly [x: number, z: number, way: number])[], y: number, [long, wide]: readonly [number, number], dye: Point): Shape {
  for (const [x, z, way] of places) {
    const cx = Math.cos(way), cz = Math.sin(way);
    shape.ball([x, y, z], (a, b, c) => [long * a * cx - wide * (1 - 0.35 * a) * c * cz, 0.028 * b, long * a * cz + wide * (1 - 0.35 * a) * c * cx], { rows: 9, round: 12, paint: () => ({ dye, milk: 0.85, matt: 0.2 }) });
  }
  return shape;
}

export const FRUITS: Kinds = {
  /** A slice as children draw it: red down to the pale rim, and a green rind. */
  watermelon: ({ own, random }) => {
    const HALF = 0.88, R = 1.72, turn = -0.25 + 0.5 * random(), up: Point = [0, 0, -0.98];
    // From a place in the middle to the sides of the slice, whose corners are a little round.
    const reach = (angle: number): number => {
      const dx = Math.cos(angle), dz = Math.sin(angle), along = -up[2] * dz, arc = -along + Math.sqrt(Math.max(0, along * along - up[2] ** 2 + R * R));
      const side = [-1, 1].map((s) => ((nx, nz) => { const to = nx * dx + nz * dz, from = nz * -up[2]; return to > 1e-4 ? -from / to : 9; })(s * Math.cos(HALF), -Math.sin(HALF)));
      const all = [arc, ...side].map((v) => Math.max(0.05, v) ** -9);
      return all.reduce((a, b) => a + b, 0) ** (-1 / 9);
    };
    const jelly = slab(new Shape(), [0, -0.62, 0], reach, 0.32, (x, z) => {
      const far = Math.hypot(x, z - up[2]) / R, wave = 0.5 + 0.5 * Math.sin(26 * Math.atan2(x, z - up[2]));
      if (far > 0.93) return { dye: mixed(RIND, DARK, wave), milk: 0.35 };
      if (far > 0.80) return { dye: mixed(PALE, RIND, smooth(0.88, 0.93, far)), milk: 0.6 };
      // Sugar runs in it as fine paler threads.
      const thread = 0.5 + 0.5 * Math.sin(31 * x + 9 * Math.sin(5 * z)) * Math.sin(23 * z + 7 * Math.sin(6 * x));
      return { dye: mixed(mixed(own, [255, 176, 170], 0.28 * thread), PALE, smooth(0.70, 0.82, far)), milk: 0.22 };
    }, { swells: 0.03 });
    pits(jelly, [[-0.48, 0.10], [0, 0.22], [0.48, 0.10], [-0.25, -0.22], [0.25, -0.22]].map(([x, z]) => [x!, z!, Math.atan2(z! - up[2], x!)] as const), -0.275, [0.095, 0.050], [66, 44, 44]);
    for (let i = 0; i < jelly.position.length; i += 3) turned(turn)([jelly.position[i]!, jelly.position[i + 1]!, jelly.position[i + 2]!]).forEach((v, k) => (jelly.position[i + k] = v));
    return { jelly, plant: new Shape() };
  },
  /** A slice of melon like a small boat, on its thin netted rind. */
  melon: ({ own, random }) => {
    const turn = -0.45 + 0.3 * random(), ROUND = 44, spin = turned(turn);
    return {
      jelly: new Shape().skin(56, ROUND, (row, around) => {
        const along = Math.PI * (row - 0.5), thick = Math.max(0, Math.cos(along)) ** 0.62, x = 1.42 * Math.sin(along), bow = 0.62 * (1 - Math.cos(along));
        // Round below, where the rind is, and an edge above, where it was cut.
        const angle = TURN * around, wide = Math.cos(angle), high = Math.sin(angle), up_ = high > 0 ? 0.62 * high * (1 - 0.25 * Math.abs(wide)) : 0.34 * high;
        return spin([x, -0.62 + thick * up_, bow * -1 + 0.34 + thick * 0.60 * wide * (1 - 0.55 * Math.max(0, high))]);
      }, (row, _, around) => {
        const angle = TURN * around, high = Math.sin(angle), net = 0.5 + 0.5 * Math.sin(60 * row + 9 * Math.sin(5 * angle)) * Math.sin(15 * angle + 11 * row), front = Math.cos(angle);
        const rind = smooth(0.52, 0.74, front - 0.55 * high);
        const flesh = mixed(own, [255, 236, 190], 0.30 * (0.5 + 0.5 * Math.sin(34 * row + 4 * high)) + 0.35 * smooth(-0.35, -0.8, front));
        return { dye: mixed(mixed(flesh, PALE, smooth(0.30, 0.52, front - 0.55 * high)), mixed([188, 206, 132], CREAM, 0.7 * net), rind), milk: 0.24 + 0.4 * rind };
      }, { painted: (row, around) => [row, 0, around] }),
      plant: new Shape(),
    };
  },
  /** Half a coconut with its water still in it. */
  coconut: ({ own, random }) => {
    const HUSK: Point = [150, 100, 72], start = TURN * random();
    return {
      jelly: halved(new Shape(), {
        rim: 0.93, lean: 0.24, rows: 32,
        high: (out) => 0.02 - 0.13 * smooth(0.74, 0.62, out),
        face: (out, angle) => {
          const wavy = out + 0.008 * Math.sin(9 * angle + start);
          return wavy < 0.67 ? { dye: mixed(own, [250, 255, 255], 0.42 + 0.30 * smooth(0.45, 0.67, wavy)), milk: 0.10 } : { dye: mixed([255, 253, 246], HUSK, smooth(0.90, 0.925, wavy)), milk: 0.8, matt: 0.35 };
        },
        skin: (_down, angle) => ({ dye: mixed(HUSK, [196, 150, 108], 0.5 + 0.5 * Math.sin(37 * angle)), milk: 0.75, matt: 0.7 }),
      }),
      plant: new Shape(),
    };
  },
  /** Half a guava: rosy flesh in a thin green skin, with a ring of fine seeds. */
  guava: ({ own, random, leaf = LEAF, stalk = STALK }) => {
    const start = TURN * random(), jelly = halved(new Shape(), {
      rim: 0.945, rows: 30, high: (out) => 0.05 * (1 - out * out),
      face: (out, angle) => ({ dye: mixed(mixed(own, [255, 214, 206], 0.35 * hill(out - 0.62, 0.10) + 0.25 * hill(out, 0.22)), PALE, 0.8 * smooth(0.84, 0.93, out + 0.01 * Math.sin(7 * angle))), milk: 0.30, matt: 0.15 }),
      skin: () => ({ dye: [168, 214, 92], milk: 0.3 }),
    });
    const LEAN = 0.30;
    for (let i = 0; i < 17; i++) {
      const angle = (TURN * (i + 0.5 * random())) / 17 + start, out = 0.40 + 0.17 * random(), x = out * Math.cos(angle), z = out * Math.sin(angle), y = 0.205 + 0.05 * (1 - out * out);
      jelly.ball([x, y * Math.cos(LEAN) - z * Math.sin(LEAN), y * Math.sin(LEAN) + z * Math.cos(LEAN)], (a, b, c) => [0.042 * a, 0.022 * b, 0.034 * c], { rows: 7, round: 10, paint: () => ({ dye: [255, 226, 178], milk: 0.9, matt: 0.6 }) });
    }
    return { jelly, plant: new Shape().stalk([[0, 0.24, -0.88], [0.04, 0.38, -1.04], [0.14, 0.46, -1.20]], stalk, 0.06).leaf([0.05, 0.34, -1.0], -0.25, 1.0, leaf, 0.36).leaf([0.05, 0.34, -1.0], 3.5, 0.75, leaf, 0.36) };
  },
  /** The cheek of a mango, cut into cubes and turned inside out. */
  mangocut: ({ own, other, random }) => {
    const turn = 0.35 + 0.3 * random(), skin: Point = other?.dye ?? [255, 120, 70], spin = turned(turn), CUBE = 0.40;
    const cube = (v: number): number => Math.abs((((v / CUBE) % 1) + 1) % 1 - 0.5) * 2;
    return {
      jelly: new Shape().ball([0, -0.42, 0], (x, y, z) => {
        const px = 1.28 * x, pz = 0.92 * z, gap = Math.max(smooth(0.62, 0.98, cube(px)), smooth(0.62, 0.98, cube(pz))), rim = smooth(0.98, 0.80, Math.hypot(x, z));
        const spread = 1 + 0.10 * Math.max(0, y);
        return spin([px * spread, y > 0 ? 0.62 * y ** 0.72 - 0.26 * gap * rim : 0.50 * y, pz * spread]);
      }, {
        rows: 72, round: 132, paint: (x, y, z) => {
          if (y < 0.06) return { dye: skin, milk: 0.15 };
          const gap = Math.max(smooth(0.55, 0.95, cube(1.28 * x)), smooth(0.55, 0.95, cube(0.92 * z)));
          return { dye: mixed(mixed(own, [255, 232, 130], 0.30 * (1 - gap)), skin, 0.45 * gap + 0.4 * smooth(0.30, 0.06, y)), milk: 0.20 };
        },
      }),
      plant: new Shape(),
    };
  },
  /** A ring of pineapple. */
  pineapplering: ({ own, random }) => {
    const start = TURN * random(), PARTS = 13;
    return {
      jelly: new Shape().skin(36, 156, (row, around) => {
        const a = TURN * row, b = TURN * around, notch = 0.5 + 0.5 * Math.cos(PARTS * b + start), co = Math.cos(a), si = Math.sin(a), soft = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.5;
        const out = 0.80 + 0.40 * soft(co) + (co > 0 ? 0.075 * notch ** 0.6 * co : 0), fibre = 0.012 * Math.sin(78 * b) * Math.max(0, si);
        return [out * Math.cos(b), -0.66 + 0.30 * soft(si) + fibre, out * Math.sin(b)];
      }, (x, y, z) => {
        const out = Math.hypot(x, z), angle = Math.atan2(z, x), fibre = 0.5 + 0.5 * Math.sin(78 * angle + 3 * Math.sin(9 * out));
        return { dye: mixed(mixed(own, [255, 252, 190], 0.42 * fibre), [255, 176, 40], 0.45 * smooth(1.04, 1.24, out) + 0.25 * smooth(0.52, 0.42, out)), milk: 0.24, matt: y > -0.40 ? 0.25 : 0 };
      }, { isRing: true }),
      plant: new Shape(),
    };
  },
  muscat: TEA.muscat!,
};
