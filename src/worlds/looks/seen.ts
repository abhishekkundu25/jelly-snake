import type { Mood } from "../../picture/moods";
import type { Colour } from "../../picture/colours";
import type { Ink, Stuff } from "../world";
import { css, even, light, type Rgb } from "./colour";

/** What the screen shows of so much light, as in tone.glsl. */
export function shown([r, g, b]: Rgb): Rgb {
  const peak = Math.max(r, g, b, 1e-6), whole = film(peak), white = 1 - 1 / (1 + 0.1 * Math.max(peak - 1.2, 0));
  const one = (v: number): number => {
    const own = (0.7 * v * whole) / peak + 0.3 * film(v);
    return own + (whole - own) * white;
  };
  return [one(r), one(g), one(b)];
}

function film(x: number): number {
  const toe = (x * x) / (x + 0.03);
  return toe < 0.6 ? toe : 0.6 + 0.4 * (1 - Math.exp(-(toe - 0.6) / 0.4));
}

/** The light that comes from bare ground in the middle of the field, as in light.glsl. `lights` is that of `Ground`. */
export const bare = ({ lamp, room, floor, below }: Mood, lights = 0): Rgb => [0, 1, 2].map((k) => floor[k]! * (0.86 * lamp[k]! + 0.4 * room[k]!) + lights * (below?.[k] ?? 0)) as unknown as Rgb;

/** Letters that can be read on each ground. */
export const inksOf = (moods: readonly Mood[], lights = 0): Ink[] =>
  moods.map((mood) => {
    const ground = shown(bare(mood, lights)), bar = css(ground);
    return even(ground)[0] > 0.6 ? { letters: "#4b1723", halo: "#fff", bar } : { letters: "#fff3dc", halo: "#14080c", bar };
  });

/**
 * The colour of the middle of the snake where it is filled with one juice, or of a fruit so thick and with so much cream, sugar and light, as
 * jelly.frag.glsl draws it on this ground.
 */
export function jelly({ absorb }: Colour, { deep, murk, cloud, glow }: Stuff, mood: Mood, { milk = 0, sugar = 0, light = 0, thick = 0.78, lights = 0 } = {}): Rgb {
  const STEPS = 4, slice = thick / STEPS, seen: [number, number, number] = [0, 0, 0];
  const own = (k: number): number => Math.exp(-0.55 * (deep * absorb[k]! + murk)), pale = 0.2126 * own(0) + 0.7152 * own(1) + 0.0722 * own(2), glows = 0.8 * glow * (1 + 1.3 * pale * pale + 1.5 * Math.max(0, own(0) - own(2)) * ((t) => t * t * (3 - 2 * t))(Math.min(1, own(1) / 0.35)));
  for (let k = 0; k < 3; k++) {
    const dye = absorb[k]!, lamp = 0.86 * mood.lamp[k]!, floor = mood.floor[k]!, under = floor * (lamp + 0.4 * mood.room[k]!) + lights * (mood.below?.[k] ?? 0), takes = deep * dye + murk;
    const behind = 0.72 * under * (0.4 + 0.6 * Math.exp(-0.62 * dye)) + mood.caught[k]! * lamp * 0.35 * Math.exp(-1.05 * dye);
    // Each step goes a little deeper, and what is lost on the way is a factor each time.
    const first = Math.exp(-takes * slice), half = Math.sqrt(first), fromLamp = Math.exp(-0.3 * takes) * half ** 1.9, fromFloor = 0.8 * behind * Math.exp(-0.9 * takes) * half ** 0.2;
    let caught = 0, down = 1, up = 1;
    for (let i = 0; i < STEPS; i++) caught += lamp * fromLamp * down + fromFloor * up, down *= first ** 1.9, up *= first ** 0.2;
    const clear = Math.exp(-0.1 * dye) * (behind * Math.exp(-takes * thick) + cloud * slice * caught) + glows * own(k) + 0.06 * lamp * Math.exp(-takes * 0.8);
    const cream = 0.40 * Math.exp(-0.62 * dye) * lamp * (1 + floor), all = (clear + (cream - clear) * milk) * (1 - 0.3 * light) + light * Math.exp(-0.5 * dye);
    seen[k] = all + ((0.55 * Math.exp(-0.30 * dye) + 0.43) * lamp * (0.38 + 0.45 * floor) - all) * 0.42 * sugar;
  }
  return shown(seen);
}

/** How far two colours are apart for the eye, both as `even` gives them. */
export const apart = (a: Rgb, b: Rgb): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

/** How a colour looks to whoever has no red, no green or no blue cones (Machado, Oliveira and Fernandes, 2009), as `even` gives it. */
const BLIND: readonly (readonly number[])[] = [
  [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
  [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900],
];
export const blind = ([r, g, b]: Rgb): readonly Rgb[] => BLIND.map((m) => even([clear(m[0]! * r + m[1]! * g + m[2]! * b), clear(m[3]! * r + m[4]! * g + m[5]! * b), clear(m[6]! * r + m[7]! * g + m[8]! * b)]));
const clear = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** A mood in which the bare ground is shown in just this colour. */
export function moodOf([L, C, hue]: Rgb, lamp: Rgb, room: Rgb, caught: number): Mood {
  const wanted = light(L, C, hue).map((v) => Math.max(v, 0.001)) as unknown as Rgb, peak = Math.max(...wanted);
  // Back through `shown`: what is bright was rolled off.
  const steep = peak < 0.6 ? peak : 0.6 - 0.4 * Math.log(Math.max(0.02, 1 - (peak - 0.6) / 0.4)), before = (steep + Math.sqrt(steep * steep + 0.12 * steep)) / 2 / peak;
  return { lamp, room, floor: wanted.map((v, k) => (v * before) / (0.86 * lamp[k]! + 0.4 * room[k]!)) as unknown as Rgb, caught: [caught, caught * 0.98, caught * 1.02] };
}
