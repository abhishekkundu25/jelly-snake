import { COLOURS } from "../../../picture/colours";
import { MOODS, TO_LAMP, WALL, WINDOW, type Mood } from "../../../picture/moods";
import type { Bare, FruitRecipe } from "../../world";
import { cut, juice, type Rgb } from "../colour";
import { dice, type Dice } from "../dice";
import { mended, type Tone } from "../mend";
import { isRipe } from "../ripe";
import { inksOf, moodOf } from "../seen";

/** Porcelain at an hour of the day. */
interface Hour { readonly title: string; /** The same behind the name of a basket. */ readonly when: string; readonly ground: Rgb; readonly lamp: Rgb; readonly room: Rgb; readonly high: number }
const hour = (title: string, when: string, ground: Rgb, lamp: Rgb, room: Rgb, high = 0.62): Hour => ({ title, when, ground, lamp, room, high });
const HOURS: readonly Hour[] = [
  hour("last sun", "in the last sun", [0.925, 0.025, 80], [2.2, 2.0, 1.7], [1.06, 0.98, 0.90]),
  hour("first light", "at first light", [0.915, 0.030, 45], [2.3, 1.95, 1.75], [1.08, 0.96, 0.94], 0.55),
  hour("noon", "at noon", [0.945, 0.012, 100], [2.2, 2.12, 1.98], [1.02, 1.02, 1.00], 0.80),
  hour("morning dew", "in the morning dew", [0.920, 0.026, 145], [2.1, 2.1, 1.85], [0.96, 1.04, 0.98]),
  hour("after rain", "after rain", [0.905, 0.024, 230], [2.05, 2.08, 2.05], [0.92, 1.02, 1.10], 0.70),
  hour("honey", "in honey light", [0.900, 0.055, 82], [2.4, 2.0, 1.45], [1.10, 0.96, 0.80], 0.52),
  hour("blossom", "under blossom", [0.905, 0.034, 5], [2.2, 1.95, 1.85], [1.08, 0.95, 0.98]),
];
/** Two places for each of the later moods, and the first of them are the ones everybody knows. */
const PLACES: readonly (readonly Mood[])[] = [
  [MOODS[1]!, moodOf([0.86, 0.085, 62], [2.35, 1.95, 1.65], [1.12, 0.94, 0.86], 0.44), moodOf([0.85, 0.085, 135], [2.1, 2.1, 1.8], [0.95, 1.05, 0.92], 0.42)],
  [MOODS[2]!, moodOf([0.80, 0.085, 300], [2.2, 2.0, 2.1], [1.02, 0.92, 1.10], 0.42)],
  [MOODS[3]!, moodOf([0.24, 0.055, 160], [2.9, 2.9, 2.4], [0.80, 1.05, 0.88], 0.24), moodOf([0.24, 0.075, 300], [3.0, 2.7, 2.7], [1.00, 0.85, 1.15], 0.25)],
  [MOODS[4]!, moodOf([0.25, 0.050, 60], [3.4, 2.7, 1.7], [1.20, 1.0, 0.75], 0.30)],
];

type More = (chance: Dice) => Partial<FruitRecipe>;
/** What a juice may have been squeezed from, the likeliest first. */
type Squeezed = readonly [kind: string, more?: More];
/** What was picked today: seven juices with the snake's own at the end, each with the fruits it can come from, and those of the rainbow. */
interface Basket { readonly title: string; readonly juices: readonly (readonly [tone: Tone, ...from: Squeezed[]])[]; readonly rare: readonly Squeezed[] }

/** A second colour: a blush, or seeds. */
const blush = (L: number, C: number, hue: number): More => (chance) => ({ other: juice("", L, C, hue + chance.sway(8)) });
/** The inside of a cut fruit. */
const flesh = (L: number, C: number, hue: number): More => (chance) => ({ other: cut(L, C, hue + chance.sway(6)), milk: 0.75 });
const BASKETS: readonly Basket[] = [
  { title: "", rare: [["apple"], ["pear"], ["strawberry"]], juices: [
    [["cherry", 0.63, 0.25, 20], ["cherry"], ["apple"], ["strawberry"]], [["orange", 0.735, 0.187, 55], ["orange"], ["plum", blush(0.66, 0.22, 28)]], [["lemon", 0.884, 0.187, 92], ["lemon"], ["pear"]],
    [["lime", 0.875, 0.249, 137], ["half", flesh(0.72, 0.235, 136)], ["apple"], ["pear"]], [["blueberry", 0.52, 0.22, 268], ["blueberries"]], [["grape", 0.60, 0.26, 306], ["grape"], ["raspberry"]], [["mint", 0.83, 0.15, 178]],
  ] },
  { title: "berries", rare: [["grape"], ["cherry"]], juices: [
    [["strawberry", 0.628, 0.249, 24], ["strawberry"]], [["raspberry", 0.56, 0.24, 350], ["raspberry"], ["cherry"]], [["gooseberry", 0.89, 0.19, 108], ["grape"], ["plum"]],
    [["blackberry", 0.465, 0.193, 306], ["raspberry"], ["plum"]], [["bilberry", 0.54, 0.19, 262], ["blueberries"]], [["mulberry", 0.70, 0.20, 315], ["grape"], ["plum"]], [["sorrel", 0.82, 0.21, 138]],
  ] },
  { title: "citrus", rare: [["lemon"], ["orange"]], juices: [
    [["blood orange", 0.55, 0.217, 22], ["half", flesh(0.54, 0.23, 22)], ["orange"]], [["tangerine", 0.688, 0.21, 50], ["orange"], ["plum"]], [["kumquat", 0.784, 0.158, 82], ["mango"], ["apple"]],
    [["lemon", 0.881, 0.2, 104], ["lemon"]], [["lime", 0.72, 0.23, 126], ["half", flesh(0.72, 0.24, 137)], ["lemon"], ["apple"]], [["pomelo", 0.75, 0.17, 328], ["plum"], ["grape"]], [["leaf", 0.559, 0.146, 152]],
  ] },
  { title: "tropics", rare: [["pineapple"], ["star"]], juices: [
    [["dragonfruit", 0.616, 0.236, 350], ["dragonfruit", blush(0.60, 0.25, 352)]], [["mango", 0.752, 0.18, 65], ["mango", blush(0.62, 0.23, 25)]], [["pineapple", 0.856, 0.183, 93], ["pineapple"], ["star"]],
    [["kiwi", 0.86, 0.235, 137], ["kiwi", flesh(0.72, 0.235, 136)], ["star"]], [["açaí", 0.56, 0.19, 268], ["blueberries"]], [["passion fruit", 0.48, 0.23, 308], ["passionfruit", blush(0.84, 0.18, 80)]], [["surf", 0.80, 0.14, 190]],
  ] },
  { title: "stone fruit", rare: [["plum"], ["cherry"]], juices: [
    [["cherry", 0.523, 0.223, 17], ["cherry"]], [["apricot", 0.767, 0.162, 71], ["peach"], ["plum", blush(0.66, 0.22, 34)], ["orange"]], [["greengage", 0.80, 0.19, 130], ["plum"], ["apple"], ["grape"]],
    [["nectarine", 0.648, 0.225, 35], ["apple"], ["plum", blush(0.86, 0.17, 85)]], [["plum", 0.441, 0.175, 323], ["plum"], ["blueberries"]], [["mirabelle", 0.903, 0.179, 94], ["grape"], ["plum"]], [["damson", 0.56, 0.17, 280]],
  ] },
  { title: "harvest", rare: [["cherry"], ["pear"]], juices: [
    [["pomegranate", 0.545, 0.215, 11], ["pomegranate"], ["apple"]], [["persimmon", 0.749, 0.17, 45], ["orange"], ["apple"]], [["quince", 0.837, 0.217, 89], ["pear"], ["apple"]],
    [["fig", 0.419, 0.179, 323], ["fig"], ["plum"]], [["sloe", 0.507, 0.159, 268], ["blueberries"], ["plum"]], [["heather", 0.771, 0.147, 318], ["grape"], ["plum"]], [["muscat", 0.852, 0.214, 132]],
  ] },
];
/** When all that a juice could come from are taken. */
const REST: readonly Squeezed[] = ["plum", "grape", "apple", "blueberries", "cherry", "pear", "orange", "raspberry", "star", "peach", "mango", "lemon", "half"].map((kind) => [kind]);

function fruitsOf(chance: Dice, { juices, rare }: Basket): FruitRecipe[] {
  const taken = new Set<string>();
  // The rainbow has every colour, so any will do for it.
  return [...juices.slice(0, 6), [["", 0, 0, NaN], ...rare] as const].map(([[, , , hue], ...from]) => {
    // The first is what one thinks of, so it comes most often.
    const order = chance.next() < 0.6 ? from : chance.mixed(from), [kind, more] = [...order, ...REST].find(([kind]) => !taken.has(kind) && (Number.isNaN(hue) || isRipe(kind, hue))) ?? from[0]!;
    taken.add(kind);
    // Yellow gets orange where jelly is deep. A little cream keeps it fresh.
    return { kind, seed: chance.whole(), ...((kind === "lemon" || kind === "pear") && { milk: 0.3 }), ...more?.(chance) };
  });
}

export { treat } from "../treats/orchard";

export function orchard(seed: number): Bare {
  const jelly = { deep: 1.8, murk: 0.8, cloud: 0.42, glow: 0 };
  // As it was before there were worlds.
  if (seed === 0) return {
    title: "", rare: false, colours: COLOURS, moods: MOODS, ink: inksOf(MOODS), jelly, marks: [],
    ground: { material: "", grain: 0, gloss: 0, at: [0, 0] }, lamp: { from: TO_LAMP, window: WINDOW, wall: WALL, round: 0 },
    fruits: ["cherry", "orange", "lemon", "half", "blueberry", "grape", "apple"].map((kind) => ({ kind, seed: 1 })),
  };
  const chance = dice(seed + 3), rare = chance.next() < 0.02, first = chance.pick(HOURS), [L, C, hue] = first.ground;
  const golden = moodOf([0.86, 0.105, 86], [2.6, 2.1, 1.35], [1.15, 0.98, 0.70], 0.46), start = rare ? golden : moodOf([L + chance.sway(0.008), C, hue + chance.sway(8)], first.lamp, first.room, 0.45);
  const moods = [start, ...PLACES.map((places) => chance.pick(places))], basket = chance.pick(BASKETS), fruits = fruitsOf(chance, basket), stuff = { ...jelly, cloud: chance.between(0.36, 0.52) };
  const wanted = basket.juices.map(([[name, L, C, hue]]): Tone => [name, L + chance.sway(0.02), C, hue + chance.sway(8)]);
  return {
    title: rare ? "golden hour" : basket.title ? `${basket.title} ${first.when}` : first.title, rare, moods, ink: inksOf(moods), fruits, jelly: stuff,
    colours: mended(wanted, { moods, fruits, jelly: stuff }),
    ground: { material: "", grain: 0, gloss: 0, at: [0, 0] },
    marks: rare ? [{ kind: "balls", size: 0.40, strength: 1, ink: [1.25, 0.95, 0.42] }] : [],
    lamp: { from: [TO_LAMP[0] + chance.sway(0.08), first.high, TO_LAMP[2] + chance.sway(0.08)], window: WINDOW, wall: WALL, round: 0 },
  };
}
