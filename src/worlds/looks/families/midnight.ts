import slate from "../../../picture/grounds/slate.glsl?raw";
import type { Kinds } from "../../../picture/kinds";
import type { Mood } from "../../../picture/moods";
import type { Bare, FruitRecipe, Mark } from "../../world";
import { cut, juice, type Rgb } from "../colour";
import { dice, type Dice } from "../dice";
import { mended, type Tone } from "../mend";
import { FRUITS } from "./tea-fruits";
import { isRipe } from "../ripe";
import { inksOf, moodOf } from "../seen";

/** The light of a night: how the ground looks, and the colour of the moon and of the room. */
interface Night { readonly title: string; readonly ground: Rgb; readonly lamp: Rgb; readonly room: Rgb; readonly leaf: Rgb }
const night = (title: string, ground: Rgb, lamp: Rgb, room: Rgb, leaf: Rgb = [0.09, 0.34, 0.20]): Night => ({ title, ground, lamp, room, leaf });
const NIGHTS: readonly Night[] = [
  night("blue moon", [0.27, 0.080, 265], [2.7, 2.8, 3.1], [0.50, 0.66, 1.00]),
  night("northern lights", [0.27, 0.055, 178], [2.6, 3.0, 2.8], [0.45, 0.90, 0.80], [0.07, 0.36, 0.18]),
  night("violet hour", [0.27, 0.080, 303], [2.9, 2.7, 3.1], [0.75, 0.60, 1.00], [0.12, 0.32, 0.22]),
  night("red moon", [0.26, 0.075, 12], [3.2, 2.5, 2.4], [1.00, 0.55, 0.60], [0.14, 0.32, 0.12]),
  night("black water", [0.17, 0.012, 260], [3.2, 3.1, 3.0], [0.70, 0.74, 0.80], [0.12, 0.34, 0.20]),
  night("silver frost", [0.38, 0.030, 245], [2.9, 3.0, 3.2], [0.75, 0.85, 1.00], [0.16, 0.38, 0.26]),
  night("deep wood", [0.24, 0.050, 150], [3.0, 3.0, 2.4], [0.65, 0.85, 0.60], [0.08, 0.36, 0.10]),
  night("harvest moon", [0.275, 0.065, 340], [3.7, 2.9, 1.7], [1.00, 0.80, 0.55], [0.16, 0.34, 0.08]),
  night("deep sea", [0.29, 0.065, 222], [2.6, 2.9, 3.1], [0.45, 0.80, 1.00], [0.07, 0.34, 0.24]),
];
/** Where it all ends, at 100. */
const LAST = night("", [0.15, 0.010, 70], [3.8, 3.2, 2.1], [0.95, 0.85, 0.65]);

type Squeezed = readonly [kind: string, blush?: Tone];
/** Ripe fruit that belongs together, each juice with what it can come from, and the head at the end. */
type Basket = readonly (readonly [tone: Tone, ...from: Squeezed[]])[];
const PEACH: Squeezed = ["peach", ["", 0.62, 0.23, 15]], GOLDEN: Squeezed = ["plumhalf", ["", 0.80, 0.17, 70]], BASKETS: readonly Basket[] = [
  [[["cherry", 0.57, 0.24, 14], ["cherry"], ["half"]], [["peach", 0.80, 0.15, 48], PEACH], [["star fruit", 0.91, 0.17, 98], ["star"]], [["white grape", 0.82, 0.19, 136], ["muscat"], ["grape"]], [["blueberry", 0.50, 0.175, 276], ["blueberries"]], [["fig", 0.47, 0.21, 312], ["fig"], ["plum"]], [["moon", 0.80, 0.11, 230]]],
  [[["raspberry", 0.64, 0.24, 356], ["raspberry"], ["cherry"]], [["bilberry", 0.59, 0.155, 262], ["blueberries"]], [["black grape", 0.47, 0.22, 288], ["grape"]], [["greengage", 0.83, 0.20, 134], ["muscat"], ["plum"], ["grape"]], [["damson", 0.52, 0.21, 318], ["plum"], GOLDEN], [["star fruit", 0.91, 0.17, 100], ["star"]], [["glacier", 0.78, 0.13, 222]]],
  [[["blood orange", 0.60, 0.23, 28], ["half"], ["mikan"]], [["apricot", 0.79, 0.17, 64], PEACH], [["pomegranate", 0.53, 0.23, 8], ["pomegranate"], ["cherry"]], [["mirabelle", 0.91, 0.17, 94], ["star"], ["plum"]], [["fig", 0.46, 0.20, 316], ["fig"]], [["wild raspberry", 0.68, 0.22, 344], ["raspberry"]], [["moonlight", 0.84, 0.11, 218]]],
  [[["blackberry", 0.46, 0.21, 300], ["raspberry"]], [["white grape", 0.86, 0.20, 132], ["muscat"], ["grape"]], [["raspberry", 0.63, 0.24, 354], ["raspberry"], ["cherry"]], [["star fruit", 0.92, 0.16, 100], ["star"]], [["blueberry", 0.56, 0.160, 268], ["blueberries"]], [["nectarine", 0.72, 0.19, 38], PEACH, ["mikan"]], [["jade", 0.80, 0.14, 174]]],
  [[["cherry", 0.56, 0.24, 8], ["cherry"]], [["apricot", 0.81, 0.16, 66], PEACH], [["plum", 0.50, 0.21, 318], GOLDEN, ["fig"]], [["blueberry", 0.50, 0.175, 277], ["blueberries"]], [["tarocco", 0.68, 0.20, 40], ["mikan"], ["half"]], [["star fruit", 0.92, 0.16, 97], ["star"]], [["mauve", 0.78, 0.13, 320]]],
  [[["sloe", 0.52, 0.170, 272], ["blueberries"], ["plum"]], [["greengage", 0.78, 0.20, 142], ["muscat"], ["grape"]], [["mulberry", 0.50, 0.22, 306], ["raspberry"], ["fig"]], [["cherry", 0.60, 0.24, 18], ["cherry"], ["pomegranate"]], [["star fruit", 0.90, 0.17, 95], ["star"]], [["apricot", 0.76, 0.18, 56], PEACH], [["sky", 0.78, 0.13, 224]]],
];
const REST: readonly Squeezed[] = [["plum"], ["grape"], ["cherry"], ["raspberry"], ["blueberries"], ["star"], ["peach"], ["fig"]];
/** Those that are served in the tea house as well. */
const NIGHT: Kinds = { peach: FRUITS.peach!, muscat: FRUITS.muscat!, mikan: FRUITS.mikan!, plumhalf: FRUITS.plumhalf! };
/** Green in the moonlight, and a stalk that is alive. */
const TWIG: Rgb = [0.10, 0.17, 0.07];

function fruitsOf(chance: Dice, basket: Basket, leaf: Rgb): FruitRecipe[] {
  const taken = new Set<string>(), dusted = chance.whole() % 14;
  return [...basket.slice(0, 6), basket[chance.whole() % 6]!].map(([[, , , hue], ...from], i): FruitRecipe => {
    const [kind, blush] = [...(chance.next() < 0.6 ? from : chance.mixed(from)), ...REST].find(([kind]) => !taken.has(kind) && (i === 6 || isRipe(kind, hue))) ?? from[0]!;
    taken.add(kind);
    const other = kind === "half" ? cut(0.60, 0.23, hue + chance.sway(6)) : blush && juice(blush[0], blush[1], blush[2], blush[3] + chance.sway(8));
    // The one touch of magic: some light within, and once in a while stardust instead of dew.
    return { kind, seed: chance.whole(), other, milk: kind === "half" ? 0.55 : undefined, glow: 0.5, sugar: i === dusted ? 0.4 : 0, leaf, stalk: TWIG };
  });
}

export { treat } from "../treats/midnight";

export function midnight(seed: number): Bare {
  const chance = dice(seed), rare = seed !== 0 && chance.next() < 0.02, first = seed === 0 ? NIGHTS[0]! : chance.pick(NIGHTS);
  const side = seed === 0 || chance.next() < 0.6 ? 1 : -1, slant = chance.sway(0.12);
  const far = (a: Night, b: Night): boolean => Math.abs(((a.ground[2] - b.ground[2] + 540) % 360) - 180) > 45;
  const others = chance.row(NIGHTS, 3, first, far);
  const eclipse = night("eclipse", [0.13, 0.004, 80], [3.9, 3.3, 2.2], [0.9, 0.85, 0.75], [0.18, 0.34, 0.12]), start = rare ? eclipse : first;
  const moods: Mood[] = [start, ...others, LAST].map(({ ground: [L, C, hue], lamp, room }) => moodOf([L + chance.sway(0.015), C, hue + chance.sway(9)], lamp, room, 0.17));
  const basket = seed === 0 ? BASKETS[0]! : chance.pick(BASKETS), wanted = basket.map(([[name, L, C, hue]]): Tone => [name, L + chance.sway(0.02), C, hue + chance.sway(9)]);
  const fruits = fruitsOf(chance, basket, start.leaf), stuff = { deep: 2.0, murk: 0.5, cloud: 0.28, glow: chance.between(0.14, 0.20) };
  const stars: Mark = rare ? { kind: "points", size: 0.17, strength: 2.4, ink: [1.3, 1.05, 0.6] }
    : seed === 0 ? { kind: "points", size: 0.24, strength: 1.5, ink: [0.85, 0.95, 1.10] }
    : { kind: "points", ...chance.pick([{ size: 0.15, strength: 1.3 }, { size: 0.22, strength: 1.5 }, { size: 0.24, strength: 1.6 }, { size: 0.36, strength: 2.2 }]), ink: chance.pick<Rgb>([[0.85, 0.95, 1.10], [1.15, 1.00, 0.70], [1.10, 0.85, 1.05]]) };
  return {
    title: start.title, rare, moods, ink: inksOf(moods), fruits, kinds: NIGHT, marks: [stars], jelly: stuff, dew: 0.55,
    colours: mended(wanted, { moods, fruits, jelly: stuff }),
    ground: { material: slate, sheen: 1, grain: chance.between(0.5, 1), gloss: chance.between(0.20, 0.32), at: [chance.between(0, 30), chance.between(0, 30)] },
    lamp: { from: [side * (0.62 + slant), 0.62, -0.60 + slant], window: start.lamp.map((v) => 7.6 * v) as unknown as Rgb, wall: start.room.map((v) => 0.06 * v) as unknown as Rgb, round: 1 },
  };
}
