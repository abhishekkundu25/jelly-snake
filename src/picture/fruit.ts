import type { SnakeBody } from "../contract";
import { COLOURS, FRUITS } from "./colours";
import { Mesh } from "./gl";
import { cross, dot, from, normalize, type Triple } from "./vector";

type Point = readonly [number, number, number];
type Piece = SnakeBody["pieces"][number];

/** A fruit as large as a ball of radius 1 that stands on the ground: its jelly, and what grows on it. */
interface Model { /** The dye of each point, where it is not the same all over. */ readonly dye: Uint8Array | null; readonly position: Float32Array; readonly normal: Float32Array; readonly index: Uint32Array; readonly green: Mesh }

class Shape {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly green: number[] = [];
  readonly index: number[] = [];

  /** A closed skin around `middle`: `at` moves each point of a ball of radius 1. */
  ball(middle: Point, at: (x: number, y: number, z: number) => Point, rows = 22, round = 34): this {
    const first = this.position.length / 3;
    for (let r = 0; r <= rows; r++) for (let i = 0; i <= round; i++) {
      const a = (Math.PI * r) / rows, b = (2 * Math.PI * i) / round, sin = Math.sin(a), [x, y, z] = at(sin * Math.cos(b), Math.cos(a), sin * Math.sin(b));
      this.position.push(middle[0] + x, middle[1] + y, middle[2] + z);
      if (r === rows || i === round) continue;
      const k = first + r * (round + 1) + i, below = k + round + 1;
      if (r > 0) this.index.push(k, k + 1, below);
      if (r + 1 < rows) this.index.push(k + 1, below + 1, below);
    }
    return this;
  }

  /** What a line turns into when it goes round: `line` has points from the middle on top down to the one below, each with how far out and how high. */
  turned(line: readonly (readonly [number, number])[], round = 72): this {
    const first = this.position.length / 3;
    line.forEach(([out, up], r) => {
      for (let i = 0; i <= round; i++) {
        const angle = (2 * Math.PI * i) / round, k = first + r * (round + 1) + i, below = k + round + 1;
        this.position.push(out * Math.cos(angle), up, out * Math.sin(angle));
        if (r + 1 === line.length || i === round) continue;
        if (r > 0) this.index.push(k, k + 1, below);
        if (r + 2 < line.length) this.index.push(k + 1, below + 1, below);
      }
    });
    return this;
  }

  /** A stalk through some points, a little thicker at its end. */
  stalk(points: readonly Point[], thick = 0.055): this {
    const LONG = 14, ROUND = 8, way = through(points), first = this.position.length / 3, last = 3 * (LONG + 1) * (ROUND + 1);
    let across: Triple = [0, 0, 0], before = way.ahead(0);
    // Turned as little as can be on the way, from the axis it points along the least.
    const least = before.map(Math.abs).reduce((at, v, k, all) => (v <= all[at]! ? k : at), 0);
    across = cross(before, normalize(cross(before, [0, 1, 2].map((k) => (k === least ? 1 : 0)) as Triple)));
    for (let i = 0, at = 0; i <= LONG; i++) {
      const middle = way.at(i / LONG), ahead = way.ahead(i / LONG), axis = cross(before, ahead), size = Math.sqrt(dot(axis, axis));
      if (size > Number.EPSILON) across = turned(across, normalize(axis), Math.acos(Math.max(-1, Math.min(1, dot(before, ahead)))));
      before = ahead;
      const other = cross(ahead, across);
      for (let k = 0; k <= ROUND; k++, at += 3) {
        const angle = (2 * Math.PI * k) / ROUND, out = normalize([0, 1, 2].map((d) => Math.sin(angle) * other[d]! - Math.cos(angle) * across[d]!) as Triple), wide = thick + 0.9 * thick * Math.max(0, at / last - 0.8) * 5;
        this.position.push(middle[0] + wide * out[0], middle[1] + wide * out[1], middle[2] + wide * out[2]);
        this.normal.push(...out);
        this.green.push(0);
        if (i === LONG || k === ROUND) continue;
        const a = first + i * (ROUND + 1) + k, b = a + ROUND + 1;
        this.index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return this;
  }

  /** A leaf that goes from a point along x and z, bends down at its end and is folded along the middle. */
  leaf(from: Point, turn: number, long: number, wide = 0.42): this {
    const ALONG = 14, ACROSS = 8, first = this.position.length / 3, cx = Math.cos(turn), cz = Math.sin(turn);
    for (let i = 0; i <= ALONG; i++) for (let k = 0; k <= ACROSS; k++) {
      const t = i / ALONG, v = (2 * k) / ACROSS - 1, half = wide * long * Math.sin(Math.PI * t ** 0.8) * (1 - 0.2 * t), along = long * t, across = v * half;
      this.position.push(from[0] + cx * along - cz * across, from[1] + long * (0.45 * t - 0.75 * t * t) + 0.30 * Math.abs(across), from[2] + cz * along + cx * across);
      const lean = 0.45 - 1.5 * t, fold = -0.35 * Math.sign(v), size = Math.hypot(lean, 1, fold);
      this.normal.push((-lean * cx - fold * cz) / size, 1 / size, (-lean * cz + fold * cx) / size);
      this.green.push(1.5 + v / 2);
      if (i < ALONG && k < ACROSS) {
        const a = first + i * (ACROSS + 1) + k, b = a + ACROSS + 1;
        this.index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    return this;
  }
}

/** Turns it around an axis. */
function turned(v: Triple, axis: Triple, angle: number): Triple {
  const cos = Math.cos(angle), sin = Math.sin(angle), along = dot(v, axis) * (1 - cos), side = cross(axis, v);
  return [0, 1, 2].map((k) => v[k]! * cos + side[k]! * sin + axis[k]! * along) as Triple;
}

/** A round line through some points (centripetal Catmull-Rom), and the direction of it, both by how much of its length lies before. */
function through(points: readonly Point[]): { at(part: number): Triple; ahead(part: number): Triple } {
  const PARTS = 200, end = points.length - 1, beyond = (a: Point, b: Point): Point => [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
  const place = (t: number): Triple => {
    const i = Math.min(end - 1, Math.floor(end * t)), u = end * t - i, b = points[i]!, c = points[i + 1]!, a = points[i - 1] ?? beyond(b, c), d = points[i + 2] ?? beyond(c, b);
    const [e, f, g] = [from(a, b), from(b, c), from(c, d)].map((step) => dot(step, step) ** 0.25) as Triple;
    return [0, 1, 2].map((k) => {
      const one = ((b[k]! - a[k]!) / e - (c[k]! - a[k]!) / (e + f) + (c[k]! - b[k]!) / f) * f, two = ((c[k]! - b[k]!) / f - (d[k]! - b[k]!) / (f + g) + (d[k]! - c[k]!) / g) * f;
      return b[k]! + one * u + (3 * (c[k]! - b[k]!) - 2 * one - two) * u * u + (2 * (b[k]! - c[k]!) + one + two) * u ** 3;
    }) as Triple;
  };
  const lengths = [0];
  for (let i = 1, last = place(0); i <= PARTS; i++) {
    const next = place(i / PARTS), step = from(last, next);
    lengths.push(lengths[i - 1]! + Math.sqrt(dot(step, step))), (last = next);
  }
  const when = (part: number): number => {
    const goal = part * lengths[PARTS]!, i = Math.max(0, Math.min(PARTS - 1, lengths.findLastIndex((length) => length <= goal)));
    return (i + (goal - lengths[i]!) / (lengths[i + 1]! - lengths[i]!)) / PARTS;
  };
  return {
    at: (part) => place(when(part)),
    ahead: (part) => ((t) => normalize(from(place(Math.max(0, t - 1e-4)), place(Math.min(1, t + 1e-4)))))(when(part)),
  };
}

/** The way a skin looks at each of its points: that of the triangles there, by their size. */
function normalsOf(position: Float32Array, index: Uint32Array): Float32Array {
  const normal = new Float32Array(position.length), point = (i: number): Triple => [position[3 * i]!, position[3 * i + 1]!, position[3 * i + 2]!];
  for (let i = 0; i < index.length; i += 3) {
    const corners = index.subarray(i, i + 3), [a, b, c] = [point(corners[0]!), point(corners[1]!), point(corners[2]!)], face = cross(from(b, c), from(b, a));
    for (const corner of corners) for (let k = 0; k < 3; k++) normal[3 * corner + k]! += face[k]!;
  }
  for (let i = 0; i < normal.length; i += 3) normal.set(normalize([normal[i]!, normal[i + 1]!, normal[i + 2]!]), i);
  return normal;
}

/** Presses the top of a ball in, as where a stalk grows. */
const dimple = (deep: number, wide: number) => (x: number, y: number, z: number): Point => {
  const out = 1 - deep * Math.exp(-((Math.acos(Math.min(1, Math.max(-1, y))) / wide) ** 2));
  return [x * out, y * out, z * out];
};
const scaled = (size: number, at: (x: number, y: number, z: number) => Point) => (x: number, y: number, z: number): Point => at(x, y, z).map((v) => size * v) as unknown as Point;
const round = (x: number, y: number, z: number): Point => [x, y, z];
/** Longer along x, with a nipple at each end. */
const citrus = (long: number, thin: number, tip: number) => (x: number, y: number, z: number): Point => [long * x + tip * Math.sign(x) * Math.abs(x) ** 14, thin * y, thin * z];

/** A little larger than what the rules count, so that nobody misses a fruit that they seem to touch. */
const LARGER = 1.22;

function model(jelly: Shape, plant: Shape, dyeAt?: (x: number, y: number, z: number) => readonly [number, number, number]): Model {
  const dye = dyeAt ? new Uint8Array(jelly.position.length) : null;
  if (dye) for (let i = 0; i < dye.length; i += 3) dye.set(dyeAt!(jelly.position[i]!, jelly.position[i + 1]!, jelly.position[i + 2]!), i);
  // They stand on the ground, however large.
  for (const { position } of [jelly, plant]) for (let i = 0; i < position.length; i++) position[i] = LARGER * position[i]! + (i % 3 === 1 ? LARGER - 1 : 0);
  const position = Float32Array.from(jelly.position), index = Uint32Array.from(jelly.index);
  const green = new Mesh().send("position", Float32Array.from(plant.position), 3).send("normal", Float32Array.from(plant.normal), 3).send("green", Float32Array.from(plant.green), 1).send("index", Uint32Array.from(plant.index), 1);
  return { dye, position, normal: normalsOf(position, index), index, green };
}

const cherry = (): Model => model(
  new Shape().ball([-0.56, -0.34, 0.18], scaled(0.68, dimple(0.20, 0.42))).ball([0.56, -0.34, -0.10], scaled(0.68, dimple(0.20, 0.42))),
  new Shape().stalk([[-0.56, 0.20, 0.18], [-0.42, 0.75, 0.0], [0.02, 1.15, -0.55]]).stalk([[0.56, 0.20, -0.10], [0.42, 0.72, -0.25], [0.02, 1.15, -0.55]]).leaf([0.02, 1.13, -0.55], -0.25, 1.15),
);
const orange = (): Model => model(new Shape().ball([0, 0, 0], dimple(0.10, 0.30)), new Shape().stalk([[0, 0.84, 0], [0.02, 1.0, 0], [0.08, 1.12, 0]], 0.08).leaf([0, 0.94, 0], 0.5, 0.95).leaf([0, 0.94, 0], 3.5, 0.62));
const lemon = (): Model => model(new Shape().ball([0, -0.14, 0], citrus(1.02, 0.86, 0.26)), new Shape().stalk([[-1.22, -0.14, 0], [-1.36, -0.10, -0.02], [-1.46, -0.02, -0.06]], 0.06).leaf([-1.24, -0.06, 0], -0.75, 1.0));
/** Half a lime with the cut upwards, since a whole one is only a green ball from above. */
const lime = (): Model => {
  const CUT = 0.12, FACE = 14, line: [number, number][] = [];
  for (let i = 0; i <= FACE; i++) line.push([(0.97 * i) / FACE, CUT]);
  line.push([1.0, CUT - 0.04]);
  for (let i = 1; i <= 14; i++) {
    const angle = (i / 14) * (Math.PI / 2);
    line.push([1.0 * Math.cos(angle), CUT - 0.04 - (1 + CUT - 0.04) * Math.sin(angle)]);
  }
  const flesh = [205, 246, 96] as const, rind = COLOURS[3]!.dye, pith = [250, 253, 226] as const, PARTS = 9;
  return model(new Shape().turned(line), new Shape(), (x, y, z) => {
    const out = Math.hypot(x, z), part = (Math.atan2(z, x) / (2 * Math.PI)) * PARTS, wall = Math.abs(part - Math.round(part)) * ((2 * Math.PI) / PARTS) * out;
    if (y < CUT - 0.02 || out > 0.95) return rind;
    return out > 0.84 || out < 0.10 || wall < 0.045 ? pith : flesh;
  });
};
const blueberry = (): Model => model(
  new Shape().ball([0, -0.05, 0], (x, y, z) => {
    const from = Math.acos(Math.min(1, Math.max(-1, y))), out = 1 + 0.17 * Math.exp(-(((from - 0.46) / 0.11) ** 2)) * (0.55 + 0.45 * Math.cos(5 * Math.atan2(z, x))) - 0.20 * Math.exp(-((from / 0.32) ** 2));
    return [x * out, 0.93 * y * out, z * out];
  }, 34, 50),
  new Shape().leaf([-0.55, 0.55, -0.55], -2.3, 0.95),
);
const grape = (): Model => {
  const jelly = new Shape();
  for (const [x, y, z] of [[-0.62, -0.5, -0.48], [0, -0.5, -0.56], [0.62, -0.5, -0.48], [-0.34, -0.5, 0.06], [0.34, -0.5, 0.06], [0, -0.5, 0.60], [-0.32, 0.12, -0.42], [0.32, 0.12, -0.42], [0, 0.10, 0.12], [0, 0.46, -0.30]] as const) jelly.ball([1.05 * x, y, 1.05 * z], scaled(0.45, round), 14, 20);
  return model(jelly, new Shape().stalk([[0, 0.55, -0.62], [0.02, 0.85, -0.95], [0.20, 0.95, -1.2]], 0.065).leaf([0.02, 0.80, -0.92], -0.35, 1.05, 0.5));
};
/** All colours in one. */
const apple = (): Model => model(new Shape().ball([0, -0.02, 0], (x, y, z) => {
  const from = Math.acos(Math.min(1, Math.max(-1, y))), out = 1.04 - 0.34 * Math.exp(-((from / 0.40) ** 2)), slim = 1 - 0.10 * (1 - y) / 2;
  return [x * out * slim, y * out, z * out * slim];
}, 28, 40), new Shape().stalk([[0, 0.66, 0], [0.04, 0.95, 0], [0.16, 1.22, -0.04]], 0.06).leaf([0.05, 0.96, 0], -0.4, 1.0));

/** A piece as it is drawn. */
export type Dressed = Piece & { readonly dye?: Uint8Array | null };

/** Turns the ball that the body moves into a fruit that anybody knows, squashed and stretched just as that. */
export class Fruits {
  private readonly models: readonly Model[] = [cherry(), orange(), lemon(), lime(), blueberry(), grape(), apple()];
  private readonly made = this.models.map(({ position, normal, index }) => ({ position: new Float32Array(position.length), normal: new Float32Array(normal.length), index }));
  readonly middle = [0, 0, 0, 1];
  readonly turn: number[] = Array(9).fill(0);
  /** Where each point of the ball is at rest, and how much there is of that in each direction. */
  private rest = new Float32Array(0);
  private readonly weight = [1, 1, 1];

  green(colour: number, rare: boolean): Mesh {
    return this.models[rare ? FRUITS : colour]!.green;
  }

  dress({ id, colour, position }: Piece, rare: boolean): Dressed {
    const count = position.length / 3, kind = rare ? FRUITS : colour, own = this.models[kind]!, to = this.made[kind]!;
    if (this.rest.length !== position.length) this.learn(position);
    const { rest, weight, turn: m } = this, c = [0, 0, 0];
    for (let i = 0; i < 3 * count; i++) c[i % 3]! += position[i]! / count;
    m.fill(0);
    for (let i = 0; i < 3 * count; i += 3) for (let axis = 0; axis < 3; axis++) for (let k = 0; k < 3; k++) m[3 * axis + k]! += ((position[i + k]! - c[k]!) * rest[i + axis]!) / weight[axis]!;
    // Which pole comes first is up to the body. The other way round everything would be inside out.
    if (dot(cross([m[0]!, m[1]!, m[2]!], [m[3]!, m[4]!, m[5]!]), [m[6]!, m[7]!, m[8]!]) < 0) {
      for (let i = 0; i < 3 * count; i += 3) rest[i]! *= -1;
      for (let k = 0; k < 3; k++) m[k]! *= -1;
    }
    for (let k = 0; k < 3; k++) this.middle[k] = c[k]!;
    for (let i = 0; i < own.position.length; i += 3) {
      const x = own.position[i]!, y = own.position[i + 1]!, z = own.position[i + 2]!, nx = own.normal[i]!, ny = own.normal[i + 1]!, nz = own.normal[i + 2]!;
      let long = 0;
      for (let k = 0; k < 3; k++) {
        to.position[i + k] = c[k]! + m[k]! * x + m[3 + k]! * y + m[6 + k]! * z;
        long += (to.normal[i + k] = m[k]! * nx + m[3 + k]! * ny + m[6 + k]! * nz) ** 2;
      }
      long = Math.sqrt(long) || 1;
      for (let k = 0; k < 3; k++) to.normal[i + k]! /= long;
      // Nothing goes through the ground.
      if (to.position[i + 1]! < 0.004) to.position[i + 1] = 0.004;
    }
    return { id, colour, dye: own.dye, ...to };
  }

  /** The ball has rings of points from pole to pole along x, and all of the first ring lies in the pole. */
  private learn(position: Float32Array): void {
    const count = position.length / 3;
    let around = 1;
    while (around < count && Math.hypot(position[3 * around]! - position[0]!, position[3 * around + 1]! - position[1]!, position[3 * around + 2]! - position[2]!) < 1e-3) around++;
    const last = count / around - 1;
    this.rest = new Float32Array(3 * count);
    this.weight.fill(0);
    for (let i = 0; i < count; i++) {
      const a = (Math.floor(i / around) / last) * Math.PI, b = (2 * Math.PI * (i % around)) / around, place = [-Math.cos(a), Math.sin(a) * Math.sin(b), Math.sin(a) * Math.cos(b)];
      for (let k = 0; k < 3; k++) this.rest[3 * i + k] = place[k]!, this.weight[k]! += place[k]! ** 2;
    }
  }
}
