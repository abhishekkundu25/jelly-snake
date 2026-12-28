import type { Colour } from "../../picture/colours";
import type { FruitRecipe, Look } from "../world";
import { even, juice } from "./colour";
import { apart, bare, blind, jelly, shown } from "./seen";

/** A juice before it is mixed: how light, how strong, which hue. */
export type Tone = readonly [name: string, light: number, strong: number, hue: number];

/**
 * How far apart things have to be for the eye, at every mood: the snake and the fruits from the ground, any two juices from
 * each other, and any two for whoever is colour blind. The first orchard (seed 0) has 0.12, 0.09 and 0.02.
 */
export const LEAST = { ground: 0.17, dim: 0.08, head: 0.21, juices: 0.12, blind: 0.04, flesh: 0.16 };

const tones = ([name, L, C, hue]: readonly [string, number, number, number]): Colour => juice(name, L, C, hue);
/** How thick those are that are thinner than the snake: one sees more of the ground through them. */
const THIN: Readonly<Record<string, number>> = { cane: 0.35, lolly: 0.35, ring: 0.45, slice: 0.5, heart: 0.55 };
/** Those of which one sees the inside. */
const CUT: ReadonlySet<string> = new Set(["half", "kiwi"]);
const finish = ({ kind, milk = 0, sugar = 0, glow = 0 }: FruitRecipe) => ({ milk, sugar, light: 0.4 * glow, thick: THIN[kind] ?? 0.78 });

/** What decides about contrast beside the juices. The ground only counts if it lights by itself. */
type Judged = Pick<Look, "fruits" | "jelly" | "moods"> & { readonly ground?: Pick<Look["ground"], "lights"> };

export interface Fault { /** `dim` is a juice or a fruit against the ground for whoever is colour blind. `head` is the snake's own juice, which is all of it when a round begins, on the first ground. `flesh` is that of a cut fruit, against the ground. */ readonly kind: keyof typeof LEAST; readonly by: number; readonly one: number; /** The other juice, or -1 for the ground. */ readonly other: number; /** Whether it is lighter than that. */ readonly isLight: boolean }

/** All that cannot be told apart well enough in it. */
export function faults({ colours, fruits, jelly: stuff, moods, ground }: Judged & Pick<Look, "colours">): Fault[] {
  const all: Fault[] = [], last = colours.length - 1, lights = ground?.lights ?? 0;
  moods.forEach((mood, m) => {
    const shines = shown(bare(mood, lights)), under = even(shines), dark = blind(shines), look = (kind: Fault["kind"], one: number, colour: Colour, recipe?: FruitRecipe): void => {
      const light = jelly(colour, stuff, mood, { ...(recipe && finish(recipe)), lights }), seen = even(light), by = apart(seen, under), dim = Math.min(...blind(light).map((one, k) => apart(one, dark[k]!)));
      if (dim < LEAST.dim) all.push({ kind: kind === "flesh" ? "flesh" : "dim", by: dim, one, other: -1, isLight: seen[0] > under[0] });
      if (by < LEAST[kind]) all.push({ kind, by, one, other: -1, isLight: seen[0] > under[0] });
    };
    colours.forEach((colour, one) => {
      look(m === 0 && one === last ? "head" : "ground", one, colour);
      const recipe = one < last ? fruits[one] : undefined;
      if (!recipe) return;
      if (recipe.other && CUT.has(recipe.kind)) look("flesh", one, recipe.other, recipe);
      else if (recipe.milk || recipe.sugar || recipe.glow || THIN[recipe.kind]) look("ground", one, colour, recipe);
    });
  });
  // The jelly keeps its colours in every mood, so the first one stands for all.
  const first = colours.map((colour) => jelly(colour, stuff, moods[0]!, { lights })), whole = first.map(even), weak = first.map(blind);
  for (let one = 0; one <= last; one++) for (let other = 0; other < one; other++) {
    const by = apart(whole[one]!, whole[other]!), least = Math.min(...weak[one]!.map((seen, k) => apart(seen, weak[other]![k]!))), isLight = whole[one]![0] > whole[other]![0];
    if (by < LEAST.juices) all.push({ kind: "juices", by, one, other, isLight });
    if (least < LEAST.blind) all.push({ kind: "blind", by: least, one, other, isLight });
  }
  return all;
}

const ROUNDS = 28;
/** Dark yellow and dark orange are brown, which nobody wants to eat. How light a hue has to be at least. */
const darkest = (hue: number): number => {
  const h = ((hue % 360) + 360) % 360;
  return 0.42 + 0.28 * Math.max(0, Math.min(1, (h - 18) / 27, (140 - h) / 25));
};

/** A blue at its full strength is that of a screen, and of no berry. */
const strongest = (hue: number): number => 0.27 - 0.085 * Math.exp(-(((((((hue % 360) + 360) % 360) - 266) / 17) ** 2)));

/**
 * Moves the juices apart, a little at a time, until each can be told from the ground and from the others. `stronger` is how
 * much stronger than wanted one may get: with a small one a soft set of colours stays soft.
 */
export function mended(wanted: readonly Tone[], rest: Judged, stronger = 1): Colour[] {
  const now = wanted.map((tone) => [...tone] as [string, number, number, number]);
  for (let round = 0; round < ROUNDS; round++) {
    const colours = now.map(tones), wrong = faults({ ...rest, colours }).filter(({ kind }) => kind !== "flesh");
    if (!wrong.length) return colours;
    for (const { kind, one, other, isLight } of wrong) {
      const a = now[one]!;
      if (kind === "ground" || kind === "head" || kind === "dim") {
        a[1] += isLight ? 0.010 : -0.010, a[2] += 0.010;
        // A yellow that may not get darker goes over to orange or to green.
        if (!isLight && a[1] < darkest(a[3])) a[3] += a[3] < 98 ? -1.5 : 1.5;
      } else {
        const b = now[other]!, up = isLight ? 1 : -1, turn = Math.sign(Math.sin(((a[3] - b[3]) * Math.PI) / 180)) || 1;
        a[1] += 0.010 * up, b[1] -= 0.010 * up;
        if (kind === "juices") a[3] += 2 * turn, b[3] -= 2 * turn;
      }
    }
    for (const [i, tone] of now.entries()) tone[1] = Math.max(darkest(tone[3]), Math.min(0.96, tone[1])), tone[2] = Math.max(0.03, Math.min(strongest(tone[3]), wanted[i]![2] + stronger, tone[2]));
  }
  return now.map(tones);
}
