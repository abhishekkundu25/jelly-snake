import type { Triple } from "./vector";

type Rgb = Readonly<Triple>;

/** The usual lamp, low behind the upper left corner of the field, so that it throws long colours. */
export const TO_LAMP: Rgb = [-0.62, 0.62, -0.60];
/** What jelly mirrors: the walls of the room, and a large soft window. */
export const WALL: Rgb = [0.16, 0.15, 0.16], WINDOW: Rgb = [18, 17.5, 17];

/** The ground and the light on it. */
export interface Mood {
  readonly lamp: Rgb;
  /** All the light that is not the lamp. */
  readonly room: Rgb;
  /** What the ground throws back of plain light, and of light that jelly has coloured. */
  readonly floor: Rgb;
  readonly caught: Rgb;
  /** The light that the ground has by itself. */
  readonly below?: Rgb;
}

/** Those of the orchard: white porcelain in the last sun of the day, and what one finds at 25, 50, 75 and 100. */
export const MOODS: readonly Mood[] = [
  { lamp: [2.2, 2.0, 1.7], room: [1.06, 0.98, 0.90], floor: [0.45, 0.435, 0.42], caught: [0.46, 0.44, 0.43] },
  { lamp: [2.35, 1.9, 1.75], room: [1.15, 0.90, 0.95], floor: [0.43, 0.245, 0.270], caught: [0.46, 0.36, 0.38] },
  { lamp: [2.2, 2.1, 1.95], room: [0.85, 1.0, 1.10], floor: [0.105, 0.270, 0.340], caught: [0.40, 0.42, 0.44] },
  { lamp: [3.0, 2.8, 2.6], room: [0.80, 0.90, 1.15], floor: [0.0032, 0.0058, 0.0190], caught: [0.24, 0.24, 0.26] },
  { lamp: [3.3, 2.6, 1.7], room: [1.20, 1.0, 0.75], floor: [0.0230, 0.0035, 0.0130], caught: [0.36, 0.30, 0.24] },
];
const NAMES = ["lamp", "room", "floor", "caught", "below"] as const, NOTHING: Rgb = [0, 0, 0];

/** Goes over from one mood to the next in so many seconds, and back to the first with a new round. */
const TURNING = 4, RETURNING = 0.6;

type Lights = Record<(typeof NAMES)[number], Triple>;
const lightsOf = (mood: Mood): Lights => ({ lamp: [...mood.lamp], room: [...mood.room], floor: [...mood.floor], caught: [...mood.caught], below: [...(mood.below ?? NOTHING)] });

export class Light {
  private moods = MOODS;
  readonly now = lightsOf(MOODS[0]!);
  private from = lightsOf(MOODS[0]!);
  private to = 0;
  private done = 1;
  private time = TURNING;

  /** Other moods from now on, and the first of them at once. */
  enter(moods: readonly Mood[]): void {
    this.moods = moods, this.to = 0, this.done = 1;
    for (const name of NAMES) for (let k = 0; k < 3; k++) this.now[name][k] = (moods[0]![name] ?? NOTHING)[k]!;
  }

  get isSteady(): boolean { return this.done === 1; }

  /** Changes to a mood from whatever the light is now. */
  turn(to: number): void {
    if (to === this.to) return;
    this.to = to, this.done = 0, this.time = to ? TURNING : RETURNING;
    this.from = lightsOf(this.now);
  }

  step(dt: number): void {
    if (this.done === 1) return;
    this.done = Math.min(1, this.done + dt / this.time);
    const f = this.done * this.done * (3 - 2 * this.done);
    for (const name of NAMES) for (let k = 0; k < 3; k++) this.now[name][k] = ((this.moods[this.to]![name] ?? NOTHING)[k]! - this.from[name][k]!) * f + this.from[name][k]!;
  }
}
