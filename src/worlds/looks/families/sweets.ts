import pearl from "../../../picture/grounds/pearl.glsl?raw";
import type { Mood } from "../../../picture/moods";
import type { Bare, FruitRecipe, Mark } from "../../world";
import { even, juice, light, type Rgb } from "../colour";
import { dice, type Dice } from "../dice";
import { mended, type Tone } from "../mend";
import { isRipe } from "../ripe";
import { apart, bare, inksOf, moodOf, shown } from "../seen";

/** What the counter is covered with, and the light on it. */
interface Counter { readonly title: string; readonly ground: Rgb; readonly lamp: Rgb; readonly room: Rgb }
const DAY: Rgb = [2.25, 2.08, 1.95], AIR: Rgb = [1.06, 0.99, 0.97], EVENING: Rgb = [3.1, 2.6, 2.1], WARM: Rgb = [1.1, 0.92, 0.80];
const counter = (title: string, ground: Rgb, lamp = DAY, room = AIR): Counter => ({ title, ground, lamp, room });
const PALE: readonly Counter[] = [
  counter("strawberry milk", [0.855, 0.060, 8]), counter("pistachio cream", [0.895, 0.065, 140]), counter("sugar sky", [0.860, 0.060, 238]), counter("lavender sugar", [0.825, 0.065, 305]),
  counter("vanilla", [0.930, 0.060, 95]), counter("peach fluff", [0.880, 0.070, 58]), counter("mint milk", [0.900, 0.055, 182]), counter("whipped cream", [0.945, 0.012, 60]),
];
const DARK: readonly Counter[] = [
  counter("chocolate", [0.29, 0.050, 45], EVENING, WARM), counter("blackberry", [0.27, 0.090, 330], EVENING, [1.1, 0.88, 1.0]), counter("blueberry", [0.28, 0.085, 272], [2.8, 2.6, 2.6], [0.95, 0.95, 1.1]), counter("cherry liquor", [0.27, 0.090, 12], EVENING, WARM),
];

/** Juices that belong together, and the head at the end. */
const CHORDS: readonly (readonly Tone[])[] = [
  [["strawberry", 0.63, 0.25, 12], ["tangerine", 0.72, 0.19, 52], ["custard", 0.90, 0.18, 96], ["pistachio", 0.85, 0.17, 145], ["bubblegum", 0.72, 0.14, 235], ["violet", 0.62, 0.22, 305], ["fizz", 0.84, 0.10, 190]],
  [["raspberry", 0.60, 0.25, 0], ["blueberry", 0.52, 0.19, 275], ["honeycomb", 0.86, 0.17, 88], ["cassis", 0.54, 0.22, 325], ["lilac", 0.76, 0.13, 305], ["currant", 0.60, 0.24, 25], ["milkshake", 0.80, 0.12, 195]],
  [["grapefruit", 0.64, 0.22, 16], ["orange", 0.76, 0.18, 58], ["lemon", 0.89, 0.19, 98], ["lime", 0.86, 0.235, 136], ["blood orange", 0.62, 0.23, 32], ["lemonade", 0.80, 0.12, 200], ["lavender", 0.76, 0.13, 308]],
  [["blue raspberry", 0.68, 0.16, 240], ["spearmint", 0.80, 0.15, 165], ["bubble", 0.78, 0.17, 350], ["grape soda", 0.58, 0.22, 300], ["sea", 0.76, 0.12, 205], ["banana", 0.89, 0.18, 93], ["peach drop", 0.79, 0.15, 58]],
  [["mango", 0.78, 0.18, 66], ["kiwi", 0.85, 0.23, 138], ["cherry", 0.61, 0.24, 22], ["dragonfruit", 0.62, 0.26, 340], ["passion fruit", 0.60, 0.22, 310], ["papaya", 0.76, 0.18, 52], ["ice", 0.76, 0.12, 225]],
  [["cotton candy", 0.80, 0.14, 326], ["baby blue", 0.78, 0.11, 235], ["fondant", 0.88, 0.11, 160], ["parma violet", 0.68, 0.17, 300], ["butter", 0.89, 0.18, 93], ["red heart", 0.62, 0.24, 22], ["mulberry", 0.52, 0.20, 320]],
];
const CREAMS: readonly Tone[] = [["vanilla", 0.97, 0.03, 90], ["coconut", 0.98, 0.01, 90], ["rose cream", 0.92, 0.07, 0], ["lemon cream", 0.96, 0.08, 100]];

type Maker = (chance: Dice, other: FruitRecipe["other"]) => Partial<FruitRecipe>;
const GREEN: Rgb = [0.10, 0.42, 0.14];
const KINDS: Readonly<Record<string, Maker>> = {
  wrapped: (chance, other) => ({ other, milk: 0.15, leaf: chance.pick<Rgb>([[1.30, 0.98, 1.04], [1.28, 0.86, 0.92], [0.90, 1.22, 1.24], [1.32, 1.16, 0.70]]) }),
  drop: (chance) => ({ sugar: chance.next() < 0.6 ? 0.6 : 0, milk: 0.1 }),
  lolly: (_, other) => ({ other, milk: 0.35 }),
  slice: () => ({ sugar: 0.75 }),
  ring: (_, other) => ({ other, sugar: 0.7 }),
  doughnut: () => ({ milk: 0.75 }),
  bean: () => ({ milk: 0.88 }),
  heart: (chance) => (chance.next() < 0.5 ? { sugar: 0.6, milk: 0.1 } : { milk: 0.3 }),
  cube: (_, other) => ({ other, sugar: 0.35, milk: 0.85 }),
  cane: (_, other) => ({ other, milk: 0.3 }),
  cherry: () => ({ sugar: 0.65, leaf: GREEN }),
  strawberry: () => ({ sugar: 0.6, leaf: GREEN }),
  raspberry: () => ({ sugar: 0.6, leaf: GREEN }),
};

export { treat } from "../treats/sweets";

export function sweets(seed: number): Bare {
  const chance = dice(seed + 7), rare = seed !== 0 && chance.next() < 0.02, first = rare ? DARK[0]! : seed === 0 ? PALE[0]! : chance.pick(PALE);
  const far = (a: Counter, b: Counter): boolean => Math.abs(((a.ground[2] - b.ground[2] + 540) % 360) - 180) > 60;
  const pale = chance.row(PALE.slice(0, 7), 2, first, far), dark = chance.mixed(DARK.slice(rare ? 1 : 0));
  const moods: Mood[] = [first, ...pale, dark[0]!, dark[1]!].map(({ ground: [L, C, hue], lamp, room }) => moodOf([L + chance.sway(0.012), C, hue + chance.sway(7)], lamp, room, L > 0.6 ? 0.45 : 0.31));
  const wanted = (seed === 0 ? CHORDS[0]! : chance.pick(CHORDS)).map(([name, L, C, hue]): Tone => [name, L + chance.sway(0.02), C, hue + chance.sway(8)]);
  const pales = moods.slice(0, 3).map((mood) => even(shown(bare(mood)))), stands = ([, L, C, hue]: Tone): number => Math.min(...pales.map((ground) => apart(even(light(L, C, hue)), ground)));
  /** What goes with a juice: some cream or another juice, but nothing that is lost on the first grounds. */
  const beside = (i: number): FruitRecipe["other"] => {
    const all = [...CREAMS, ...[2, 3].map((k): Tone => ((tone) => [tone[0], Math.min(0.93, tone[1] + 0.12), 0.7 * tone[2], tone[3]])(wanted[(i + k) % 6]!))], good = all.filter((tone) => stands(tone) > 0.11);
    return juice(...(seed === 0 ? CREAMS[0]! : chance.pick(good.length ? good : [all.sort((a, b) => stands(b) - stands(a))[0]!])));
  };
  const shelf = seed === 0 ? ["wrapped", "slice", "drop", "bean", "lolly", "heart", "ring"] : chance.mixed(Object.keys(KINDS));
  // Real fruit under sugar only in a colour it has.
  const kinds = Array.from({ length: 7 }, (_, i) => shelf.splice(shelf.findIndex((kind) => i === 6 || isRipe(kind, wanted[i]![3])), 1)[0]!);
  const fruits = kinds.map((kind, i): FruitRecipe => ({ kind, seed: chance.whole(), ...KINDS[kind]!(chance, beside(i)) })).map((recipe, i) => ({ ...recipe, sugar: (recipe.sugar ?? 0) * (i < 6 && wanted[i]![1] > 0.75 ? 0.3 : 1) }));
  const stuff = { deep: 1.5, murk: 0.7, cloud: chance.between(0.8, 1.15), glow: 0 }, ink = chance.pick<Rgb>([[1.00, 0.95, 0.88], [1.02, 1.00, 0.97], [1.05, 0.84, 0.88], [1.05, 0.98, 0.76]]);
  const mark: Mark = seed === 0 ? { kind: "bands", size: 0.95, strength: 1, turns: 1, ink: [1, 0.95, 0.88] }
    : chance.next() < 0.62 ? { kind: "bands", size: chance.between(0.55, 1.5), strength: 1, turns: chance.pick([-2, -1, 0, 1, 1, 2]), ink } : { kind: "balls", size: chance.between(0.30, 0.55), strength: 1, ink };
  return {
    title: first.title, rare, moods, ink: inksOf(moods), fruits, marks: [mark], jelly: stuff,
    colours: mended(wanted, { moods, fruits, jelly: stuff }),
    ground: { material: pearl, grain: rare ? 0.05 : chance.between(0.05, 0.10), gloss: 0, at: [chance.between(0, 30), chance.between(0, 30)] },
    lamp: { from: [(chance.next() < 0.3 && seed !== 0 ? 1 : -1) * 0.62, 0.62, -0.60], window: [18, 17.5, 17.5], wall: [0.18, 0.15, 0.17], round: 0 },
  };
}
