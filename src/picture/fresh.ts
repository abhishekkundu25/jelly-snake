// Fruit as one wants to bite into it: cut open, wet, frozen on a stick. For worlds that have fruits of their own.
import { LEAF, mixed as between, smooth, STALK, TURN, type Asked, type Built } from "./kinds";
import { Shape, type Paint, type Point } from "./shape";

export const PITH: Point = [255, 250, 226], WOOD: Point = [0.86, 0.60, 0.34], WHITE: Point = [255, 255, 255];
/** Ice so clear that one only sees its edges. */
export const ICE: Point = [226, 243, 252];

/** A thin round slice that lies in the top of something, with a rind and rays: `at` gives its middle. */
export function slice(jelly: Shape, [x, y, z]: Point, r: number, dye: Point, kind: "berry" | "kiwi" | "citrus", turned = 0): void {
  const rows = 12, round = 40, pale: Point = kind === "berry" ? [255, 232, 224] : [255, 252, 224];
  jelly.skin(rows, round, (row, turn) => {
    const i = Math.round(row * rows), out = i <= 8 ? i / 8 : 1 - (i - 8) / 4, a = TURN * turn, wave = kind === "berry" ? 1 + 0.10 * Math.cos(a - turned) - 0.06 * Math.cos(2 * (a - turned)) : 1;
    return [x + r * wave * out * Math.cos(a), y + (i <= 8 ? 0.03 * (1 - out ** 6) + 0.01 : -0.04), z + r * wave * out * Math.sin(a)];
  }, (row, turn) => {
    const i = Math.round(row * rows), out = i <= 8 ? i / 8 : 1, ray = 0.5 + 0.5 * Math.cos((kind === "citrus" ? 8 : 20) * TURN * turn);
    if (kind === "citrus") return { dye: out > 0.8 ? (i === 7 ? pale : dye) : mixed(paler(dye, 0.15), pale, out < 0.15 ? 1 : 0.9 * smooth(0.82, 1, ray)), milk: 0.75, matt: 0.8 };
    return { dye: mixed(mixed(pale, dye, smooth(0.10, 0.45 + 0.25 * ray, out)), deeper(dye, 0.4), smooth(0.80, 1, out)), milk: 0.75, matt: 0.8 };
  }, { painted: (row, turn) => [row, turn, 0] });
}

/** Two dyes in one. At either end it is just that one, so that a rainbow fruit knows which points are its own. */
export const mixed = (a: Point, b: Point, part: number): Point => (part <= 0 ? a : part >= 1 ? b : between(a, b, part));

/** Turned around, seen from above. */
export const spun = (turn: number) => ((c, s) => (x: number, y: number, z: number): Point => [c * x - s * z, y, s * x + c * z])(Math.cos(turn), Math.sin(turn));
/** Like a coin at 0.5 and like a brick near 0. */
export const boxy = (v: number, round: number): number => Math.sign(v) * Math.abs(v) ** round;
export const paler = (dye: Point, part: number): Point => mixed(dye, WHITE, part);
export const deeper = (dye: Point, part: number): Point => dye.map((v) => 255 * (v / 255) ** (1 + part)) as unknown as Point;
/** The same dye, as bright as it can be and so much stronger: what is creamy would be beige otherwise. */
export const vivid = (dye: Point, part: number): Point => ((most) => dye.map((v) => 255 * (v / most) ** (1 + part)) as unknown as Point)(Math.max(...dye));
const hash = (n: number): number => ((v) => v - Math.floor(v))(Math.sin(n * 127.1 + 3.7) * 43758.5453);

export interface Cut { readonly middle?: Point; readonly size?: number; readonly rind: Point; readonly flesh: Point; readonly pith?: Point; readonly parts?: number; /** How deep the bowl below the cut is. */ readonly deep?: number; readonly light?: number; readonly seed?: number }
/** A citrus fruit cut across: each segment is a full, wet cushion, and the lines of the mesh run along the skins between them. */
export function citrus(jelly: Shape, { middle = [0, 0, 0], size = 1, rind, flesh, pith = PITH, parts = 9, deep = 1, light = 0, seed = 1 }: Cut): void {
  const ACROSS = 10, FACE = 15, RIM = 3, BOWL = 11, HIGH = 0.16, STEP = TURN / parts, IN = 0.855, WALL = 0.026;
  const angle = (k: number, out: number): number => {
    const wall = Math.min(0.46 * STEP, WALL / Math.max(out, 1e-3)), edge = Math.min(0.49 * STEP, wall + 0.014 / Math.max(out, 0.05));
    return k === 0 ? 0 : k === ACROSS ? STEP : k === 1 ? wall : k === ACROSS - 1 ? STEP - wall : edge + ((STEP - 2 * edge) * (k - 2)) / (ACROSS - 4);
  };
  const isFlesh = (r: number, k: number): boolean => r >= 3 && r < FACE && k >= 2 && k <= ACROSS - 2;
  jelly.skin(FACE + RIM + BOWL, parts * ACROSS, (row, turn) => {
    const r = Math.round(row * (FACE + RIM + BOWL)), i = Math.round(turn * parts * ACROSS), part = Math.floor(i / ACROSS), k = i % ACROSS;
    let out: number, up: number;
    if (r <= FACE) {
      out = r < 3 ? 0.035 * r : 0.10 + ((IN - 0.10) * (r - 3)) / (FACE - 3);
      const t = Math.max(0, (k - 2) / (ACROSS - 4)), far = (r - 3) / (FACE - 3);
      up = HIGH + (isFlesh(r, k) ? 0.075 * (4 * t * (1 - t)) ** 0.5 * Math.min(1, (4.2 * far * (1.06 - far)) ** 0.6) + 0.014 * (hash(part * 31 + k * 7 + r + seed) - 0.5) : 0);
    } else if (r <= FACE + RIM) out = [0.90, 0.965, 1.0][r - FACE - 1]!, up = HIGH - [0, 0.012, 0.06][r - FACE - 1]!;
    else {
      const a = ((r - FACE - RIM) / BOWL) * (Math.PI / 2);
      out = Math.cos(a), up = HIGH - 0.06 - (deep + HIGH - 0.06) * Math.sin(a);
    }
    const turned = part * STEP + angle(k, r <= FACE ? out : 0.86);
    return [middle[0] + size * out * Math.cos(turned), middle[1] + size * up, middle[2] + size * out * Math.sin(turned)];
  }, (row, turn): Paint => {
    const r = Math.round(row), i = Math.round(turn), part = Math.floor(i / ACROSS), k = i % ACROSS;
    if (r > FACE + 2) return { dye: rind, sugar: 0, milk: 0.15 };
    if (r > FACE) return { dye: r === FACE + 2 ? mixed(pith, rind, 0.75) : pith, milk: 0.55, matt: 0.8 };
    if (!isFlesh(r, k)) return { dye: mixed(pith, flesh, 0.12), milk: 0.6, matt: 0.75 };
    // Small sacks of juice, longer than they are wide.
    const sack = hash(part * 17 + k * 5 + Math.floor((r + (k % 2)) / 2) * 11 + seed);
    return { dye: sack > 0.5 ? paler(flesh, 0.35 * (sack - 0.5)) : deeper(flesh, 0.7 * (0.5 - sack)), milk: 0.10, matt: 0.35, ...(light && { glow: 0, matt: 0.35 }) };
  }, { painted: (row, turn) => [row * (FACE + RIM + BOWL), turn * parts * ACROSS, 0] });
}

export const half = ({ own, other, leaf, seed, random }: Asked): Built => {
  const jelly = new Shape(), flesh = (other?.dye ?? own) as Point;
  citrus(jelly, { rind: own, flesh, parts: 8 + Math.floor(3 * random()), seed: seed % 97 });
  return { jelly, plant: leaf ? new Shape().leaf([-0.70, -0.30, -0.70], -2.5, 0.85, leaf, 0.40) : new Shape() };
};

/** A strawberry on its side, paler below its fresh green collar, with a few seeds in small hollows. */
export const strawberry = ({ own, leaf = LEAF, stalk = STALK }: Asked): Built => {
  const at = (x: number, y: number, z: number): Point => {
    const down = 0.5 + 0.5 * z, slim = 1.06 - 0.56 * smooth(0.30, 1.1, down) - 0.20 * (1 - down) ** 3;
    return [1.0 * x * slim, 0.82 * y * slim - 0.18, 1.14 * z - 0.02];
  };
  const seeds: Point[] = [], ROWS = [-0.60, -0.32, -0.04, 0.24, 0.50, 0.73];
  ROWS.forEach((z, row) => {
    const flat = Math.sqrt(1 - z * z), count = [5, 6, 7, 6, 5, 3][row]!;
    for (let i = 0; i < count; i++) {
      const a = Math.PI * (0.10 + (0.80 * (i + (row % 2 ? 0.5 : 0.15) * (count > 3 ? 1 : 0.5) + 0.2)) / count);
      seeds.push([flat * Math.cos(a), flat * Math.sin(a), z]);
    }
  });
  const jelly = new Shape().ball([0, 0, 0], (x, y, z) => {
    let deep = 0;
    for (const s of seeds) deep = Math.max(deep, Math.exp(-((x - s[0]) ** 2 + (y - s[1]) ** 2 + (z - s[2]) ** 2) / 0.006));
    return at(x * (1 - 0.045 * deep), y * (1 - 0.045 * deep), z);
  }, { rows: 56, round: 84, paint: (_x, y, z) => ({ dye: mixed(own, [255, 236, 206], 0.55 * smooth(-0.62, -0.98, z) * smooth(-0.4, 0.4, y)) }) });
  for (const [x, y, z] of seeds) jelly.ball(at(0.985 * x, 0.985 * y, z), (a, b, c) => [0.032 * a, 0.032 * b, 0.052 * c], { rows: 6, round: 8, paint: () => ({ dye: [255, 226, 120], milk: 0.75, sugar: 0 }) });
  const plant = new Shape();
  for (let i = 0; i < 7; i++) plant.leaf([0, 0.06, -0.90], (TURN * (i + 0.25)) / 7, i % 2 ? 0.66 : 0.56, leaf, 0.30, { rise: 0.42, bend: 0.62 });
  return { jelly, plant: plant.stalk([[0, 0.08, -0.90], [0.03, 0.28, -1.10], [0.16, 0.40, -1.32]], stalk, 0.05) };
};

/** Three of them, each with its star turned to the eye. */
export const blueberries = ({ own, leaf = LEAF, sugar = 0, random }: Asked): Built => {
  const jelly = new Shape(), R = 0.60, night = deeper(own, 0.7), bloom = mixed(own, [196, 212, 255], 0.42);
  for (const [x, y, z, lean] of [[-0.56, -0.42, 0.16, 2.0], [0.58, -0.42, 0.28, 1.1], [0.02, -0.34, -0.54, 1.5]] as const) {
    const tilt = 0.30 + 0.25 * random(), up: Point = [Math.cos(lean) * Math.sin(tilt), Math.cos(tilt), Math.sin(lean) * Math.sin(tilt)], side: Point = [Math.cos(lean) * Math.cos(tilt), -Math.sin(tilt), Math.sin(lean) * Math.cos(tilt)], along: Point = [-Math.sin(lean), 0, Math.cos(lean)];
    // The poles of the ball are its star and the other end, so that the points of the star are lines of the mesh.
    const rim = (turn: number): number => 0.40 + 0.075 * Math.cos(5 * turn);
    jelly.ball([x, y, z], (a, b, c) => {
      const away = Math.acos(Math.max(-1, Math.min(1, b))), turn = Math.atan2(c, a), edge = rim(turn), out = 1 + 0.13 * Math.exp(-(((away - edge) / 0.075) ** 2)) - 0.20 * smooth(edge, edge - 0.16, away);
      return [0, 1, 2].map((k) => R * out * (a * side[k]! + b * up[k]! + c * along[k]!)) as unknown as Point;
    }, { rows: 40, round: 50, paint: (a, b, c) => {
      const away = Math.acos(Math.max(-1, Math.min(1, b))), edge = rim(Math.atan2(c, a));
      return away < edge - 0.04 ? { dye: night, milk: 0.25, sugar: 0, matt: 0.6 } : { dye: mixed(bloom, own, smooth(edge, edge + 0.9, away)), milk: 0.22 * smooth(edge + 1.1, edge, away), sugar: sugar * smooth(1.6, 0.6, away) };
    } });
  }
  return { jelly, plant: new Shape().leaf([-0.30, -0.10, -0.62], -2.6, 0.95, leaf, 0.40).leaf([0.26, -0.06, -0.72], -0.9, 0.75, leaf, 0.40) };
};

/** Two on one stalk. */
export const cherries = ({ leaf = LEAF, stalk = STALK }: Asked): Built => {
  const jelly = new Shape(), R = 0.68, at = (x: number, y: number, z: number): Point => {
    const out = R * (1 - 0.20 * Math.exp(-((Math.acos(Math.max(-1, Math.min(1, y))) / 0.40) ** 2)));
    return [x * out, y * out, z * out];
  };
  for (const [x, y, z] of [[-0.56, -0.34, 0.18], [0.56, -0.34, -0.10]] as const) {
    jelly.ball([x, y, z], at, { rows: 26, round: 38 });
  }
  return { jelly, plant: new Shape().stalk([[-0.56, 0.20, 0.18], [-0.42, 0.75, 0.0], [0.02, 1.15, -0.55]], stalk).stalk([[0.56, 0.20, -0.10], [0.42, 0.72, -0.25], [0.02, 1.15, -0.55]], stalk).leaf([0.02, 1.13, -0.55], -0.25, 1.15, leaf) };
};

/** Full grapes on a stalk, with light in each. */
export const grapes = ({ own, leaf = LEAF, stalk = STALK }: Asked): Built => {
  const jelly = new Shape();
  for (const [x, y, z] of [[-0.64, -0.52, -0.46], [0, -0.52, -0.56], [0.64, -0.52, -0.46], [-0.34, -0.50, 0.08], [0.34, -0.50, 0.08], [0, -0.52, 0.62], [-0.33, 0.12, -0.40], [0.33, 0.12, -0.40], [0, 0.12, 0.16], [0, 0.46, -0.30]] as const)
    jelly.ball([1.05 * x, y, 1.05 * z], (a, b, c) => [0.445 * a, 0.445 * b, 0.485 * c], { rows: 18, round: 28, paint: (a, b, c) => ({ dye: mixed(own, WHITE, 0.16 * smooth(0.2, 1, 0.5 * a + 0.3 * b + 0.6 * c)) }) });
  return { jelly, plant: new Shape().stalk([[0, 0.55, -0.62], [0.02, 0.85, -0.95], [0.20, 0.95, -1.2]], stalk, 0.065).leaf([0.02, 0.80, -0.92], -0.35, 1.05, leaf, 0.5) };
};

/** Plump and round at every size. */
export const raspberry = ({ own, leaf = LEAF, stalk = STALK }: Asked): Built => {
  const jelly = new Shape().ball([0, -0.25, 0], (x, y, z) => [0.72 * x, 0.72 * y, 0.72 * z], { rows: 14, round: 20 }), plant = new Shape();
  for (let i = 0; i < 27; i++) {
    const y = 1 - (1.36 * (i + 0.5)) / 27, out = Math.sqrt(1 - y * y), turn = i * 2.39996, r = 0.262 + 0.02 * Math.sin(i * 2.7), z = Math.sin(turn) * out;
    jelly.ball([0.70 * out * Math.cos(turn) * (1 - 0.10 * z), 0.78 * y - 0.25, 0.80 * z], (a, b, c) => [r * a, r * b, r * c], { rows: 11, round: 15, paint: (_a, b) => ({ dye: mixed(own, WHITE, 0.10 * smooth(0.2, 1, b)) }) });
  }
  for (let i = 0; i < 6; i++) plant.leaf([0, 0.40, -0.66], 3.2 + (Math.PI * 1.25 * i) / 5, i % 2 ? 0.66 : 0.56, leaf, 0.28, { rise: 0.40, bend: 0.70 });
  return { jelly, plant: plant.stalk([[0, 0.38, -0.66], [0.05, 0.66, -0.88], [0.16, 0.78, -1.08]], stalk) };
};
