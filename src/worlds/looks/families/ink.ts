import paper from "../../../picture/grounds/paper.glsl?raw";
import { mixed } from "../../../picture/kinds";
import type { Mood } from "../../../picture/moods";
import type { FruitRecipe, Look, Mark } from "../../world";
import { juice, type Rgb } from "../colour";
import { dice, type Dice } from "../dice";
import { mended, type Tone } from "../mend";
import { areRipe, isRipe } from "../ripe";
import { inksOf, moodOf } from "../seen";
import { FRUITS } from "./ink-fruits";

/** What is drawn on the paper, the first one for the first world. */
const DRAWINGS = ["misty mountains", "bamboo", "one stroke", "plum branch", "the sea", "full moon", "rain"] as const;
const PAPERS: readonly Rgb[] = [[0.955, 0.008, 90], [0.945, 0.016, 80], [0.950, 0.008, 230], [0.950, 0.012, 130], [0.945, 0.014, 25]];
const DAY: Rgb = [2.15, 2.08, 1.98], AIR: Rgb = [1.02, 1.00, 0.98];

/** Later the paper is dyed, and at last it is black, and what was drawn on it shines in silver and in gold. */
const LATER: readonly (readonly Mood[])[] = [
  [moodOf([0.900, 0.045, 25], [2.25, 1.95, 1.85], [1.08, 0.96, 0.94], 0.45), moodOf([0.905, 0.045, 85], [2.25, 2.0, 1.7], [1.06, 0.99, 0.90], 0.45)],
  [moodOf([0.880, 0.045, 240], [2.05, 2.08, 2.1], [0.92, 1.00, 1.10], 0.43), moodOf([0.890, 0.042, 165], [2.08, 2.1, 1.98], [0.93, 1.04, 0.98], 0.43)],
  [{ ...moodOf([0.215, 0.060, 268], [2.9, 2.8, 2.7], [0.80, 0.90, 1.15], 0.25), below: [0.40, 0.48, 0.66] }],
  [{ ...moodOf([0.150, 0.008, 60], [3.2, 2.7, 1.9], [1.10, 0.95, 0.74], 0.28), below: [1.25, 0.76, 0.20] }],
];
/** So much of the paper the drawing covers, and so shines by night. */
const LIGHTS = 0.05;

/** Pigments that belong together, each with what it was used for, the likeliest first. The ink of the snake is at the end. */
type Box = readonly (readonly [Tone, ...string[]])[];
const INK: Tone = ["ink", 0.700, 0.012, 265];
/** Gold ink, for black paper. */
const GILT: Tone = ["gold", 0.780, 0.140, 78];
const BOXES: readonly Box[] = [
  [[["vermilion", 0.610, 0.220, 30], "persimmon", "cherry"], [["peach", 0.825, 0.130, 16], "peach"], [["gamboge", 0.819, 0.173, 98], "yuzu", "pear"], [["young leaf", 0.760, 0.125, 128], "muscat", "apple"], [["indigo", 0.570, 0.145, 262], "blueberries"], [["plum", 0.561, 0.172, 337], "grape", "fig"], [INK]],
  [[["carmine", 0.570, 0.210, 12], "cherry", "pomegranate"], [["orpiment", 0.750, 0.170, 60], "mikan", "persimmon"], [["yuzu", 0.835, 0.173, 94], "yuzu", "lemon"], [["malachite", 0.775, 0.130, 138], "apple", "pear"], [["wisteria", 0.664, 0.140, 305], "grape"], [["azurite", 0.591, 0.129, 249], "blueberries"], [INK]],
  [[["cinnabar", 0.600, 0.225, 26], "strawberry", "pomegranate"], [["apricot", 0.787, 0.130, 73], "plumhalf", "mikan", "orange"], [["rose", 0.810, 0.140, 348], "peach", "cherry"], [["celadon", 0.795, 0.122, 134], "muscat", "pear"], [["fig", 0.544, 0.174, 326], "fig", "grape"], [["dayflower", 0.584, 0.132, 261], "blueberries"], [INK]],
];
const REST = ["cherry", "persimmon", "peach", "pear", "grape", "muscat", "strawberry", "yuzu", "apple", "lemon", "orange", "fig", "pomegranate", "raspberry", "mikan", "plumhalf", "blueberries"];
/** Leaves are one stroke of thin ink, with much green left in it. */
const STROKE: Rgb = [0.045, 0.115, 0.050], STALK: Rgb = [0.022, 0.022, 0.030];
const OTHERS: Readonly<Record<string, (tone: Tone) => FruitRecipe["other"]>> = {
  peach: () => juice("", 0.90, 0.09, 75), persimmon: ([, L, C, hue]) => juice("", L - 0.07, C, hue - 10), yuzu: ([, L, C, hue]) => juice("", Math.min(0.92, L + 0.03), C, hue), plumhalf: () => juice("", 0.83, 0.16, 76), muscat: ([, L, C, hue]) => juice("", Math.min(0.94, L + 0.08), 0.75 * C, hue - 8),
};

function fruitsOf(chance: Dice, box: Box, tones: readonly Tone[], isFirst: boolean): FruitRecipe[] {
  const taken = new Set<string>();
  return [...box.slice(0, 6), [box[0]![0], ...chance.mixed(["peach", "pear", "cherry", "grape", "persimmon"])] as Box[number]].map(([, ...from], i) => {
    const order = isFirst || chance.next() < 0.6 ? from : chance.mixed(from), tone = tones[Math.min(i, 5)]!, left = [...order, ...chance.mixed(REST)].filter((one) => !taken.has(one)), kind = left.find((one) => i === 6 || isRipe(one, tone[3])) ?? left[0]!;
    taken.add(kind);
    const { dye, ...own } = juice(...tone);
    // From far away there is only a breath of its colour in the lines.
    return { kind, seed: chance.whole(), leaf: STROKE, stalk: STALK, other: OTHERS[kind]?.(tone), ...(i < 6 && { shy: { ...own, dye: mixed(dye, [252, 251, 248], 0.74) } }) };
  });
}

export function ink(seed: number): Look {
  const chance = dice(seed + 33), rare = seed !== 0 && chance.next() < 0.02, drawing = seed === 0 ? 0 : Math.floor(chance.next() * DRAWINGS.length), later = LATER.map((moods) => (seed === 0 ? moods[0]! : chance.pick(moods)));
  const [L, C, hue] = seed === 0 ? PAPERS[0]! : chance.pick(PAPERS), start = rare ? later.pop()! : moodOf([L + chance.sway(0.006), C, hue], DAY, AIR, 0.47), moods = rare ? [start, later[0]!, later[1]!, later[2]!, LATER[3]![0]!] : [start, ...later];
  const box = seed === 0 ? BOXES[0]! : chance.pick(BOXES), wanted = box.map(([[name, L, C, hue]], i): Tone => (i === 6 ? (rare ? GILT : INK) : [name, L + chance.sway(0.02), C, hue + chance.sway(7)]));
  const fruits = fruitsOf(chance, box, wanted, seed === 0), stuff = { deep: 1.5, murk: 0.55, cloud: chance.between(0.5, 0.65), glow: 0, shell: [2.4, 2.4, 2.2] as const };
  const colours = mended(wanted, { moods, fruits, jelly: stuff, ground: { lights: LIGHTS } }), silk: Mark = { kind: "clouds", size: seed === 0 ? 0.55 : chance.between(0.4, 0.9), strength: 1, form: 1, shine: 0, speed: 0.8, ink: [0.9, 0.9, 0.95] }, leaf: Mark = { kind: "flakes", size: 0.42, strength: 1, shine: 1, speed: 0.7, ink: [0.95, 0.55, 0.12] };
  if (seed !== 0 && !areRipe(fruits, colours)) return ink(seed + 7919);
  return {
    dew: 0.2, title: rare ? "gold leaf on black" : DRAWINGS[drawing]!, rare, moods, ink: inksOf(moods, LIGHTS), fruits, kinds: FRUITS, marks: rare ? [leaf] : [silk], jelly: stuff,
    // Ink stays grey, whatever the others need.
    colours: rare ? colours : [...colours.slice(0, 6), juice(...INK)],
    ground: { material: paper, grain: seed === 0 ? 0.48 : chance.between(0.42, 0.55), gloss: 0, at: [chance.between(0, 30), chance.between(0, 30)], more: [drawing, rare ? 0.4 : 0], inks: [[0.10, 0.11, 0.14], [2, 1.5, 0.6]], lights: LIGHTS },
    lamp: { from: [-0.62 + chance.sway(0.06), 0.66, -0.60 + chance.sway(0.06)], window: [18, 17.7, 17.2], wall: [0.17, 0.165, 0.165], round: 0 },
  };
}
