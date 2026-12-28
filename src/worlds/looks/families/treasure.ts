import velvet from "../../../picture/grounds/velvet.glsl?raw";
import type { Mood } from "../../../picture/moods";
import type { FruitRecipe, Look, Mark } from "../../world";
import { juice, type Rgb } from "../colour";
import { dice, type Dice } from "../dice";
import { mended, type Tone } from "../mend";
import { areRipe, isRipe } from "../ripe";
import { inksOf, moodOf } from "../seen";
import { FRUITS, RAINBOW } from "./treasure-fruits";

const FOLDS = 0, QUILT = 1, FLOWERS = 2, BORDER = 3, COINS = 4;
const CANDLE: Rgb = [3.7, 2.75, 1.65], ROOM: Rgb = [1.10, 0.86, 0.62], THREAD: Rgb = [0.52, 0.31, 0.085];
/** A cloth, how it lies there, and the light of the candle on it. */
interface Cloth { readonly title: string; readonly how: number; readonly ground: Rgb; readonly lamp: Rgb; readonly room: Rgb }
const cloth = (title: string, how: number, ground: Rgb, lamp = CANDLE, room = ROOM): Cloth => ({ title, how, ground, lamp, room });
const CLOTHS: readonly Cloth[] = [
  cloth("wine velvet", BORDER, [0.265, 0.095, 12]), cloth("royal purple", QUILT, [0.260, 0.095, 312], [3.5, 2.7, 1.9], [1.05, 0.82, 0.90]), cloth("emerald brocade", FLOWERS, [0.265, 0.060, 162], [3.5, 2.85, 1.7], [0.85, 0.98, 0.70]),
  cloth("sapphire silk", BORDER, [0.255, 0.085, 262], [3.4, 2.8, 2.0], [0.80, 0.88, 1.05]), cloth("black satin", FOLDS, [0.185, 0.010, 60]), cloth("old rose", FLOWERS, [0.310, 0.075, 0], [3.5, 2.7, 1.8], [1.10, 0.84, 0.80]),
  cloth("peacock", QUILT, [0.270, 0.060, 205], [3.4, 2.85, 1.9], [0.78, 0.98, 1.00]), cloth("embers", FOLDS, [0.250, 0.075, 35]),
];
/** Where it all ends, at 100. */
const LAST = cloth("", FOLDS, [0.150, 0.014, 75], [4.0, 3.0, 1.6], [1.10, 0.88, 0.55]);
/** So much of a cloth is gold, and of a heap of coins. */
const LIGHTS = 0.03, HOARD = 0.40;

/** Gems that belong together, each with the fruit it may be, the likeliest first. The head is at the end. */
type Casket = readonly (readonly [Tone, ...string[]])[];
const CASKETS: readonly Casket[] = [
  [[["ruby", 0.580, 0.235, 20], "cherry", "currants"], [["amber", 0.760, 0.175, 62], "plumhalf", "wheel"], [["emerald", 0.720, 0.180, 148], "muscat"], [["topaz", 0.880, 0.170, 92], "pear", "honey"], [["amethyst", 0.560, 0.200, 312], "fig", "plum"], [["sapphire", 0.540, 0.180, 264], "blueberries"], [["rose quartz", 0.780, 0.140, 2]]],
  [[["garnet", 0.540, 0.215, 14], "pomegranate", "cherry"], [["fire opal", 0.690, 0.205, 42], "wheel", "persimmon"], [["citrine", 0.890, 0.175, 97], "honey", "pear"], [["peridot", 0.830, 0.190, 130], "apple", "muscat"], [["pink sapphire", 0.720, 0.190, 350], "raspberry", "peach"], [["tanzanite", 0.560, 0.190, 290], "plum", "blueberries"], [["aquamarine", 0.820, 0.100, 205]]],
  [[["spinel", 0.585, 0.245, 21], "currants", "strawberry"], [["mandarin garnet", 0.770, 0.185, 57], "persimmon", "wheel"], [["jade", 0.785, 0.165, 152], "muscat", "apple"], [["yellow diamond", 0.900, 0.165, 98], "pear", "honey"], [["pink topaz", 0.730, 0.185, 348], "peach", "raspberry"], [["iolite", 0.590, 0.210, 283], "blueberries", "plum"], [["moonstone", 0.840, 0.090, 215]]],
];
const REST = ["cherry", "currants", "muscat", "pear", "honey", "wheel", "peach", "plum", "strawberry", "apple", "mango", "persimmon", "pomegranate", "fig", "raspberry", "blueberries", "plumhalf"];
const FRESH: Rgb = [0.060, 0.260, 0.060], STALK: Rgb = [0.70, 0.42, 0.12];
const SECOND: Readonly<Record<string, (tone: Tone) => FruitRecipe["other"]>> = {
  peach: () => juice("", 0.90, 0.10, 70), plumhalf: () => juice("", 0.84, 0.16, 74), wheel: ([, L, C, hue]) => juice("", Math.min(0.93, L + 0.06), C, hue + 10), honey: ([, L, C, hue]) => juice("", Math.min(0.94, L + 0.05), C, hue + 8),
  persimmon: ([, L, C, hue]) => juice("", L - 0.07, C, hue - 10), muscat: ([, L, C, hue]) => juice("", Math.min(0.95, L + 0.10), 0.75 * C, hue - 12), plum: ([, L, C, hue]) => juice("", L + 0.08, C, hue + 30), mango: ([, L, C, hue]) => juice("", L - 0.12, C, hue - 35),
};

function fruitsOf(chance: Dice, casket: Casket, tones: readonly Tone[], isFirst: boolean): FruitRecipe[] {
  const taken = new Set<string>();
  return [...casket.slice(0, 6), [casket[0]![0], ...chance.mixed(["currants", "pear", "muscat", "cherry", "wheel"])] as Casket[number]].map(([, ...from], i) => {
    const order = isFirst || chance.next() < 0.6 ? from : chance.mixed(from), tone = tones[Math.min(i, 5)]!, left = [...order, ...chance.mixed(REST)].filter((one) => !taken.has(one)), kind = left.find((one) => i === 6 || isRipe(one, tone[3])) ?? left[0]!;
    taken.add(kind);
    // One or two are sugared, and sparkle.
    return { kind, seed: i === 6 ? RAINBOW : chance.whole(), leaf: FRESH, stalk: STALK, other: SECOND[kind]?.(tone), glow: chance.between(0, 0.06), sugar: ["cherry", "plum", "apple"].includes(kind) && chance.next() < 0.35 ? 0.45 : 0 };
  });
}

export function treasure(seed: number): Look {
  const chance = dice(seed + 47), rare = seed !== 0 && chance.next() < 0.035, first = seed === 0 ? CLOTHS[0]! : chance.pick(CLOTHS), lights = rare ? HOARD : LIGHTS;
  const far = (a: Cloth, b: Cloth): boolean => Math.abs(((a.ground[2] - b.ground[2] + 540) % 360) - 180) > 50;
  const others = seed === 0 ? [CLOTHS[3]!, CLOTHS[2]!, CLOTHS[1]!] : chance.row(CLOTHS, 3, first, far), hoard = cloth("dragon's hoard", COINS, [0.230, 0.075, 78]), start = rare ? hoard : first;
  const moods: Mood[] = [start, ...others, LAST].map(({ ground: [L, C, hue], lamp, room }, i) => ({ ...moodOf([L + chance.sway(0.012), C, hue + chance.sway(7)], lamp, room, 0.18), below: rare ? [0.42, 0.235, 0.036] : i === 4 ? THREAD.map((v) => 1.5 * v) as unknown as Rgb : THREAD }));
  const casket = seed === 0 ? CASKETS[0]! : chance.pick(rare ? CASKETS.slice(1) : CASKETS), wanted = casket.map(([[name, L, C, hue]]): Tone => [name, L + chance.sway(0.02), C, hue + chance.sway(7)]);
  const fruits = fruitsOf(chance, casket, wanted, seed === 0), stuff = { deep: 2.0, murk: 0.35, cloud: chance.between(0.18, 0.26), glow: chance.between(0.09, 0.13) };
  const leaf: Mark = { kind: "flakes", size: seed === 0 ? 0.48 : chance.between(0.42, 0.66), strength: 1, shine: 1, speed: 0.7, ink: chance.next() < 0.75 || seed === 0 ? [0.78, 0.42, 0.075] : chance.pick<Rgb>([[0.80, 0.40, 0.20], [0.62, 0.63, 0.68]]) };
  const colours = mended(wanted, { moods, fruits, jelly: stuff, ground: { lights } });
  if (seed !== 0 && !areRipe(fruits, colours)) return treasure(seed + 7919);
  return {
    title: start.title, rare, moods, ink: inksOf(moods, lights), fruits, kinds: FRUITS, dew: 0.35, marks: [leaf], jelly: stuff,
    colours,
    ground: { material: velvet, grain: chance.between(0.75, 1), gloss: 0, at: [chance.between(0, 30), chance.between(0, 30)], more: [start.how, 0], lights },
    lamp: { from: [-0.62 + chance.sway(0.10), 0.58, -0.62 + chance.sway(0.10)], window: [30, 21, 11], wall: [0.075, 0.050, 0.032], round: 1, other: [4.5, 2.6, 1.0] },
  };
}
