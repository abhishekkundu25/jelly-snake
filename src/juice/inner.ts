import type { GameEvent, InnerJuice, Lump, SnakeBody, Truth } from "../contract";

/** The same as in native/src/inner.rs. */
const REACH = 128, PER = 12, LANES = 16, ROW_PER = 8, MOST_LUMPS = 16, MOST_BUBBLES = 160;
const RAINBOW = 8, LIGHT = 9;
/** Numbers of the spine in one place, and places in a width. */
const SPINE = 4, SPINE_PER = 4;
/** The sideways acceleration at which juice leans half as far as it can, in widths a second twice. */
const HALF = 60;
/** Seconds over which it is smoothed. */
const SMOOTH = 0.03;
/** The wave of a new best: widths a second. */
const WAVE_SPEED = 34;

export interface InnerKernel {
  readonly memory: WebAssembly.Memory;
  inner_dye(): number;
  inner_wave(): number;
  inner_bubble(): number;
  inner_lump(): number;
  inner_palette(): number;
  inner_worn(): number;
  inner_owner(): number;
  inner_sway(): number;
  inner_reset(kinds: number): void;
  inner_wake(): void;
  inner_step(dt: number, length: number, lumps: number, heat: number): number;
  inner_blow(count: number, at: number, wide: number, size: number): void;
}

/** A lump as it was, to know how fast it runs. */
interface Known { at: number; colour: number; phase: number; rare: boolean; seen: boolean; used: boolean }

export class Inner implements InnerJuice {
  readonly reach = REACH;
  readonly alongs = REACH * PER;
  readonly lanes = LANES;
  readonly rows = REACH * ROW_PER;
  readonly dye: Uint8Array;
  readonly wave: Float32Array;
  readonly bubbles: Float32Array;
  bubbleCount = 0;
  private readonly worn: Uint8Array;
  private readonly sway: Float32Array;
  private readonly lump: Float32Array;
  private readonly lumpColour: Int32Array;
  private readonly known: Known[] = Array.from({ length: MOST_LUMPS }, () => ({ at: 0, colour: 0, phase: 0, rare: false, seen: false, used: false }));
  /** Places and speeds of the spine in the last step, x and z in turn, and how it is pushed sideways. */
  private readonly place = new Float32Array(2 * REACH * SPINE_PER);
  private readonly speed = new Float32Array(2 * REACH * SPINE_PER);
  private readonly side = new Float32Array(REACH * SPINE_PER);
  /** How many places of the spine are known, and since how many steps. */
  private spine = 0;
  private steps = 0;
  /** Where the wave of a new best is, or below 0. */
  private best = -1;
  private seed = 1;
  private begun = false;

  constructor(private readonly kernel: InnerKernel, private readonly palette: readonly (readonly [number, number, number])[]) {
    const { buffer } = kernel.memory;
    this.dye = new Uint8Array(buffer, kernel.inner_dye(), 4 * REACH * PER * LANES);
    this.wave = new Float32Array(buffer, kernel.inner_wave(), 4 * REACH * ROW_PER);
    this.bubbles = new Float32Array(buffer, kernel.inner_bubble(), 4 * MOST_BUBBLES);
    this.worn = new Uint8Array(buffer, kernel.inner_worn(), REACH);
    this.sway = new Float32Array(buffer, kernel.inner_sway(), REACH * ROW_PER);
    this.lump = new Float32Array(buffer, kernel.inner_lump(), 6 * MOST_LUMPS);
    this.lumpColour = new Int32Array(buffer, kernel.inner_lump(), 6 * MOST_LUMPS);
    const colours = new Float32Array(buffer, kernel.inner_palette(), 32);
    palette.forEach((colour, k) => colours.set(colour, 4 * k));
    // Two colours meet in tongues that reach into each other.
    const owner = new Uint8Array(buffer, kernel.inner_owner(), REACH * PER * LANES);
    for (let c = 0; c < REACH * PER; c++)
      for (let l = 0; l < LANES; l++) {
        const s = (c + 0.5) / PER, z = (2 * l + 1) / LANES - 1;
        const at = s + 0.24 * Math.sin(3.1 * z + 2.7 * s) + 0.12 * Math.sin(7.3 * z - 5.1 * s + 1);
        owner[c + REACH * PER * l] = Math.max(0, Math.min(REACH - 1, Math.floor(at)));
      }
  }

  step(dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, events: readonly GameEvent[]): void {
    const { kernel } = this;
    this.wear(truth.colours);
    if (!this.begun) this.reset();
    let rare = false;
    for (const event of events) {
      if (event.kind === "start") this.reset();
      else if (event.kind === "best") this.best = 0;
      else if (event.kind === "gulp") {
        const { big } = event.fruit;
        ({ rare } = event.fruit);
        kernel.inner_blow(big ? 16 : 6, 0.7, 1, big ? 0.085 : 0.06);
      }
    }
    this.lean(dt, body);
    let count = 0;
    for (const lump of lumps) {
      if (count === MOST_LUMPS - 1) break;
      const known = this.recall(lump, rare);
      const speed = (lump.at - known.at) / dt;
      if (this.random() < 0.5 * dt * speed) kernel.inner_blow(1, lump.at, 0.5, 0.05);
      this.tell(count++, lump.at, known.at, lump.radius, known.rare ? RAINBOW : lump.colour, known.phase, lump.big ? 1 : 0);
      known.at = lump.at;
    }
    for (const known of this.known) (known.used &&= known.seen), (known.seen = false);
    if (this.best >= 0) {
      const was = this.best;
      this.best += WAVE_SPEED * dt;
      this.tell(count++, this.best, was, 0.8, LIGHT, 0, 2);
      if (this.best > truth.length + 1) this.best = -1;
    }
    // A few are always on their way.
    if (this.random() < 0.05 * dt * truth.length * (1 + 2 * truth.heat) && this.bubbleCount < 0.8 * truth.length) kernel.inner_blow(1, this.random() * truth.length, 0, 0.045);
    this.bubbleCount = kernel.inner_step(dt, Math.min(truth.length, REACH - 2), count, truth.heat);
  }

  private reset(): void {
    this.begun = true;
    this.steps = 0;
    this.best = -1;
    this.side.fill(0);
    this.sway.fill(0);
    for (const known of this.known) known.used = false;
    this.kernel.inner_reset(this.palette.length);
  }

  private wear(colours: readonly number[]): void {
    if (colours.length === 0) return;
    let changed = false;
    for (let k = 0; k < REACH; k++) {
      const colour = colours[Math.min(k, colours.length - 1)]!;
      if (this.worn[k] !== colour) (this.worn[k] = colour), (changed = true);
    }
    if (changed) this.kernel.inner_wake();
  }

  /** The lump that this one was in the last step: of its colour, and the nearest that was not further on. */
  private recall({ at, colour }: Lump, rare: boolean): Known {
    let best: Known | null = null, free: Known | null = null;
    for (const known of this.known) {
      if (!known.used) free ??= known;
      else if (!known.seen && known.colour === colour && known.at <= at + 0.01 && (!best || known.at > best.at)) best = known;
    }
    const own = best ?? free ?? this.known[0]!;
    if (!best) (own.at = at), (own.colour = colour), (own.phase = 6.28 * this.random()), (own.rare = rare);
    own.used = own.seen = true;
    return own;
  }

  private tell(i: number, at: number, was: number, radius: number, colour: number, phase: number, big: number): void {
    const { lump } = this, k = 6 * i;
    lump[k] = at, lump[k + 1] = was, lump[k + 2] = radius, lump[k + 4] = phase, lump[k + 5] = big;
    this.lumpColour[k + 3] = colour;
  }

  /** How strongly each place of the body is pushed sideways, from how its spine has moved. */
  private lean(dt: number, { spine, spineCount }: SnakeBody): void {
    const { place, speed, side, sway } = this, count = Math.min(spineCount, REACH * SPINE_PER);
    const soon = 1 - Math.exp(-dt / SMOOTH), known = Math.min(count, this.spine);
    for (let i = 0; i < count; i++) {
      const x = spine[SPINE * i]!, z = spine[SPINE * i + 2]!;
      const vx = (x - place[2 * i]!) / dt, vz = (z - place[2 * i + 1]!) / dt;
      // A jump, as with a new round, is no push.
      const isKnown = i < known && this.steps > 1 && Math.abs(vx) + Math.abs(vz) < 60;
      const ax = isKnown ? (vx - speed[2 * i]!) / dt : 0, az = isKnown ? (vz - speed[2 * i + 1]!) / dt : 0;
      const a = SPINE * Math.max(0, i - 1), b = SPINE * Math.min(count - 1, i + 1);
      const tx = spine[a]! - spine[b]!, tz = spine[a + 2]! - spine[b + 2]!, long = Math.hypot(tx, tz) || 1;
      side[i]! += ((ax * tz - az * tx) / long - side[i]!) * soon;
      place[2 * i] = x, place[2 * i + 1] = z;
      speed[2 * i] = i < known && this.steps > 0 ? vx : 0, speed[2 * i + 1] = i < known && this.steps > 0 ? vz : 0;
    }
    this.spine = count;
    this.steps++;
    if (count === 0) return;
    for (let r = 0; r < sway.length; r++) {
      const push = side[Math.min(count - 1, Math.round(((r + 0.5) / ROW_PER) * SPINE_PER))]!;
      sway[r] = (1.3 * push) / (Math.abs(push) + HALF);
    }
  }

  private random(): number {
    return (this.seed = (this.seed * 48271) % 2147483647) / 2147483647;
  }
}
