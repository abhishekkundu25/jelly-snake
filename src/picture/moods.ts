import * as THREE from "three";

/** The light of the room. Jelly keeps its colours in all of them: most of what changes is the table and the dark around. */
export interface Mood {
  /** On the jelly. */
  readonly lamp: readonly [number, number, number];
  /** What the lamp does to the table. */
  readonly pool: readonly [number, number, number];
  /** What the jelly mirrors, and what little light there is besides the lamp. */
  readonly room: readonly [number, number, number];
}

/** The evening one begins with, and what one finds at 25, 50, 75 and 100. */
export const MOODS: readonly Mood[] = [
  { lamp: [3.3, 2.85, 2.3], pool: [1.0, 0.86, 0.72], room: [1.0, 1.0, 1.0] },
  { lamp: [3.3, 2.6, 2.75], pool: [1.35, 0.55, 0.95], room: [1.25, 0.72, 1.0] },
  { lamp: [2.8, 3.0, 3.2], pool: [0.35, 0.95, 1.45], room: [0.6, 1.0, 1.35] },
  { lamp: [3.0, 3.1, 2.6], pool: [0.42, 1.35, 0.72], room: [0.7, 1.3, 0.95] },
  { lamp: [3.6, 3.0, 2.3], pool: [2.1, 1.35, 0.45], room: [1.5, 1.15, 0.8] },
];

/** Goes over from one mood to the next in so many seconds. */
const TURNING = 5;

export class Light {
  readonly lamp = new THREE.Vector3();
  readonly pool = new THREE.Vector3();
  readonly room = new THREE.Vector3();
  private from = 0;
  private to = 0;
  private done = 1;

  constructor() {
    this.mix();
  }

  turn(to: number): void {
    if (to === this.to) return;
    this.from = this.to, this.to = to, this.done = 0;
  }

  step(dt: number): void {
    if (this.done === 1) return;
    this.done = Math.min(1, this.done + dt / TURNING);
    this.mix();
  }

  private mix(): void {
    const a = MOODS[this.from]!, b = MOODS[this.to]!, f = this.done * this.done * (3 - 2 * this.done);
    for (const name of ["lamp", "pool", "room"] as const) this[name].fromArray(a[name].map((value, i) => value + (b[name][i]! - value) * f));
  }
}
