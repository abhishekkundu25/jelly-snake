import * as THREE from "three";

export type Rgb = readonly [number, number, number];

/** The dish and the light in it. */
export interface Look {
  readonly toLamp: Rgb;
  /** The light of the lamp, and of all that is not the lamp. */
  readonly lamp: Rgb;
  readonly room: Rgb;
  /** What the jelly mirrors: walls, and a large soft window. */
  readonly wall: Rgb;
  readonly window: Rgb;
  /** What the dish throws back, light that comes through it from below, and how much of a mirror it is. */
  readonly floor: Rgb;
  /** What it throws back of light that jelly has coloured. */
  readonly catch: Rgb;
  readonly below: Rgb;
  readonly gloss: number;
  readonly table: Rgb;
}

export const LOOKS: Readonly<Record<string, Look>> = {
  /** Deep blue-black glass, on which nothing shines but what comes through the jelly. */
  a: {
    toLamp: [-0.45, 0.72, -0.62], lamp: [3.6, 3.3, 2.9], room: [1, 1, 1], wall: [0.030, 0.036, 0.055], window: [13, 12.6, 12],
    floor: [0.0040, 0.0075, 0.021], catch: [0.13, 0.13, 0.15], below: [0, 0, 0], gloss: 0.08, table: [0.006, 0.007, 0.012],
  },
  /** Pale milk glass, lit from below. */
  b: {
    toLamp: [-0.45, 0.80, -0.55], lamp: [1.15, 1.05, 0.9], room: [1, 1, 1], wall: [0.10, 0.09, 0.08], window: [16, 15.5, 15],
    floor: [0.30, 0.28, 0.25], catch: [0.36, 0.34, 0.31], below: [0.62, 0.56, 0.47], gloss: 0.08, table: [0.05, 0.035, 0.025],
  },
  /** White porcelain in the last sun of the day, which throws long colours over it. */
  c: {
    toLamp: [-0.62, 0.62, -0.60], lamp: [2.2, 2.0, 1.7], room: [1.06, 0.98, 0.90], wall: [0.16, 0.15, 0.16], window: [18, 17.5, 17],
    floor: [0.45, 0.435, 0.42], catch: [0.46, 0.44, 0.43], below: [0, 0, 0], gloss: 0.10, table: [0.075, 0.020, 0.022],
  },
};

export const vector = ([x, y, z]: Rgb): THREE.Vector3 => new THREE.Vector3(x, y, z);
