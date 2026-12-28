import type { Colour } from "../picture/colours";
import type { Mood } from "../picture/moods";

/**
 * A world: everything that changes from round to round, and nothing else. The rules do not know it.
 * A family has its character by hand; the seed makes each round in it anew. The same family and seed give the same world.
 */
export interface World {
  readonly family: FamilyId;
  readonly seed: number;
  /** Shown small above the number at the end, such as "Midnight, blue moon". */
  readonly name: string;
  /** One in fifty: something special of this family. */
  readonly rare: boolean;
  readonly look: Look;
  readonly melody: Melody;
}

export type FamilyId = "orchard" | "midnight" | "sweets";

/** Owned by whoever builds the picture. */
export interface Look {
  /** What sets this one apart in its family, such as "blue moon", to be shown behind the name of the family. */
  readonly title: string;
  /** One in fifty is made in a way of its own. */
  readonly rare: boolean;
  /** The juices, one for each fruit in the order of `Fruit.colour`, and the head at the end. */
  readonly colours: readonly Colour[];
  /** At the start, and at 25, 50, 75 and 100. */
  readonly moods: readonly Mood[];
  readonly ground: Ground;
  /** One for each colour that is a fruit, and that of the rainbow at the end. */
  readonly fruits: readonly FruitRecipe[];
  readonly pattern: Pattern;
  readonly jelly: Stuff;
  readonly lamp: Lamp;
  /** Of the page, for each mood. */
  readonly ink: readonly Ink[];
}

/** As CSS: the letters, the light around them that keeps them readable, and the ground, for the bars that a phone shows around the page. */
export interface Ink { readonly letters: string; readonly halo: string; readonly bar: string }

/** What it lies on. Quiet: one material, seen at a glance, never in the way of snake and fruit. */
export interface Ground { readonly material: "porcelain" | "slate" | "pearl"; /** 0 to 1: how much of its grain one sees. */ readonly grain: number; /** 0 = matt, 1 = a mirror. */ readonly gloss: number; /** Which piece of it lies there. */ readonly at: readonly [number, number] }

type Rgb = readonly [number, number, number];

/** What all jelly in it is made of: the snake, the fruits, the pieces and the juice. */
export interface Stuff {
  /** How strong the dyes are, and what is taken from all colours alike. */
  readonly deep: number;
  readonly murk: number;
  /** How cloudy: 0.4 is clear jelly, 1.5 is cream. */
  readonly cloud: number;
  /** How much light of its own it has, 0 in daylight. */
  readonly glow: number;
}

/** The one lamp: a window or a moon. */
export interface Lamp {
  readonly from: Rgb;
  /** Its colour as jelly mirrors it, and that of the walls. */
  readonly window: Rgb;
  readonly wall: Rgb;
  /** 0 = a window with corners, 1 = a round moon. */
  readonly round: number;
}

/** A fruit by a small grammar: `kind` is how it is built (src/picture/kinds.ts), and all the rest is how this one looks. */
export interface FruitRecipe {
  readonly kind: string;
  /** Of what differs from one to the next of its kind. */
  readonly seed: number;
  /** A second colour, for whatever has two. */
  readonly other?: Colour;
  /** 0 to 1: a crust of sugar, light from within, and how much it is cream instead of clear jelly. */
  readonly sugar?: number;
  readonly glow?: number;
  readonly milk?: number;
  /** What it throws back of plain light: its leaves, or the paper around it, and its stalk or stick. */
  readonly leaf?: Rgb;
  readonly stalk?: Rgb;
}

/** How the snake is marked beside the juice that runs in it. */
export interface Pattern {
  readonly kind: "clear" | "stars" | "bands" | "pearls";
  /** In widths, from one to the next. */
  readonly size: number;
  readonly strength: number;
  /** How often a band goes round within its size. */
  readonly turns?: number;
  readonly ink?: Rgb;
}

/** Owned by whoever builds the sound. */
export interface Melody {
  /** Half steps above the root, rising, one for each step of heat and of the fruits. */
  readonly scale: readonly number[];
  /** In hertz, for each mood. */
  readonly roots: readonly number[];
  readonly voice: "drop" | "bell" | "pluck";
  /** Which steps of the scale follow each other, so that a run becomes a tune of this world. */
  readonly tune: readonly number[];
}
