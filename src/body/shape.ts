import { AROUND, FINEST, RING, SPOT, type Kernel } from "./kernel.ts";

/** Edge of a cell at rest. The snake is two cells wide and high. */
export const CELL = 0.5;
/** Angles from the nose to the full round body. */
const CAP = 6;
/** Rings on one cell of the body. */
const DENSE = 3;
/** Rings of a small jelly from pole to pole. */
const SMALL = 15;
export const SMALL_POINTS = SMALL * FINEST;

const HEAD_TABLES = 0, TAIL_TABLES = CAP + 1, BALL_TABLES = TAIL_TABLES + CAP + 1, CHUNK_TABLES = BALL_TABLES + SMALL;
/** Rings that never change stand at the end of the list. */
export const BALL_RINGS = 1400, CHUNK_RINGS = BALL_RINGS + SMALL;
export const SMALL_RINGS = SMALL;

/** Quadratic through -1, 0 and 1. */
const through = (c: number) => [0.5 * c * (c - 1), 1 - c * c, 0.5 * c * (c + 1)];
const slope = (c: number) => [c - 0.5, -2 * c, c + 0.5];

/** How much a point of a cross-section, -1 to 1 across and up, takes from each of the nine nodes. */
export function blend(across: number, up: number, out: Float32Array | number[] = []): Float32Array | number[] {
  const z = through(across), y = through(up);
  for (let k = 0; k < 9; k++) out[k] = z[k % 3]! * y[Math.floor(k / 3)]!;
  return out;
}

/**
 * Weights of four slices in a row for a place `t` of the way from the second to the third, and how they change.
 * A curve that passes near the slices and not through them, so that a sharp turn stays round.
 */
export function smooth(t: number, weight: number[], change: number[]): void {
  const s = 1 - t;
  weight[0] = (s * s * s) / 6;
  weight[1] = (3 * t * t * t - 6 * t * t + 4) / 6;
  weight[2] = (3 * s * s * s - 6 * s * s + 4) / 6;
  weight[3] = (t * t * t) / 6;
  change[0] = -0.5 * s * s;
  change[1] = 1.5 * t * t - 2 * t;
  change[2] = 2 * s - 1.5 * s * s;
  change[3] = 0.5 * t * t;
}

/** Slices and weights for the place `u` slices behind the nose of a snake with `last` as its last slice. */
export function place(u: number, last: number, slices: Uint32Array | number[], weight: number[], change: number[]): void {
  const j = Math.min(last - 1, Math.floor(u));
  smooth(u - j, weight, change);
  for (let k = 0; k < 4; k++) slices[k] = Math.min(last, Math.max(0, j - 1 + k));
  // Beyond an end the snake goes straight on.
  if (j === 0) fold(weight, 0, 1, 2), fold(change, 0, 1, 2);
  if (j === last - 1) fold(weight, 3, 2, 1), fold(change, 3, 2, 1);
}

function fold(list: number[], beyond: number, end: number, before: number): void {
  list[end]! += 2 * list[beyond]!;
  list[before]! -= list[beyond]!;
  list[beyond] = 0;
}

function writeTable(kernel: Kernel, table: number, radius: number, along: number, outward: number, points: number): void {
  const size = Math.hypot(along, outward);
  for (let p = 0; p < points; p++) {
    const angle = (2 * Math.PI * p) / points, z = Math.cos(angle), y = Math.sin(angle), at = SPOT * (table * FINEST + p);
    const [bz, by, sz, sy] = [through(radius * z), through(radius * y), slope(radius * z), slope(radius * y)];
    for (let k = 0; k < 9; k++) {
      const i = k % 3, j = Math.floor(k / 3);
      // One cell is half of the way from -1 to 1, and rings count in cells too.
      kernel.tables.set([bz[i]! * by[j]!, sz[i]! * by[j]!, bz[i]! * sy[j]!], at + 3 * k);
    }
    kernel.tables.set([along / size, (outward * z) / size, (outward * y) / size], at + 27);
  }
}

function writeRing(kernel: Kernel, ring: number, slices: readonly number[], weight: readonly number[], change: readonly number[], table: number, points: number): void {
  kernel.ringPlace.set(slices, RING * ring);
  kernel.rings.set(weight, RING * ring + 4);
  kernel.rings.set(change, RING * ring + 8);
  kernel.ringPlace[RING * ring + 12] = table;
  kernel.ringPlace[RING * ring + 13] = points;
}

export function writeShapes(kernel: Kernel): void {
  for (let i = 0; i <= CAP; i++) {
    const angle = (i / CAP) * (Math.PI / 2);
    writeTable(kernel, HEAD_TABLES + i, Math.sin(angle), -Math.cos(angle), Math.sin(angle), AROUND);
    writeTable(kernel, TAIL_TABLES + i, Math.sin(angle), Math.cos(angle), Math.sin(angle), AROUND);
  }
  // A ball for the fruit, and a rounded piece of the snake: the same with flatter ends.
  for (const [tables, rings, round] of [[BALL_TABLES, BALL_RINGS, 1], [CHUNK_TABLES, CHUNK_RINGS, 0.62]] as const) {
    for (let i = 0; i < SMALL; i++) {
      const angle = (i / (SMALL - 1)) * Math.PI, sin = Math.max(0, Math.sin(angle)), cos = Math.cos(angle);
      const radius = sin ** round, along = -Math.sign(cos) * Math.abs(cos) ** round, power = 2 / round - 1;
      writeTable(kernel, tables + i, radius, Math.sign(along) * Math.abs(along) ** power, radius ** power, FINEST);
      writeRing(kernel, rings + i, [0, 1, 2, 2], [...through(along), 0], [...slope(along), 0], tables + i, FINEST);
    }
  }
}

/** Triangles between rings that follow each other. All before `from` are there already. */
export function weave(out: Uint32Array | number[], rings: number, points: number, from = 0): number {
  let n = from > 0 ? 3 * points * (2 * from - 1) : 0;
  for (let r = from; r + 1 < rings; r++)
    for (let p = 0; p < points; p++) {
      const a = r * points + p, b = r * points + ((p + 1) % points), c = a + points, d = b + points;
      // At the poles one of the two has no size.
      if (r > 0) out[n++] = a, out[n++] = b, out[n++] = c;
      if (r + 2 < rings) out[n++] = b, out[n++] = d, out[n++] = c;
    }
  return n;
}

const weight = [0, 0, 0, 0], change = [0, 0, 0, 0], slices = [0, 0, 0, 0];

/**
 * Rings of a snake with so many cells along it, and the places of their points at rest. Returns how many rings. `before` is
 * for how many cells that was done last: all but the rings near the end are the same then.
 */
export function layRings(kernel: Kernel, cells: number, rest: Float32Array, before = 0): number {
  const known = before > 0 ? CAP + DENSE * Math.max(0, Math.min(before, cells) - 3) : 0;
  let ring = 0;
  const add = (u: number, table: number, radius: number) => {
    if (ring < known) return void ring++;
    place(u, cells, slices, weight, change);
    writeRing(kernel, ring, slices, weight, change, table, AROUND);
    for (let p = 0; p < AROUND; p++) {
      const angle = (2 * Math.PI * p) / AROUND, at = 3 * (ring * AROUND + p);
      rest[at] = u * CELL - 0.5;
      rest[at + 1] = 0.5 * radius * Math.cos(angle);
      rest[at + 2] = 0.5 * radius * Math.sin(angle);
    }
    ring++;
  };
  for (let i = 0; i < CAP; i++) add(1 - Math.cos((i / CAP) * (Math.PI / 2)), HEAD_TABLES + i, Math.sin((i / CAP) * (Math.PI / 2)));
  for (let i = 0; i <= (cells - 2) * DENSE; i++) add(1 + i / DENSE, HEAD_TABLES + CAP, 1);
  for (let i = CAP - 1; i >= 0; i--) add(cells - 1 + Math.cos((i / CAP) * (Math.PI / 2)), TAIL_TABLES + i, Math.sin((i / CAP) * (Math.PI / 2)));
  return ring;
}

export const mostRings = (cells: number) => 2 * CAP + (cells - 2) * DENSE + 1;
