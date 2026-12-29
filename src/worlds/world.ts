import type { Colour } from "../picture/colours";
import type { Kinds } from "../picture/kinds";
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

/** All that there will be. Which of them have a look by now says `isThere` (looks/index.ts). */
export type FamilyId = "orchard" | "midnight" | "sweets" | "lagoon" | "tea" | "jungle" | "ice" | "lava" | "ink" | "arcade" | "treasure" | "galaxy";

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
  /** What drops in now and then and melts: how it is made, and which of the juices it runs down into, in the order of `Fruit.colour`. */
  readonly treat: { readonly recipe: FruitRecipe; readonly kinds: Kinds; readonly colour: number };
  /** Fruits of its own, beside those in src/picture/kinds.ts. */
  readonly kinds?: Kinds;
  /** How the snake is marked beside the juice that runs in it: at most two, the first one below. */
  readonly marks: readonly Mark[];
  readonly jelly: Stuff;
  /** How much dew lies on what one eats, 0 to 1. */
  readonly dew?: number;
  readonly lamp: Lamp;
  /** Of the page, for each mood. */
  readonly ink: readonly Ink[];
}

/** What a family makes. Its treat comes in beside, since that needs the juices as they are in the end. */
export type Bare = Omit<Look, "treat">;

/** As CSS: the letters, the light around them that keeps them readable, and the ground, for the bars that a phone shows around the page. */
export interface Ink { readonly letters: string; readonly halo: string; readonly bar: string }

/** What it lies on. Quiet: one material, seen at a glance, never in the way of snake and fruit. */
export interface Ground {
  /** The shader text of the material (src/picture/grounds), "" for bare porcelain. */
  readonly material: string;
  /** 0 to 1: how much of its grain one sees. */
  readonly grain: number;
  /** 0 = matt, 1 = a mirror. */
  readonly gloss: number;
  /** Which piece of it lies there. */
  readonly at: readonly [number, number];
  /** Whatever else the material wants: `uGround.zw` and `uGroundInk`. */
  readonly more?: readonly [number, number];
  readonly inks?: readonly [Rgb, Rgb];
  /** 1 where the moon lies on it, as on wet slate by night. */
  readonly sheen?: number;
  /** What part of `Mood.below` comes from it on the whole, for the test of contrast: 1 if it lights evenly. */
  readonly lights?: number;
}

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
  /**
   * 1 where juice on the ground is as clear as syrup. Without `glow` the ground shines through it, and with it light gathers in it: dark and deep
   * where it is thick, bright and nearer to amber where it is thin.
   */
  readonly lit?: number;
  /** What the skin of the snake takes from light besides, for one that is darker than its juice. */
  readonly shell?: Rgb;
}

/** The one lamp: a window or a moon. */
export interface Lamp {
  readonly from: Rgb;
  /** Its colour as jelly mirrors it, and that of the walls. */
  readonly window: Rgb;
  readonly wall: Rgb;
  /** 0 = a window with corners, 1 = a round moon. */
  readonly round: number;
  /** A second light on the other side. Without it a window has a smaller one there and a moon has none. */
  readonly other?: Rgb;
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
  /** What it is dyed with until the head comes near. */
  readonly shy?: Colour;
}

/**
 * A mark in the snake. There are only these few, each with numbers, and all worlds make do with them:
 * - `points`: small lights that drift in the juice. `form` 0 = a swarm, 1 = chains, as of bubbles.
 * - `bands`: pulled round the juice, `turns` times within their size.
 * - `balls`: pearls in the juice.
 * - `flakes`: thin leaves that turn. `form` 0 = solid, 1 = clear with a bright edge, `shine` 0 = a petal, 1 = metal that flashes.
 * - `cells`: on the skin. `form` 0 = spots, 1 = the lines between them.
 * - `clouds`: in the juice, turning slowly. `form` 0 = soft, 1 = fine threads.
 */
export interface Mark {
  readonly kind: "points" | "bands" | "balls" | "flakes" | "cells" | "clouds";
  /** In widths, from one to the next. */
  readonly size: number;
  readonly strength: number;
  readonly turns?: number;
  readonly form?: number;
  /** 0 = matt, lit by the lamp, 1 = a light of its own (flakes: a mirror). */
  readonly shine?: number;
  /** How fast it moves, 1 as usual. */
  readonly speed?: number;
  readonly ink?: Rgb;
  /** A second colour, for clouds and cells. Otherwise the same. */
  readonly other?: Rgb;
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
