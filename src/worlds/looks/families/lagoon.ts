import sand from "../../../picture/grounds/lagoon.glsl?raw";
import type { Mood } from "../../../picture/moods";
import type { Bare, FruitRecipe, Mark } from "../../world";
import { cut, juice, type Rgb } from "../colour";
import { dice, type Dice } from "../dice";
import { mended, type Tone } from "../mend";
import { isRipe } from "../ripe";
import { inksOf, moodOf } from "../seen";
import { FRUITS } from "./lagoon-fruits";

/** A bay at an hour: the sand under the water, the light, the deep water, how strong the ripples are, and whether palms stand there. */
interface Bay { readonly title: string; readonly ground: Rgb; readonly deep: Rgb; readonly lamp: Rgb; readonly room: Rgb; readonly ripples: number; readonly palms: 0 | 1 }
const SUN: Rgb = [2.35, 2.15, 1.85], AIR: Rgb = [0.92, 1.04, 1.06];
const bay = (title: string, ground: Rgb, deep: Rgb, ripples: number, palms: 0 | 1 = 0, lamp = SUN, room = AIR): Bay => ({ title, ground, deep, lamp, room, ripples, palms });
const BAYS: readonly Bay[] = [
  bay("noon at the reef", [0.875, 0.072, 192], [0.34, 0.80, 0.96], 0.9),
  bay("palm shade", [0.905, 0.045, 165], [0.45, 0.90, 0.88], 0.7, 1),
  bay("white sandbank", [0.940, 0.022, 200], [0.42, 0.86, 1.00], 1.0),
  bay("emerald cove", [0.875, 0.075, 168], [0.32, 0.84, 0.66], 0.6),
  bay("rose sand", [0.880, 0.060, 5], [0.62, 0.82, 0.98], 0.9, 0, [2.4, 2.0, 1.85], [1.06, 0.98, 1.02]),
  bay("lilac dawn", [0.890, 0.055, 308], [0.66, 0.80, 1.02], 0.8, 1, [2.4, 2.05, 1.9], [1.02, 0.96, 1.08]),
  bay("morning calm", [0.905, 0.040, 235], [0.52, 0.80, 1.02], 0.4, 0, [2.15, 2.05, 1.95], [0.94, 1.02, 1.10]),
];
/** What comes at 25, 50, 75 and 100: other water, the sun in the sea, and a night in which the water shines. */
const HOURS: readonly (readonly (readonly [ground: Rgb, lamp: Rgb, room: Rgb, caught: number, below?: Rgb])[])[] = [
  [[[0.860, 0.090, 172], SUN, AIR, 0.42], [[0.850, 0.080, 232], [2.2, 2.1, 1.95], [0.90, 1.02, 1.12], 0.42]],
  [[[0.835, 0.095, 8], [2.7, 2.0, 1.7], [1.12, 0.94, 0.98], 0.43], [[0.830, 0.080, 315], [2.5, 2.0, 1.9], [1.04, 0.94, 1.08], 0.42]],
  [[[0.300, 0.070, 235], [3.0, 2.6, 2.5], [0.80, 0.94, 1.15], 0.24, [0.004, 0.030, 0.050]], [[0.290, 0.085, 305], [3.1, 2.5, 2.4], [1.00, 0.85, 1.15], 0.25, [0.030, 0.012, 0.060]]],
  [[[0.170, 0.050, 225], [2.9, 2.8, 2.7], [0.70, 0.95, 1.10], 0.20, [0.010, 0.170, 0.160]], [[0.170, 0.050, 265], [3.0, 2.8, 2.6], [0.80, 0.90, 1.15], 0.20, [0.020, 0.080, 0.170]]],
];
/** So much of the floor shines by night. */
const LIGHTS = 0.35;

type Squeezed = readonly [kind: string, more?: (chance: Dice) => Partial<FruitRecipe>];
type Plate = readonly (readonly [tone: Tone, ...from: Squeezed[]])[];
const flesh = (L: number, C: number, hue: number) => (chance: Dice): Partial<FruitRecipe> => ({ other: cut(L, C, hue + chance.sway(6)), milk: 0.6 }), blush = (L: number, C: number, hue: number) => (chance: Dice): Partial<FruitRecipe> => ({ other: juice("", L, C, hue + chance.sway(8)) });
/** With red flesh: the white one is lost on pale sand. */
const PITAYA: Squeezed = ["dragonfruit", blush(0.60, 0.25, 352)], MANGO: Squeezed = ["mangocut", blush(0.62, 0.23, 30)];
/** Watermelon, mango and coconut by the sea, the dark of sea grapes, and water as clear as glass. No green but that of rinds and leaves. */
const PLATES: readonly Plate[] = [
  [[["watermelon", 0.54, 0.221, 27], ["watermelon"], ["cherry"]], [["mango", 0.76, 0.165, 65], MANGO, ["melon"]], [["coconut water", 0.74, 0.123, 200], ["coconut"]], [["guava", 0.77, 0.162, 331], ["guava"], PITAYA], [["sea grape", 0.62, 0.225, 294], ["grape"], ["plum"]], [["pineapple", 0.83, 0.169, 103], ["pineapplering"], ["star"]], [["deep water", 0.70, 0.168, 243]]],
  [[["melon", 0.78, 0.151, 59], ["melon"], MANGO], [["coconut water", 0.76, 0.120, 196], ["coconut"]], [["watermelon", 0.55, 0.221, 28], ["watermelon"], ["cherry"]], [["star fruit", 0.83, 0.174, 102], ["star"], ["pineapplering"]], [["dragon fruit", 0.67, 0.187, 329], PITAYA, ["guava"]], [["dark sea grape", 0.61, 0.224, 291], ["grape"], ["plum"]], [["bay", 0.72, 0.155, 249]]],
  [[["guava", 0.79, 0.148, 328], ["guava"], PITAYA], [["sea grape", 0.59, 0.223, 284], ["grape"], ["blueberries"]], [["passion gold", 0.82, 0.165, 96], ["pineapplering"], ["star"]], [["coconut water", 0.76, 0.110, 204], ["coconut"]], [["blood orange", 0.55, 0.205, 31], ["half", flesh(0.58, 0.22, 26)], ["watermelon"]], [["papaya", 0.75, 0.164, 60], ["melon"], MANGO], [["sea glass", 0.69, 0.184, 235]]],
];
const REST: readonly Squeezed[] = [["watermelon"], ["coconut"], ["guava"], MANGO, ["grape"], ["blueberries"], ["melon"], ["star"], ["cherry"]];
const LEAF: Rgb = [0.09, 0.36, 0.07], TWIG: Rgb = [0.22, 0.13, 0.06];

function fruitsOf(chance: Dice, plate: Plate, isFirst: boolean): FruitRecipe[] {
  const taken = new Set<string>();
  return [...plate.slice(0, 6), [plate[1]![0], ["star"], ["pineapplering"]] as Plate[number]].map(([[, , , hue], ...from], i) => {
    const order = isFirst || i === 6 || chance.next() < 0.6 ? from : chance.mixed(from), [kind, more] = [...order, ...REST].find(([one]) => !taken.has(one) && (i === 6 || isRipe(one, hue))) ?? from[0]!;
    taken.add(kind);
    return { kind, seed: chance.whole(), leaf: LEAF, stalk: TWIG, ...more?.(chance) };
  });
}

export { treat } from "../treats/lagoon";

export function lagoon(seed: number): Bare {
  const chance = dice(seed + 31), rare = seed !== 0 && chance.next() < 0.02, first = seed === 0 ? BAYS[0]! : chance.pick(BAYS);
  const night = bay("phosphor night", [0.235, 0.060, 235], [0.55, 0.85, 1.05], 0.8, 0, [2.8, 2.8, 2.8], [0.65, 0.95, 1.10]), start = rare ? night : first, [L, C, hue] = start.ground;
  const opening: Mood = moodOf([L + chance.sway(0.01), C, hue + chance.sway(7)], start.lamp, start.room, rare ? 0.20 : 0.44);
  const moods: Mood[] = [rare ? { ...opening, below: [0.010, 0.150, 0.140] } : opening, ...HOURS.map((hours) => (seed === 0 ? hours[0]! : chance.pick(hours))).map(([[l, c, h], lamp, room, caught, below]) => ({ ...moodOf([l, c, h + chance.sway(8)], lamp, room, caught), below }))];
  const plate = seed === 0 ? PLATES[0]! : chance.pick(PLATES), wanted = plate.map(([[name, l, c, h]]): Tone => [name, l + chance.sway(0.008), c, h + chance.sway(3)]);
  const fruits = fruitsOf(chance, plate, seed === 0), stuff = { deep: 1.7, murk: 0.6, cloud: chance.between(0.32, 0.46), glow: rare ? 0.16 : 0, lit: 1 };
  const chains: Mark = { kind: "points", size: seed === 0 ? 0.20 : chance.between(0.16, 0.26), strength: rare ? 2.2 : 2.6, form: 1, ink: rare ? [0.5, 1.2, 1.1] : [1.0, 1.05, 1.05] };
  return {
    title: start.title, rare, moods, ink: inksOf(moods, LIGHTS), fruits, kinds: FRUITS, marks: [chains], jelly: stuff, dew: 0.6,
    colours: mended(wanted, { moods, fruits, jelly: stuff, ground: { lights: LIGHTS } }, 0.05),
    ground: { material: sand, grain: 1, gloss: 0, lights: LIGHTS, at: [chance.between(0, 30), chance.between(0, 30)], more: [start.ripples, start.palms], inks: [start.deep, [0, 1, 1]] },
    lamp: { from: [(seed !== 0 && chance.next() < 0.4 ? 0.60 : -0.60) + chance.sway(0.08), 0.66, -0.58 + chance.sway(0.06)], window: [17, 18, 18.5], wall: [0.14, 0.17, 0.18], round: 0 },
  };
}
