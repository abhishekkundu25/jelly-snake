import type { Fruit, GameEvent, Lump, SnakeBody, Truth } from "../../contract";

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
interface Piece { id: number; colour: number; position: Float32Array; normal: Float32Array; index: Uint32Array; x: number; y: number; z: number; vx: number; vy: number; vz: number; bursts: number }

const SPACING = 0.05, RINGS = 6, SIDES = 28, FULL = 6000;

/** Plays the game by itself, without physics: a snake that swims in bends, eats, and falls apart when told to. */
export class Actor {
  readonly events: GameEvent[] = [];
  readonly lumps: Mutable<Lump>[] = [];
  readonly truth: Mutable<Truth>;
  readonly body: Mutable<SnakeBody> & { pieces: Piece[] };
  private readonly way = new Float32Array(2 * FULL);
  private clock = 0;
  private eaten = 0;
  private falling = -1;
  private next = 1000;

  constructor(length: number) {
    const count = Math.ceil((length + 30) / SPACING);
    this.truth = {
      phase: "running", dish: { halfWidth: 12, halfDepth: 7.5, corner: 2 }, way: this.way, count, spacing: SPACING,
      head: { x: 0, z: 0, heading: 0, speed: 8 }, length, score: 0, best: 0, heat: 0,
      colours: Array.from({ length: Math.ceil(length) }, (_, k) => (k * 5 + (k >> 2)) % 6), fruit: null, press: { depth: 0, against: "none", x: 0, z: 0 },
    };
    const vertices = RINGS * 130 * SIDES;
    const index = new Uint32Array(6 * vertices), rest = new Float32Array(3 * vertices);
    for (let r = 0, k = 0; r < RINGS * 130 - 1; r++)
      for (let i = 0; i < SIDES; i++) {
        const a = r * SIDES + i, b = r * SIDES + ((i + 1) % SIDES);
        index.set([a, a + SIDES, b, b, a + SIDES, b + SIDES], k), (k += 6);
      }
    this.body = {
      skin: { position: new Float32Array(3 * vertices), normal: new Float32Array(3 * vertices), rest, index, vertices: 0, indices: 0, version: 1 },
      spine: new Float32Array(4 * 4 * 130), spineCount: 0, pieces: [], touches: [],
      face: { left: new Float32Array(3), right: new Float32Array(3), ahead: new Float32Array(3), up: new Float32Array(3) },
      step() {},
    };
    for (let i = 0; i < count; i++) this.way.set([-i * SPACING, 0], 2 * i);
    for (let i = 0; i < 400; i++) this.step(1 / 60);
    this.events.length = 0;
  }

  eat(big = false, rare = false, colour = this.eaten % 6): void {
    const { x, z } = this.truth.head;
    const fruit: Fruit = { id: ++this.eaten, x, z, radius: big ? 0.62 : 0.4, colour, big, rare };
    this.events.push({ kind: "gulp", fruit });
    this.lumps.push({ at: 0, radius: fruit.radius, colour, big });
  }

  /** The end: a piece bursts every so often, from the tail to the head. */
  fall(): void {
    this.truth.phase = "bitten";
    this.falling = 0;
    this.events.push({ kind: "bitten", against: "self" });
    const { spine } = this.body, count = Math.floor(this.truth.length);
    for (let k = 0; k < count; k++) {
      const at = 4 * Math.min(4 * k + 2, this.body.spineCount - 1);
      this.body.pieces.push({ ...ball(), id: this.next++, colour: this.truth.colours[k]!, x: spine[at]!, y: spine[at + 1]!, z: spine[at + 2]!, vx: 0, vy: 0, vz: 0, bursts: 0.15 + (1.25 * (count - k)) / count });
    }
  }

  private fly(dt: number): void {
    this.falling += dt;
    const { pieces } = this.body;
    for (let k = pieces.length - 1; k >= 0; k--) {
      const one = pieces[k]!, was = one.bursts;
      one.bursts -= dt;
      if (one.bursts < 0) {
        pieces.splice(k, 1);
        continue;
      }
      if (one.bursts < 0.28 && was >= 0.28) (one.vy = 6 + 3 * Math.sin(one.id * 7)), (one.vx = 2.5 * Math.sin(one.id * 3.7)), (one.vz = 2.5 * Math.cos(one.id * 5.1));
      if (one.bursts < 0.28) (one.vy -= 35 * dt), (one.x += one.vx * dt), (one.y = Math.max(0.45, one.y + one.vy * dt)), (one.z += one.vz * dt);
      for (let i = 0; i < one.normal.length; i += 3) one.position.set([one.x + 0.5 * one.normal[i]!, one.y + 0.45 * one.normal[i + 1]!, one.z + 0.5 * one.normal[i + 2]!], i);
    }
    if (pieces.length === 0 && this.truth.phase === "bitten") (this.truth.phase = "over"), this.events.push({ kind: "over", score: 12, isBest: false, missing: 3 });
  }

  step(dt: number): void {
    const { truth, way, body } = this;
    this.clock += dt;
    if (this.falling >= 0) return this.fly(dt);
    const head = truth.head as Mutable<Truth["head"]>, { x, z } = head, t = this.clock;
    // Bends, now this way and now that, and home again from the rim.
    let turn = 5.5 * Math.sin(1.9 * t) * Math.sin(0.43 * t + 1);
    const { halfWidth, halfDepth } = truth.dish, near = Math.max(Math.abs(x) / halfWidth, Math.abs(z) / halfDepth);
    if (near > 0.7) {
      const side = Math.sin(Math.atan2(-z, -x) - head.heading);
      turn += (side > 0 ? 1 : -1) * Math.min(1, (near - 0.7) / 0.12) * 9;
    }
    const most = head.speed / 0.85;
    head.heading += Math.max(-most, Math.min(most, turn)) * dt;
    let left = head.speed * dt;
    const oldX = way[0]!, oldZ = way[1]!;
    head.x += Math.cos(head.heading) * left, head.z += Math.sin(head.heading) * left;
    left = Math.hypot(head.x - oldX, head.z - oldZ);
    // Laid out anew, evenly spaced from the head.
    const old = way.slice(0, 2 * truth.count);
    for (let i = 0; i < truth.count; i++) {
      const u = i * SPACING - left;
      if (u <= 0) way.set([head.x + ((oldX - head.x) * i * SPACING) / left, head.z + ((oldZ - head.z) * i * SPACING) / left], 2 * i);
      else {
        const k = Math.min(truth.count - 2, Math.floor(u / SPACING)), f = u / SPACING - k;
        way[2 * i] = old[2 * k]! * (1 - f) + old[2 * k + 2]! * f, way[2 * i + 1] = old[2 * k + 1]! * (1 - f) + old[2 * k + 3]! * f;
      }
    }
    for (const lump of this.lumps) lump.at += Math.max(18, truth.length / 0.9) * dt;
    while (this.lumps.length > 0 && this.lumps[0]!.at > truth.length) {
      const { colour, big } = this.lumps.shift()!, gain = big ? 3 : 1;
      truth.length += gain;
      truth.colours = [...truth.colours, ...Array.from({ length: gain }, () => colour)];
      this.events.push({ kind: "grown", gain, colour, big });
    }
    this.shape(body, truth);
  }

  private shape(body: Mutable<SnakeBody>, { way, length, count }: Truth): void {
    const at = (s: number): [number, number] => {
      const i = Math.min(count - 1, Math.round(s / SPACING));
      return [way[2 * i]!, way[2 * i + 1]!];
    };
    const wide = (s: number) => {
      const head = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, s / 0.5)) ** 2)), tail = Math.min(1, Math.max(0, (length - s) / 2.2)) ** 0.5;
      const lump = this.lumps.reduce((sum, one) => sum + 0.28 * one.radius * Math.exp(-(((s - one.at) / 0.5) ** 2)), 0);
      return 0.5 * head * tail + lump;
    };
    const { skin } = body, rings = Math.min(RINGS * 128, Math.ceil(length * RINGS) + 1);
    for (let r = 0; r < rings; r++) {
      const s = Math.min(length, r / RINGS), [x, z] = at(s), a = at(Math.max(0, s - 0.1)), b = at(s + 0.1);
      const tx = a[0] - b[0], tz = a[1] - b[1], long = Math.hypot(tx, tz) || 1, nx = tz / long, nz = -tx / long, half = wide(s);
      for (let i = 0; i < SIDES; i++) {
        const angle = (2 * Math.PI * i) / SIDES, across = Math.cos(angle), up = Math.sin(angle), k = 3 * (r * SIDES + i);
        skin.position[k] = x + nx * across * half, skin.position[k + 1] = 0.46 * Math.min(1, 2 * half) + 0.92 * up * half, skin.position[k + 2] = z + nz * across * half;
        skin.normal[k] = nx * across, skin.normal[k + 1] = up, skin.normal[k + 2] = nz * across;
        skin.rest[k] = s, skin.rest[k + 1] = 0.5 * across, skin.rest[k + 2] = 0.5 * up;
      }
    }
    (skin as { vertices: number }).vertices = rings * SIDES;
    (skin as { indices: number }).indices = (rings - 1) * SIDES * 6;
    body.spineCount = Math.min(4 * 128, Math.floor(length * 4) + 1);
    for (let i = 0; i < body.spineCount; i++) {
      const [x, z] = at(i / 4), half = wide(i / 4);
      body.spine.set([x, 0.46 * Math.min(1, 2 * half), z, half], 4 * i);
    }
  }
}

function ball(): Pick<Piece, "position" | "normal" | "index"> {
  const rows = 9, sides = 14, normal: number[] = [], index: number[] = [];
  for (let r = 0; r <= rows; r++)
    for (let i = 0; i < sides; i++) {
      const a = (Math.PI * r) / rows, b = (2 * Math.PI * i) / sides;
      normal.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
      if (r < rows) index.push(r * sides + i, r * sides + ((i + 1) % sides), (r + 1) * sides + i, r * sides + ((i + 1) % sides), (r + 1) * sides + ((i + 1) % sides), (r + 1) * sides + i);
    }
  return { position: new Float32Array(normal.length), normal: Float32Array.from(normal), index: Uint32Array.from(index) };
}
