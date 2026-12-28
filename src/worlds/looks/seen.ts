import type { Mood } from "../../picture/moods";
import type { Colour } from "../../picture/colours";
import type { Ink, Stuff } from "../world";
import { css, even, light, type Rgb } from "./colour";

/** What the screen shows of so much light, as in tone.glsl. */
export function shown(light: Rgb): Rgb {
  const film = (x: number): number => {
    const toe = (x * x) / (x + 0.03);
    return toe < 0.6 ? toe : 0.6 + 0.4 * (1 - Math.exp(-(toe - 0.6) / 0.4));
  };
  const peak = Math.max(...light, 1e-6), whole = film(peak), white = 1 - 1 / (1 + 0.1 * Math.max(peak - 1.2, 0));
  return light.map((v) => ((own) => own + (whole - own) * white)((0.7 * v * whole) / peak + 0.3 * film(v))) as unknown as Rgb;
}

/** The light that comes from bare ground in the middle of the field, as in light.glsl. */
export const bare = ({ lamp, room, floor }: Mood): Rgb => [0, 1, 2].map((k) => floor[k]! * (0.86 * lamp[k]! + 0.4 * room[k]!)) as unknown as Rgb;

/** Letters that can be read on each ground. */
export const inksOf = (moods: readonly Mood[]): Ink[] =>
  moods.map((mood) => {
    const ground = shown(bare(mood)), bar = css(ground);
    return even(ground)[0] > 0.6 ? { letters: "#4b1723", halo: "#fff", bar } : { letters: "#fff3dc", halo: "#14080c", bar };
  });

/**
 * The colour of the middle of the snake where it is filled with one juice, or of a fruit with so much cream and sugar, as
 * jelly.frag.glsl draws it on this ground.
 */
export function jelly({ absorb }: Colour, { deep, murk, cloud, glow }: Stuff, mood: Mood, { milk = 0, sugar = 0, light = 0 } = {}): Rgb {
  const THICK = 0.78, STEPS = 4, under = bare(mood);
  return shown([0, 1, 2].map((k) => {
    const lamp = 0.86 * mood.lamp[k]!, takes = deep * absorb[k]! + murk, skin = 0.5 * absorb[k]!, behind = 0.72 * under[k]! * (0.4 + 0.6 * Math.exp(-0.62 * absorb[k]!)) + mood.caught[k]! * lamp * 0.35 * Math.exp(-1.05 * absorb[k]!);
    let caught = 0;
    for (let i = 0; i < STEPS; i++) {
      const deepness = (THICK * (i + 0.5)) / STEPS;
      caught += Math.exp(-takes * deepness) * cloud * (THICK / STEPS) * (lamp * Math.exp(-takes * (0.3 + 0.9 * deepness)) + 0.8 * behind * Math.exp(-takes * (0.9 - 0.8 * deepness)));
    }
    const clear = Math.exp(-0.2 * skin) * (behind * Math.exp(-takes * THICK) + caught) + glow * Math.exp(-0.55 * takes) * 0.8 + 0.06 * lamp * Math.exp(-takes * 0.8);
    const cream = Math.exp(-0.62 * absorb[k]!) * (0.40 * lamp + 0.40 * mood.floor[k]! * lamp);
    const own = (clear + (cream - clear) * milk) * (1 - 0.3 * light) + 1.0 * light * Math.exp(-0.5 * absorb[k]!), crust = 0.35 * sugar;
    return own + (0.92 * (0.38 * lamp + 0.45 * mood.floor[k]! * lamp) - own) * crust;
  }) as unknown as Rgb);
}

/** How far two colours are apart for the eye. */
export const apart = (a: Rgb, b: Rgb): number => ((p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))(even(a), even(b));

/** How a colour looks to whoever has no red, no green or no blue cones (Machado, Oliveira and Fernandes, 2009). */
const BLIND: readonly (readonly number[])[] = [
  [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
  [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900],
];
export const blind = (rgb: Rgb): readonly Rgb[] => BLIND.map((m) => [0, 1, 2].map((k) => Math.max(0, Math.min(1, m[3 * k]! * rgb[0] + m[3 * k + 1]! * rgb[1] + m[3 * k + 2]! * rgb[2]))) as unknown as Rgb);

/** A mood in which the bare ground is shown in just this colour. */
export function moodOf([L, C, hue]: Rgb, lamp: Rgb, room: Rgb, caught: number): Mood {
  const wanted = light(L, C, hue).map((v) => Math.max(v, 0.001)) as unknown as Rgb, peak = Math.max(...wanted);
  // Back through `shown`: what is bright was rolled off.
  const steep = peak < 0.6 ? peak : 0.6 - 0.4 * Math.log(Math.max(0.02, 1 - (peak - 0.6) / 0.4)), before = (steep + Math.sqrt(steep * steep + 0.12 * steep)) / 2 / peak;
  return { lamp, room, floor: wanted.map((v, k) => (v * before) / (0.86 * lamp[k]! + 0.4 * room[k]!)) as unknown as Rgb, caught: [caught, caught * 0.98, caught * 1.02] };
}
