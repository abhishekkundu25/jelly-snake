// What one eats beside the lava: warm out of the oven, glazed, dipped, and ripe to the last.
import { boxy, cherries, deeper, grapes, half as cutHalf, mixed, paler, raspberry, spun, strawberry, WHITE, WOOD } from "../../../picture/fresh";
import { angleFromTop, LEAF, smooth, STALK, TURN, type Asked, type Built, type Kinds } from "../../../picture/kinds";
import { Shape, type Paint, type Point } from "../../../picture/shape";

const CARAMEL: Point = [255, 168, 58], CHOCOLATE: Point = [122, 62, 38], HONEY: Point = [255, 200, 64];

/**
 * Something thick that was poured over a skin and has run down: `at` gives the skin for a place of a ball of radius 1, and `edge` how far from
 * the top it came. The rings of the mesh follow its edge, which is round and a little thicker, and then goes under the skin.
 */
function poured(jelly: Shape, middle: Point, at: (x: number, y: number, z: number) => Point, edge: (turn: number) => number, thick: number, paint: Paint): void {
  const TOP = 34, ALL = 46;
  jelly.skin(ALL, 80, (row, round) => {
    const i = Math.round(row * ALL), a = TURN * round, t = i <= TOP ? 1 - (1 - i / TOP) ** 1.5 : 1 - (i - TOP) / (ALL - TOP), away = t * edge(Math.atan2(Math.sin(a), Math.cos(a))), s = Math.sin(away), p = at(s * Math.cos(a), Math.cos(away), s * Math.sin(a));
    const out = i <= TOP ? 1 + thick * Math.sqrt(1 - t ** 14) * (1 + 0.5 * Math.exp(-(((t - 0.93) / 0.07) ** 2))) : 1 - 0.08 * smooth(1, 0.8, t);
    return [middle[0] + p[0] * out, middle[1] + p[1] * out, middle[2] + p[2] * out];
  }, () => paint);
}

/** A crisp apple in caramel, on a stick. */
const toffee = ({ random }: Asked): Built => {
  const at = (x: number, y: number, z: number): Point => {
    const out = 1.04 - 0.26 * Math.exp(-((angleFromTop(y) / 0.40) ** 2)), slim = 1 - 0.10 * (1 - y) / 2;
    return [x * out * slim, y * out - 0.02, z * out * slim];
  };
  const a = TURN * random(), jelly = new Shape().ball([0, 0, 0], at, { rows: 32, round: 48 });
  poured(jelly, [0, 0, 0], at, (turn) => 1.22 + 0.13 * Math.sin(3 * turn + a) + 0.13 * Math.sin(5 * turn + 2 * a) + 0.07 * Math.sin(9 * turn), 0.055, { dye: CARAMEL, milk: 0.30 });
  return { jelly, plant: new Shape().stalk([[0, 0.60, 0], [0.16, 1.05, -0.36], [0.42, 1.45, -0.98]], WOOD, 0.095) };
};

/** A strawberry dipped in chocolate, with a thin thread of caramel over it. */
const dipped = (asked: Asked): Built => {
  const { jelly, plant } = strawberry(asked), at = (x: number, y: number, z: number): Point => {
    const down = 0.5 + 0.5 * z, slim = 1.06 - 0.56 * smooth(0.30, 1.1, down) - 0.20 * (1 - down) ** 3;
    return [1.0 * x * slim, 0.82 * y * slim - 0.18, 1.14 * z - 0.02];
  }, wave = TURN * asked.random(), line = (x: number): number => -0.20 + 0.07 * Math.sin(4 * x + wave) + 0.04 * Math.sin(7 * x);
  // The pole of this one is the tip, so its edge follows the rings.
  jelly.skin(46, 64, (row, round) => {
    const a = Math.PI * row, b = TURN * round, x = Math.sin(a) * Math.cos(b), y = Math.sin(a) * Math.sin(b), z = Math.cos(a), edge = line(x), out = 1 + 0.035 * smooth(edge - 0.03, edge + 0.04, z) + 0.025 * Math.exp(-(((z - edge - 0.07) / 0.06) ** 2)) - 0.10 * smooth(edge, edge - 0.10, z), p = at(x * out, y * out, z);
    return [p[0], p[1], z > edge ? p[2] + 0.03 * z : p[2]];
  }, () => ({ dye: CHOCOLATE, milk: 0.62, sugar: 0 }));
  const thread: Point[] = [];
  for (let i = 0; i <= 8; i++) {
    const z = 0.02 + 0.092 * i, wide = Math.sqrt(1 - z * z), x = (i % 2 ? 0.72 : -0.72) * wide, p = at(1.05 * x, 1.05 * Math.sqrt(Math.max(0, 1 - z * z - x * x)), z);
    thread.push([p[0], p[1] + 0.01, p[2]]);
  }
  // Over the round of it and not through it.
  const over: Point[] = thread.flatMap((p, i) => (i === thread.length - 1 ? [p] : [p, ((q) => ((z) => ((r) => [0, r[1] + 0.03, r[2]] as const)(at(0, 1.05 * Math.sqrt(1 - z * z), z)))((q[2] + p[2] + 0.04) / 2 / 1.14))(thread[i + 1]!)]));
  jelly.roll(over, (t) => 0.042 * Math.min(1, 12 * t, 12 * (1 - t)), { rows: 110, round: 8, paint: () => ({ dye: HONEY, milk: 0.75, sugar: 0 }) });
  return { jelly, plant };
};

/** A small chocolate cake, still warm, with its heart running out. */
const fondant = ({ own, random }: Asked): Built => {
  // From the middle of its top down its side, by how far one has gone.
  const place = (s: number): [number, number, number, number] => {
    if (s < 0.78) return [s, 0.06 + 0.05 * Math.sin(3 * s), 0, 1];
    const a = Math.min(Math.PI / 2 - 0.10, (s - 0.78) / 0.20), down = Math.max(0, s - 0.78 - 0.20 * (Math.PI / 2 - 0.10));
    return [0.78 + 0.20 * Math.sin(a) + 0.10 * down, 0.095 - 0.20 * (1 - Math.cos(a)) - down, Math.sin(a), Math.cos(a)];
  };
  const a = TURN * random(), END = 1.86, crumb = (x: number, z: number): number => 0.012 * Math.sin(9 * x + 4 * z) * Math.sin(8 * z - 5 * x + 2);
  const jelly = new Shape().skin(36, 72, (row, round) => {
    const b = TURN * round, t = row < 0.92 ? row / 0.92 : 1, [out, up] = place(t * END), far = row < 0.92 ? out : out * (1 - (row - 0.92) / 0.08), fold = t > 0.55 ? 0.018 * Math.cos(14 * b) : 0;
    return [(far + (row > 0 && row < 1 ? fold : 0)) * Math.cos(b), Math.max(-1, up + crumb(far * Math.cos(b), far * Math.sin(b))), (far + (row > 0 && row < 1 ? fold : 0)) * Math.sin(b)];
  }, () => ({ dye: CHOCOLATE, milk: 0.72, matt: 0.85 }));
  const runs = (b: number): number => 0.92 + 0.07 * Math.sin(3 * b + a) + 0.08 * Math.sin(5 * b + 2 * a) + 0.10 * Math.max(0, Math.sin(9 * b + 3 * a)) ** 2;
  jelly.skin(38, 96, (row, round) => {
    const b = TURN * round, isTop = row < 0.7, t = isTop ? row / 0.7 : 1 - (row - 0.7) / 0.3, s = t * runs(b), [out, up, nx, ny] = place(s), lift = isTop ? 0.09 * (1 - t ** 5) ** 0.5 + 0.03 * Math.exp(-(((t - 0.90) / 0.09) ** 2)) + 0.01 : -0.06 * smooth(1, 0.8, t);
    return [(out + lift * nx) * Math.cos(b), up + lift * ny, (out + lift * nx) * Math.sin(b)];
  }, () => ({ dye: mixed(own, [255, 128, 24], 0.60), milk: 0.12, matt: 0.35 }));
  return { jelly, plant: new Shape().leaf([-0.30, 0.18, -0.38], -2.5, 0.55, LEAF, 0.44).leaf([-0.24, 0.18, -0.42], -1.3, 0.48, LEAF, 0.44) };
};

/** A cushion of soft caramel under a glaze, with flakes of salt. */
const caramel = ({ own, random }: Asked): Built => {
  const turn = spun(0.35 + 0.35 * random()), S = 0.88, a = TURN * random();
  const at = (x: number, y: number, z: number): Point => {
    const long = (Math.abs(x) ** 5 + Math.abs(y) ** 5 + Math.abs(z) ** 5) ** (1 / 5);
    return turn((S * x) / long, (0.66 * y) / long, (S * z) / long);
  };
  const jelly = new Shape().ball([0, -0.34, 0], at, { rows: 40, round: 64, paint: () => ({ dye: mixed(own, [214, 118, 44], 0.45), milk: 0.72 }) });
  poured(jelly, [0, -0.34, 0], at, (turn) => 1.12 + 0.14 * Math.sin(3 * turn + a) + 0.13 * Math.sin(5 * turn) + 0.06 * Math.sin(8 * turn), 0.06, { dye: mixed(deeper(own, 0.3), CARAMEL, 0.5), milk: 0.12 });
  for (let i = 0; i < 11; i++) {
    // Broken as salt is, and strewn on one side more than on the other.
    const [x, , z] = turn(-0.12 + 0.50 * (random() + random() - 1), 0, -0.06 + 0.55 * (random() + random() - 1)), size = 0.03 + 0.045 * random() ** 2, lean = spun(TURN * random()), long = 0.5 + random(), tilt = 0.8 * (random() - 0.5);
    jelly.ball([x, 0.365, z], (p, q, s) => ((l) => lean((size * long * p) / l, (0.45 * size * q + tilt * size * p) / l, (size * s) / l))((Math.abs(p) ** 6 + Math.abs(q) ** 6 + Math.abs(s) ** 6) ** (1 / 6)), { rows: 8, round: 12, paint: () => ({ dye: WHITE, milk: 0.6 }) });
  }
  return { jelly, plant: new Shape() };
};

/** A crisp waffle with honey in its hollows, and butter that melts. */
const waffle = ({ own, random }: Asked): Built => {
  const turn = spun(0.30 + 0.35 * random()), S = 0.98, CELLS = 5, PITCH = (2 * S) / CELLS, FINE = [0, 0.13, 0.27, 0.5, 0.73, 0.87], TOP = -0.42, LOW = -0.98;
  const lines = Array.from({ length: CELLS }, (_, i) => FINE.map((f) => -S + PITCH * (i + f))).flat().concat(S), LINES = lines.length;
  const wide = (x: number): number => S * Math.max(0.02, 1 - Math.abs(x / S) ** 7) ** (1 / 5), hollow = (v: number): number => ((f) => smooth(0.12, 0.28, Math.min(f, 1 - f)))((((v + S) / PITCH) % 1 + 1) % 1);
  const deep = (x: number, z: number): number => hollow(x) * hollow(z) * smooth(0.02, 0.10, wide(x) - Math.abs(z));
  // Its lines run along the ribs, over the top and back below.
  const place = (row: number, round: number): Point => {
    const r = Math.round(row * (LINES + 1)), k = Math.round(round * (LINES + 6)) % (LINES + 6), x = lines[Math.max(0, Math.min(LINES - 1, r - 1))]!;
    if (r === 0 || r === LINES + 1) return [x, (TOP + LOW) / 2, 0];
    const w = wide(x);
    if (k < LINES) {
      const z = Math.max(-w, Math.min(w, lines[k]!));
      return [x, TOP - 0.20 * deep(x, z) - 0.07 * smooth(0.10, 0, w - Math.abs(z)) - 0.07 * smooth(0.10, 0, S - Math.abs(x)), z];
    }
    const t = (k - LINES) / 5;
    return [x, k === LINES || k === LINES + 5 ? -0.62 : LOW, t === 0 || t === 1 ? w * (1 - 2 * t) * 1.02 : w * 0.94 * (1 - 2 * t)];
  };
  const jelly = new Shape().skin(LINES + 1, LINES + 6, (row, round) => turn(...place(row, round)), (row, round) => {
    const [x, y, z] = place(row, round);
    return { dye: mixed([255, 206, 118], [226, 136, 58], y > -0.7 ? deep(x, z) : 0.8), milk: 0.85, matt: 0.5 };
  }, { painted: (row, round) => [row, round, 0] });
  const a = TURN * random();
  jelly.ball([0, TOP - 0.10, 0], (x, y, z) => ((r) => [r * x, 0.065 * boxy(y, 0.6), r * z] as const)(0.70 + 0.08 * Math.sin(3 * Math.atan2(z, x) + a) + 0.06 * Math.sin(5 * Math.atan2(z, x))), { rows: 22, round: 60, paint: () => ({ dye: mixed(own, [255, 150, 24], 0.35) }) });
  const [bx, , bz] = turn(0.08, 0, -0.10);
  jelly.ball([bx, TOP + 0.10, bz], (x, y, z) => ((l) => spun(0.9)((0.25 * x) / l, (0.12 * y) / l, (0.21 * z) / l))((Math.abs(x) ** 5 + Math.abs(y) ** 5 + Math.abs(z) ** 5) ** (1 / 5)), { rows: 18, round: 32, paint: () => ({ dye: [255, 238, 150], milk: 0.75 }) });
  return { jelly, plant: new Shape() };
};

/** A ripe chilli, shining. */
const chilli = ({ own, leaf = LEAF }: Asked): Built => ({
  jelly: new Shape().roll([[0.86, -0.46, -0.86], [0.52, -0.42, -0.30], [0.10, -0.42, 0.24], [-0.42, -0.46, 0.66], [-1.02, -0.52, 0.86]], (t) => 0.56 * Math.min(1, (t / 0.10) ** 0.5) * (1 - t ** 2) ** 0.8, { rows: 64, round: 36, paint: (t) => ({ dye: mixed(own, [255, 190, 70], 0.35 * smooth(0.10, 0.0, t)) }) }),
  plant: new Shape().stalk([[0.86, -0.46, -0.86], [1.12, -0.30, -1.12], [1.22, -0.05, -1.46]], leaf, 0.085).leaf([0.98, -0.18, -0.98], 2.36, 0.50, leaf, 0.34, { rise: 0.15, bend: 0.5 }).leaf([0.98, -0.24, -0.98], 3.2, 0.46, leaf, 0.34, { rise: 0.0, bend: 0.5 }).leaf([0.98, -0.24, -0.98], 1.5, 0.46, leaf, 0.34, { rise: 0.0, bend: 0.5 }),
});

/** Half a peach around its stone, red where that lay. */
const peach = ({ own, other, leaf = LEAF }: Asked): Built => {
  const FACE = 20, RIM = 3, BOWL = 14, HIGH = 0.14, skin = (other?.dye ?? own) as Point, flesh = mixed(own, [255, 214, 120], 0.35), heart = mixed(own, [255, 60, 60], 0.75);
  const jelly = new Shape().skin(FACE + RIM + BOWL, 84, (row, turn) => {
    const i = Math.round(row * (FACE + RIM + BOWL)), a = TURN * turn, crease = 1 - 0.09 * Math.exp(-((Math.atan2(Math.sin(a + 1.57), Math.cos(a + 1.57)) / 0.22) ** 2));
    let out: number, up: number;
    if (i <= FACE) {
      out = (0.95 * i) / FACE;
      up = HIGH + 0.05 * (1 - out ** 2) - 0.30 * smooth(0.40, 0.28, out) + 0.012 * Math.sin(17 * a) * smooth(0.36, 0.5, out) * smooth(0.95, 0.6, out);
    } else if (i <= FACE + RIM) out = [0.985, 1.0, 1.01][i - FACE - 1]!, up = HIGH - [0.02, 0.06, 0.12][i - FACE - 1]!;
    else {
      const b = ((i - FACE - RIM) / BOWL) * (Math.PI / 2);
      out = 1.01 * Math.cos(b), up = HIGH - 0.12 - (0.88 + HIGH) * Math.sin(b);
    }
    return [out * crease * Math.cos(a), up, out * crease * Math.sin(a)];
  }, (row, turn) => {
    const i = Math.round(row), out = i / FACE, ray = 0.5 + 0.5 * Math.sin(17 * TURN * turn);
    if (i > FACE) return { dye: skin, milk: 0.12 };
    return { dye: mixed(heart, flesh, smooth(0.36, 0.60 + 0.12 * ray, out)), milk: 0.30, matt: 0.45 };
  }, { painted: (row, turn) => [row * (FACE + RIM + BOWL), turn, 0] });
  jelly.ball([0, 0.06, 0.02], (x, y, z) => ((out) => [0.27 * x * out, 0.20 * y * out, 0.36 * z * out * (1 + 0.12 * z)] as const)(1 + 0.05 * Math.sin(9 * x + 5 * Math.sin(5 * z))), { rows: 24, round: 40, paint: () => ({ dye: [196, 112, 62], milk: 0.8, matt: 0.4 }) });
  return { jelly, plant: new Shape().leaf([-0.62, -0.20, -0.72], -2.4, 0.95, leaf, 0.36) };
};

/** A peeled mandarin in its own light. */
export const mandarin = ({ own, leaf = LEAF, stalk = STALK }: Asked): Built => {
  const PARTS = 10;
  return {
    jelly: new Shape().ball([0, -0.10, 0], (x, y, z) => {
      const away = angleFromTop(y), a = Math.atan2(z, x), groove = Math.abs(Math.sin((PARTS / 2) * a)) ** 0.45, flat = Math.sqrt(1 - y * y), out = 1.04 * (1 - 0.15 * (1 - groove) * Math.min(1, 2.5 * flat) - 0.30 * Math.exp(-((away / 0.30) ** 2)));
      return [x * out, 0.86 * y * out, z * out];
    }, { rows: 40, round: 100, paint: (x, _y, z) => ((groove) => ({ dye: mixed([255, 236, 190], own, smooth(0.02, 0.30, groove)), milk: 0.25 * (1 - smooth(0.0, 0.35, groove)) }))(Math.abs(Math.sin((PARTS / 2) * Math.atan2(z, x)))) }),
    plant: new Shape().stalk([[0, 0.52, 0], [0.02, 0.76, 0], [0.08, 0.90, -0.05]], stalk, 0.07).leaf([0, 0.70, 0], -0.5, 0.95, leaf, 0.38).leaf([0, 0.70, 0], -2.5, 0.72, leaf, 0.38),
  };
};

/** A blood orange: red from its heart, and orange towards its peel. */
const half = (asked: Asked): Built => {
  const built = cutHalf(asked), { position, paint } = built.jelly, flesh = (asked.other?.dye ?? asked.own) as Point;
  for (let i = 0; i < paint.length; i++) {
    const { dye, matt } = paint[i]!;
    if (matt !== 0.35 || !dye) continue;
    const out = Math.hypot(position[3 * i]!, position[3 * i + 2]!), a = Math.atan2(position[3 * i + 2]!, position[3 * i]!), run = 0.5 + 0.25 * Math.sin(3 * a + asked.seed) + 0.25 * Math.sin(7 * a);
    paint[i] = { ...paint[i]!, dye: mixed(dye, mixed(paler(flesh, 0.1), [255, 150, 40], 0.75), smooth(0.45 + 0.35 * run, 0.98, out)) };
  }
  return built;
};

/** A plum as one wants it, with light in its flesh. */
export const plum = ({ own, leaf = LEAF, stalk = STALK }: Asked): Built => ({
  jelly: new Shape().ball([0, -0.05, 0], (x, y, z) => {
    const crease = 0.10 * Math.exp(-(((x + 0.15 * z) / 0.10) ** 2)) * smooth(-0.3, 0.5, y + 0.5 * z), out = 1 - crease - 0.18 * Math.exp(-((angleFromTop(y) / 0.30) ** 2));
    return [0.96 * x * out, 0.93 * boxy(y, 0.95) * out, 1.06 * z * out];
  }, { rows: 44, round: 72, paint: (x, _y, z) => ({ dye: mixed(own, [255, 120, 60], 0.45 * smooth(0.15, 1.0, 0.65 * x + 0.75 * z)) }) }),
  plant: new Shape().stalk([[0, 0.66, 0], [0.03, 0.92, -0.04], [0.14, 1.14, -0.12]], stalk, 0.06).leaf([0.04, 0.88, -0.02], -0.5, 1.05, leaf, 0.36),
});

export const WARM: Kinds = { toffee, dipped, fondant, caramel, waffle, chilli, peach, mandarin, half, plum, cherry: cherries, grape: grapes, raspberry, strawberry };
