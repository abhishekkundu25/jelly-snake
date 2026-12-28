import type { Dish, GameEvent, Juice, SnakeBody, Truth } from "../contract";

/** The same as in native/src. */
const MOST_BALLS = 1024, MOST_VERTICES = 60000, BALL = 8;
/** Numbers of the spine in one place. */
const SPINE = 4;
const MOST_PIECES = 160;
/** Depth that dries in a second: while one plays, and with a new round, which wants a clean table. */
const DRIES = 0.007, DRIES_FAST = 0.06;
/** Surfaces that only dry are drawn anew this often. */
const REDRAWN = 1 / 15;

export interface OutsideKernel {
  readonly memory: WebAssembly.Memory;
  prepare(): void;
  balls(): number;
  lay(wide: number, deep: number, corner: number): void;
  clear(): void;
  throw(colour: number, mass: number, x: number, y: number, z: number, vx: number, vy: number, vz: number): void;
  pour(colour: number, volume: number, x: number, z: number, radius: number): void;
  is_there(): boolean;
  step(dt: number, balls: number, dries: number): number;
  draw(): void;
  shape_position(): number;
  shape_normal(): number;
  shape_colour(): number;
  shape_index(): number;
  shape_vertices(): number;
  shape_indices(): number;
}

interface Piece { id: number; colour: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; radius: number; seen: boolean }
type Shape = { -readonly [K in keyof Juice["skin"]]: Juice["skin"][K] };

/** Juice outside the snake: it gushes out at a big bite, and at the end every piece of the snake bursts into its own colour. */
export class Outside {
  readonly skin: Shape;
  private readonly balls: Float32Array;
  private readonly before = new Float32Array(3 * MOST_BALLS);
  private spine = 0;
  private dish: Dish | null = null;
  private readonly pieces: Piece[] = [];
  private pieceCount = 0;
  private ends = false;
  private bursts = 40;
  private dries = DRIES;
  /** The gush of a big fruit: seconds left, its colour, and particles that are due. */
  private gush = 0;
  private gushColour = 0;
  private due = 0;
  private undrawn = 0;
  private seed = 1;

  constructor(private readonly kernel: OutsideKernel, private readonly kinds: number) {
    kernel.prepare();
    const { buffer } = kernel.memory;
    this.balls = new Float32Array(buffer, kernel.balls(), BALL * MOST_BALLS);
    this.skin = {
      position: new Float32Array(buffer, kernel.shape_position(), 3 * MOST_VERTICES),
      normal: new Float32Array(buffer, kernel.shape_normal(), 3 * MOST_VERTICES),
      colour: new Uint8Array(buffer, kernel.shape_colour(), 4 * MOST_VERTICES),
      index: new Uint32Array(buffer, kernel.shape_index(), 6 * MOST_VERTICES),
      vertices: 0, indices: 0, version: 0,
    };
  }

  /** Runs through a hidden splash, so that the first real one finds everything compiled. */
  rehearse(): void {
    this.kernel.lay(8, 8, 2);
    for (let i = 0; i < 6; i++) this.burst(i % this.kinds, 0.6 * i - 1.5, 0.5, 0, 0, 0, 40);
    for (let i = 0; i < 45; i++) this.kernel.step(1 / 60, 0, DRIES), this.kernel.draw();
    this.kernel.clear();
    this.dish = null;
  }

  step(dt: number, truth: Truth, body: SnakeBody, events: readonly GameEvent[]): void {
    const { kernel } = this, { dish, head } = truth;
    if (this.dish?.halfWidth !== dish.halfWidth || this.dish.halfDepth !== dish.halfDepth || this.dish.corner !== dish.corner) {
      this.dish = { ...dish };
      kernel.clear();
      kernel.lay(dish.halfWidth, dish.halfDepth, dish.corner);
    }
    for (const event of events) {
      if (event.kind === "start") (this.ends = false), (this.pieceCount = 0), (this.dries = DRIES_FAST), (this.gush = 0);
      else if (event.kind === "bitten") (this.ends = true), (this.dries = 0), (this.pieceCount = 0), (this.bursts = Math.max(20, Math.min(56, Math.round(2600 / truth.length))));
      else if (event.kind === "gulp") {
        const { big, rare, colour } = event.fruit;
        this.dries = DRIES;
        this.gushColour = rare ? -1 : colour;
        if (big) (this.gush = 0.26), (this.due = 0);
        else for (let i = 0; i < 4; i++) this.spit(head, 0.35 + 0.3 * this.random(), 4 + 3 * this.random());
      }
    }
    if (this.gush > 0) this.pump(dt, head);
    if (this.ends) this.watch(dt, body);
    if (!kernel.is_there()) {
      this.skin.vertices = this.skin.indices = 0;
      return;
    }
    const changed = kernel.step(dt, this.describe(dt, body, truth.phase === "running" || truth.phase === "waiting"), this.dries);
    this.undrawn += dt;
    if (!changed || (changed === 1 && this.undrawn < REDRAWN)) return;
    this.undrawn = 0;
    kernel.draw();
    this.skin.vertices = kernel.shape_vertices();
    this.skin.indices = kernel.shape_indices();
    this.skin.version++;
  }

  private colour(own: number): number {
    return own < 0 || own >= this.kinds ? Math.floor(this.random() * this.kinds) : own;
  }

  /** A drop from a corner of the mouth. */
  private spit({ x, z, heading, speed }: Truth["head"], mass: number, fast: number): void {
    const side = this.random() < 0.5 ? -1 : 1, way = heading + side * (0.5 + 0.7 * this.random());
    this.kernel.throw(this.colour(this.gushColour), mass, x + 0.5 * Math.cos(way), 0.5, z + 0.5 * Math.sin(way),
      0.5 * speed * Math.cos(heading) + fast * Math.cos(way), 3 + 4 * this.random(), 0.5 * speed * Math.sin(heading) + fast * Math.sin(way));
  }

  /** Two jets out of the mouth, which swing outwards and get weaker. */
  private pump(dt: number, { x, z, heading, speed }: Truth["head"]): void {
    const strong = this.gush / 0.26;
    this.gush -= dt;
    this.due += 3400 * dt * (0.5 + 0.5 * strong);
    for (; this.due >= 1; this.due--) {
      const side = this.due & 1 ? 1 : -1, way = heading + side * (1.9 - 1.3 * strong + 0.16 * (this.random() - 0.5));
      const fast = (5 + 6.5 * strong) * (0.9 + 0.2 * this.random()), late = this.random() * dt;
      const vx = 0.6 * speed * Math.cos(heading) + fast * Math.cos(way), vz = 0.6 * speed * Math.sin(heading) + fast * Math.sin(way), vy = 4 + 7 * strong * (0.75 + 0.35 * this.random());
      this.kernel.throw(this.colour(this.gushColour), 1, x + 0.6 * Math.cos(way) + vx * late + 0.3 * (this.random() - 0.5), 0.55 + vy * late, z + 0.6 * Math.sin(way) + vz * late + 0.3 * (this.random() - 0.5), vx, vy, vz);
    }
  }

  /** A piece that is gone has burst. */
  private watch(dt: number, body: SnakeBody): void {
    const { pieces } = this;
    for (let i = 0; i < this.pieceCount; i++) pieces[i]!.seen = false;
    for (const { id, colour, position } of body.pieces) {
      // Above 0 is the fruit in the dish.
      if (id >= 0) continue;
      let x = 0, y = 0, z = 0, count = 0;
      for (let k = 3; k < position.length; k += 12) (x += position[k]!), (y += position[k + 1]!), (z += position[k + 2]!), count++;
      if (count === 0) continue;
      (x /= count), (y /= count), (z /= count);
      let one: Piece | undefined;
      for (let i = 0; i < this.pieceCount && !one; i++) if (pieces[i]!.id === id) one = pieces[i];
      if (one) {
        (one.vx = (x - one.x) / dt), (one.vy = (y - one.y) / dt), (one.vz = (z - one.z) / dt);
      } else {
        if (this.pieceCount === MOST_PIECES) continue;
        one = pieces[this.pieceCount++] ??= { id, colour, x, y, z, vx: 0, vy: 0, vz: 0, radius: 0, seen: true };
        (one.id = id), (one.colour = colour), (one.vx = one.vy = one.vz = 0);
        one.radius = Math.min(0.7, Math.hypot(position[0]! - x, position[1]! - y, position[2]! - z));
      }
      (one.x = x), (one.y = y), (one.z = z), (one.seen = true);
    }
    for (let i = this.pieceCount - 1; i >= 0; i--) {
      const one = pieces[i]!;
      if (one.seen) continue;
      this.burst(one.colour, one.x, one.y, one.z, one.vx, one.vz, this.bursts);
      pieces[i] = pieces[--this.pieceCount]!;
      pieces[this.pieceCount] = one;
    }
  }

  /** Fingers of juice fly out to all sides, each drawn out by its own speed, and a blot stays where it was. */
  private burst(own: number, x: number, y: number, z: number, vx: number, vz: number, count: number): void {
    const { kernel } = this, fingers = 5 + Math.floor(3 * this.random()), turn = 6.28 * this.random(), each = Math.ceil(count / fingers);
    const fast = Math.hypot(vx, vz), calm = Math.min(1, 6 / (fast + 0.01)) * 0.5;
    for (let f = 0; f < fingers; f++) {
      const way = turn + (6.28 * (f + 0.6 * this.random())) / fingers, far = 2.5 + 5.5 * this.random(), up = 4 + 8 * this.random();
      for (let k = 0; k < each; k++) {
        const part = 0.25 + (0.75 * (k + 1)) / each, shake = () => 0.12 * (this.random() - 0.5);
        kernel.throw(this.colour(own), 1, x + 0.55 * part * Math.cos(way) + shake(), Math.max(0.1, y + 0.4 * (part - 0.5) + shake()), z + 0.55 * part * Math.sin(way) + shake(),
          calm * vx + far * part * Math.cos(way), up * part, calm * vz + far * part * Math.sin(way));
      }
      if (y < 1.2) kernel.pour(this.colour(own), 0.012, x + 0.5 * Math.cos(way), z + 0.5 * Math.sin(way), 0.3);
    }
    if (y < 1.2) kernel.pour(this.colour(own), 0.045, x, z, 0.55);
  }

  /** Tells what juice runs along: the spine as long as there is a snake, and all single jellies. */
  private describe(dt: number, { spine, spineCount, pieces }: SnakeBody, isWhole: boolean): number {
    const { balls, before } = this, count = isWhole ? Math.min(spineCount, MOST_BALLS - pieces.length) : 0;
    let n = 0;
    const put = (x: number, y: number, z: number, radius: number, joined: number, isKnown: boolean) => {
      const k = BALL * n, b = 3 * n++;
      const fast = (now: number, was: number) => (isKnown ? Math.max(-25, Math.min(25, (now - was) / dt)) : 0);
      balls[k] = x, balls[k + 1] = y, balls[k + 2] = z, balls[k + 3] = radius;
      balls[k + 4] = fast(x, before[b]!), balls[k + 5] = fast(y, before[b + 1]!), balls[k + 6] = fast(z, before[b + 2]!), balls[k + 7] = joined;
      before[b] = x, before[b + 1] = y, before[b + 2] = z;
    };
    for (let i = 0; i < count; i++) put(spine[SPINE * i]!, spine[SPINE * i + 1]!, spine[SPINE * i + 2]!, spine[SPINE * i + 3]!, i < count - 1 ? 1 : 0, i < this.spine);
    this.spine = count;
    if (!isWhole) for (let i = 0; i < this.pieceCount; i++) {
      const { x, y, z, radius } = this.pieces[i]!;
      put(x, y, z, radius, 0, false);
    }
    return n;
  }

  private random(): number {
    return (this.seed = (this.seed * 48271) % 2147483647) / 2147483647;
  }
}
