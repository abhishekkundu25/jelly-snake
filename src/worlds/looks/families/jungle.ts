import leaves from "../../../picture/grounds/jungle.glsl?raw";
import type { Mood } from "../../../picture/moods";
import type { Bare, FruitRecipe, Mark } from "../../world";
import { cut, juice, type Rgb } from "../colour";
import { dice, type Dice } from "../dice";
import { mended, type Tone } from "../mend";
import { isRipe } from "../ripe";
import { inksOf, moodOf } from "../seen";
import { FRUITS } from "./jungle-fruits";

/** A place under the trees: its leaves, those of the other kind beside them, their veins, how many have slits, and the light. */
interface Grove { readonly title: string; readonly ground: Rgb; readonly others: Rgb; readonly veins: Rgb; readonly slits: number; readonly lamp: Rgb; readonly room: Rgb }
const SUN: Rgb = [3.0, 2.75, 2.2], AIR: Rgb = [0.80, 1.00, 0.86], PALE: Rgb = [1.7, 1.55, 1.3];
const grove = (title: string, ground: Rgb, others: Rgb, slits: number, veins = PALE, lamp = SUN, room = AIR): Grove => ({ title, ground, others, veins, slits, lamp, room });
const GROVES: readonly Grove[] = [
  grove("under the canopy", [0.311, 0.079, 152], [0.75, 0.92, 1.35], 0.45),
  grove("banana grove", [0.338, 0.088, 138], [1.25, 1.10, 0.70], 0),
  grove("monstera walk", [0.294, 0.070, 160], [0.80, 1.05, 1.00], 1),
  grove("blue fern gorge", [0.294, 0.065, 198], [0.70, 0.95, 1.30], 0.3, [1.3, 1.6, 1.6], [2.8, 2.8, 2.7], [0.78, 0.98, 1.08]),
  grove("ti leaves", [0.276, 0.098, 8], [1.35, 0.85, 1.35], 0, [2.0, 1.3, 1.4], [3.0, 2.6, 2.4], [1.02, 0.90, 0.92]),
  grove("violet shade", [0.285, 0.088, 318], [0.72, 1.10, 1.10], 0.35, [1.7, 1.5, 1.7], [2.9, 2.6, 2.6], [0.96, 0.90, 1.08]),
  grove("golden clearing", [0.374, 0.093, 125], [0.70, 0.95, 0.90], 0.5, [1.6, 1.5, 1.3], [3.2, 2.7, 1.9], [0.96, 0.98, 0.74]),
];
/** What comes at 25, 50, 75 and 100: sun, rain, dusk, and a night with fireflies. */
const HOURS: readonly (readonly (readonly [ground: Rgb, lamp: Rgb, room: Rgb, caught: number, below?: Rgb])[])[] = [
  [[[0.365, 0.098, 132], [3.2, 2.7, 1.9], [0.95, 0.98, 0.74], 0.27], [[0.347, 0.098, 145], [3.1, 2.8, 2.1], [0.88, 1.00, 0.80], 0.27]],
  [[[0.303, 0.074, 188], [2.8, 2.9, 2.9], [0.72, 0.96, 1.08], 0.24], [[0.303, 0.079, 222], [2.8, 2.8, 2.9], [0.76, 0.92, 1.12], 0.24]],
  [[[0.276, 0.098, 342], [3.1, 2.4, 2.2], [1.06, 0.84, 0.94], 0.25], [[0.267, 0.102, 300], [3.0, 2.5, 2.5], [0.98, 0.86, 1.10], 0.25]],
  [[[0.180, 0.050, 165], [3.0, 2.9, 2.5], [0.66, 0.92, 0.90], 0.20, [0.330, 0.300, 0.050]], [[0.180, 0.055, 255], [3.0, 2.8, 2.6], [0.74, 0.86, 1.12], 0.20, [0.060, 0.300, 0.250]]],
];
/** So much of the floor shines by night. */
const LIGHTS = 0.08;

type Squeezed = readonly [kind: string, more?: (chance: Dice) => Partial<FruitRecipe>];
type Basket = readonly (readonly [tone: Tone, ...from: Squeezed[]])[];
const flesh = (L: number, C: number, hue: number) => (chance: Dice): Partial<FruitRecipe> => ({ other: cut(L, C, hue + chance.sway(6)), milk: 0.6 }), blush = (L: number, C: number, hue: number) => (chance: Dice): Partial<FruitRecipe> => ({ other: juice("", L, C, hue + chance.sway(6)) });
const MANGO: Squeezed = ["mangocut", blush(0.66, 0.22, 34)], PITAYA: Squeezed = ["dragonfruit", blush(0.60, 0.25, 355)], MARACUJA: Squeezed = ["passionfruit", blush(0.84, 0.18, 82)], KIWI: Squeezed = ["kiwi", flesh(0.72, 0.235, 136)];
/** Dragon fruit and passion fruit, papaya and gold, and one deep green as an accent. No guava: its pale pink would be flesh on the ground. */
const BASKETS: readonly Basket[] = [
  [[["dragon fruit", 0.65, 0.254, 345], PITAYA], [["papaya", 0.71, 0.185, 50], ["papaya"], MANGO], [["passion fruit", 0.63, 0.210, 313], MARACUJA, ["grape"]], [["banana", 0.88, 0.160, 93], ["banana"], ["star"]], [["leaf", 0.73, 0.174, 147], KIWI, ["muscat"]], [["açaí", 0.64, 0.177, 266], ["blueberries"], ["plum"]], [["orchid", 0.78, 0.130, 318]]],
  [[["passion gold", 0.83, 0.167, 86], ["pineapplering"], ["banana"]], [["passion fruit", 0.62, 0.205, 315], MARACUJA, ["plum"]], [["dragon fruit", 0.65, 0.219, 342], PITAYA], [["leaf", 0.73, 0.169, 152], ["half", flesh(0.72, 0.235, 136)], KIWI], [["papaya", 0.68, 0.187, 46], ["papaya"], MANGO], [["açaí", 0.63, 0.169, 265], ["blueberries"], ["plum"]], [["dew", 0.88, 0.090, 188]]],
  [[["papaya", 0.83, 0.174, 62], MANGO, ["papaya"]], [["dragon fruit", 0.61, 0.268, 338], PITAYA], [["star fruit", 0.89, 0.170, 100], ["star"], ["pineapple"]], [["dark plum", 0.65, 0.229, 307], ["grape"], MARACUJA], [["leaf", 0.73, 0.160, 144], ["muscat"], KIWI], [["açaí", 0.63, 0.155, 264], ["blueberries"], ["plum"]], [["orchid", 0.78, 0.138, 322]]],
];
const REST: readonly Squeezed[] = [PITAYA, ["papaya"], MANGO, ["banana"], ["muscat"], ["grape"], ["cherry"], ["star"], ["guava"], ["blueberries"], ["plum"]];

function fruitsOf(chance: Dice, basket: Basket, leaf: Rgb, isFirst: boolean): FruitRecipe[] {
  const taken = new Set<string>();
  return [...basket.slice(0, 6), [basket[0]![0], ["coconut"], ["star"]] as Basket[number]].map(([[, , , hue], ...from], i) => {
    const order = isFirst || i === 6 || chance.next() < 0.6 ? from : chance.mixed(from), [kind, more] = [...order, ...REST].find(([one]) => !taken.has(one) && (i === 6 || isRipe(one, hue))) ?? from[0]!;
    taken.add(kind);
    return { kind, seed: chance.whole(), glow: 0.3, leaf, stalk: [0.26, 0.17, 0.07], ...more?.(chance) };
  });
}

export { treat } from "../treats/jungle";

export function jungle(seed: number): Bare {
  const chance = dice(seed + 57), rare = seed !== 0 && chance.next() < 0.02, first = seed === 0 ? GROVES[0]! : chance.pick(GROVES);
  const rain = grove("orchid rain", [0.240, 0.070, 175], [0.75, 0.95, 1.30], 0.5, [1.4, 1.5, 1.5], [3.0, 2.8, 2.9], [0.86, 0.92, 1.08]), ORCHIDS: Rgb = [0.34, 0.09, 0.26];
  const start = rare ? rain : first, [L, C, hue] = start.ground, opening: Mood = { ...moodOf([L + chance.sway(0.012), C, hue + chance.sway(6)], start.lamp, start.room, 0.24), ...(rare && { below: ORCHIDS }) };
  const moods: Mood[] = [opening, ...HOURS.map((hours) => (seed === 0 ? hours[0]! : chance.pick(hours))).map(([[l, c, h], lamp, room, caught, below]) => ({ ...moodOf([l, c, h + chance.sway(7)], lamp, room, caught), below: rare ? ORCHIDS : below }))];
  const basket = seed === 0 ? BASKETS[0]! : chance.pick(BASKETS), wanted = basket.map(([[name, l, c, h]]): Tone => [name, l + chance.sway(0.008), c, h + chance.sway(3)]);
  const fruits = fruitsOf(chance, basket, [0.20, 0.52, 0.12], seed === 0), stuff = { deep: 1.8, murk: 0.5, cloud: 0.32, glow: chance.between(0.14, 0.18), lit: 1 };
  const swirl: Mark = { kind: "bands", size: seed === 0 ? 1.5 : chance.between(1.1, 1.9), strength: 0.5, turns: seed === 0 ? 1 : chance.pick([-1, 1, 2]), ink: rare ? [1.35, 1.05, 1.25] : [1.35, 1.18, 0.62] };
  return {
    title: start.title, rare, moods, ink: inksOf(moods, LIGHTS), fruits, kinds: FRUITS, marks: [swirl], jelly: stuff, dew: 0.8,
    colours: mended(wanted, { moods, fruits, jelly: stuff, ground: { lights: LIGHTS } }, 0.05),
    ground: { material: leaves, grain: 1, gloss: 0.35, lights: LIGHTS, at: [chance.between(0, 60), chance.between(0, 60)], more: [start.slits, rare ? 1 : 0], inks: [start.others, start.veins] },
    lamp: { from: [(seed !== 0 && chance.next() < 0.4 ? 0.58 : -0.58) + chance.sway(0.08), 0.70, -0.55 + chance.sway(0.06)], window: [13, 13.5, 11.5], wall: [0.07, 0.11, 0.08], round: 0.4 },
  };
}
