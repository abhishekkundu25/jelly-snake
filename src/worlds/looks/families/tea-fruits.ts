// What one is served in the tea house: ripe, wet and soft, most of it opened so that one sees what one bites into.
import { angleFromTop, CREAM, hill, LEAF, mixed, scaled, smooth, STALK, TURN, type Kinds } from "../../../picture/kinds";
import { Shape, type Paint, type Point } from "../../../picture/shape";

/** Leans towards whoever looks, so that one sees the cut and the skin beside it. */
export const leaning = (angle: number, down = 0) => ([x, y, z]: Point): Point => {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return [x, y * cos - z * sin - down, y * sin + z * cos];
};

export const deeper = (dye: Point, part: number): Point => dye.map((v) => 255 * (v / 255) ** (1 + part)) as unknown as Point;

export interface Cut {
  /** How far it reaches in each direction, 1 for a ball. */
  readonly reach?: (angle: number) => number;
  /** Where a row of points lies on the cut, so that what is drawn there has smooth edges. */
  readonly out?: (part: number, angle: number) => number;
  /** How high the cut lies at a part of the way out, and how it looks there. */
  readonly high?: (out: number, angle: number) => number;
  readonly face: (out: number, angle: number) => Paint;
  readonly skin: (down: number, angle: number) => Paint;
  /** Where the skin begins, as a part of the way out. */
  readonly rim?: number;
  readonly deep?: number;
  readonly lean?: number;
  readonly rows?: number;
  readonly round?: number;
}
/** Half a fruit, its cut upwards. */
export function halved(shape: Shape, { reach = () => 1, out: place = (part) => part, high = () => 0, face, skin, rim = 0.95, deep = 1.02, lean = 0.30, rows = 26, round = 84 }: Cut): Shape {
  const UNDER = 14, all = rows + UNDER, tilt = leaning(lean, 0.02), CUT = 0.20, put = (row: number, turn: number): Point => {
    const i = Math.round(row * all), angle = TURN * turn, wide = reach(angle);
    if (i <= rows) {
      const out = place(i / rows, angle), round = smooth(rim, 1, out);
      return tilt([out * wide * Math.cos(angle), CUT + high(Math.min(out, rim), angle) * (1 - round) - 0.06 * round, out * wide * Math.sin(angle)]);
    }
    const down = ((i - rows) / UNDER) * (Math.PI / 2);
    return tilt([wide * Math.cos(down) * Math.cos(angle), CUT - 0.06 - (deep + CUT - 0.06) * Math.sin(down), wide * Math.cos(down) * Math.sin(angle)]);
  };
  return shape.skin(all, round, put, (row, turn) => {
    const i = Math.round(row * all), angle = TURN * turn, out = i > rows ? 2 : place(i / rows, angle);
    return out < rim ? face(out, angle) : skin(Math.max(0, i - rows) / UNDER, angle);
  }, { painted: (row, turn) => [row, turn, 0] });
}

/** Where a stone has been. */
const RED: Point = [250, 104, 92];

/** Parts of a citrus fruit: how far it is to the next wall between two of them, 0 to 1. */
const part = (angle: number, parts: number): number => Math.abs((((angle / TURN) * parts) % 1 + 1) % 1 - 0.5) * 2;

export const FRUITS: Kinds = {
  /** With a cleft and a small tip, and a cheek that the sun has seen. */
  peach: ({ own, other, leaf = LEAF, stalk = STALK }) => {
    const pale = other?.dye ?? own, at = (x: number, y: number, z: number): Point => {
      const cleft = 0.17 * hill(x - 0.12 * z, 0.16) * smooth(-0.75, 0.2, z + 0.4 * y), out = 1 - cleft - 0.20 * hill(angleFromTop(0.35 * y - 0.93 * z), 0.32), tip = 0.17 * hill(Math.acos(Math.min(1, Math.max(-1, 0.25 * y + 0.968 * z))), 0.24);
      return [1.03 * x * out, 0.92 * y * out - 0.08, z * out * 0.97 + tip];
    };
    const jelly = new Shape().ball([0, 0, 0], at, { rows: 40, round: 60, paint: (x, y, z) => ({ dye: mixed(pale, own, smooth(-0.45, 0.75, 0.72 * x + 0.25 * y - 0.35 * z)), milk: 0.26 }) });
    return { jelly, plant: new Shape().stalk([[0, 0.30, -0.80], [0.02, 0.45, -0.98], [0.08, 0.52, -1.18]], stalk, 0.06).leaf([0.02, 0.42, -0.95], -0.35, 1.05, leaf, 0.27).leaf([0.02, 0.40, -0.95], 3.55, 0.85, leaf, 0.27) };
  },
  /** Broad and soft, with its green star on top. */
  persimmon: ({ own, other, leaf = LEAF, stalk = STALK }) => {
    const at = (x: number, y: number, z: number): Point => {
      const angle = Math.atan2(z, x), square = 1 + 0.045 * Math.cos(4 * angle), out = 1 - 0.16 * hill(angleFromTop(y), 0.34), flat = Math.hypot(x, z) ** 0.86 / (Math.hypot(x, z) || 1);
      return [1.12 * x * flat * square, 0.82 * y * out - 0.18, 1.08 * z * flat * square];
    };
    const plant = new Shape(), jelly = new Shape().ball([0, 0, 0], at, { rows: 32, round: 56, paint: (x, y, z) => ({ dye: mixed(own, other?.dye ?? own, smooth(0.1, 1, 0.5 * z - 0.6 * y + 0.4 * x)), milk: 0.12 }) });
    for (let i = 0; i < 4; i++) plant.leaf([0, 0.52, 0], (TURN * (i + 0.5)) / 4 + 0.15, 0.80, leaf, 0.50, { rise: 0.42, bend: 0.62 });
    return { jelly, plant: plant.stalk([[0, 0.50, 0], [0.02, 0.68, -0.02], [0.10, 0.82, -0.06]], stalk, 0.07) };
  },
  /** Half out of its red shell, clear and white as a pearl. */
  lychee: ({ own, other, leaf = LEAF, stalk = STALK }) => {
    const flesh: Point = [253, 243, 240], inside = other?.dye ?? own, edge = (angle: number): number => 0.20 + 0.10 * Math.sin(3 * angle + 0.6) + 0.05 * Math.sin(7 * angle + 1);
    const ROWS = 36, SHELL = 18, tilt = leaning(0.58, 0.04), jelly = new Shape().skin(ROWS + SHELL, 84, (row, turn) => {
      const i = Math.round(row * (ROWS + SHELL)), angle = TURN * turn, rim = edge(angle);
      // From the top of the pearl down behind the edge of the shell.
      const down = i <= ROWS ? (i / ROWS) * Math.acos(rim - 0.16) : Math.acos(rim) + ((i - ROWS - 1) / (SHELL - 1)) * (Math.PI - Math.acos(rim)), out = i <= ROWS ? 0.93 : 1.05 * (1 + 0.02 * Math.sin(11 * angle + 5 * down) * Math.sin(9 * down) * Math.sin(down));
      return tilt([out * Math.sin(down) * Math.cos(angle), 0.98 * out * Math.cos(down), out * Math.sin(down) * Math.sin(angle)]);
    }, (row) => ((i) => (i <= ROWS ? { dye: mixed(flesh, inside, 0.55 * smooth(0.55, 1, i / ROWS)), milk: 0.34 } : i === ROWS + 1 ? { dye: mixed(own, CREAM, 0.7), milk: 0.8 } : { dye: deeper(own, 0.5), milk: 0.30 }))(Math.round(row * (ROWS + SHELL))), { painted: (row) => [row, 0, 0] });
    return { jelly, plant: new Shape().stalk([[0, 0.40, -0.92], [-0.04, 0.55, -1.08], [-0.14, 0.62, -1.26]], stalk, 0.06).leaf([-0.03, 0.50, -1.04], -2.75, 0.95, leaf, 0.30).leaf([-0.03, 0.50, -1.04], -0.2, 0.75, leaf, 0.30) };
  },
  /** Half a yuzu, each of its parts full of juice. */
  yuzu: ({ own, other, leaf = LEAF, random }) => {
    const PARTS = 9 + Math.floor(2 * random()), pith: Point = [255, 252, 226], flesh = other?.dye ?? own, jelly = halved(new Shape(), {
      round: PARTS * 14, rows: 30, rim: 0.94, reach: (angle) => 1 + 0.012 * Math.sin(5 * angle),
      high: (out, angle) => 0.075 * Math.sqrt(1 - part(angle, PARTS) ** 6) * smooth(0.12, 0.35, out) * smooth(0.84, 0.72, out) + 0.012 * Math.sin(angle * PARTS * 5) * smooth(0.4, 0.7, out) * smooth(0.84, 0.8, out),
      face: (out, angle) => (out > 0.83 || out < 0.10 || part(angle, PARTS) > 0.87 ? { dye: pith, milk: 0.75, matt: 0.5 } : { dye: mixed(flesh, pith, 0.22 * part(angle * 5, PARTS) + 0.25 * hill(out - 0.1, 0.2)), milk: 0.30, matt: 0.25 }),
      skin: () => ({ dye: own, milk: 0.15 }),
    });
    return { jelly, plant: new Shape().leaf([-0.62, -0.35, -0.80], -2.45, 0.95, leaf, 0.32).leaf([-0.40, -0.40, -0.90], -1.6, 0.8, leaf, 0.32) };
  },
  /** Half a plum: golden, a little red where the stone was, with its juice standing there. */
  plumhalf: ({ own, other, leaf = LEAF, stalk = STALK }) => {
    const gold = other?.dye ?? own, jelly = halved(new Shape(), {
      reach: (angle) => 1.02 - 0.10 * hill(Math.sin((angle + Math.PI / 2) / 2), 0.14), rim: 0.955,
      high: (out, angle) => 0.05 * (1 - out * out) - 0.24 * smooth(0.40, 0.18, out * (1 + 0.18 * Math.cos(2 * angle))),
      face: (out, angle) => {
        const from = out * (1 + 0.18 * Math.cos(2 * angle)), ray = 0.05 * Math.sin(17 * angle) + 0.03 * Math.sin(29 * angle);
        return { dye: mixed(mixed(gold, RED, 0.62 * smooth(0.66 + ray, 0.20, from)), own, 0.55 * smooth(0.80, 0.955, out)), milk: 0.26 * smooth(0.25, 0.5, from), matt: 0.08 };
      },
      skin: () => ({ dye: own }),
    });
    return { jelly, plant: new Shape().stalk([[0, 0.10, -0.92], [0.04, 0.26, -1.08], [0.14, 0.36, -1.24]], stalk, 0.06).leaf([0.05, 0.22, -1.04], -0.25, 1.0, leaf, 0.32) };
  },
  /** A mandarin that somebody has just peeled: its parts lie there in the open peel. */
  mikan: ({ own, random }) => {
    const PARTS = 9 + Math.floor(2 * random()), pale: Point = [255, 236, 200], star = (angle: number): number => 0.5 + 0.5 * Math.cos(6 * angle + 0.9), wide = (angle: number): number => 0.90 + 0.46 * star(angle) ** 0.7;
    const jelly = new Shape().ball([0, -0.92, 0], (x, y, z) => {
      const angle = Math.atan2(z, x), out = Math.hypot(x, z), far = wide(angle) * out;
      return [far * Math.cos(angle), 0.06 * y + 0.42 * smooth(0.55, 1, out) * star(angle), far * Math.sin(angle)];
    }, { rows: 28, round: 96, paint: (x, y, z) => ({ dye: y > 0 && Math.hypot(x, z) < 0.90 ? pale : own, milk: y > 0 && Math.hypot(x, z) < 0.90 ? 0.85 : 0.35, matt: 0.4 }) });
    return {
      jelly: jelly.ball([0, -0.10, 0], (x, y, z) => {
        const groove = part(Math.atan2(z, x), PARTS), out = 0.90 * (1 - 0.20 * groove ** 5 * Math.min(1, 1.6 * Math.hypot(x, z)) - 0.24 * hill(angleFromTop(y), 0.26));
        return [x * out, 0.86 * y * out, z * out];
      }, { rows: 30, round: PARTS * 10, paint: (x, y, z) => ((groove) => ({ dye: mixed(own, CREAM, 0.55 * smooth(0.80, 1, groove) + 0.7 * hill(angleFromTop(y), 0.16)), milk: 0.12 + 0.45 * smooth(0.82, 1, groove) }))(part(Math.atan2(z, x), PARTS)) }),
      plant: new Shape(),
    };
  },
  /** Three soft balls on a stick, glazed. */
  dango: ({ own, other, random }) => {
    const turn = -0.62 - 0.25 * random(), cx = Math.cos(turn), cz = Math.sin(turn), jelly = new Shape(), dyes: Paint[] = [{ dye: own, milk: 0.45 }, { dye: [255, 246, 226], milk: 0.70 }, { dye: other?.dye ?? own, milk: 0.55 }];
    dyes.forEach((paint, i) => jelly.ball([0.92 * (i - 1) * cx, -0.38, 0.92 * (i - 1) * cz], (x, y, z) => ((flat) => [(cx * x * flat - cz * z) * 0.58, 0.57 * y, (cz * x * flat + cx * z) * 0.58])(0.90), { rows: 20, round: 34, paint: () => paint }));
    return { jelly, plant: new Shape().stalk([[1.30 * cx, -0.38, 1.30 * cz], [1.60 * cx, -0.38, 1.60 * cz], [2.0 * cx, -0.38, 2.0 * cz]], [0.62, 0.40, 0.18], 0.06).stalk([[-1.36 * cx, -0.38, -1.36 * cz], [-1.45 * cx, -0.38, -1.45 * cz], [-1.55 * cx, -0.38, -1.55 * cz]], [0.62, 0.40, 0.18], 0.05) };
  },
  /** Soft rice cake cut open: a strawberry in sweet cream. */
  daifuku: ({ own, other }) => {
    // Cut through from tip to crown, white at the heart and red at the skin.
    const cream: Point = [255, 240, 214], dough = other?.dye ?? CREAM, HEART = 0.60, heart = (angle: number): number => 0.60 * (0.94 + 0.16 * Math.max(0, Math.sin(angle)) ** 3 - 0.16 * Math.max(0, -Math.sin(angle)) ** 6);
    return {
      jelly: halved(new Shape(), {
        rim: 0.88, rows: 35, lean: 0.42, reach: (angle) => 1.08 + 0.02 * Math.cos(3 * angle), deep: 0.92,
        out: (part, angle) => (part < HEART ? (heart(angle) * part) / HEART : heart(angle) + ((1 - heart(angle)) * (part - HEART)) / (1 - HEART)),
        high: (out, angle) => 0.08 * Math.sqrt(Math.max(0, 1 - (out / heart(angle)) ** 2)),
        face: (out, angle) => {
          const from = out / heart(angle), side = from * Math.cos(angle), along = from * Math.sin(angle);
          if (from > 1.001) return { dye: cream, milk: 0.92, matt: 0.6 };
          const core = hill(side, 0.20) * smooth(0.75, 0.2, Math.abs(along)), veins = 0.35 * smooth(0.5, 1, Math.sin(9 * angle)) * smooth(0.2, 0.45, from) * smooth(0.92, 0.7, from);
          return { dye: mixed(own, [255, 226, 216], Math.min(0.85, core + veins)), milk: 0.18 + 0.35 * core, matt: 0.05 };
        },
        skin: () => ({ dye: dough, milk: 0.82 }),
      }),
      plant: new Shape(),
    };
  },
  /** Its point is towards the eye. Each seed lies in a small hollow of its own. */
  strawberry: ({ own, leaf = LEAF, stalk = STALK }) => {
    const seeds = Array.from({ length: 44 }, (_, i): Point => {
      const z = -0.66 + (1.50 * (i + 0.5)) / 44, out = Math.sqrt(1 - z * z), turn = i * 2.39996;
      return [out * Math.cos(turn), out * Math.sin(turn), z];
    }).filter(([, y]) => y > -0.35);
    const at = (x: number, y: number, z: number): Point => {
      const down = 0.5 + 0.5 * z, slim = 1.04 - 0.50 * smooth(0.35, 1.05, down) - 0.16 * (1 - down) ** 3, near = Math.min(...seeds.map(([a, b, c]) => Math.hypot(x - a, y - b, z - c))), out = 1 - 0.045 * hill(near, 0.085);
      return [0.98 * x * slim * out, 0.82 * y * slim * out - 0.18, 1.12 * z * out - 0.02];
    };
    const jelly = new Shape().ball([0, 0, 0], at, { rows: 64, round: 84, paint: (x, _y, z) => ({ dye: mixed(own, [255, 226, 200], 0.55 * smooth(-0.62, -0.98, z) + 0.10 * smooth(0.2, 0.9, x)) }) }), plant = new Shape();
    for (const [x, y, z] of seeds) jelly.ball(at(x, y, z), (a, b, c) => [0.026 * a * (1 - 0.4 * c), 0.018 * b, 0.044 * c], { rows: 7, round: 8, paint: () => ({ dye: [252, 214, 118], milk: 0.75 }) });
    for (let i = 0; i < 7; i++) plant.leaf([0, 0.10, -0.86], (TURN * (i + 0.3)) / 7, i % 2 ? 0.70 : 0.58, leaf, 0.30, { rise: 0.35, bend: 0.75 });
    return { jelly, plant: plant.stalk([[0, 0.10, -0.86], [0.03, 0.30, -1.05], [0.14, 0.42, -1.25]], stalk, 0.06) };
  },
  /** A heavy drop of honey, with a little air in it. */
  honey: ({ own, other }) => {
    const turn = -0.75, cx = Math.cos(turn), cz = Math.sin(turn), at = (a: number, along: number, b: number): Point => {
      const t = 0.5 + 0.5 * along, wide = 1 - 0.62 * smooth(0.45, 1, t) - 0.14 * smooth(0.8, 1, t), x = 1.18 * along + 0.16 * Math.max(0, along) ** 3 - 0.10;
      return [cx * x - cz * b * 0.94 * wide, 0.86 * a * wide - 0.14 - 0.10 * Math.max(0, along) ** 2, cz * x + cx * b * 0.94 * wide];
    };
    return { jelly: new Shape().ball([0, 0, 0], at, { rows: 40, round: 44, paint: (_a, along) => ({ dye: mixed(own, other?.dye ?? own, smooth(-0.2, 0.9, along)) }) }), plant: new Shape() };
  },
  /** A dome of clear jelly with a cherry blossom on it. */
  blossom: ({ own, leaf = [1.05, 0.62, 0.70] }) => {
    const plant = new Shape();
    for (let i = 0; i < 5; i++) {
      const turn = (TURN * (i + 0.25)) / 5, cx = Math.cos(turn), cz = Math.sin(turn);
      plant.sheet(10, 8, (t, v) => {
        // Round, with a small notch at its end.
        const half = 0.29 * Math.sqrt(Math.sin(Math.PI * (0.03 + 0.94 * t ** 1.25))), along = 0.06 + 0.58 * t - 0.09 * hill(v, 0.4) * smooth(0.75, 1, t), across = v * half, y = 0.58 - 0.42 * along * along + 0.10 * v * v * t + 0.05 * t;
        return { at: [cx * along - cz * across, y, cz * along + cx * across], look: [0.35 * cx * (t - 0.5), 1, 0.35 * cz * (t - 0.5)], colour: mixed([1.05, 0.30, 0.42], leaf, smooth(0.05, 0.55, t)), vein: 1.5 + v / 2 };
      });
    }
    return {
      jelly: new Shape().ball([0, -1, 0], (x, y, z) => {
        const up = Math.max(0, y), out = 1.12 * (1 - 0.16 * up ** 2) * Math.min(1, 1.02 + 0.2 * Math.min(0, y));
        return [x * out, y > 0 ? 0.10 + 1.42 * up ** 0.72 : 0.10 + 0.10 * y, z * out];
      }, { rows: 34, round: 56, paint: (_x, y) => ({ dye: mixed(own, [255, 255, 255], 0.38 * smooth(0.9, 0.1, y) + 0.24), milk: 0.24 }) }).ball([0, 0.62, 0], scaled(0.10, (x, y, z) => [x, 0.6 * y, z]), { rows: 8, round: 12, paint: () => ({ dye: [255, 214, 92], milk: 0.9 }) }),
      plant,
    };
  },
  /** Few and large ones, so clear that one sees the light in each. */
  muscat: ({ own, other, leaf = LEAF, stalk = STALK }) => {
    const jelly = new Shape(), pale = other?.dye ?? mixed(own, [255, 255, 230], 0.4);
    for (const [x, y, z, size] of [[-0.60, -0.46, -0.36, 0.53], [0.56, -0.46, -0.42, 0.53], [-0.32, -0.46, 0.50, 0.53], [0.58, -0.46, 0.44, 0.52], [0.02, -0.40, -0.70, 0.50], [0.08, 0.22, -0.10, 0.55]] as const)
      jelly.ball([x, y, z], (a, b, c) => [size * a, size * b, 1.10 * size * c], { rows: 20, round: 30, paint: (_a, b, c) => ({ dye: mixed(own, pale, smooth(0.0, 0.9, 0.6 * b - 0.7 * c)) }) });
    return { jelly, plant: new Shape().stalk([[0.06, 0.25, -0.62], [0.04, 0.42, -0.95], [0.16, 0.50, -1.25]], stalk, 0.065).leaf([0.04, 0.36, -0.88], 3.35, 1.15, leaf, 0.46).leaf([0.05, 0.36, -0.90], -0.35, 0.7, leaf, 0.46) };
  },
};
