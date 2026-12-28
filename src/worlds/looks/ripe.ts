import type { Colour } from "../../picture/colours";
import type { FruitRecipe } from "../world";
import { even, type Rgb } from "./colour";

/** Which hues (OKLCH, in degrees, below 0 for what lies before red) a real fruit can have. Nobody wants to eat a blue pear. */
const RIPE: Readonly<Record<string, readonly (readonly [from: number, to: number])[]>> = {
  cherry: [[-20, 36]], strawberry: [[2, 36]], raspberry: [[-78, 26]], apple: [[-18, 48], [98, 152]], pear: [[-2, 32], [72, 148]], plum: [[-85, 40], [55, 148]], grape: [[-96, 0], [84, 152]],
  blueberry: [[238, 302]], blueberries: [[238, 302]], orange: [[30, 78]], lemon: [[84, 138]], half: [[-25, 152]], star: [[72, 136]], mango: [[0, 92]], pineapple: [[68, 108]], kiwi: [[112, 152]],
  muscat: [[84, 152]], mikan: [[14, 78]], yuzu: [[70, 116]], persimmon: [[14, 62]], plumhalf: [[-85, 92]],
  honey: [[48, 108]], lychee: [[-30, 32]], daifuku: [[0, 36]], currants: [[-24, 40]], wheel: [[14, 108]],
  dragonfruit: [[-40, 20]], fig: [[-80, -8]], pomegranate: [[-12, 34]], peach: [[-15, 78]], passionfruit: [[-80, -20]],
};

/** Whether a fruit of this kind looks ripe in a juice of this hue. Sweets may have any. */
export const isRipe = (kind: string, hue: number): boolean => RIPE[kind]?.some(([from, to]) => ((((hue - from) % 360) + 360) % 360) <= to - from) ?? true;

/** Whether all of them still do so when their juices have been moved apart. */
export const areRipe = (fruits: readonly FruitRecipe[], colours: readonly Colour[]): boolean => fruits.every(({ kind }, i) => {
  const [, a, b] = even(colours[i]!.absorb.map((takes) => Math.exp(-takes)) as unknown as Rgb), hue = (Math.atan2(b, a) * 180) / Math.PI;
  return i === fruits.length - 1 || [-12, 0, 12].some((off) => isRipe(kind, hue + off));
});
