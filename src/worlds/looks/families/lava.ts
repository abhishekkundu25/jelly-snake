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
  hearth("warm hearth", [0.195, 0.024, 45]),
  hearth("chocolate crust", [0.215, 0.034, 48], GOLD),
  hearth("black glass", [0.155, 0.008, 60], AMBER, [3.4, 3.1, 2.7], [0.85, 0.74, 0.66]),
  hearth("mulled wine", [0.190, 0.040, 4], APRICOT, FIRE, [1.0, 0.66, 0.60]),
  hearth("plum dusk", [0.185, 0.036, 322], PEACH, [3.3, 2.8, 2.6], [1.0, 0.70, 0.78]),
  hearth("night oven", [0.180, 0.036, 272], GOLD, [3.2, 2.9, 2.8], [0.82, 0.74, 0.98]),
  hearth("gingerbread", [0.215, 0.040, 32], GOLD),
  hearth("sea of basalt", [0.195, 0.030, 215], GOLD, [3.4, 3.0, 2.5], [0.72, 0.90, 0.95]),
];
const LAST = hearth("", [0.150, 0.028, 60], [2.3, 1.25, 0.25], [3.9, 3.3, 2.2], [1.1, 0.86, 0.55]);
const BLUE = hearth("blue flame", [0.180, 0.045, 262], [0.16, 0.62, 1.90], [2.7, 2.9, 3.4], [0.55, 0.72, 1.05]);

/** A flavour, and what of it there is. */
interface Flavour { readonly tone: Tone; readonly kinds: readonly string[]; readonly other?: Tone }
const flavour = (tone: Tone, kinds: string, other?: Tone): Flavour => ({ tone, kinds: kinds.split(" "), ...(other && { other }) });
const BLOOD: Tone = ["", 0.58, 0.23, 28];
/**
 * One family of flavours: from honey over caramel and blood orange down to cherry and plum, told apart by how light they are. These numbers were
 * looked for with `faults` over all hearths, since `mended` would move them out of the family. The last is the head.
 */
const CHORDS: readonly (readonly Flavour[])[] = [
  [
    flavour(["cherry", 0.56, 0.20, 33], "dipped cherry toffee chilli strawberry"), flavour(["blood orange", 0.71, 0.21, 48], "half mandarin", BLOOD), flavour(["honey", 0.96, 0.15, 84], "waffle"), flavour(["caramel", 0.87, 0.15, 75], "caramel flan"),
    flavour(["plum", 0.69, 0.11, 345], "plum"), flavour(["white peach", 0.84, 0.10, 10], "peach", BLOOD), flavour(["black grape", 0.65, 0.13, 308], ""),
  ],
  [
    flavour(["cherry", 0.55, 0.23, 29], "cherry toffee chilli dipped strawberry"), flavour(["caramel", 0.87, 0.13, 66], "caramel flan"), flavour(["plum", 0.65, 0.08, 3], "plum"), flavour(["honey", 0.96, 0.15, 84], "waffle"),
    flavour(["blood orange", 0.74, 0.20, 42], "half mandarin", BLOOD), flavour(["black grape", 0.67, 0.14, 308], "grape"), flavour(["rose", 0.79, 0.10, 342], ""),
  ],
  [
    flavour(["chilli", 0.54, 0.22, 32], "cherry toffee chilli dipped strawberry"), flavour(["peach", 0.88, 0.12, 50], "peach", BLOOD), flavour(["plum", 0.69, 0.10, 345], "plum"), flavour(["honey", 0.95, 0.14, 84], "waffle flan caramel"),
    flavour(["blood orange", 0.71, 0.20, 41], "half mandarin", BLOOD), flavour(["black grape", 0.63, 0.14, 308], "grape"), flavour(["rose", 0.91, 0.10, 345], ""),
  ],
  [
    flavour(["cherry", 0.59, 0.23, 31], "cherry toffee chilli dipped strawberry"), flavour(["caramel", 0.86, 0.14, 76], "caramel flan"), flavour(["black grape", 0.67, 0.13, 313], "grape plum"), flavour(["blood orange", 0.78, 0.17, 44], "half mandarin", BLOOD),
    flavour(["mulled berry", 0.59, 0.14, 7], "raspberry"), flavour(["honey", 0.96, 0.15, 84], "waffle"), flavour(["rose", 0.85, 0.11, 342], ""),
  ],
];
const GREEN: Rgb = [0.12, 0.40, 0.07], TWIG: Rgb = [0.30, 0.17, 0.08];

export function lava(seed: number): Look {
  const chance = dice(seed + 23), rare = seed !== 0 && chance.next() < 0.02, first = rare ? BLUE : seed === 0 ? HEARTHS[0]! : chance.pick(HEARTHS), lights = 0.02;
  const hues = (a: Hearth, b: Hearth): boolean => Math.abs(((a.ground[2] - b.ground[2] + 540) % 360) - 180) > 30;
  const moods = [first, ...chance.row(HEARTHS, 3, first, hues), LAST].map(({ ground: [L, C, hue], lamp, room, below }): Mood => ({ ...moodOf([L + chance.sway(0.012), C, hue + chance.sway(6)], lamp, room, 0.16), below }));
  const set = seed === 0 ? CHORDS[0]! : chance.pick(CHORDS), chord = seed === 0 ? set.slice(0, 6) : chance.mixed(set.slice(0, 6)), wanted = [...chord, set[6]!].map(({ tone: [name, L, C, hue] }): Tone => [name, L + chance.sway(0.008), C, hue + chance.sway(2)]);
  const taken = new Set<string>(), kindOf = ({ kinds }: Flavour): string => {
    const free = kinds.filter((kind) => !taken.has(kind)), kind = free.length ? (seed === 0 ? free[0]! : chance.pick(free)) : ["raspberry", "plum"].find((one) => !taken.has(one)) ?? "caramel";
    return taken.add(kind), kind;
  };
  // Those of which there are few kinds choose first.
  const kinds = new Map([...chord].sort((a, b) => a.kinds.length - b.kinds.length).map((one) => [one, kindOf(one)]));
  const recipe = (kind: string, other?: Tone): FruitRecipe => ({ kind, seed: chance.whole(), leaf: GREEN, stalk: TWIG, ...(other && { other: juice(...other) }) });
  const fruits = [...chord.map((one) => recipe(kinds.get(one)!, one.other)), recipe(["cherry", "strawberry"].find((one) => !taken.has(one)) ?? "plum")];
  const stuff = { deep: 1.9, murk: 0.40, cloud: chance.between(0.30, 0.42), glow: chance.between(0.15, 0.20) };
  const ground = { material: embers, sheen: 1, grain: chance.between(0.6, 1), gloss: chance.between(0.14, 0.26), at: seed === 0 ? [19, 7] as const : [chance.between(0, 30), chance.between(0, 30)] as const, more: [seed === 0 ? 7 : chance.between(5.5, 8), 1] as const, lights };
  const ink: Rgb = rare ? [0.45, 0.80, 1.5] : [1.6, 0.95, 0.35], sparks: Mark = { kind: "points", size: seed === 0 ? 0.24 : chance.between(0.18, 0.34), strength: chance.between(1.5, 2.1), speed: 1.5, ink }, threads: Mark = { kind: "clouds", size: chance.between(0.7, 1.1), strength: 0.18, form: 1, shine: 1, speed: 1.2, ink }, chocolate: Mark = { kind: "bands", size: chance.between(1.6, 2.6), strength: 0.85, turns: chance.pick([-1, 1, 2]), form: 0.22, speed: 0.15, ink: [0.20, 0.085, 0.045] };
  const side = seed === 0 || chance.next() < 0.6 ? -1 : 1;
  return {
    title: first.title, rare, moods, ink: inksOf(moods, lights), fruits, kinds: WARM, marks: seed === 0 || chance.next() < 0.6 ? [chocolate, sparks] : [sparks, threads], jelly: stuff, dew: 0.18,
    colours: mended(wanted, { moods, fruits, jelly: stuff, ground }), ground,
    lamp: { from: [side * 0.62, 0.60, -0.58], window: first.lamp.map((v) => 5.2 * v) as unknown as Rgb, wall: first.room.map((v) => 0.10 * v) as unknown as Rgb, round: 0, other: first.below.map((v) => 1.6 * v) as unknown as Rgb },
  };
}
