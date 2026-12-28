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
  /** The juices, one for each fruit in the order of `Fruit.colour`, and the head at the end. */
  readonly colours: readonly Colour[];
  /** At the start, and at 25, 50, 75 and 100. */
  readonly moods: readonly Mood[];
  readonly ground: Ground;
  /** One for each colour that is a fruit. */
  readonly fruits: readonly FruitRecipe[];
  readonly pattern: Pattern;
  /** Of the page, for each mood. */
  readonly ink: readonly Ink[];
}

/** As CSS: the letters, the light around them that keeps them readable, and the ground, for the bars that a phone shows around the page. */
export interface Ink { readonly letters: string; readonly halo: string; readonly bar: string }

/** What it lies on. Quiet: one material, seen at a glance, never in the way of snake and fruit. */
export interface Ground { readonly material: "porcelain" | "slate" | "pearl"; /** 0 to 1: how much of its grain one sees. */ readonly grain: number; /** 0 = matt, 1 = a mirror. */ readonly gloss: number }

/** A fruit by a small grammar. The numbers are free to grow with what the pictures need. */
export interface FruitRecipe {
  readonly kind: string;
  readonly seed: number;
}

/** How the snake is marked beside the juice that runs in it. */
export interface Pattern { readonly kind: "clear" | "stars" | "bands" | "pearls"; readonly size: number; readonly strength: number }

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
