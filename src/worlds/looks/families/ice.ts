import frost from "../../../picture/grounds/frost.glsl?raw";
import type { Mood } from "../../../picture/moods";
import type { Bare, FruitRecipe, Mark } from "../../world";
import { juice, type Rgb } from "../colour";
import { dice } from "../dice";
import { mended, type Tone } from "../mend";
import { bare, inksOf, moodOf } from "../seen";
import { FROZEN } from "./ice-fruits";

/** The ice of a bar and the light below it. */
interface Bar { readonly title: string; readonly ground: Rgb; readonly lamp: Rgb; readonly room: Rgb }
const DAY: Rgb = [2.35, 2.4, 2.45], AIR: Rgb = [0.92, 1.04, 1.16];
const bar = (title: string, ground: Rgb, lamp = DAY, room = AIR): Bar => ({ title, ground, lamp, room });
const BARS: readonly Bar[] = [
  bar("blue hour", [0.700, 0.105, 239]),
  bar("glacier", [0.710, 0.085, 214]),
  bar("fresh mint", [0.715, 0.078, 176]),
  bar("pink champagne", [0.690, 0.110, 358], [2.5, 2.3, 2.3], [1.12, 0.98, 1.02]),
  bar("lilac frost", [0.660, 0.110, 298], [2.45, 2.35, 2.5], [1.04, 0.96, 1.18]),
  bar("winter morning", [0.720, 0.070, 230]),
  bar("violet night", [0.370, 0.115, 292], [2.8, 2.7, 3.0], [1.0, 0.95, 1.2]),
  bar("deep ice", [0.420, 0.110, 248], [2.7, 2.8, 2.9]),
];
/** Where it all ends, at 100. */
const POLAR = bar("northern lights", [0.27, 0.060, 225], [2.8, 3.1, 3.0], [0.55, 1.0, 0.95]);

/** A flavour, and what of it there is: each kind of fruit in a colour in which it grows. */
interface Flavour { readonly tone: Tone; readonly kinds: readonly string[] }
const flavour = (tone: Tone, kinds: string): Flavour => ({ tone, kinds: kinds.split(" ") });
/** What is served together, and on which bars all of it is seen well. */
interface Menu { readonly bars: string; readonly flavours: readonly Flavour[] }
/** Sorbets, cold and pale, and one or two strong berries among them. Looked for with `faults` over their bars, since `mended` would make them loud. */
const MENUS: readonly Menu[] = [
  { bars: "blue hour, glacier, deep ice, violet night", flavours: [
    flavour(["raspberry", 0.61, 0.19, 10], "raspberry fruitpop cube pop"), flavour(["lemon", 0.92, 0.12, 103], "half sorbet pop"), flavour(["mint", 0.91, 0.12, 156], "cone pop"), flavour(["violet", 0.86, 0.10, 316], "pop cone"),
    flavour(["blueberry", 0.54, 0.21, 283], "blueberries cube"), flavour(["peach", 0.81, 0.10, 63], "sorbet cone pop"),
  ] },
  { bars: "blue hour, glacier, fresh mint, deep ice, violet night", flavours: [
    flavour(["raspberry", 0.59, 0.19, 7], "raspberry fruitpop cube pop"), flavour(["lime", 0.93, 0.16, 135], "half grape sorbet pop"), flavour(["peach", 0.92, 0.12, 43], "sorbet cone pop"), flavour(["lilac", 0.86, 0.08, 317], "cone pop"),
    flavour(["blueberry", 0.54, 0.21, 281], "blueberries cube"), flavour(["lemon", 0.91, 0.14, 99], "half sorbet pop"),
  ] },
  { bars: "pink champagne, glacier, fresh mint, deep ice", flavours: [
    flavour(["cherry", 0.52, 0.22, 11], "cherry cube"), flavour(["lemon", 0.95, 0.14, 102], "half sorbet pop"), flavour(["blackcurrant", 0.56, 0.21, 301], "grape cube"), flavour(["mint", 0.93, 0.11, 156], "cone pop"),
    flavour(["lilac", 0.88, 0.08, 306], "cone pop"), flavour(["apricot", 0.92, 0.10, 46], "cone pop"),
  ] },
  { bars: "lilac frost, winter morning, blue hour, violet night", flavours: [
    flavour(["strawberry", 0.60, 0.20, 27], "strawberry fruitpop melon cherry"), flavour(["lemon", 0.95, 0.10, 97], "half sorbet pop"), flavour(["mint", 0.92, 0.13, 156], "cone pop"), flavour(["peach", 0.84, 0.13, 63], "sorbet cone pop"),
    flavour(["blackcurrant", 0.55, 0.21, 301], "grape cube"), flavour(["violet", 0.87, 0.10, 316], "cone pop"),
  ] },
];
const SNOW: Tone = ["snow", 0.97, 0.05, 245];
const VANILLA: Tone = ["", 0.97, 0.05, 92], GREEN: Rgb = [0.09, 0.40, 0.11], TWIG: Rgb = [0.34, 0.20, 0.10];
/** How much cream is in it. */
const CREAMY: Readonly<Record<string, number>> = { cone: 0.92, sorbet: 0.94 };
/** Frost on what lay in the ice. */
const HOAR: Readonly<Record<string, number>> = { raspberry: 0.10, grape: 0.16, blueberries: 0.22 };

/** Part of what one sees of the ice comes from below. */
function lifted(mood: Mood, lights: number): Mood {
  const seen = bare(mood), SHARE = 0.40;
  return { ...mood, floor: mood.floor.map((v) => (1 - SHARE) * v) as unknown as Rgb, below: seen.map((v) => (SHARE * v) / lights) as unknown as Rgb };
}

export { treat } from "../treats/ice";

export function ice(seed: number): Bare {
  const chance = dice(seed + 11), rare = seed !== 0 && chance.next() < 0.02, lights = 0.58;
  const { bars, flavours } = seed === 0 ? MENUS[0]! : chance.pick(MENUS), chord = seed === 0 ? flavours : chance.mixed(flavours), wanted = [...chord.map(({ tone: [name, L, C, hue] }): Tone => [name, L + chance.sway(0.008), C, hue + chance.sway(2)]), SNOW];
  const taken = new Set<string>(), kindOf = ({ kinds }: Flavour): string => {
    const free = kinds.filter((kind) => !taken.has(kind)), kind = free.length ? (seed === 0 ? free[0]! : chance.pick(free)) : ["fruitpop", "pop", "cone"].find((one) => !taken.has(one)) ?? "sorbet";
    return taken.add(kind), kind;
  };
  // Those of which there are few kinds choose first.
  const kinds = new Map([...chord].sort((a, b) => a.kinds.length - b.kinds.length).map((one) => [one, kindOf(one)]));
  const recipe = (kind: string, i: number): FruitRecipe => {
    const [, L, C, hue] = kind === "cone" ? (chance.next() < 0.5 ? VANILLA : wanted[(i + 3) % 6]!) : wanted[(i + 2) % 6]!;
    return { kind, seed: chance.whole(), ...(kind !== "half" && kind !== "sorbet" && { other: juice("", L, C, hue) }), leaf: GREEN, stalk: TWIG, ...(HOAR[kind] && { sugar: HOAR[kind] }), ...(CREAMY[kind] && { milk: CREAMY[kind] }) };
  };
  const fruits = [...chord.map((one, i) => recipe(kinds.get(one)!, i)), recipe(["cherry", "strawberry"].find((one) => !taken.has(one)) ?? "pop", 6)];
  const stuff = { deep: 1.55, murk: 0.38, cloud: chance.between(0.70, 0.90), glow: 0, lit: 1 }, ground = { material: frost, grain: chance.between(0.65, 1), gloss: chance.between(0.10, 0.20), at: [chance.between(0, 30), chance.between(0, 30)] as const, more: [chance.sway(0.7), chance.sway(0.6)] as const, lights };
  const good = BARS.filter(({ title }) => bars.includes(title)), first = rare ? POLAR : seed === 0 ? good[0]! : chance.pick(good), others = chance.row(good, 3, first, (a, b) => Math.abs(((a.ground[2] - b.ground[2] + 540) % 360) - 180) > 45);
  const moods = [first, ...others, rare ? good.find((one) => !others.includes(one))! : POLAR].map(({ ground: [L, C, hue], lamp, room }) => lifted(moodOf([L + chance.sway(0.008), C, hue + chance.sway(3)], lamp, room, L > 0.5 ? 0.55 : 0.30), lights));
  const side = seed === 0 || chance.next() < 0.7 ? -1 : 1;
  const crushed: Mark = { kind: "flakes", size: seed === 0 ? 0.42 : chance.between(0.30, 0.62), strength: 0.7, form: 1, shine: 1, speed: 0.5, ink: [0.95, 1.05, 1.12] }, cream: Mark = { kind: "clouds", size: seed === 0 ? 0.8 : chance.between(0.5, 1.1), strength: chance.between(0.8, 1.2), form: 0, speed: 0.4, ink: [1.0, 1.04, 1.10] };
  return {
    title: first.title, rare, moods, ink: inksOf(moods, lights), fruits, kinds: FROZEN, marks: [cream, crushed], jelly: stuff, dew: 0.32,
    colours: mended(wanted, { moods, fruits, jelly: stuff, ground }), ground,
    lamp: { from: [side * 0.60, 0.64, -0.58], window: [18, 18.5, 19], wall: [0.15, 0.17, 0.19], round: 0, other: [2.5, 4.0, 5.0] },
  };
}
