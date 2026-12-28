import { cross, dot, from, normalize, type Triple } from "./vector";

export type Point = readonly [number, number, number];
/** How a skin looks at one of its points. */
export interface Paint {
  /** The dye as bytes, or the fruit's own. */
  readonly dye?: Point;
  readonly sugar?: number;
  readonly glow?: number;
  readonly milk?: number;
  /** How little it mirrors, 0 to 1. */
  readonly matt?: number;
}
type Painter = (x: number, y: number, z: number) => Paint;

/** A point of a ball of radius 1 goes to another place. */
type Move = (x: number, y: number, z: number) => Point;

/** Jelly, and what grows on it: closed skins and thin leaves, put together point by point. */
export class Shape {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly index: number[] = [];
  readonly paint: Paint[] = [];
  /** Of what grows: red, green, blue, and for a leaf how far across, from 1 to 2. */
  readonly green: number[] = [];
  /** For a leaf how far along and across a point is, and 1 if it has veins. */
  readonly place: number[] = [];
  /** Where a skin comes back to its first points: those look the same way. */
  readonly seams: number[] = [];

  /**
   * A closed skin of rings from one end to the other. All points of the first ring are one, and so are those of the last,
   * unless it `isRing` and ends where it began. `painted` is what `paint` is asked with instead of the place.
   */
  skin(rows: number, round: number, at: (row: number, turn: number) => Point, paint: Painter = () => ({}), { painted, isRing = false }: { painted?: (row: number, turn: number) => Point; isRing?: boolean } = {}): this {
    const first = this.position.length / 3, start = this.index.length;
    for (let r = 0; r <= rows; r++) for (let i = 0; i <= round; i++) {
      const place = at(r / rows, i / round), k = first + r * (round + 1) + i, below = k + round + 1;
      const asked = painted ? painted(r / rows, i / round) : place;
      this.position.push(place[0], place[1], place[2]);
      this.paint.push(paint(asked[0], asked[1], asked[2]));
      this.seams.push(isRing ? first + (r % rows) * (round + 1) + (i % round) : r === 0 ? first : r === rows ? first + rows * (round + 1) : i === round ? k - round : k);
      if (r === rows || i === round) continue;
      if (isRing || r > 0) this.index.push(k, k + 1, below);
      if (isRing || r + 1 < rows) this.index.push(k + 1, below + 1, below);
    }
    // Whichever way it was wound, its outside is outside.
    let room = 0;
    const { index, position: p } = this;
    for (let i = start; i < index.length; i += 3) {
      const a = 3 * index[i]!, b = 3 * index[i + 1]!, c = 3 * index[i + 2]!;
      room += p[a]! * (p[b + 1]! * p[c + 2]! - p[b + 2]! * p[c + 1]!) + p[a + 1]! * (p[b + 2]! * p[c]! - p[b]! * p[c + 2]!) + p[a + 2]! * (p[b]! * p[c + 1]! - p[b + 1]! * p[c]!);
    }
    if (room < 0) for (let i = start; i < index.length; i += 3) {
      const first = index[i]!;
      index[i] = index[i + 1]!, index[i + 1] = first;
    }
    return this;
  }

  /** A ball around `middle`, with each of its points moved. `twist` turns it from pole to pole, and `paint` is asked with the points of the ball. */
  ball(middle: Point, move: Move, { rows = 22, round = 34, twist = 0, paint }: { rows?: number; round?: number; twist?: number; paint?: Painter } = {}): this {
    const point = (row: number, turn: number): Point => {
      const a = Math.PI * row, b = 2 * Math.PI * (turn + twist * row), sin = Math.sin(a);
      return [sin * Math.cos(b), Math.cos(a), sin * Math.sin(b)];
    };
    return this.skin(rows, round, (row, turn) => {
      const at = point(row, turn), to = move(at[0], at[1], at[2]);
      return [middle[0] + to[0], middle[1] + to[1], middle[2] + to[2]];
    }, paint, { painted: point });
  }

  /** What a line turns into when it goes round: `line` has points from the middle on top down to the one below, each with how far out and how high. */
  turned(line: readonly (readonly [number, number])[], paint?: Painter, round = 72): this {
    return this.skin(line.length - 1, round, (row, turn) => {
      const [out, up] = line[Math.round(row * (line.length - 1))]!, angle = 2 * Math.PI * turn;
      return [out * Math.cos(angle), up, out * Math.sin(angle)];
    }, paint);
  }

  /** A roll along a line that lies flat, `thick` at each part of it. `paint` is asked with how far along, how high and how far round. */
  roll(points: readonly Point[], thick: (part: number) => number, { rows = 40, round = 22, twist = 0, paint }: { rows?: number; round?: number; twist?: number; paint?: Painter } = {}): this {
    const way = through(points), places = Array.from({ length: rows + 1 }, (_, i) => way.at(i / rows)), aheads = Array.from({ length: rows + 1 }, (_, i) => way.ahead(i / rows));
    return this.skin(rows, round, (row, turn) => {
      const i = Math.round(row * rows), [x, y, z] = places[i]!, [ax, , az] = aheads[i]!, flat = Math.hypot(ax, az) || 1, angle = 2 * Math.PI * (turn + twist * row), out = thick(row) * Math.cos(angle);
      return [x - (az / flat) * out, y + thick(row) * Math.sin(angle), z + (ax / flat) * out];
    }, paint, { painted: (row, turn) => [row, Math.sin(2 * Math.PI * (turn + twist * row)), turn] });
  }

  /** A stalk through some points, a little thicker at its end. */
  stalk(points: readonly Point[], colour: Point, thick = 0.055): this {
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
        this.green.push(...colour, 0), this.place.push(0, 0, 0);
        if (i === LONG || k === ROUND) continue;
        const a = first + i * (ROUND + 1) + k, b = a + ROUND + 1;
        this.index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return this;
  }

  /** A leaf that goes from a point along x and z, bends down at its end and is folded along the middle. */
  leaf(from: Point, turn: number, long: number, colour: Point, wide = 0.42, { rise = 0.45, bend = 0.75 } = {}): this {
    const ALONG = 20, ACROSS = 10;
    return this.sheet(ALONG, ACROSS, (t, v) => {
      const cx = Math.cos(turn), cz = Math.sin(turn), half = wide * long * Math.sin(Math.PI * t ** 0.8) * (1 - 0.2 * t), along = long * t, across = v * half;
      const lean = rise - 2 * bend * t, fold = -0.35 * Math.sign(v), size = Math.hypot(lean, 1, fold);
      return {
        at: [from[0] + cx * along - cz * across, from[1] + long * (rise * t - bend * t * t) + 0.30 * Math.abs(across), from[2] + cz * along + cx * across],
        look: [(-lean * cx - fold * cz) / size, 1 / size, (-lean * cz + fold * cx) / size], colour, vein: 1.5 + v / 2,
      };
    }, true);
  }

  /** Anything thin: `at` is asked with how far along, 0 to 1, and how far across, -1 to 1. */
  sheet(along: number, across: number, point: (t: number, v: number) => { at: Point; look: Point; colour: Point; vein: number }, hasVeins = false): this {
    const first = this.position.length / 3;
    for (let i = 0; i <= along; i++) for (let k = 0; k <= across; k++) {
      const { at, look, colour, vein } = point(i / along, (2 * k) / across - 1), a = first + i * (across + 1) + k, b = a + across + 1;
      this.position.push(...at), this.normal.push(...look), this.green.push(...colour, vein), this.place.push(i / along, (2 * k) / across - 1, hasVeins ? 1 : 0);
      if (i < along && k < across) this.index.push(a, a + 1, b, b, a + 1, b + 1);
    }
    return this;
  }

  /** The way the skins look at each of their points: that of the triangles there, by their size. */
  normals(position: Float32Array): Float32Array {
    const { index, seams } = this, sum = new Float32Array(position.length), normal = new Float32Array(position.length);
    for (let i = 0; i < index.length; i += 3) {
      const a = 3 * index[i]!, b = 3 * index[i + 1]!, c = 3 * index[i + 2]!;
      const x1 = position[c]! - position[b]!, y1 = position[c + 1]! - position[b + 1]!, z1 = position[c + 2]! - position[b + 2]!, x2 = position[a]! - position[b]!, y2 = position[a + 1]! - position[b + 1]!, z2 = position[a + 2]! - position[b + 2]!;
      const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2;
      for (let k = i; k < i + 3; k++) {
        const at = 3 * seams[index[k]!]!;
        sum[at]! += x, sum[at + 1]! += y, sum[at + 2]! += z;
      }
    }
    for (let i = 0; i < seams.length; i++) {
      const at = 3 * seams[i]!, long = Math.hypot(sum[at]!, sum[at + 1]!, sum[at + 2]!) || 1;
      for (let k = 0; k < 3; k++) normal[3 * i + k] = sum[at + k]! / long;
    }
    return normal;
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
