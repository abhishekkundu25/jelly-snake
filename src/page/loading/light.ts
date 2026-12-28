// The light of src/picture, worked out in plain script for one cut through a jelly at a time: enough for a small snake that
// is there before anything has been loaded. Numbers and names are those of jelly.frag.glsl.
import { DYE_DEPTH } from "../../picture/colours";

export type Rgb = [number, number, number];

const LAMP: Rgb = [1.90, 1.73, 1.47], FLOOR: Rgb = [0.45, 0.435, 0.42], ROOM: Rgb = [0.44, 0.40, 0.36];
const GROUND = LAMP.map((lamp, k) => lamp * FLOOR[k]! + FLOOR[k]! * ROOM[k]!) as Rgb;
const CLOUD = 0.42, DEEP = 1.8, MURK = 0.8;
/** How far the juice fills the skin, and how high the lamp stands. */
const FILL = 0.88, HIGH = 0.62;

const film = (x: number): number => {
  const toe = (x * x) / (x + 0.03);
  return toe < 0.6 ? toe : 0.6 + 0.4 * (1 - Math.exp(-(toe - 0.6) / 0.4));
};
const encode = (x: number): number => 255 * (x < 0.0031 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const smooth = (from: number, to: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

function show(light: Rgb, into: Uint8ClampedArray | number[], at: number): void {
  const peak = Math.max(...light), whole = film(peak), white = 1 - 1 / (1 + 0.1 * Math.max(peak - 1.2, 0));
  for (let k = 0; k < 3; k++) {
    const own = 0.7 * light[k]! * (whole / peak) + 0.3 * film(light[k]!);
    into[at + k] = encode(own + (whole - own) * white);
  }
}

/** The ground as it is shown where nothing lies on it. */
export const ground: Rgb = [0, 0, 0];
show(GROUND, ground, 0);

/** What is left of the ground's own colour where the lamp comes through jelly, and at the rim of that, where little does. */
export const lit = (dye: number): number => 0.5 + 0.5 * dye;
export const shade = (dye: number): number => 0.83 * lit(dye);

/**
 * A cut through jelly from one edge to the other, in `count` places with four bytes each. `dye` is what the picture calls so,
 * from 0 to 1, `radius` is in widths, and the lamp stands at `lamp` to the side, below 0 on the side where the cut begins.
 */
export function cut(into: Uint8ClampedArray, at: number, count: number, dye: Rgb, radius: number, lamp: number, slant: number): void {
  const light: Rgb = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    const q = Math.max(-0.999, Math.min(0.999, (2 * i) / (count - 1) - 1)), high = Math.sqrt(1 - q * q), off = Math.abs(q) / FILL;
    const half = off < 1 ? FILL * Math.sqrt(1 - off * off) : 0, thick = 1.7 * half * radius, enter = (high - half) * radius;
    const size = Math.hypot(q, half) || 1, gathers = Math.max((-q * lamp + half * HIGH) / size, 0) ** 2.5 * (1 - Math.exp(-5 * thick));
    const away = smooth(0.1, 0.8, q * -Math.sign(lamp)), turn = 1 - Math.max(0.94 * high + slant * q, 0), edge = smooth(0.55, 1, turn) * (1 - 0.75 * away), mirror = 0.02 + 0.8 * turn ** 5 * (1 - 0.6 * away), rim = off < 1 ? smooth(0.86, 0.985, off) : 0;
    for (let k = 0; k < 3; k++) {
      const absorbs = (-2 * Math.log(dye[k]!)) / DYE_DEPTH, takes = DEEP * absorbs + MURK, skin = 0.5 * absorbs, under = GROUND[k]! * lit(dye[k]!) ** 1.6;
      let sum = 0;
      for (let step = 0.25; step < 1; step += 0.5) {
        const y = q / FILL, z = (half - 2 * half * step) / FILL, b = y * lamp + z * HIGH, a = lamp * lamp + HIGH * HIGH;
        const fromLamp = (radius * FILL * (Math.sqrt(Math.max(b * b - a * (y * y + z * z - 1), 0)) - b)) / a, fromFloor = (z * FILL + 1) * radius;
        sum += Math.exp(-takes * thick * step) * (LAMP[k]! * Math.exp(-takes * (0.3 + fromLamp)) + 0.8 * under * Math.exp(-takes * (0.3 + fromFloor)));
      }
      const inside = Math.exp(-2 * skin * enter) * (under * Math.exp(-takes * thick) + CLOUD * 0.5 * thick * sum) + (0.55 + 0.75 * away) * LAMP[k]! * gathers * Math.exp(-takes * (0.35 + 0.55 * thick));
      const own = inside * (1 - 0.3 * rim) * Math.exp(-((half > 0 ? 0.45 * takes : 0) + 1.6 * skin + 0.75) * edge);
      light[k] = own * (1 - mirror) + GROUND[k]! * mirror;
    }
    show(light, into, at + 4 * i);
    into[at + 4 * i + 3] = 255;
  }
}
