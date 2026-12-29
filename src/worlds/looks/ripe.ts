import type { Bare, Look } from "../world";
import { even } from "./colour";

/** Which hues (OKLCH, in degrees, below 0 for what lies before red) a real fruit can have. Nobody wants to eat a blue pear. */
const RIPE: Readonly<Record<string, readonly (readonly [from: number, to: number])[]>> = {
  cherry: [[6, 36]], strawberry: [[2, 36]], raspberry: [[-78, 26]], apple: [[-18, 48], [98, 152]], pear: [[-2, 32], [72, 148]], plum: [[-85, 40], [55, 148]], grape: [[-96, 0], [84, 152]],
  blueberry: [[238, 302]], blueberries: [[238, 302]], orange: [[30, 78]], lemon: [[84, 138]], half: [[-25, 152]], star: [[72, 136]], mango: [[0, 92]], pineapple: [[68, 108]], kiwi: [[112, 152]],
  watermelon: [[-12, 36]], melon: [[20, 100], [120, 150]], guava: [[-32, 30]], mangocut: [[40, 95]], pineapplering: [[76, 108]],
  papaya: [[34, 74]], banana: [[82, 106]],
  nebulaplum: [[-85, 0]], ringmelon: [[20, 100]],
  muscat: [[84, 152]], mikan: [[40, 80]], yuzu: [[70, 116]], persimmon: [[14, 62]], plumhalf: [[-85, 92]],
  honey: [[60, 108]], daifuku: [[0, 36]], currants: [[-24, 40]], wheel: [[14, 108]],
  dragonfruit: [[-40, 20]], fig: [[-80, -8]], pomegranate: [[-12, 34]], peach: [[-15, 78]], passionfruit: [[-80, -20]],
};

/** Whether a fruit of this kind looks ripe in a juice of this hue. Sweets may have any. */
export const isRipe = (kind: string, hue: number): boolean => RIPE[kind]?.some(([from, to]) => ((((hue - from) % 360) + 360) % 360) <= to - from) ?? true;

/** Red ones that are paler than this are not ripe yet, however right their hue is. */
const PALEST: Readonly<Record<string, number>> = { cherry: 0.67, pomegranate: 0.67, watermelon: 0.70, strawberry: 0.70 };
/** Red beside pale pink, or a pale salmon alone, is raw meat when it lies on the ground, however good each fruit looks. */
export function isRaw(colours: Look["colours"]): boolean {
  const all = colours.map(({ absorb: [r, g, b] }) => {
    const [light, x, y] = even([Math.exp(-r), Math.exp(-g), Math.exp(-b)]);
    return { light, strong: Math.hypot(x, y), hue: (Math.atan2(y, x) * 180) / Math.PI };
  });
  const isRed = all.some(({ light, strong, hue }) => hue > -8 && hue < 38 && strong > 0.17 && light < 0.70);
  return all.some(({ light, strong, hue }) => light >= 0.70 && strong > 0.03 && ((isRed && hue > -28 && hue < 40) || (hue > -5 && hue < 45 && strong < 0.13)));
}

/** How far a juice may move from where its fruit was chosen, to be told from the others. */
const STEP = 20;
/** Whether all fruits still look ripe after their juices were moved apart. The last one has all colours. */
export const staysRipe = ({ fruits, colours }: Bare): boolean => fruits.slice(0, colours.length - 1).every(({ kind }, i) => {
  const [r, g, b] = colours[i]!.absorb, [light, x, y] = even([Math.exp(-r), Math.exp(-g), Math.exp(-b)]), hue = (Math.atan2(y, x) * 180) / Math.PI;
  return light <= (PALEST[kind] ?? 1) && [-STEP, 0, STEP].some((off) => isRipe(kind, hue + off));
});
