import { colour, COLOURS } from "../../picture/colours";
import { MOODS, TO_LAMP, WALL, WINDOW, type Mood } from "../../picture/moods";
import type { FruitRecipe, Look, Pattern } from "../world";
import { juice, type Rgb } from "./colour";
import { dice, type Dice } from "./dice";
import { mended, type Tone } from "./mend";
import { inksOf, moodOf } from "./seen";

/** Porcelain at an hour of the day. */
interface Hour { readonly title: string; readonly ground: Rgb; readonly lamp: Rgb; readonly room: Rgb; readonly high: number }
const hour = (title: string, ground: Rgb, lamp: Rgb, room: Rgb, high = 0.62): Hour => ({ title, ground, lamp, room, high });
const HOURS: readonly Hour[] = [
  hour("last sun", [0.925, 0.025, 80], [2.2, 2.0, 1.7], [1.06, 0.98, 0.90]),
  hour("first light", [0.915, 0.030, 45], [2.3, 1.95, 1.75], [1.08, 0.96, 0.94], 0.55),
  hour("noon", [0.945, 0.012, 100], [2.2, 2.12, 1.98], [1.02, 1.02, 1.00], 0.80),
  hour("morning dew", [0.920, 0.026, 145], [2.1, 2.1, 1.85], [0.96, 1.04, 0.98]),
  hour("after rain", [0.905, 0.024, 230], [2.05, 2.08, 2.05], [0.92, 1.02, 1.10], 0.70),
  hour("honey", [0.900, 0.055, 82], [2.4, 2.0, 1.45], [1.10, 0.96, 0.80], 0.52),
  hour("blossom", [0.905, 0.034, 5], [2.2, 1.95, 1.85], [1.08, 0.95, 0.98]),
];
/** Two places for each of the later moods, and the first of them are the ones everybody knows. */
const PLACES: readonly (readonly Mood[])[] = [
  [MOODS[1]!, moodOf([0.86, 0.085, 62], [2.35, 1.95, 1.65], [1.12, 0.94, 0.86], 0.44), moodOf([0.85, 0.085, 135], [2.1, 2.1, 1.8], [0.95, 1.05, 0.92], 0.42)],
  [MOODS[2]!, moodOf([0.80, 0.085, 300], [2.2, 2.0, 2.1], [1.02, 0.92, 1.10], 0.42)],
  [MOODS[3]!, moodOf([0.24, 0.055, 160], [2.9, 2.9, 2.4], [0.80, 1.05, 0.88], 0.24), moodOf([0.24, 0.075, 300], [3.0, 2.7, 2.7], [1.00, 0.85, 1.15], 0.25)],
  [MOODS[4]!, moodOf([0.25, 0.050, 60], [3.4, 2.7, 1.7], [1.20, 1.0, 0.75], 0.30)],
];

const TONES: readonly Tone[] = [["cherry", 0.63, 0.25, 20], ["orange", 0.735, 0.187, 55], ["lemon", 0.884, 0.187, 92], ["lime", 0.875, 0.249, 137], ["blueberry", 0.52, 0.22, 268], ["grape", 0.60, 0.26, 306], ["mint", 0.83, 0.15, 178]];
const flesh = (chance: Dice, L: number, C: number, hue: number): Partial<FruitRecipe> => ({ other: juice("", L, C, hue + chance.sway(8)) });
/** A cut fruit is firmer than its juice, or a pale one would be lost on pale ground. */
const cut = (chance: Dice, L: number, C: number, hue: number): Partial<FruitRecipe> => {
  const { name, css, absorb: [r, g, b] } = juice("", L, C, hue + chance.sway(6));
  return { other: colour(name, css, 1.6 * r, 1.6 * g, 1.6 * b), milk: 0.75 };
};
const LIME: readonly (readonly [string, ((chance: Dice) => Partial<FruitRecipe>)?])[] = [["half", (chance) => cut(chance, 0.80, 0.23, 132)], ["half", (chance) => cut(chance, 0.84, 0.20, 128)], ["apple"], ["pear"], ["grape"]];
/** What a juice may have been squeezed from. */
const SLOTS: readonly typeof LIME[] = [
  [["cherry"], ["cherry"], ["strawberry"], ["apple"], ["raspberry"]],
  [["orange"], ["orange"], ["plum", (chance) => flesh(chance, 0.66, 0.22, 28)], ["half", (chance) => cut(chance, 0.76, 0.19, 62)]],
  [["lemon"], ["lemon"], ["pear"], ["half", (chance) => cut(chance, 0.91, 0.17, 100)], ["apple"]],
  LIME,
  [["blueberry"], ["blueberry"], ["plum", (chance) => flesh(chance, 0.55, 0.22, 310)]],
  [["grape"], ["grape"], ["raspberry"], ["plum", (chance) => flesh(chance, 0.62, 0.22, 0)], ["half", (chance) => cut(chance, 0.70, 0.22, 2)]],
  [["apple"], ["pear"], ["strawberry"], ["grape"], ["cherry"]],
];

/** What is left when all of a slot are taken. */
const REST = ["apple", "pear", "strawberry", "grape", "cherry", "raspberry", "plum"];

function fruitsOf(chance: Dice): FruitRecipe[] {
  const taken = new Set<string>();
  return SLOTS.map((slot) => {
    const [kind, more] = chance.mixed(slot).find(([kind]) => !taken.has(kind)) ?? [REST.find((kind) => !taken.has(kind))!];
    taken.add(kind);
    return { kind, seed: chance.whole(), ...more?.(chance) };
  });
}

export function orchard(seed: number): Look {
  const jelly = { deep: 1.8, murk: 0.8, cloud: 0.42, glow: 0 }, clear: Pattern = { kind: "clear", size: 1, strength: 0 };
  // As it was before there were worlds.
  if (seed === 0) return {
    title: "", rare: false, colours: COLOURS, moods: MOODS, ink: inksOf(MOODS), jelly, pattern: clear,
    ground: { material: "porcelain", grain: 0, gloss: 0, at: [0, 0] }, lamp: { from: TO_LAMP, window: WINDOW, wall: WALL, round: 0 },
    fruits: ["cherry", "orange", "lemon", "half", "blueberry", "grape", "apple"].map((kind) => ({ kind, seed: 1 })),
  };
  const chance = dice(seed + 3), rare = chance.next() < 0.02, first = chance.pick(HOURS), [L, C, hue] = first.ground;
  const golden = moodOf([0.86, 0.105, 86], [2.6, 2.1, 1.35], [1.15, 0.98, 0.70], 0.46), start = rare ? golden : moodOf([L + chance.sway(0.008), C, hue + chance.sway(8)], first.lamp, first.room, 0.45);
  const moods = [start, ...PLACES.map((places) => chance.pick(places))], fruits = fruitsOf(chance), stuff = { ...jelly, cloud: chance.between(0.36, 0.52) };
  const wanted = TONES.map(([name, L, C, hue]): Tone => [name, L + chance.sway(0.025), C, hue + chance.sway(10)]);
  return {
    title: rare ? "golden hour" : first.title, rare, moods, ink: inksOf(moods), fruits, jelly: stuff,
    colours: mended(wanted, { moods, fruits, jelly: stuff }),
    ground: { material: "porcelain", grain: 0, gloss: 0, at: [0, 0] },
    pattern: rare ? { kind: "pearls", size: 0.40, strength: 1, ink: [1.25, 0.95, 0.42] } : clear,
    lamp: { from: [TO_LAMP[0] + chance.sway(0.08), first.high, TO_LAMP[2] + chance.sway(0.08)], window: WINDOW, wall: WALL, round: 0 },
  };
}
