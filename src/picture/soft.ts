/** So many steps in which it gets wetter. */
const STEPS = 10;
/** How low it is at the end, and how far its foot has run out. */
const LOW = 0.42, FOOT = 0.75;
/** Threads that run down it: how many around, how thick, how fast. */
const THREADS = 11, THICK = 0.13, RUNS = 0.55;

const smooth = (from: number, to: number, x: number): number => ((t) => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (x - from) / (to - from))));

/**
 * What melts. Its shape sinks, its foot runs out into the puddle, threads run down its sides with a drop at the end of each,
 * and all that was sharp goes over to one soft hill. The mesh stays the same.
 */
export class Soft {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  readonly finish: Uint8Array;
  step = 0;
  private readonly seams: Uint32Array;
  private readonly sum: Float32Array;
  /** Of each point: how high it stands from 0 to 1, how far out it is, the way it lies, which part of a thread it has, and when that one runs. */
  private readonly own: Float32Array;

  constructor(private readonly rest: Float32Array, private readonly index: Uint32Array, seams: readonly number[], private readonly dry: Uint8Array) {
    const count = rest.length / 3;
    let top = -1, wide = 0;
    for (let i = 0; i < rest.length; i += 3) top = Math.max(top, rest[i + 1]!), wide = Math.max(wide, Math.hypot(rest[i]!, rest[i + 2]!));
    this.position = rest.slice(), this.normal = new Float32Array(rest.length), this.sum = new Float32Array(rest.length), this.finish = dry.slice(), this.seams = Uint32Array.from(seams);
    this.own = new Float32Array(6 * count);
    for (let i = 0; i < count; i++) {
      const x = rest[3 * i]!, z = rest[3 * i + 2]!, out = Math.hypot(x, z), angle = Math.atan2(z, x), at = ((angle / (2 * Math.PI) + 1.5) * THREADS) % THREADS, thread = Math.floor(at), chance = Math.abs(Math.sin(thread * 78.2 + 3) * 43758.5) % 1;
      this.own.set([(rest[3 * i + 1]! + 1) / (top + 1), out, out ? x / out : 0, out ? z / out : 0, (0.35 + 0.65 * chance) * Math.exp(-(((at - thread - 0.3 - 0.4 * chance) / 0.2) ** 2)) * Math.min(1, out / (0.5 * wide)), chance], 6 * i);
    }
    this.wide = wide, this.high = top + 1;
  }
  private readonly wide: number;
  private readonly high: number;

  /** How high it still is. */
  sunk(part: number): number {
    return 1 - (1 - LOW) * part ** 1.3;
  }

  melt(part: number, clock: number): void {
    const { rest, own, position, wide, high } = this, low = this.sunk(part), foot = FOOT * part, thread = smooth(0, 0.25, part), hill = smooth(0.35, 1, part);
    for (let i = 0, k = 0; i < rest.length; i += 3, k += 6) {
      const up = own[k]!, out = own[k + 1]!, run = own[k + 4]!, late = own[k + 5]!;
      // A drop runs down its thread, and leaves it thicker behind.
      const drop = 1.1 - ((clock * RUNS * (0.6 + 0.8 * late) + 5 * late) % 1) * 1.3, away = (up - drop) / 0.11;
      const bulge = THICK * thread * run * (Math.exp(-away * away) + 0.45 * smooth(drop - 0.05, drop + 0.15, up));
      const flat = Math.sqrt(Math.max(0, 1 - up * up)), foots = foot * Math.exp(-up / 0.16) * (0.75 + 0.5 * run);
      const far = out + (wide * 1.02 * flat - out) * hill * 0.7 * Math.min(1, out / (0.35 * wide)) + bulge + foots * Math.min(1, out / (0.4 * wide));
      position[i] = own[k + 2]! * far, position[i + 2] = own[k + 3]! * far;
      position[i + 1] = up * high * low - 1;
    }
    this.look();
    const step = Math.round(STEPS * part);
    if (step === this.step) return;
    this.step = step;
    // First sugar and what is matt, for a wet skin.
    const wet = 1 - smooth(0, 0.45, step / STEPS);
    for (let i = 0; i < this.dry.length; i += 4) this.finish[i] = this.dry[i]! * wet, this.finish[i + 3] = this.dry[i + 3]! * wet;
  }

  /** The way its skin looks now. */
  private look(): void {
    const { position, index, seams, sum, normal } = this;
    sum.fill(0);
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
  }
}
