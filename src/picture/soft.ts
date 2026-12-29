/** So many steps in which it gets wetter. */
const STEPS = 10;
/** How low it is at the end, and how far its foot has run out. */
const LOW = 0.40, FOOT = 0.62;
/** Threads that run down its sides: how many, how far a drop on one stands out, and how many a second come down one. */
const THREADS = 10, THICK = 0.17, RUNS = 0.62;
/** What every byte of the alpha of a dye that does not shine is. */
const NO_SHINE = 255;

const smooth = (from: number, to: number, x: number): number => ((t) => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (x - from) / (to - from))));
const part = (x: number): number => x - Math.floor(x);
const chance = (n: number): number => part(Math.sin(n * 127.1 + 3.7) * 43758.5453);

/**
 * What melts. Its shape sinks, its foot runs out into the puddle, threads run down its sides with a drop at the end of each,
 * and all that was sharp goes over to one soft hill. The mesh stays the same.
 */
export class Soft {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  readonly finish: Uint8Array;
  /** Of each point how much light runs over it now, as the alpha of its dye: 255 is none. */
  readonly shine: Uint8Array;
  step = 0;
  private readonly seams: Uint32Array;
  private readonly sum: Float32Array;
  /** Of each point: how high it stands from 0 to 1, how far out, which way (two), how much of a thread and of a lobe of the foot it has, and when that thread runs. */
  private readonly own: Float32Array;
  private readonly wide: number;
  private readonly high: number;

  constructor(private readonly rest: Float32Array, private readonly index: Uint32Array, seams: readonly number[], private readonly dry: Uint8Array) {
    const count = rest.length / 3;
    let top = -1, wide = 0;
    for (let i = 0; i < rest.length; i += 3) top = Math.max(top, rest[i + 1]!), wide = Math.max(wide, Math.hypot(rest[i]!, rest[i + 2]!));
    this.wide = wide, this.high = top + 1;
    this.position = rest.slice(), this.normal = new Float32Array(rest.length), this.sum = new Float32Array(rest.length), this.finish = dry.slice(), this.seams = Uint32Array.from(seams), this.shine = new Uint8Array(count).fill(NO_SHINE);
    this.own = new Float32Array(7 * count);
    const threads = Array.from({ length: THREADS }, (_, k) => ({ at: (2 * Math.PI * (k + 0.8 * chance(k))) / THREADS, wide: 0.10 + 0.09 * chance(k + 40), much: 0.6 + 0.4 * chance(k + 80), late: chance(k + 20) }));
    for (let i = 0; i < count; i++) {
      const x = rest[3 * i]!, z = rest[3 * i + 2]!, out = Math.hypot(x, z), angle = Math.atan2(z, x);
      let run = 0, late = 0;
      for (const thread of threads) {
        const off = angle - thread.at, away = (off - 2 * Math.PI * Math.round(off / (2 * Math.PI))) / thread.wide;
        if (away * away > 9) continue;
        const much = thread.much * Math.exp(-away * away);
        if (much > run) run = much, late = thread.late;
      }
      const edge = Math.min(1, out / (0.5 * wide)), lobe = 1 + 0.28 * Math.sin(2 * angle + 1) + 0.22 * Math.sin(3 * angle + 4) + 0.14 * Math.sin(5 * angle);
      this.own.set([(rest[3 * i + 1]! + 1) / (top + 1), out, out ? x / out : 0, out ? z / out : 0, run * edge, lobe * edge, late], 7 * i);
    }
  }

  /** How high it still is. */
  sunk(melted: number): number {
    return 1 - (1 - LOW) * melted ** 1.2;
  }

  melt(melted: number, clock: number): void {
    const { rest, own, position, wide, high, shine } = this, low = this.sunk(melted), foot = FOOT * smooth(0, 0.8, melted), thread = THICK * smooth(0, 0.16, melted), hill = 0.72 * smooth(0.45, 1, melted);
    // A band of light runs over it from one side to the other, again and again, the sooner the less there is left.
    const band = 3.6 * part(clock * (0.42 + 0.5 * melted)) - 1.8;
    for (let i = 0, k = 0, n = 0; i < rest.length; i += 3, k += 7, n++) {
      const up = own[k]!, out = own[k + 1]!, run = own[k + 4]!, late = own[k + 6]!;
      // A drop runs down its thread, slowly at first, and leaves it wet behind.
      const way = part(clock * RUNS * (0.7 + 0.6 * late) + 5 * late), drop = 1.05 - 1.25 * way * way, away = (up - drop) / 0.10, inner = Math.min(1, out / (0.35 * wide));
      const bulge = thread * run * (Math.exp(-away * away) + 0.40 * smooth(drop - 0.05, drop + 0.12, up) * smooth(1.05, 0.7, up));
      const flat = Math.sqrt(Math.max(0, 1 - up * up)), sway = 0.035 * melted * Math.sin(5 * up - 6 * clock + 2 * own[k + 2]!);
      const far = out + (wide * flat - out) * hill * inner + bulge + (foot * Math.exp(-up / 0.17) * own[k + 5]! + sway) * inner;
      const x = own[k + 2]! * far, z = own[k + 3]! * far;
      position[i] = x, position[i + 1] = up * high * low - 1, position[i + 2] = z;
      const off = (0.8 * x - 0.6 * z + 0.35 * up - band) / 0.20;
      shine[n] = off * off < 9 ? NO_SHINE * (1 - Math.exp(-off * off)) : NO_SHINE;
    }
    this.look();
    const step = Math.round(STEPS * melted);
    if (step === this.step) return;
    this.step = step;
    // First sugar and what is matt, for a wet skin.
    const dry = 1 - smooth(0, 0.35, step / STEPS);
    for (let i = 0; i < this.dry.length; i += 4) this.finish[i] = this.dry[i]! * dry, this.finish[i + 3] = this.dry[i + 3]! * dry;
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
