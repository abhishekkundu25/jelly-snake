import { seenAt } from "../body/gulp";
import type { GameEvent, InnerJuice, Lump, SnakeBody, Truth } from "../contract";

/** The same as in native/src/inner.rs. */
const REACH = 128, PER = 12, LANES = 16, ROW_PER = 8, MOST_LUMPS = 16, MOST_BUBBLES = 160;
const RAINBOW = 8, LIGHT = 9;
/** Places of the spine in a width. */
const SPINE_PER = 4;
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
  inner_worn(): number;
  inner_owner(): number;
  inner_sway(): number;
  inner_press(): number;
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
  private readonly press: Float32Array;
  private readonly lump: Float32Array;
  private readonly lumpColour: Int32Array;
  private readonly known: Known[] = Array.from({ length: MOST_LUMPS }, () => ({ at: 0, colour: 0, phase: 0, rare: false, seen: false, used: false }));
  /** Of each place of the spine: how it is flung sideways, and how much it was drawn out in the last step. */
  private readonly side = new Float32Array(REACH * SPINE_PER);
  private readonly stretch = new Float32Array(REACH * SPINE_PER);
  private isFresh = true;
  /** Where the wave of a new best is, or below 0. */
  private best = -1;
  private seed = 1;
  private begun = false;

  constructor(private readonly kernel: InnerKernel, /** So many colours are in the rainbow. */ private readonly kinds: number) {
    const { buffer } = kernel.memory;
    this.dye = new Uint8Array(buffer, kernel.inner_dye(), 4 * REACH * PER * LANES);
    this.wave = new Float32Array(buffer, kernel.inner_wave(), 4 * REACH * ROW_PER);
    this.bubbles = new Float32Array(buffer, kernel.inner_bubble(), 4 * MOST_BUBBLES);
    this.worn = new Uint8Array(buffer, kernel.inner_worn(), REACH);
    this.sway = new Float32Array(buffer, kernel.inner_sway(), REACH * ROW_PER);
    this.lump = new Float32Array(buffer, kernel.inner_lump(), 6 * MOST_LUMPS);
    this.lumpColour = new Int32Array(buffer, kernel.inner_lump(), 6 * MOST_LUMPS);
    this.press = new Float32Array(buffer, kernel.inner_press(), REACH * ROW_PER);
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
    // Once the snake is gone nobody sees any of it.
    if (body.skin.indices === 0) return;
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
      const seen = seenAt(lump), was = seenAt({ at: known.at, big: lump.big }), speed = (seen - was) / dt;
      if (this.random() < 0.5 * dt * speed) kernel.inner_blow(1, seen, 0.5, 0.05);
      this.tell(count++, seen, was, lump.radius, known.rare ? RAINBOW : lump.colour, known.phase, lump.big ? 1 : 0);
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
    this.isFresh = true;
    this.best = -1;
    this.side.fill(0);
    this.sway.fill(0);
    for (const known of this.known) known.used = false;
    this.kernel.inner_reset(this.kinds);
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

  /** How strongly each place of the body is flung sideways, and how quickly it is pressed together. */
  private lean(dt: number, { spineCount, spineSway, spineStretch }: SnakeBody): void {
    const { side, stretch, sway, press } = this, count = Math.min(spineCount, REACH * SPINE_PER);
    if (count === 0) return;
    const soon = 1 - Math.exp(-dt / SMOOTH);
    for (let i = 0; i < count; i++) side[i]! += (spineSway[i]! - side[i]!) * soon;
    for (let r = 0; r < sway.length; r++) {
      const i = Math.min(count - 1, Math.round(((r + 0.5) / ROW_PER) * SPINE_PER)), push = side[i]!;
      sway[r] = (1.3 * push) / (Math.abs(push) + HALF);
      press[r] = this.isFresh ? 0 : Math.max(-6, Math.min(6, (stretch[i]! - spineStretch[i]!) / dt));
    }
    stretch.set(spineStretch.subarray(0, count));
    this.isFresh = false;
  }

  private random(): number {
    return (this.seed = (this.seed * 48271) % 2147483647) / 2147483647;
  }
}
