import type { Mood } from "../../picture/moods";
import type { Ink } from "../world";
import { css, even, type Rgb } from "./colour";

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
