import neon from "../../../picture/grounds/neon.glsl?raw";
import type { Mood } from "../../../picture/moods";
import type { Bare, FruitRecipe, Mark } from "../../world";
import { juice, type Rgb } from "../colour";
import { dice } from "../dice";
import { mended, type Tone } from "../mend";
import { inksOf, moodOf } from "../seen";
import { PRIZES } from "./arcade-fruits";

/** The glass, and the colours of its two lamps. */
interface Hall { readonly title: string; readonly ground: Rgb; readonly one: Rgb; readonly two: Rgb }
const hall = (title: string, ground: Rgb, one: Rgb, two: Rgb): Hall => ({ title, ground, one, two });
const PINK: Rgb = [1.75, 0.42, 1.25], CYAN: Rgb = [0.10, 0.62, 0.85], VIOLET: Rgb = [1.00, 0.52, 1.85], BLUE: Rgb = [0.12, 0.28, 1.05], CORAL: Rgb = [1.90, 0.50, 0.62], MINT: Rgb = [0.40, 1.45, 1.10], ROSE: Rgb = [0.95, 0.14, 0.42], EMBER: Rgb = [1.05, 0.22, 0.24], AZURE: Rgb = [0.42, 0.95, 1.90], JADE: Rgb = [0.05, 0.70, 0.42];
const HALLS: readonly Hall[] = [
  hall("first coin", [0.170, 0.060, 305], PINK, CYAN),
  hall("ultraviolet", [0.150, 0.060, 298], VIOLET, ROSE),
  hall("blue drive", [0.150, 0.050, 265], AZURE, ROSE),
  hall("high score", [0.150, 0.040, 320], CORAL, BLUE),
  hall("mint cabinet", [0.145, 0.035, 210], MINT, BLUE),
  hall("last bus home", [0.140, 0.045, 275], VIOLET, EMBER),
  hall("green light", [0.140, 0.030, 200], AZURE, JADE),
  hall("double cherry", [0.150, 0.050, 345], [1.85, 0.40, 0.70], [0.45, 0.16, 1.05]),
];
const DAWN = hall("sunrise", [0.185, 0.080, 318], [1.80, 0.52, 0.85], [1.15, 0.26, 0.26]);
/** The jelly is lit by the first of them, though not so strongly that its own colours are lost. */
const tinted = (one: Rgb): Rgb => one.map((v) => 2.55 + 0.38 * v) as unknown as Rgb;

/** A flavour, and what of it there is. */
interface Flavour { readonly tone: Tone; readonly kinds: readonly string[] }
const flavour = (tone: Tone, kinds: string): Flavour => ({ tone, kinds: kinds.split(" ") });
const CHERRY = flavour(["cherry", 0.60, 0.25, 20], "cherry heart ring"), STRAWBERRY = flavour(["strawberry", 0.64, 0.24, 16], "strawberry heart melon"), MELON = flavour(["melon", 0.68, 0.23, 14], "melon ring"), ORANGE_ = flavour(["orange", 0.76, 0.19, 56], "half mandarin ring cubes"), LEMON = flavour(["lemon", 0.92, 0.19, 99], "lemon half swirl"), LIME_ = flavour(["lime", 0.86, 0.24, 134], "half grape ring cubes");
const PLUM = flavour(["plum", 0.60, 0.26, 322], "plum raspberry cubes"), GRAPE = flavour(["grape", 0.56, 0.25, 298], "grape plum swirl"), RASPBERRY = flavour(["raspberry", 0.68, 0.25, 352], "raspberry heart swirl"), BLUE_ = flavour(["blue raspberry", 0.66, 0.18, 245], "ring cubes swirl"), SODA = flavour(["soda", 0.86, 0.13, 200], "cubes ring swirl");
const CHORDS: readonly (readonly Flavour[])[] = [
  [CHERRY, LEMON, BLUE_, LIME_, PLUM, ORANGE_], [STRAWBERRY, LIME_, GRAPE, ORANGE_, SODA, RASPBERRY], [MELON, LEMON, GRAPE, SODA, PLUM, LIME_],
  [CHERRY, ORANGE_, LEMON, LIME_, GRAPE, RASPBERRY], [RASPBERRY, LEMON, BLUE_, LIME_, GRAPE, CHERRY], [MELON, ORANGE_, SODA, PLUM, BLUE_, LEMON], [STRAWBERRY, LEMON, LIME_, SODA, GRAPE, PLUM],
];
const HEADS: readonly Tone[] = [["neon rose", 0.74, 0.20, 350], ["ice blue", 0.80, 0.14, 222], ["lilac", 0.74, 0.18, 308]];
const GREEN: Rgb = [0.07, 0.38, 0.10], TWIG: Rgb = [0.26, 0.16, 0.12];

export { treat } from "../treats/arcade";

export function arcade(seed: number): Bare {
  const chance = dice(seed + 37), rare = seed !== 0 && chance.next() < 0.02, first = rare ? DAWN : seed === 0 ? HALLS[0]! : chance.pick(HALLS), lights = 0.10;
  const others = chance.mixed(HALLS.filter((one) => one !== first)), last = rare ? others.pop()! : DAWN;
  const moods = [first, ...others.slice(0, 3), last].map(({ ground: [L, C, hue], one, two }): Mood => ({ ...moodOf([L + chance.sway(0.010), C, hue + chance.sway(6)], tinted(one), one, 0.18), below: two }));
  const chord = seed === 0 ? CHORDS[0]! : chance.mixed(chance.pick(CHORDS)), wanted = [...chord.map(({ tone: [name, L, C, hue] }): Tone => [name, L + chance.sway(0.015), C, hue + chance.sway(5)]), seed === 0 ? HEADS[0]! : chance.pick(HEADS)];
  const taken = new Set<string>(), kindOf = ({ kinds }: Flavour): string => {
    const free = kinds.filter((kind) => !taken.has(kind)), kind = free.length ? (seed === 0 ? free[0]! : chance.pick(free)) : ["swirl", "cubes", "ring"].find((one) => !taken.has(one)) ?? "wrapped";
    return taken.add(kind), kind;
  };
  // Those of which there are few kinds choose first.
  const kinds = new Map([...chord].sort((a, b) => a.kinds.length - b.kinds.length).map((one) => [one, kindOf(one)])), glow = chance.between(0.05, 0.20);
  const recipe = (kind: string, i: number): FruitRecipe => {
    const [, L, C, hue] = wanted[(i + (seed % 2 ? 2 : 3)) % 6]!;
    return { kind, seed: chance.whole(), glow, leaf: GREEN, stalk: TWIG, ...(i < 6 && ["ring", "cubes", "swirl", "wrapped"].includes(kind) && { other: juice("", L, C, hue) }), ...(kind === "ring" && chance.next() < 0.5 && { sugar: 0.22 }), ...(kind === "wrapped" && { leaf: [1.10, 1.02, 1.15] as const }) };
  };
  const fruits = [...chord.map((one, i) => recipe(kinds.get(one)!, i)), recipe(["swirl", "cubes", "wrapped"].find((one) => !taken.has(one)) ?? "heart", 6)];
  const stuff = { deep: 2.1, murk: 0.36, cloud: chance.between(0.22, 0.30), glow: chance.between(0.15, 0.18) };
  const ground = { material: neon, grain: chance.between(0.6, 0.9), gloss: chance.between(0.34, 0.48), sheen: 1, at: [chance.between(0, 30), chance.between(0, 30)] as const, more: [seed === 0 ? 1.7 : chance.pick([1.3, 1.7, 2.2]), rare ? 1 : 0] as const, lights };
  const lines: Mark = { kind: "bands", size: seed === 0 ? 5 : chance.pick([3, 5, 8]), strength: 0.65, turns: seed === 0 ? 2 : chance.pick([-3, -2, 2, 3]), form: 0.07, shine: 1, speed: 1.6, ink: chance.pick<Rgb>([[1.0, 1.0, 1.15], [1.15, 0.85, 1.1], [0.8, 1.1, 1.15]]) }, sparks: Mark = { kind: "points", size: 0.30, strength: 1.3, speed: 2, ink: [1.1, 1.0, 1.2] };
  const side = seed === 0 || chance.next() < 0.6 ? -1 : 1;
  return {
    title: first.title, rare, moods, ink: inksOf(moods, lights), fruits, kinds: PRIZES, marks: seed === 0 || chance.next() < 0.5 ? [lines, sparks] : [lines], jelly: stuff, dew: 0.22,
    colours: mended(wanted, { moods, fruits, jelly: stuff, ground }), ground,
    lamp: { from: [side * 0.62, 0.62, -0.58], window: first.one.map((v) => 7 + 4.5 * v) as unknown as Rgb, wall: first.one.map((v) => 0.10 * v) as unknown as Rgb, round: 0, other: first.two.map((v) => 9 * v) as unknown as Rgb },
  };
}
