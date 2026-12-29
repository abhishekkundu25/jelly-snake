import space from "../../../picture/grounds/galaxy.glsl?raw";
import type { Mood } from "../../../picture/moods";
import type { Bare, FruitRecipe, Mark } from "../../world";
import { cut, juice, type Rgb } from "../colour";
import { dice, type Dice } from "../dice";
import { mended, type Tone } from "../mend";
import { isRipe } from "../ripe";
import { inksOf, moodOf } from "../seen";
import { FRUITS } from "./galaxy-fruits";

/** A place in the sky: how dark it is there, the two colours of its gas, what glows in it, and whether it has arms. */
interface Sky { readonly title: string; readonly ground: Rgb; readonly gas: Rgb; readonly other: Rgb; readonly glow: Rgb; readonly arms: 0 | 1 }
const sky = (title: string, ground: Rgb, gas: Rgb, other: Rgb, glow: Rgb, arms: 0 | 1 = 0): Sky => ({ title, ground, gas, other, glow, arms });
const SKIES: readonly Sky[] = [
  sky("far nebula", [0.285, 0.050, 290], [1.75, 0.45, 1.20], [0.15, 1.15, 1.50], [0.130, 0.030, 0.100]),
  sky("coral arms", [0.285, 0.065, 5], [1.60, 0.80, 0.75], [1.20, 0.60, 1.70], [0.400, 0.110, 0.080], 1),
  sky("emerald veil", [0.275, 0.040, 220], [0.20, 1.45, 0.95], [0.60, 0.55, 1.70], [0.012, 0.120, 0.080]),
  sky("rose cloud", [0.290, 0.050, 340], [1.75, 0.55, 0.85], [1.55, 1.05, 0.55], [0.170, 0.055, 0.060]),
  sky("blue giant", [0.280, 0.055, 262], [0.25, 0.85, 1.75], [1.15, 0.75, 1.55], [0.050, 0.130, 0.320], 1),
  sky("cherry drift", [0.275, 0.050, 10], [1.90, 0.40, 0.55], [0.75, 0.45, 1.70], [0.180, 0.035, 0.035]),
  sky("violet whirl", [0.280, 0.055, 305], [1.05, 0.50, 1.75], [1.85, 0.60, 1.05], [0.240, 0.090, 0.280], 1),
];
const STAR: Rgb = [2.9, 2.85, 2.9];
/** What comes at 25, 50, 75 and 100: other light in the same gas, and at last its middle shines through all of it. */
const HOURS: readonly (readonly (readonly [ground: Rgb, below: Rgb])[])[] = [
  [[[0.280, 0.060, 232], [0.020, 0.100, 0.150]], [[0.280, 0.060, 195], [0.012, 0.120, 0.110]]],
  [[[0.285, 0.070, 340], [0.190, 0.045, 0.090]], [[0.280, 0.065, 15], [0.200, 0.060, 0.040]]],
  [[[0.270, 0.085, 280], [0.080, 0.055, 0.290]], [[0.270, 0.080, 312], [0.170, 0.045, 0.230]]],
  [[[0.230, 0.055, 295], [0.560, 0.100, 0.330]], [[0.230, 0.055, 250], [0.050, 0.200, 0.460]]],
];
/** So much of the floor shines by itself. */
const LIGHTS = 0.18;

type Squeezed = readonly [kind: string, more?: (chance: Dice) => Partial<FruitRecipe>];
type Basket = readonly (readonly [tone: Tone, ...from: Squeezed[]])[];
const blush = (L: number, C: number, hue: number, more: Partial<FruitRecipe> = {}) => (chance: Dice): Partial<FruitRecipe> => ({ other: juice("", L, C, hue + chance.sway(6)), ...more });
const PLUM: Squeezed = ["nebulaplum", blush(0.70, 0.22, 350)], PEACH: Squeezed = ["peach", blush(0.82, 0.16, 72, { glow: 1 })], MELON: Squeezed = ["ringmelon", blush(0.80, 0.17, 62)], MANGO: Squeezed = ["mangocut", blush(0.66, 0.22, 34)], PITAYA: Squeezed = ["dragonfruit", blush(0.60, 0.25, 355)], MARACUJA: Squeezed = ["passionfruit", blush(0.84, 0.18, 82)];
const DUSTED: Squeezed = ["blueberries", () => ({ sugar: 0.35 })];
/** The colours of a clear night, violet, plum and midnight blue, and among them peach and gold like suns. */
const BASKETS: readonly Basket[] = [
  [[["nebula plum", 0.65, 0.235, 330], PLUM], [["sun peach", 0.80, 0.158, 52], PEACH, MANGO, ["papaya"]], [["midnight blue", 0.56, 0.228, 270], DUSTED], [["star gold", 0.90, 0.150, 94], ["star"], ["pineapplering"]], [["deep violet", 0.69, 0.188, 302], ["grape"], ["plum"]], [["cherry", 0.63, 0.233, 20], ["cherry"], ["pomegranate"]], [["comet", 0.80, 0.086, 290]]],
  [[["melon gold", 0.90, 0.157, 76], MELON, ["pineapplering"]], [["deep violet", 0.57, 0.263, 306], PLUM, ["grape"]], [["blueberry", 0.68, 0.148, 257], DUSTED], [["dragon fruit", 0.67, 0.210, 341], PITAYA, ["raspberry"]], [["sun peach", 0.78, 0.158, 51], PEACH, ["papaya"]], [["aurora", 0.79, 0.164, 143], ["muscat"], ["kiwi", (chance) => ({ other: cut(0.72, 0.235, 136 + chance.sway(6)), milk: 0.6 })]], [["moonlight", 0.84, 0.070, 270]]],
  [[["black cherry", 0.63, 0.231, 17], ["cherry"], ["pomegranate"]], [["midnight blue", 0.61, 0.192, 272], DUSTED, ["grape"]], [["star gold", 0.89, 0.160, 90], ["star"], ["pineapplering"]], [["plum", 0.62, 0.252, 317], PLUM], [["sun peach", 0.79, 0.164, 55], PEACH, MELON], [["lilac", 0.77, 0.118, 317], ["grape"], ["plum"]], [["halo", 0.80, 0.091, 250]]],
];
const REST: readonly Squeezed[] = [PLUM, PEACH, ["star"], ["cherry"], MELON, DUSTED, PITAYA, MARACUJA, ["grape"], ["raspberry"]];

function fruitsOf(chance: Dice, basket: Basket, isFirst: boolean): FruitRecipe[] {
  const taken = new Set<string>();
  return [...basket.slice(0, 6), [basket[0]![0], ["star"], ["pineapplering"]] as Basket[number]].map(([[, , , hue], ...from], i) => {
    const order = isFirst || i === 6 || chance.next() < 0.6 ? from : chance.mixed(from), [kind, more] = [...order, ...REST].find(([one]) => !taken.has(one) && (i === 6 || isRipe(one, hue))) ?? from[0]!;
    taken.add(kind);
    return { kind, seed: chance.whole(), glow: 0.5, leaf: [0.16, 0.44, 0.24], stalk: [0.20, 0.13, 0.10], ...more?.(chance) };
  });
}

export { treat } from "../treats/galaxy";

export function galaxy(seed: number): Bare {
  const chance = dice(seed + 83), rare = seed !== 0 && chance.next() < 0.02, hole = sky("black hole", [0.240, 0.045, 275], [1.35, 0.60, 0.95], [0.35, 0.80, 1.45], [0.900, 0.460, 0.130]);
  const start = rare ? hole : seed === 0 ? SKIES[0]! : chance.pick(SKIES), [L, C, hue] = start.ground, room = (h: number): Rgb => [0.85 + 0.12 * Math.cos((h * Math.PI) / 180), 0.86, 0.95 - 0.10 * Math.sin((h * Math.PI) / 180)];
  const moods: Mood[] = [[start.ground, start.glow] as const, ...HOURS.map((hours) => (seed === 0 ? hours[0]! : chance.pick(hours)))].map(([[l, c, h], below], i) => {
    const now = i ? h + chance.sway(9) : hue + chance.sway(7);
    return { ...moodOf([i ? l : L + chance.sway(0.01), i ? c : C, now], STAR, room(now), 0.19), below: rare ? hole.glow : below };
  });
  const lights = rare ? 0.03 : LIGHTS, basket = seed === 0 ? BASKETS[0]! : chance.pick(BASKETS), wanted = basket.map(([[name, l, c, h]]): Tone => [name, l + chance.sway(0.008), c, h + chance.sway(3)]);
  const fruits = fruitsOf(chance, basket, seed === 0), stuff = { deep: 1.9, murk: 0.4, cloud: 0.28, glow: chance.between(0.16, 0.20), lit: 1 };
  const gas: Mark = { kind: "clouds", size: seed === 0 ? 0.9 : chance.between(0.7, 1.2), strength: 0.30, form: 1, shine: 1, speed: 0.8, ink: [1.25, 0.72, 1.10], other: [0.50, 0.95, 1.25] }, stars: Mark = { kind: "points", size: 0.20, strength: 1.9, ink: [1.05, 1.02, 1.10] };
  return {
    title: start.title, rare, moods, ink: inksOf(moods, lights), fruits, kinds: FRUITS, marks: [gas, stars], jelly: stuff, dew: 0.5,
    colours: mended(wanted, { moods, fruits, jelly: stuff, ground: { lights } }, 0.05),
    ground: { material: space, grain: 1, gloss: 0.18, lights, at: [chance.between(0, 90), chance.between(0, 90)], more: [start.arms, rare ? 1 : 0], inks: [start.gas, start.other] },
    lamp: { from: [(seed !== 0 && chance.next() < 0.4 ? 0.60 : -0.60) + chance.sway(0.08), 0.64, -0.58 + chance.sway(0.06)], window: [20, 19.5, 21], wall: [0.06, 0.05, 0.09], round: 1 },
  };
}
