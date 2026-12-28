import type { Mood } from "../../picture/moods";
import type { FruitRecipe, Look, Pattern } from "../world";
import { juice, type Rgb } from "./colour";
import { dice, type Dice } from "./dice";
import { mended, type Tone } from "./mend";
import { inksOf, moodOf } from "./seen";

/** The light of a night: how the ground looks, and the colour of the moon and of the room. */
interface Night { readonly title: string; readonly ground: Rgb; readonly lamp: Rgb; readonly room: Rgb; readonly leaf: Rgb }
const night = (title: string, ground: Rgb, lamp: Rgb, room: Rgb, leaf: Rgb = [0.10, 0.20, 0.20]): Night => ({ title, ground, lamp, room, leaf });
const NIGHTS: readonly Night[] = [
  night("blue moon", [0.27, 0.080, 265], [2.7, 2.8, 3.1], [0.50, 0.66, 1.00]),
  night("northern lights", [0.27, 0.055, 178], [2.6, 3.0, 2.8], [0.45, 0.90, 0.80], [0.08, 0.24, 0.16]),
  night("violet hour", [0.27, 0.080, 303], [2.9, 2.7, 3.1], [0.75, 0.60, 1.00], [0.17, 0.15, 0.26]),
  night("red moon", [0.26, 0.075, 12], [3.2, 2.5, 2.4], [1.00, 0.55, 0.60], [0.24, 0.13, 0.14]),
  night("black water", [0.17, 0.012, 260], [3.2, 3.1, 3.0], [0.70, 0.74, 0.80], [0.16, 0.19, 0.20]),
  night("silver frost", [0.38, 0.030, 245], [2.9, 3.0, 3.2], [0.75, 0.85, 1.00], [0.26, 0.32, 0.34]),
  night("deep wood", [0.24, 0.050, 150], [3.0, 3.0, 2.4], [0.65, 0.85, 0.60], [0.08, 0.22, 0.08]),
  night("harvest moon", [0.21, 0.024, 62], [3.7, 2.9, 1.7], [1.00, 0.80, 0.55], [0.26, 0.20, 0.08]),
  night("deep sea", [0.29, 0.065, 222], [2.6, 2.9, 3.1], [0.45, 0.80, 1.00], [0.08, 0.24, 0.26]),
];
/** Where it all ends, at 100. */
const LAST = night("", [0.15, 0.010, 70], [3.8, 3.2, 2.1], [0.95, 0.85, 0.65]);

/** Juices that belong together, and the head at the end. */
const CHORDS: readonly (readonly Tone[])[] = [
  [["rose", 0.60, 0.21, 355], ["ember", 0.72, 0.18, 48], ["gold", 0.90, 0.14, 94], ["aurora", 0.76, 0.14, 178], ["sapphire", 0.52, 0.20, 264], ["violet", 0.56, 0.22, 300], ["moon", 0.86, 0.06, 235]],
  [["ice", 0.90, 0.06, 215], ["azure", 0.66, 0.16, 245], ["indigo", 0.48, 0.21, 274], ["frost mint", 0.82, 0.11, 178], ["lilac", 0.72, 0.15, 308], ["starlight", 0.94, 0.09, 100], ["moon", 0.80, 0.05, 260]],
  [["gold", 0.88, 0.15, 90], ["ember", 0.72, 0.18, 52], ["blood", 0.55, 0.22, 20], ["wild rose", 0.72, 0.18, 0], ["plum", 0.50, 0.20, 325], ["lamplight", 0.95, 0.06, 90], ["copper", 0.80, 0.10, 50]],
  [["glow-worm", 0.88, 0.20, 128], ["emerald", 0.68, 0.17, 157], ["lagoon", 0.72, 0.13, 205], ["violet", 0.54, 0.23, 298], ["orchid", 0.72, 0.20, 340], ["frost", 0.94, 0.04, 200], ["jade", 0.80, 0.10, 170]],
  [["magenta", 0.62, 0.25, 345], ["lilac", 0.76, 0.14, 310], ["night blue", 0.50, 0.21, 272], ["apricot", 0.82, 0.13, 62], ["wine", 0.52, 0.20, 10], ["pearl", 0.94, 0.04, 330], ["mauve", 0.80, 0.08, 320]],
  [["turquoise", 0.80, 0.13, 195], ["royal", 0.52, 0.22, 264], ["leaf", 0.74, 0.19, 145], ["brass", 0.84, 0.15, 86], ["purple", 0.54, 0.23, 308], ["coral", 0.72, 0.18, 28], ["silver", 0.88, 0.03, 220]],
];

const TWIG: Rgb = [0.07, 0.07, 0.10], HUSKS: readonly Rgb[] = [[0.80, 0.30, 0.07], [0.62, 0.20, 0.42], [0.62, 0.62, 0.30], [0.20, 0.50, 0.52]];
/** So light a juice each of them wants: a star shines, and a moon needs dark behind it. */
const KINDS: readonly (readonly [kind: string, light: number])[] = [["star", 1], ["crescent", 0.75], ["lantern", 0.7], ["thorn", 0.5], ["raspberry", 0.5], ["ringed", 0.45], ["grape", 0.4], ["seeds", 0.3], ["pear", 0.5], ["moonplum", 0]];

/** Gives each juice a fruit, no two the same, and those that want light the lightest. */
function fruitsOf(chance: Dice, tones: readonly Tone[], leaf: Rgb): FruitRecipe[] {
  const chosen = chance.mixed(KINDS).slice(0, 7).sort((a, b) => b[1] + chance.sway(0.12) - a[1]), order = tones.slice(0, 6).map((tone, i) => [tone[1], i] as const).sort((a, b) => b[0] - a[0]);
  const last = chosen.splice(chance.pick([1, 2, 3, 4, 5]), 1)[0]!, recipe = ([kind]: readonly [string, number], other: number): FruitRecipe => {
    const [, L, C, hue] = tones[other]!;
    return { kind, seed: chance.whole(), glow: chance.between(0.75, 1), other: juice("", L, C, hue), leaf: kind === "lantern" ? chance.pick(HUSKS) : leaf, stalk: TWIG };
  };
  const all: FruitRecipe[] = [];
  order.forEach(([, i], rank) => (all[i] = recipe(chosen[rank]!, (i + 2) % 6)));
  return [...all, recipe(last, 6)];
}

export function midnight(seed: number): Look {
  const chance = dice(seed), rare = seed !== 0 && chance.next() < 0.02, first = seed === 0 ? NIGHTS[0]! : chance.pick(NIGHTS);
  const side = seed === 0 || chance.next() < 0.6 ? 1 : -1, slant = chance.sway(0.12);
  const far = (a: Night, b: Night): boolean => Math.abs(((a.ground[2] - b.ground[2] + 540) % 360) - 180) > 45;
  const others: Night[] = [];
  for (const next of chance.mixed(NIGHTS)) if (others.length < 3 && next !== first && far(next, others.at(-1) ?? first)) others.push(next);
  const eclipse = night("eclipse", [0.13, 0.004, 80], [3.9, 3.3, 2.2], [0.9, 0.85, 0.75], [0.30, 0.24, 0.12]), start = rare ? eclipse : first;
  const moods: Mood[] = [start, ...others, LAST].map(({ ground: [L, C, hue], lamp, room }) => moodOf([L + chance.sway(0.015), C, hue + chance.sway(9)], lamp, room, 0.17));
  const wanted = (seed === 0 ? CHORDS[0]! : chance.pick(CHORDS)).map(([name, L, C, hue]): Tone => [name, L + chance.sway(0.02), C, hue + chance.sway(9)]);
  const fruits = fruitsOf(chance, wanted, start.leaf), stuff = { deep: 2.0, murk: 0.5, cloud: 0.28, glow: chance.between(0.14, 0.20) };
  const pattern: Pattern = rare ? { kind: "stars", size: 0.17, strength: 2.4, ink: [1.3, 1.05, 0.6] }
    : chance.next() < 0.88 || seed === 0 ? { kind: "stars", size: chance.between(0.19, 0.34), strength: chance.between(1.2, 1.9), ink: chance.pick<Rgb>([[0.85, 0.95, 1.10], [1.15, 1.00, 0.70], [1.10, 0.85, 1.05]]) }
      : { kind: "pearls", size: chance.between(0.38, 0.56), strength: 0.9, ink: chance.pick<Rgb>([[0.80, 0.84, 0.95], [0.95, 0.82, 0.60]]) };
  return {
    title: start.title, rare, moods, ink: inksOf(moods), fruits, pattern, jelly: stuff,
    colours: mended(wanted, { moods, fruits, jelly: stuff }),
    ground: { material: "slate", grain: chance.between(0.5, 1), gloss: chance.between(0.10, 0.18), at: [chance.between(0, 30), chance.between(0, 30)] },
    lamp: { from: [side * (0.62 + slant), 0.62, -0.60 + slant], window: start.lamp.map((v) => 7.6 * v) as unknown as Rgb, wall: start.room.map((v) => 0.06 * v) as unknown as Rgb, round: 1 },
  };
}
