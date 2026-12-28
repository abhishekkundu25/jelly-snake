import { colour, type Colour } from "../../picture/colours";

export type Rgb = readonly [number, number, number];

/** From a colour that is even for the eye (OKLCH: how light 0 to 1, how strong 0 to about 0.3, hue in degrees) to light. */
export function light(L: number, C: number, hue: number): Rgb {
  const a = C * Math.cos((hue * Math.PI) / 180), b = C * Math.sin((hue * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
}

/** The other way: how light, and the two axes of its colour. */
export function even([r, g, b]: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}

const byte = (v: number): string => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))).toString(16).padStart(2, "0");
export const css = (rgb: Rgb): string => `#${rgb.map(byte).join("")}`;

/** A juice that lets just this colour through. */
export function juice(name: string, L: number, C: number, hue: number): Colour {
  const seen = light(L, C, hue), [r, g, b] = seen.map((v) => Math.max(0.04, Math.min(5.4, -Math.log(Math.max(v, 1e-4))))) as unknown as Rgb;
  return colour(name, css(seen), r, g, b);
}

/** The flesh of a cut fruit, which is firmer than its juice, or a pale one would be lost on pale ground. */
export function cut(L: number, C: number, hue: number): Colour {
  const { name, css, absorb: [r, g, b] } = juice("", L, C, hue);
  return colour(name, css, 1.6 * r, 1.6 * g, 1.6 * b);
}
