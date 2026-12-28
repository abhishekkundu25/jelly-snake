import * as THREE from "three";

type Rgb = readonly [number, number, number];

/** Where the lamp is, low behind the left shoulder of the dish, so that it throws long colours. */
export const TO_LAMP: Rgb = [-0.62, 0.62, -0.60];
/** What jelly mirrors: the walls of the room, and a large soft window. */
export const WALL: Rgb = [0.16, 0.15, 0.16], WINDOW: Rgb = [18, 17.5, 17];

/** The dish and the light in it. */
interface Mood {
  readonly lamp: Rgb;
  /** All the light that is not the lamp. */
  readonly room: Rgb;
  /** What the dish throws back of plain light, and of light that jelly has coloured. */
  readonly floor: Rgb;
  readonly caught: Rgb;
  readonly table: Rgb;
}

/** White porcelain in the last sun of the day, and what one finds at 25, 50, 75 and 100. */
export const MOODS: readonly Mood[] = [
  { lamp: [2.2, 2.0, 1.7], room: [1.06, 0.98, 0.90], floor: [0.45, 0.435, 0.42], caught: [0.46, 0.44, 0.43], table: [0.075, 0.020, 0.022] },
  { lamp: [2.35, 1.9, 1.75], room: [1.15, 0.90, 0.95], floor: [0.43, 0.245, 0.270], caught: [0.46, 0.36, 0.38], table: [0.050, 0.012, 0.045] },
  { lamp: [2.2, 2.1, 1.95], room: [0.85, 1.0, 1.10], floor: [0.105, 0.270, 0.340], caught: [0.40, 0.42, 0.44], table: [0.010, 0.022, 0.055] },
  { lamp: [3.0, 2.8, 2.6], room: [0.80, 0.90, 1.15], floor: [0.0032, 0.0058, 0.0190], caught: [0.24, 0.24, 0.26], table: [0.004, 0.005, 0.010] },
  { lamp: [3.3, 2.6, 1.7], room: [1.20, 1.0, 0.75], floor: [0.0230, 0.0035, 0.0130], caught: [0.36, 0.30, 0.24], table: [0.260, 0.130, 0.022] },
];
const NAMES = ["lamp", "room", "floor", "caught", "table"] as const;

/** Goes over from one mood to the next in so many seconds. */
const TURNING = 4;

export class Light {
  readonly now = Object.fromEntries(NAMES.map((name) => [name, new THREE.Vector3()])) as Record<(typeof NAMES)[number], THREE.Vector3>;
  private readonly from = Object.fromEntries(NAMES.map((name) => [name, new THREE.Vector3()])) as Light["now"];
  private to = 0;
  private done = 1;

  constructor() {
    for (const name of NAMES) this.now[name].fromArray(MOODS[0]![name]);
  }

  /** Changes to a mood from whatever the light is now, in its own time or at once. */
  turn(to: number, atOnce = false): void {
    if (to === this.to && !atOnce) return;
    this.to = to, this.done = 0;
    for (const name of NAMES) this.from[name].copy(this.now[name]);
    if (atOnce) this.step(TURNING);
  }

  step(dt: number): void {
    if (this.done === 1) return;
    this.done = Math.min(1, this.done + dt / TURNING);
    const f = this.done * this.done * (3 - 2 * this.done);
    for (const name of NAMES) this.now[name].fromArray(MOODS[this.to]![name]).sub(this.from[name]).multiplyScalar(f).add(this.from[name]);
  }
}
