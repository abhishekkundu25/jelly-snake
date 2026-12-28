import frost from "../../../picture/grounds/frost.glsl?raw";
import type { Mood } from "../../../picture/moods";
import type { FruitRecipe, Look, Mark } from "../../world";
import { juice, type Rgb } from "../colour";
import { dice } from "../dice";
import { mended, type Tone } from "../mend";
import { bare, inksOf, moodOf } from "../seen";
import { FROZEN } from "./ice-fruits";

/** The ice of a bar and the light below it. */
interface Bar { readonly title: string; readonly ground: Rgb; readonly lamp: Rgb; readonly room: Rgb }
const DAY: Rgb = [2.35, 2.4, 2.45], AIR: Rgb = [0.92, 1.04, 1.16];
const bar = (title: string, ground: Rgb, lamp = DAY, room = AIR): Bar => ({ title, ground, lamp, room });
const BARS: readonly Bar[] = [
  bar("blue hour", [0.735, 0.100, 238]),
  bar("glacier", [0.780, 0.085, 208]),
  bar("fresh mint", [0.800, 0.080, 176]),
  bar("pink champagne", [0.790, 0.080, 6], [2.5, 2.3, 2.3], [1.12, 0.98, 1.02]),
  bar("lilac frost", [0.730, 0.095, 298], [2.45, 2.35, 2.5], [1.04, 0.96, 1.18]),
  bar("first snow", [0.880, 0.030, 232]),
  bar("violet night", [0.370, 0.115, 292], [2.8, 2.7, 3.0], [1.0, 0.95, 1.2]),
  bar("deep ice", [0.420, 0.110, 248], [2.7, 2.8, 2.9]),
];
const PALE = BARS.filter(({ ground: [L] }) => L > 0.6), DEEP = BARS.filter(({ ground: [L] }) => L < 0.6);
/** Where it all ends, at 100. */
const POLAR = bar("northern lights", [0.27, 0.060, 225], [2.8, 3.1, 3.0], [0.55, 1.0, 0.95]);

/** A flavour, and what of it there is: each kind of fruit in a colour in which it grows. */
interface Flavour { readonly tone: Tone; readonly kinds: readonly string[] }
const flavour = (tone: Tone, kinds: string): Flavour => ({ tone, kinds: kinds.split(" ") });
const RASPBERRY = flavour(["raspberry", 0.60, 0.24, 6], "raspberry fruitpop cube sorbet pop"), STRAWBERRY = flavour(["strawberry", 0.64, 0.23, 22], "strawberry pop sorbet cone fruitpop"), CHERRY = flavour(["cherry", 0.55, 0.22, 16], "cherry cube pop");
const ORANGE = flavour(["orange", 0.76, 0.18, 58], "half pop sorbet"), GRAPEFRUIT = flavour(["pink grapefruit", 0.70, 0.19, 24], "half sorbet pop"), MANGO = flavour(["mango", 0.81, 0.17, 74], "cone pop sorbet fruitpop"), LEMON = flavour(["lemon", 0.92, 0.18, 99], "half sorbet pop");
const LIME = flavour(["lime", 0.74, 0.22, 141], "half pop sorbet grape"), MINT = flavour(["mint", 0.80, 0.16, 166], "cone pop"), MELON = flavour(["watermelon", 0.66, 0.22, 14], "melon"), PEACH = flavour(["peach", 0.76, 0.17, 46], "cone sorbet pop");
const BLUEBERRY = flavour(["blueberry", 0.52, 0.21, 272], "blueberries cube"), CASSIS = flavour(["blackcurrant", 0.50, 0.23, 312], "raspberry cone cube pop"), GRAPE = flavour(["grape", 0.55, 0.21, 303], "grape pop cone"), PINK = flavour(["pink lemonade", 0.66, 0.23, 350], "pop cone sorbet");
const CHORDS: readonly (readonly Flavour[])[] = [
  [RASPBERRY, ORANGE, LEMON, LIME, CASSIS, PINK], [STRAWBERRY, MANGO, MINT, GRAPE, LEMON, CHERRY], [MELON, LIME, PEACH, BLUEBERRY, LEMON, PINK],
  [GRAPEFRUIT, LEMON, CASSIS, MINT, CHERRY, PEACH], [CHERRY, ORANGE, LIME, GRAPE, PINK, LEMON], [STRAWBERRY, BLUEBERRY, ORANGE, LEMON, LIME, PINK], [MELON, MANGO, GRAPE, LIME, PINK, LEMON],
];
const HEADS: readonly Tone[] = [["glacier", 0.56, 0.20, 258], ["frost rose", 0.55, 0.24, 2], ["frost violet", 0.56, 0.22, 296]];
const VANILLA: Tone = ["", 0.97, 0.05, 92], GREEN: Rgb = [0.09, 0.40, 0.11], TWIG: Rgb = [0.34, 0.20, 0.10];
/** Frost on what lay in the ice. */
const HOAR: Readonly<Record<string, number>> = { raspberry: 0.28, grape: 0.16, blueberries: 0.22 };

/** Part of what one sees of the ice comes from below. */
function lifted(mood: Mood, lights: number): Mood {
  const seen = bare(mood), SHARE = 0.40;
  return { ...mood, floor: mood.floor.map((v) => (1 - SHARE) * v) as unknown as Rgb, below: seen.map((v) => (SHARE * v) / lights) as unknown as Rgb };
}

export function ice(seed: number): Look {
  const chance = dice(seed + 11), rare = seed !== 0 && chance.next() < 0.02, first = rare ? POLAR : seed === 0 ? BARS[0]! : chance.pick(BARS), lights = 0.58;
  const hues = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180), isDeep = !rare && DEEP.includes(first), [deep, other] = chance.mixed(DEEP) as [Bar, Bar];
  const pale = chance.row(PALE, isDeep ? 3 : 2, first, (a, b) => hues(a.ground[2], b.ground[2]) > 45);
  const moods = [first, ...pale, ...(isDeep ? [] : [deep]), rare ? other : POLAR].map(({ ground: [L, C, hue], lamp, room }) => lifted(moodOf([L + chance.sway(0.012), C, hue + chance.sway(6)], lamp, room, L > 0.6 ? 0.55 : 0.30), lights));
  const chord = seed === 0 ? CHORDS[0]! : chance.mixed(chance.pick(CHORDS)), wanted = [...chord.map(({ tone: [name, L, C, hue] }): Tone => [name, L + chance.sway(0.015), C, hue + chance.sway(5)]), seed === 0 ? HEADS[1]! : chance.pick(HEADS.filter(([, , , hue]) => hues(hue, first.ground[2]) > 30))];
  const taken = new Set<string>(), kindOf = ({ kinds }: Flavour): string => {
    const free = kinds.filter((kind) => !taken.has(kind)), kind = free.length ? (seed === 0 ? free[0]! : chance.pick(free)) : ["pop", "cone", "sorbet", "cube", "fruitpop"].find((one) => !taken.has(one))!;
    return taken.add(kind), kind;
  };
  // Those of which there are few kinds choose first.
  const kinds = new Map([...chord].sort((a, b) => a.kinds.length - b.kinds.length).map((one) => [one, kindOf(one)]));
  const recipe = (kind: string, i: number): FruitRecipe => {
    const [, L, C, hue] = kind === "cone" ? (chance.next() < 0.5 ? VANILLA : wanted[(i + 3) % 6]!) : wanted[(i + 2) % 6]!;
    return { kind, seed: chance.whole(), ...(kind !== "half" && kind !== "sorbet" && { other: juice("", L, C, hue) }), leaf: GREEN, stalk: TWIG, ...(HOAR[kind] && { sugar: HOAR[kind] }) };
  };
  const fruits = [...chord.map((one, i) => recipe(kinds.get(one)!, i)), recipe(["fruitpop", "strawberry", "cone", "raspberry", "sorbet"].find((one) => !taken.has(one))!, 6)];
  const stuff = { deep: 1.75, murk: 0.42, cloud: chance.between(0.42, 0.6), glow: 0 }, ground = { material: frost, grain: rare ? 0.6 : chance.between(0.65, 1), gloss: chance.between(0.10, 0.20), at: [chance.between(0, 30), chance.between(0, 30)] as const, more: [chance.sway(0.7), chance.sway(0.6)] as const, lights };
  const side = seed === 0 || chance.next() < 0.7 ? -1 : 1;
  const crushed: Mark = { kind: "flakes", size: seed === 0 ? 0.42 : chance.between(0.30, 0.62), strength: 0.8, form: 1, shine: 1, speed: 0.5, ink: [0.95, 1.05, 1.12] }, hoar: Mark = chance.pick<Mark>([{ kind: "cells", size: 0.55, strength: 0.35, form: 1, ink: [1.1, 1.15, 1.2] }, { kind: "points", size: 0.30, strength: 1.2, form: 1, ink: [1.0, 1.05, 1.1] }, { kind: "clouds", size: 0.6, strength: 0.8, form: 1, ink: [1.1, 1.15, 1.25] }]);
  return {
    title: first.title, rare, moods, ink: inksOf(moods, lights), fruits, kinds: FROZEN, marks: [crushed, hoar], jelly: stuff, dew: 0.32,
    colours: mended(wanted, { moods, fruits, jelly: stuff, ground }), ground,
    lamp: { from: [side * 0.60, 0.64, -0.58], window: [18, 18.5, 19], wall: [0.15, 0.17, 0.19], round: 0, other: [2.5, 4.0, 5.0] },
  };
}
