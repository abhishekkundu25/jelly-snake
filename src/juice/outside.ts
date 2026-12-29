import { HOLD } from "../body/gulp";
import type { Dish, Fruit, GameEvent, Juice, SnakeBody, Truth } from "../contract";

/** The same as in native/src. */
const MOST_BALLS = 1024, MOST_VERTICES = 80000, BALL = 8;
/** Numbers of the spine in one place. */
const SPINE = 4;
/** Cells of the pool in a row, and how wide one is. */
const WIDE = 312, CELL = 0.1;
/** Juice runs so far out of the field, or one would see it end just before the edge of the screen. */
const BEYOND = 0.35;
const MOST_PIECES = 160;
/** Depth that dries in a second: while one plays, and with a new round, which wants a clean table. */
const DRIES = 0.007, DRIES_FAST = 0.09, CLEANED = 2;
/** A big fruit gushes for so many seconds. */
const GUSH = 0.34;
/** A treat bursts into so many fingers of juice for what it is still worth, each of so many particles, and they fly so fast. */
const FINGERS = [0, 4, 6, 9, 13, 18], LONG = [0, 16, 22, 34, 40, 42], FAST = [0, 0.5, 0.6, 0.75, 0.95, 2.1];
/** Of a fresh one every third finger is of another colour, and so many drops of all of them shoot up and rain down again far around. */
const OTHERS = 3, RAIN = 150;
/** A treat that melts pours so much into its puddle, about so many times a second, and so far around it. */
const MELTS = { much: 1.15, early: 1.75, every: 0.07, inside: 0.45, beyond: 0.5 };
/** It is seen so much larger than the rules count it. */
const SEEN = 1.2;
/** Drops that spring up around it when it lands. */
const LANDS = 60;
/** Once the treat is gone its puddle dries sooner than other juice: so much depth in a second, for so many seconds. Then all is as it was before it came. */
const THIRST = 0.05, THIRSTY = 4;
/** So far from the middle of the head juice begins, which is swollen then. */
const SWOLLEN = 0.75;
/** The angle between two of the eleven points of its crown. */
const CROWN = (2 * Math.PI) / 11;
/** Hidden steps, and the milliseconds that one of them takes where it begins to be slow. */
const REHEARSAL = 40, SLOW = 2.5;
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
  pool_stain(): number;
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
  readonly stain: Juice["stain"];
  private readonly balls: Float32Array;
  private readonly before = new Float32Array(3 * MOST_BALLS);
  private spine = 0;
  private dish: Dish | null = null;
  private readonly pieces: Piece[] = [];
  private pieceCount = 0;
  private ends = false;
  private bursts = 40;
  private dries = DRIES;
  /** Seconds until the picture of the last round is wiped off. */
  private cleans = 0;
  /** The gush of a big fruit: seconds left, its colour, and particles that are due. */
  private gush = 0;
  /** Seconds until it gushes. */
  private held = 0;
  private gushColour = 0;
  /** The treat that bursts instead, if it is one. */
  private treat: Fruit | null = null;
  /** Seconds until the treat pours again, how much of it was there then, and whether it has landed. */
  private drips = 0;
  private wasLeft = 1;
  private hasLanded = false;
  /** Seconds for which it still dries sooner. */
  private thirst = 0;
  private due = 0;
  private undrawn = 0;
  private rehearsals = REHEARSAL;
  private took = 0;
  /** The fruit that is left at the end, if it has all colours. */
  private rare = 0;
  /** Slow devices get fewer particles. */
  private fine = 1;
  private seed = 1;

  constructor(private readonly kernel: OutsideKernel, private readonly kinds: number) {
    kernel.prepare();
    const { buffer } = kernel.memory;
    this.balls = new Float32Array(buffer, kernel.balls(), BALL * MOST_BALLS);
    this.stain = { cells: new Uint8Array(buffer, kernel.pool_stain(), 4 * WIDE * WIDE), wide: WIDE, cell: CELL };
    this.skin = {
      position: new Float32Array(buffer, kernel.shape_position(), 3 * MOST_VERTICES),
      normal: new Float32Array(buffer, kernel.shape_normal(), 3 * MOST_VERTICES),
      colour: new Uint8Array(buffer, kernel.shape_colour(), 4 * MOST_VERTICES),
      index: new Uint32Array(buffer, kernel.shape_index(), 6 * MOST_VERTICES),
      vertices: 0, indices: 0, version: 0,
    };
  }

  /**
   * One step of a hidden splash, in each picture before the first round, so that the first real one finds everything
   * compiled. It also tells how fast this device is.
   */
  private rehearse(): void {
    const { kernel } = this, done = REHEARSAL - this.rehearsals--;
    if (done === 0) for (let i = 0; i < 6; i++) this.burst(i % this.kinds, 0.6 * i - 1.5, 0.5, 0, 0, 0, 50);
    const start = performance.now();
    kernel.step(1 / 60, 0, DRIES);
    kernel.draw();
    if (done >= REHEARSAL / 2) this.took += performance.now() - start;
    if (this.rehearsals === 0) (this.fine = Math.max(0.4, Math.min(1, (SLOW * REHEARSAL) / 2 / this.took))), kernel.clear();
  }

  step(dt: number, truth: Truth, body: SnakeBody, events: readonly GameEvent[]): void {
    const { kernel } = this, { dish, head } = truth;
    if (this.dish?.halfWidth !== dish.halfWidth || this.dish.halfDepth !== dish.halfDepth || this.dish.corner !== dish.corner) {
      this.dish = { ...dish };
      kernel.clear();
      kernel.lay(dish.halfWidth + BEYOND, dish.halfDepth + BEYOND, dish.corner);
    }
    if (this.rehearsals > 0) {
      if (truth.phase === "waiting") return this.rehearse();
      this.rehearsals = 0;
      kernel.clear();
    }
    for (const event of events) {
      if (event.kind === "start") (this.ends = false), (this.pieceCount = 0), (this.dries = DRIES), (this.cleans = CLEANED), (this.gush = this.held = 0), (this.hasLanded = false), (this.thirst = 0);
      else if (event.kind === "bitten") (this.ends = true), (this.rare = truth.fruit?.rare ? truth.fruit.id : 0), (this.dries = this.cleans = this.thirst = 0), (this.pieceCount = 0), (this.bursts = this.fine * Math.max(16, Math.min(56, 2000 / truth.length)));
      else if (event.kind === "gulp") {
        const { big, rare, colour, treat } = event.fruit;
        this.gushColour = rare ? -1 : colour;
        this.treat = treat ? event.fruit : null;
        this.thirst = treat ? THIRSTY : big ? 0 : this.thirst;
        if (big || treat) (this.held = HOLD), (this.due = 0);
        else for (let i = 0; i < 4; i++) this.spit(head, 0.35 + 0.3 * this.random(), 4 + 3 * this.random());
      } else if (event.kind === "treat") (this.hasLanded = false), (this.wasLeft = 1), (this.thirst = 0);
      else if (event.kind === "melted") this.sink(event.fruit);
    }
    if (truth.treat && truth.phase === "running") this.melt(dt, truth.treat);
    if (this.held > 0 && (this.held -= dt) <= 0) this.treat ? this.shatter(this.treat, head) : (this.gush = GUSH);
    if (this.gush > 0) this.pump(dt, head);
    if (this.ends) this.watch(dt, body);
    if (!kernel.is_there()) {
      this.skin.vertices = this.skin.indices = 0;
      return;
    }
    const changed = kernel.step(dt, this.describe(dt, body, truth.phase === "running" || truth.phase === "waiting"), this.cleans > 0 ? DRIES_FAST : this.thirst > 0 && this.gush <= 0 ? THIRST : this.dries);
    this.thirst -= dt;
    this.cleans -= dt;
    this.undrawn += dt;
    if (changed && (changed !== 1 || this.undrawn >= REDRAWN)) this.show();
  }

  /** The colours have changed. */
  painted(gone: boolean): void {
    if (gone) this.kernel.clear(), (this.skin.vertices = this.skin.indices = 0), (this.pieceCount = 0);
    else if (this.kernel.is_there()) this.show();
  }

  private show(): void {
    const { kernel, skin } = this;
    this.undrawn = 0;
    kernel.draw();
    skin.vertices = kernel.shape_vertices();
    skin.indices = kernel.shape_indices();
    skin.version++;
  }

  private colour(own: number): number {
    return own < 0 || own >= this.kinds ? Math.floor(this.random() * this.kinds) : own;
  }

  /** A treat lands in a ring of drops, and then runs down into its puddle, the faster the less there is left of it. */
  private melt(dt: number, fruit: Fruit): void {
    const { kernel } = this, { x, z, colour, treat } = fruit, radius = SEEN * fruit.radius, { lands, left } = treat!;
    if (lands > 0) return;
    if (!this.hasLanded) {
      this.hasLanded = true, this.drips = 0;
      for (let i = 0; i < LANDS * this.fine; i++) {
        const way = 6.28 * this.random(), far = 3 + 4.5 * this.random(), cos = Math.cos(way), sin = Math.sin(way);
        kernel.throw(this.colour(colour), 0.8, x + radius * cos, 0.15 + 0.2 * this.random(), z + radius * sin, far * cos, 4 + 5 * this.random(), far * sin);
      }
      for (let i = 0; i < 14; i++) kernel.pour(this.colour(colour), 0.036, x + radius * Math.cos(0.45 * i), z + radius * Math.sin(0.45 * i), 0.36 + 0.16 * this.random());
    }
    if (left < 1 && (this.drips -= dt) <= 0) this.drip(fruit, left);
  }
  /** The last of it goes down where it stood. */
  private sink({ x, z, colour }: Fruit): void {
    this.thirst = THIRSTY;
    for (let i = 0; i < 5; i++) this.kernel.pour(this.colour(colour), 0.05, x + 0.3 * Math.cos(1.26 * i), z + 0.3 * Math.sin(1.26 * i), 0.55);
  }
  /** What has run down since the last time, and a drop that falls off it. */
  private drip({ x, z, radius: counted, colour }: Fruit, left: number): void {
    const { kernel } = this, radius = SEEN * counted, way = 6.28 * this.random(), cos = Math.cos(way), sin = Math.sin(way), out = radius * (MELTS.inside + (1 - MELTS.inside) * Math.sqrt(this.random())) + MELTS.beyond * (0.75 + 1.25 * (1 - left)) * (0.55 + 0.45 * Math.sin(3 * way + x) + 0.3 * Math.sin(5 * way + z));
    kernel.pour(this.colour(colour), MELTS.much * (MELTS.early * left + 2 * (1 - left) * (1 - MELTS.early / 2)) * (this.wasLeft - left), x + out * cos, z + out * sin, 0.42 + 0.2 * this.random());
    // Every third time a heavy drop falls off it.
    if (this.random() < 0.34) for (let i = 0; i < 5; i++) kernel.throw(this.colour(colour), 1, x + (0.95 * radius + 0.05 * i) * cos, 1.0 * radius + 0.05 * i, z + (0.95 * radius + 0.05 * i) * sin, 1.5 * cos, 1.4, 1.5 * sin);
    this.wasLeft = left, this.drips = MELTS.every * (0.7 + 0.6 * this.random());
  }

  /** A treat bursts where it lay: fingers of juice to all sides, long and short in turn, and the rest splashes down below. */
  private shatter({ x, z, radius, colour, treat }: Fruit, { heading, speed }: Truth["head"]): void {
    const { kernel } = this, { worth } = treat!, fingers = FINGERS[worth]!, turn = 6.28 * this.random(), each = Math.round(this.fine * LONG[worth]!), isFresh = worth === FINGERS.length - 1;
    const own = 0.25 * speed, ownX = own * Math.cos(heading), ownZ = own * Math.sin(heading);
    for (let f = 0; f < fingers; f++) {
      const way = turn + (6.28 * (f + 0.35 * this.random())) / fingers, cos = Math.cos(way), sin = Math.sin(way), isLong = f % 2 === 0, fast = FAST[worth]! * (isLong ? 8.5 + 3 * this.random() : 4.5 + 2 * this.random()), up = Math.sqrt(FAST[worth]!) * (isLong ? 7.5 : 11);
      const dye = isFresh && f % OTHERS === 1 ? this.colour(-1) : this.colour(colour);
      for (let k = 0; k < each; k++) {
        const part = 0.22 + (0.78 * (k + 1)) / each, wide = 0.42 * (1 - part) + 0.10, shake = wide * (this.random() - 0.5), out = 0.35 + 0.7 * radius * part;
        kernel.throw(dye, isFresh ? 1.4 : 1, x + out * cos - shake * sin, 0.25 + 0.6 * part + 0.3 * (this.random() - 0.5), z + out * sin + shake * cos, ownX + fast * part * cos, up * part * (0.85 + 0.3 * this.random()), ownZ + fast * part * sin);
      }
      kernel.pour(dye, 0.006 * worth, x + SEEN * radius * cos, z + SEEN * radius * sin, 0.4);
    }
    kernel.pour(this.colour(colour), 0.03 * worth, x, z, 0.9);
    if (isFresh) for (let i = 0; i < RAIN * this.fine; i += 3) {
      // Three together make a drop that one sees.
      const way = 6.28 * this.random(), far = 9 * Math.sqrt(this.random()), up = 11 + 7 * this.random(), dye = this.random() < 0.4 ? this.colour(colour) : this.colour(-1);
      for (let k = 0; k < 3; k++) kernel.throw(dye, 1.3, x + 0.4 * Math.cos(way) + 0.07 * k, 0.9 + 0.07 * k, z + 0.4 * Math.sin(way), far * Math.cos(way), up, far * Math.sin(way));
    }
  }

  /** A drop from a corner of the mouth. */
  private spit({ x, z, heading, speed }: Truth["head"], mass: number, fast: number): void {
    const side = this.random() < 0.5 ? -1 : 1, way = heading + side * (0.5 + 0.7 * this.random());
    this.kernel.throw(this.colour(this.gushColour), mass, x + 0.5 * Math.cos(way), 0.5, z + 0.5 * Math.sin(way),
      0.5 * speed * Math.cos(heading) + fast * Math.cos(way), 3 + 4 * this.random(), 0.5 * speed * Math.sin(heading) + fast * Math.sin(way));
  }

  /** A crown around the mouth, and two fans to the sides, which swing outwards and get weaker. */
  private pump(dt: number, { x, z, heading, speed }: Truth["head"]): void {
    const strong = this.gush / GUSH, isFirst = strong === 1;
    this.gush -= dt;
    this.due += this.fine * (3400 * dt * (0.35 + 0.65 * strong) + (isFirst ? 260 : 0));
    const ownX = 0.6 * speed * Math.cos(heading), ownZ = 0.6 * speed * Math.sin(heading);
    for (; this.due >= 1; this.due--) {
      const isCrown = isFirst && this.due > 60 * this.fine, side = this.due & 1 ? 1 : -1;
      const way = heading + (isCrown ? CROWN * Math.floor(this.due % 11) + 0.16 * (this.random() - 0.5) : side * (2.1 - 1.5 * strong + 0.35 * Math.sin(31 * this.gush + side) + 0.5 * (this.random() - 0.5)));
      const far = 0.5 + 0.8 * this.random(), fast = isCrown ? 8.5 * far : (3.5 + 8 * strong) * (0.75 + 0.5 * this.random()), late = this.random() * dt, shake = 0.34 * (this.random() - 0.5);
      const vx = ownX + fast * Math.cos(way), vz = ownZ + fast * Math.sin(way), vy = isCrown ? 11 * far : 4 + 8 * strong * (0.6 + 0.6 * this.random());
      this.kernel.throw(this.colour(this.gushColour), 1, x + SWOLLEN * Math.cos(way) + vx * late - shake * Math.sin(way), 0.4 + 0.35 * this.random() + vy * late, z + SWOLLEN * Math.sin(way) + vz * late + shake * Math.cos(way), vx, vy, vz);
    }
  }

  /** A piece that is gone has burst. */
  private watch(dt: number, body: SnakeBody): void {
    const { pieces } = this;
    for (let i = 0; i < this.pieceCount; i++) pieces[i]!.seen = false;
    for (const { id, colour, position } of body.pieces) {
      const own = id === this.rare ? -1 : colour;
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
        one = pieces[this.pieceCount++] ??= { id, colour: own, x, y, z, vx: 0, vy: 0, vz: 0, radius: 0, seen: true };
        (one.id = id), (one.colour = own), (one.vx = one.vy = one.vz = 0);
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
