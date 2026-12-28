import embers from "../../../picture/grounds/embers.glsl?raw";
import type { Mood } from "../../../picture/moods";
import type { FruitRecipe, Look, Mark } from "../../world";
import { juice, type Rgb } from "../colour";
import { dice } from "../dice";
import { mended, type Tone } from "../mend";
import { inksOf, moodOf } from "../seen";
import { WARM } from "./lava-fruits";

/** The rock, the light in its cracks, and that of the room. */
interface Hearth { readonly title: string; readonly ground: Rgb; readonly below: Rgb; readonly lamp: Rgb; readonly room: Rgb }
const FIRE: Rgb = [3.6, 2.7, 1.85], WARMTH: Rgb = [1.00, 0.72, 0.52], AMBER: Rgb = [1.65, 0.56, 0.05], GOLD: Rgb = [1.70, 0.80, 0.10], APRICOT: Rgb = [1.70, 0.62, 0.16], PEACH: Rgb = [1.65, 0.52, 0.22];
const hearth = (title: string, ground: Rgb, below = AMBER, lamp = FIRE, room = WARMTH): Hearth => ({ title, ground, below, lamp, room });
const HEARTHS: readonly Hearth[] = [
  hearth("warm hearth", [0.225, 0.026, 45]),
  hearth("chocolate crust", [0.255, 0.040, 48], GOLD),
  hearth("black glass", [0.170, 0.008, 60], AMBER, [3.4, 3.1, 2.7], [0.85, 0.74, 0.66]),
  hearth("mulled wine", [0.225, 0.055, 358], APRICOT, FIRE, [1.0, 0.66, 0.60]),
  hearth("plum dusk", [0.225, 0.050, 325], PEACH, [3.3, 2.8, 2.6], [1.0, 0.70, 0.78]),
  hearth("night oven", [0.225, 0.045, 282], GOLD, [3.2, 2.9, 2.8], [0.82, 0.74, 0.98]),
  hearth("gingerbread", [0.265, 0.050, 32], GOLD),
  hearth("sea of basalt", [0.225, 0.035, 215], GOLD, [3.4, 3.0, 2.5], [0.72, 0.90, 0.95]),
];
const LAST = hearth("", [0.160, 0.030, 60], [2.3, 1.25, 0.25], [3.9, 3.3, 2.2], [1.1, 0.86, 0.55]);
const BLUE = hearth("blue flame", [0.200, 0.045, 262], [0.16, 0.62, 1.90], [2.7, 2.9, 3.4], [0.55, 0.72, 1.05]);

/** A flavour, and what of it there is. */
interface Flavour { readonly tone: Tone; readonly kinds: readonly string[]; readonly other?: Tone }
const flavour = (tone: Tone, kinds: string, other?: Tone): Flavour => ({ tone, kinds: kinds.split(" "), ...(other && { other }) });
const BLOOD = flavour(["blood orange", 0.70, 0.20, 46], "half mandarin", ["", 0.60, 0.24, 27]), HONEY = flavour(["honey", 0.89, 0.17, 86], "waffle fondant caramel"), CARAMEL = flavour(["caramel", 0.84, 0.17, 78], "caramel fondant waffle"), CHERRY = flavour(["cherry", 0.55, 0.23, 25], "cherry toffee");
const APPLE = flavour(["red apple", 0.60, 0.24, 24], "toffee chilli"), CHILLI = flavour(["chilli", 0.62, 0.25, 28], "chilli toffee"), PEACHES = flavour(["peach", 0.76, 0.17, 54], "peach mandarin", ["", 0.62, 0.22, 28]), STRAWBERRY = flavour(["strawberry", 0.61, 0.24, 26], "dipped strawberry");
const RASPBERRY = flavour(["raspberry", 0.68, 0.23, 352], "raspberry"), PLUM = flavour(["plum", 0.60, 0.24, 326], "plum raspberry"), GRAPE = flavour(["black grape", 0.54, 0.24, 296], "grape plum"), MUSCAT = flavour(["muscat", 0.76, 0.21, 137], "grape");
const CHORDS: readonly (readonly Flavour[])[] = [
  [STRAWBERRY, BLOOD, HONEY, PLUM, MUSCAT, GRAPE], [CHERRY, CARAMEL, GRAPE, MUSCAT, RASPBERRY, BLOOD], [CHILLI, HONEY, PLUM, MUSCAT, BLOOD, GRAPE],
  [APPLE, CARAMEL, MUSCAT, PLUM, GRAPE, BLOOD], [CHILLI, PEACHES, GRAPE, HONEY, RASPBERRY, MUSCAT], [STRAWBERRY, PEACHES, HONEY, RASPBERRY, GRAPE, MUSCAT], [CHERRY, HONEY, BLOOD, PLUM, GRAPE, MUSCAT],
];
const HEADS: readonly Tone[] = [["candle", 0.93, 0.09, 85], ["blue flame", 0.62, 0.18, 258], ["rose of fire", 0.76, 0.15, 5]];
const GREEN: Rgb = [0.12, 0.40, 0.07], TWIG: Rgb = [0.30, 0.17, 0.08];

export function lava(seed: number): Look {
  const chance = dice(seed + 23), rare = seed !== 0 && chance.next() < 0.02, first = rare ? BLUE : seed === 0 ? HEARTHS[0]! : chance.pick(HEARTHS), lights = 0.02;
  const hues = (a: Hearth, b: Hearth): boolean => Math.abs(((a.ground[2] - b.ground[2] + 540) % 360) - 180) > 30;
  const moods = [first, ...chance.row(HEARTHS, 3, first, hues), LAST].map(({ ground: [L, C, hue], lamp, room, below }): Mood => ({ ...moodOf([L + chance.sway(0.012), C, hue + chance.sway(6)], lamp, room, 0.16), below }));
  const chord = seed === 0 ? CHORDS[0]! : chance.mixed(chance.pick(CHORDS)), wanted = [...chord.map(({ tone: [name, L, C, hue] }): Tone => [name, L + chance.sway(0.015), C, hue + chance.sway(5)]), seed === 0 ? HEADS[0]! : chance.pick(HEADS)];
  const taken = new Set<string>(), kindOf = ({ kinds }: Flavour): string => {
    const free = kinds.filter((kind) => !taken.has(kind)), kind = free.length ? (seed === 0 ? free[0]! : chance.pick(free)) : ["plum", "raspberry", "grape", "cherry"].find((one) => !taken.has(one))!;
    return taken.add(kind), kind;
  };
  // Those of which there are few kinds choose first.
  const kinds = new Map([...chord].sort((a, b) => a.kinds.length - b.kinds.length).map((one) => [one, kindOf(one)]));
  const recipe = (kind: string, other?: Tone): FruitRecipe => ({ kind, seed: chance.whole(), leaf: GREEN, stalk: TWIG, ...(other && { other: juice(...other) }) });
  const fruits = [...chord.map((one) => recipe(kinds.get(one)!, one.other)), recipe(["waffle", "grape", "cherry", "plum", "strawberry", "mandarin", "raspberry"].find((one) => !taken.has(one))!)];
  const stuff = { deep: 1.9, murk: 0.40, cloud: chance.between(0.30, 0.42), glow: chance.between(0.15, 0.20) };
  const ground = { material: embers, sheen: 1, grain: chance.between(0.6, 1), gloss: chance.between(0.14, 0.26), at: seed === 0 ? [19, 7] as const : [chance.between(0, 30), chance.between(0, 30)] as const, more: [seed === 0 ? 4.6 : chance.between(3.4, 6.2), 1] as const, lights };
  const ink: Rgb = rare ? [0.45, 0.80, 1.5] : [1.6, 0.95, 0.35], sparks: Mark = { kind: "points", size: seed === 0 ? 0.24 : chance.between(0.18, 0.34), strength: chance.between(1.5, 2.1), speed: 1.5, ink }, threads: Mark = { kind: "clouds", size: chance.between(0.7, 1.1), strength: 0.18, form: 1, shine: 1, speed: 1.2, ink };
  const side = seed === 0 || chance.next() < 0.6 ? -1 : 1;
  return {
    title: first.title, rare, moods, ink: inksOf(moods, lights), fruits, kinds: WARM, marks: [sparks, threads], jelly: stuff, dew: 0.18,
    colours: mended(wanted, { moods, fruits, jelly: stuff, ground }), ground,
    lamp: { from: [side * 0.62, 0.60, -0.58], window: first.lamp.map((v) => 5.2 * v) as unknown as Rgb, wall: first.room.map((v) => 0.10 * v) as unknown as Rgb, round: 0, other: first.below.map((v) => 1.6 * v) as unknown as Rgb },
  };
}
