import tea_ from "../../../picture/grounds/tea.glsl?raw";
import type { Mood } from "../../../picture/moods";
import type { FruitRecipe, Look, Mark } from "../../world";
import { juice, type Rgb } from "../colour";
import { dice, type Dice } from "../dice";
import { mended, type Tone } from "../mend";
import { inksOf, moodOf } from "../seen";
import { FRUITS } from "./tea-fruits";

const MAT = 0, WOOD = 1, BAMBOO = 2, LATTICE = 0, BRANCH = 1, STEMS = 2;
/** A room: what one sits on, what stands before the window, and the light. */
interface Room { readonly title: string; readonly of: number; readonly before: number; readonly ground: Rgb; readonly lamp: Rgb; readonly room: Rgb; /** The cloth, or the lines in the wood. */ readonly second: Rgb; readonly shade: Rgb }
const room = (title: string, of: number, before: number, ground: Rgb, second: Rgb, shade: Rgb = [0.80, 0.78, 0.80], lamp: Rgb = [2.35, 2.05, 1.65], air: Rgb = [1.08, 0.98, 0.88]): Room => ({ title, of, before, ground, lamp, room: air, second, shade });
const EVENING: Rgb = [3.2, 2.6, 1.9], WARM: Rgb = [1.15, 0.94, 0.76];
const ROOMS: readonly Room[] = [
  room("morning light", MAT, LATTICE, [0.915, 0.038, 90], [0.46, 0.57, 0.48], [0.84, 0.77, 0.72]),
  room("cherry blossom", WOOD, BRANCH, [0.900, 0.036, 55], [0.86, 0.72, 0.60], [0.82, 0.72, 0.74], [2.35, 2.0, 1.75], [1.08, 0.96, 0.94]),
  room("bamboo grove", BAMBOO, STEMS, [0.915, 0.042, 112], [0.86, 0.86, 0.62], [0.74, 0.84, 0.72], [2.25, 2.12, 1.6], [0.98, 1.04, 0.86]),
  room("by lantern", WOOD, LATTICE, [0.330, 0.050, 42], [0.62, 0.50, 0.42], [0.66, 0.60, 0.60], EVENING, WARM),
  room("autumn sun", MAT, BRANCH, [0.900, 0.045, 65], [0.66, 0.36, 0.30], [0.84, 0.72, 0.62], [2.5, 2.0, 1.45], [1.12, 0.96, 0.78]),
  room("new straw", MAT, STEMS, [0.920, 0.038, 122], [0.42, 0.50, 0.64], [0.76, 0.86, 0.74], [2.2, 2.1, 1.7], [0.98, 1.04, 0.88]),
  room("after the rain", WOOD, STEMS, [0.900, 0.016, 200], [0.80, 0.78, 0.76], [0.78, 0.84, 0.86], [2.05, 2.08, 2.05], [0.92, 1.02, 1.08]),
];
/** What one finds later: the light goes on through the day, and into a night with lanterns. Only the light changes, the room stays. */
const HOURS: readonly (readonly (readonly [ground: Rgb, lamp: Rgb, room: Rgb, caught: number, below?: Rgb])[])[] = [
  [[[0.880, 0.055, 35], [2.4, 1.9, 1.6], [1.12, 0.94, 0.88], 0.44], [[0.880, 0.050, 5], [2.3, 1.9, 1.8], [1.10, 0.94, 0.96], 0.44]],
  [[[0.880, 0.050, 150], [2.2, 2.1, 1.7], [0.94, 1.06, 0.90], 0.42], [[0.860, 0.050, 215], [2.1, 2.1, 2.0], [0.90, 1.02, 1.10], 0.42]],
  [[[0.240, 0.055, 40], [3.3, 2.6, 1.8], [1.20, 0.95, 0.72], 0.30, [0.110, 0.042, 0.010]], [[0.230, 0.060, 20], [3.2, 2.5, 1.9], [1.15, 0.90, 0.80], 0.30, [0.100, 0.030, 0.022]]],
  [[[0.170, 0.045, 270], [2.9, 2.8, 2.8], [0.85, 0.92, 1.15], 0.25, [0.020, 0.040, 0.110]], [[0.170, 0.035, 165], [3.1, 2.8, 2.1], [0.85, 1.02, 0.88], 0.25, [0.018, 0.070, 0.050]]],
];
/** So much of the floor the window lights by night. */
const LIGHTS = 0.45;

/** Juices that belong together, each with what it may have come from, the likeliest first. The head is at the end. */
type Tray = readonly (readonly [Tone, ...string[]])[];
const TRAYS: readonly Tray[] = [
  [[["peach", 0.849, 0.129, 20], "peach"], [["amber", 0.687, 0.166, 48], "persimmon", "mikan"], [["matcha", 0.768, 0.114, 134], "muscat"], [["cherry", 0.549, 0.201, 2], "cherry", "lychee"], [["plum", 0.544, 0.177, 329], "plumhalf"], [["sakura", 0.723, 0.152, 337], "blossom", "dango"], [["honey", 0.754, 0.155, 95]]],
  [[["lychee", 0.561, 0.172, -4], "lychee", "cherry"], [["mikan", 0.839, 0.195, 58], "mikan", "peach"], [["yuzu", 0.802, 0.172, 103], "yuzu", "honey"], [["matcha", 0.749, 0.125, 132], "blossom", "muscat"], [["iris", 0.560, 0.160, 298], "plumhalf", "dango"], [["peach", 0.837, 0.125, -8], "peach", "dango"], [["amber", 0.640, 0.185, 42]]],
  [[["strawberry", 0.591, 0.221, 25], "daifuku", "strawberry"], [["apricot", 0.830, 0.145, 68], "honey", "mikan"], [["muscat", 0.829, 0.188, 141], "muscat", "blossom"], [["wisteria", 0.680, 0.120, 305], "blossom", "dango"], [["cherry", 0.553, 0.195, -12], "cherry", "plumhalf"], [["peach blossom", 0.800, 0.135, 351], "peach", "lychee"], [["honey", 0.715, 0.156, 101]]],
  [[["yuzu", 0.805, 0.203, 110], "yuzu"], [["wild plum", 0.560, 0.190, 345], "plumhalf", "lychee"], [["persimmon", 0.670, 0.190, 44], "mikan", "persimmon"], [["rose", 0.799, 0.145, -5], "peach", "dango"], [["melon", 0.749, 0.120, 140], "muscat", "blossom"], [["heather", 0.670, 0.135, 315], "blossom", "dango"], [["honey", 0.759, 0.123, 79]]],
];
/** Which hues they can have (OKLCH, in degrees, below 0 for what lies before red), and how light they are at least. */
const RIPE: Readonly<Record<string, readonly [from: number, to: number, least?: number]>> = { peach: [-25, 75, 0.66], persimmon: [22, 78], lychee: [-25, 32], yuzu: [55, 135, 0.74], mikan: [28, 80], daifuku: [0, 36, 0.56], honey: [48, 104, 0.70], muscat: [100, 152], plumhalf: [-75, 60], cherry: [-30, 36], strawberry: [0, 36, 0.58] };
const isRipe = (kind: string, [, L, , hue]: Tone): boolean => {
  const [from, to, least = 0] = RIPE[kind] ?? [0, 360];
  return (((hue - from) % 360) + 360) % 360 <= to - from && L >= least;
};
const REST = ["peach", "honey", "muscat", "lychee", "persimmon", "plumhalf", "yuzu", "cherry", "strawberry", "blossom", "dango", "drop"];

const YOUNG: Rgb = [0.10, 0.36, 0.05], TWIG: Rgb = [0.24, 0.12, 0.06];
const dyed = (L: number, C: number, hue: number, chance: Dice) => ({ other: juice("", L, C, hue + chance.sway(6)) });
/** What each has beside its own juice. */
const SECOND: Readonly<Record<string, (chance: Dice, tone: Tone) => Partial<FruitRecipe>>> = {
  peach: (chance) => dyed(0.89, 0.10, 62, chance),
  persimmon: (chance, [, L, C, hue]) => dyed(L - 0.07, C + 0.02, hue - 12, chance),
  lychee: (chance) => dyed(0.80, 0.12, 5, chance),
  yuzu: (chance, [, L, C, hue]) => dyed(Math.min(0.92, L + 0.02), C, hue - 2, chance),
  plumhalf: (chance) => dyed(0.83, 0.16, 76, chance),
  dango: (chance) => dyed(0.82, 0.14, 132, chance),
  daifuku: (chance) => ({ other: juice("", ...(chance.pick<Rgb>([[0.97, 0.02, 80], [0.90, 0.07, 5], [0.92, 0.08, 135]]))) }),
  drop: () => ({ milk: 0.15 }),
  honey: (chance, [, L, C, hue]) => dyed(Math.min(0.93, L + 0.07), C, hue + 14, chance),
  muscat: (chance, [, L, C, hue]) => dyed(Math.min(0.94, L + 0.08), 0.75 * C, hue - 8, chance),
};

function fruitsOf(chance: Dice, tray: Tray, tones: readonly Tone[], isFirst: boolean): FruitRecipe[] {
  const taken = new Set<string>();
  return [...tray.slice(0, 6), [tray[1]![0], ...chance.mixed(["peach", "honey", "blossom", "muscat"])] as Tray[number]].map(([, ...from], i) => {
    const order = i === 6 || isFirst || chance.next() < 0.6 ? from : chance.mixed(from), left = [...order, ...REST].filter((one) => !taken.has(one)), kind = left.find((one) => i === 6 || isRipe(one, tones[i]!)) ?? left[0]!;
    taken.add(kind);
    return { kind, seed: chance.whole(), leaf: kind === "mikan" || kind === "blossom" ? undefined : YOUNG, stalk: TWIG, ...SECOND[kind]?.(chance, tones[Math.min(i, 5)]!) };
  });
}

export function tea(seed: number): Look {
  const chance = dice(seed + 21), rare = seed !== 0 && chance.next() < 0.02, first = seed === 0 ? ROOMS[0]! : chance.pick(ROOMS);
  const snow = room("snow on blossom", WOOD, BRANCH, [0.920, 0.018, 240], [0.84, 0.86, 0.90], [0.80, 0.80, 0.90], [2.2, 2.15, 2.15], [0.98, 1.02, 1.10]), start = rare ? snow : first;
  const [L, C, hue] = start.ground, later = HOURS.map((hours) => (seed === 0 ? hours[0]! : chance.pick(hours)));
  const moods: Mood[] = [moodOf([L + chance.sway(0.01), C, hue + chance.sway(6)], start.lamp, start.room, 0.45), ...later.map(([ground, lamp, air, caught, below]) => ({ ...moodOf([ground[0], ground[1], ground[2] + chance.sway(8)], lamp, air, caught), below }))];
  const tray = seed === 0 ? TRAYS[0]! : chance.pick(TRAYS), wanted = tray.map(([[name, L, C, hue]]): Tone => [name, L + chance.sway(0.02), C, hue + chance.sway(7)]);
  const fruits = fruitsOf(chance, tray, wanted, seed === 0), stuff = { deep: 1.5, murk: 0.6, cloud: chance.between(0.6, 0.8), glow: 0 };
  const milk: Mark = { kind: "clouds", size: chance.between(0.45, 0.8), strength: 1.5, form: 1, speed: 1.2, ink: [1.5, 1.4, 1.25] }, petals: Mark = { kind: "flakes", size: seed === 0 ? 1.0 : chance.between(0.85, 1.2), strength: 0.95, form: 0.5, shine: 0, speed: 0.9, ink: rare ? [1.65, 1.65, 1.70] : seed === 0 ? [1.60, 1.08, 1.16] : chance.pick<Rgb>([[1.60, 1.08, 1.16], [1.62, 1.50, 1.44], [1.65, 1.35, 0.85], [1.55, 0.88, 0.98]]) };
  return {
    title: start.title, rare, moods, ink: inksOf(moods, LIGHTS), fruits, kinds: FRUITS, dew: 0.45, marks: [seed !== 0 && !rare && chance.next() < 0.25 ? milk : petals], jelly: stuff,
    colours: mended(wanted, { moods, fruits, jelly: stuff, ground: { lights: LIGHTS } }),
    ground: { material: tea_, grain: 1, gloss: 0, lights: LIGHTS, at: [chance.between(0, 30), seed === 0 ? 2.2 : chance.between(0, 30)], more: [start.of, start.before], inks: [start.second, start.shade] },
    lamp: { from: [(seed !== 0 && chance.next() < 0.35 ? 0.62 : -0.62) + chance.sway(0.08), 0.62, -0.60 + chance.sway(0.06)], window: [18, 17, 15.5], wall: [0.18, 0.155, 0.13], round: 0 },
  };
}
