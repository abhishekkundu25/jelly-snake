import type { Colour } from "../../picture/colours";
import type { FruitRecipe, Look } from "../world";
import { even, juice, type Rgb } from "./colour";
import { apart, bare, blind, jelly, shown } from "./seen";

/** A juice before it is mixed: how light, how strong, which hue. */
export type Tone = readonly [name: string, light: number, strong: number, hue: number];

/**
 * How far apart things have to be for the eye, at every mood: the snake and the fruits from the ground, any two juices from
 * each other, and any two for whoever is colour blind. The first orchard (seed 0) has 0.12, 0.09 and 0.02.
 */
export const LEAST = { ground: 0.16, juices: 0.12, blind: 0.04, flesh: 0.11 };

const tones = ([name, L, C, hue]: readonly [string, number, number, number]): Colour => juice(name, L, C, hue);
const finish = ({ milk = 0, sugar = 0, glow = 0 }: FruitRecipe): { milk: number; sugar: number; light: number } => ({ milk, sugar, light: 0.4 * glow });

export interface Fault { /** `flesh` is that of a cut fruit, against the ground. */ readonly kind: keyof typeof LEAST; readonly by: number; readonly one: number; /** The other juice, or -1 for the ground. */ readonly other: number; /** Whether it is lighter than that. */ readonly isLight: boolean }

/** All that cannot be told apart well enough in it. */
export function faults({ colours, fruits, jelly: stuff, moods }: Pick<Look, "colours" | "fruits" | "jelly" | "moods">): Fault[] {
  const all: Fault[] = [], looks: Rgb[][] = [];
  moods.forEach((mood, m) => {
    const ground = shown(bare(mood)), [light] = even(ground);
    looks.push(colours.map((colour) => jelly(colour, stuff, mood)));
    colours.forEach((colour, one) => {
      const recipe = one < colours.length - 1 ? fruits[one] : undefined;
      for (const seen of [looks[m]![one]!, ...(recipe ? [jelly(colour, stuff, mood, finish(recipe))] : [])]) {
        const by = apart(seen, ground);
        if (by < LEAST.ground) all.push({ kind: "ground", by, one, other: -1, isLight: even(seen)[0] > light });
      }
      if (recipe?.kind !== "half" || !recipe.other) return;
      const flesh = jelly(recipe.other, stuff, mood, finish(recipe)), by = apart(flesh, ground);
      if (by < LEAST.flesh) all.push({ kind: "flesh", by, one, other: -1, isLight: even(flesh)[0] > light });
    });
  });
  // The jelly keeps its colours in every mood, so the first one stands for all.
  const first = looks[0]!, weak = first.map(blind);
  for (let one = 0; one < first.length; one++) for (let other = 0; other < one; other++) {
    const by = apart(first[one]!, first[other]!), least = Math.min(...[0, 1, 2].map((k) => apart(weak[one]![k]!, weak[other]![k]!)));
    if (by < LEAST.juices) all.push({ kind: "juices", by, one, other, isLight: even(first[one]!)[0] > even(first[other]!)[0] });
    if (least < LEAST.blind) all.push({ kind: "blind", by: least, one, other, isLight: even(first[one]!)[0] > even(first[other]!)[0] });
  }
  return all;
}

const ROUNDS = 60;

/** Moves the juices apart, a little at a time, until each can be told from the ground and from the others. */
export function mended(wanted: readonly Tone[], rest: Pick<Look, "fruits" | "jelly" | "moods">): Colour[] {
  const now = wanted.map((tone) => [...tone] as [string, number, number, number]);
  for (let round = 0; round < ROUNDS; round++) {
    const colours = now.map(tones), wrong = faults({ ...rest, colours }).filter(({ kind }) => kind !== "flesh");
    if (!wrong.length) return colours;
    for (const { kind, one, other, isLight } of wrong) {
      const a = now[one]!;
      if (kind === "ground") a[1] += isLight ? 0.008 : -0.008, a[2] += 0.008;
      else {
        const b = now[other]!, up = isLight ? 1 : -1, turn = Math.sign(Math.sin(((a[3] - b[3]) * Math.PI) / 180)) || 1;
        a[1] += 0.010 * up, b[1] -= 0.010 * up;
        if (kind === "juices") a[3] += 2 * turn, b[3] -= 2 * turn;
      }
    }
    for (const tone of now) tone[1] = Math.max(0.42, Math.min(0.96, tone[1])), tone[2] = Math.max(0.03, Math.min(0.27, tone[2]));
  }
  return now.map(tones);
}
