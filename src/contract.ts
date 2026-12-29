/**
 * How the parts of the game talk to each other.
 *
 * Units: the snake is 1 wide at rest. The dish lies in the plane y = 0, y is up, x goes right and z comes
 * towards the eye. Its middle is 0, 0. Time is in seconds.
 */

/** The field: the screen from edge to edge. */
export interface Dish { readonly halfWidth: number; readonly halfDepth: number; /** Radius of its corners, always 0. */ readonly corner: number }

/** Where the hand wants to go: a direction on the table (unit length), or null to go straight on. */
export type Wish = { readonly x: number; readonly z: number } | null;

export interface Fruit {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  /** Index of the colour, see COLOURS in src/picture. */
  readonly colour: number;
  readonly big: boolean;
  /** One in about thirty. Its colour is the rainbow. */
  readonly rare: boolean;
  /** Only what melts has it. Its `radius` gets smaller all the time, and it is `big` as long as it is worth a feast. */
  readonly treat?: Treat;
}

/** What is left of a treat, which melts from the moment it has landed. */
export interface Treat {
  /** Seconds that it still falls, 0 once it lies there. */
  readonly lands: number;
  /** 1 as long as it is fresh, 0 when only its puddle is there. */
  readonly left: number;
  /** What it gives now. The number goes up by that, the snake does not get longer. */
  readonly worth: number;
}

export type GamePhase = "waiting" | "running" | "bitten" | "over";

/** What is true. Owned by src/rules, which knows nothing of jelly or pictures and runs in Node. */
export interface Truth {
  readonly phase: GamePhase;
  readonly dish: Dish;
  /** Way of the middle of the snake, x and z in turn, newest (the head) first, evenly spaced by `spacing`. */
  readonly way: Float32Array;
  /** How many places in `way` count. It reaches a little further back than the snake is long. */
  readonly count: number;
  readonly spacing: number;
  /** The exact head: the way begins here. `heading` is an angle, 0 = +x, growing towards +z. */
  readonly head: { readonly x: number; readonly z: number; readonly heading: number; readonly speed: number };
  /** Length of the body along the way, in widths. Grows only when a lump has arrived at the tail. */
  readonly length: number;
  /** What one has: what the number shows. Fruits count for it and for the length, a treat only for this. */
  readonly score: number;
  readonly best: number;
  /** How hot the run is: 0 to 1 in eight steps, fading softly. */
  readonly heat: number;
  /** Colour of each width of the body, from the head on. */
  readonly colours: readonly number[];
  readonly fruit: Fruit | null;
  /** Lies there for a few seconds beside the fruit, now and then. The same record all the time, which changes as it melts. */
  readonly treat: Fruit | null;
  /** 0 = free, 1 = bitten: how far the head is pressed into something, and what it is. */
  readonly press: { readonly depth: number; readonly against: "none" | "rim" | "self"; readonly x: number; readonly z: number };
}

/** Told once, in the step in which it happens. */
export type GameEvent =
  | { readonly kind: "start" }
  | { readonly kind: "fruit"; readonly fruit: Fruit }
  /** A treat begins to fall, and lands after `treat.lands` seconds. */
  | { readonly kind: "treat"; readonly fruit: Fruit }
  /** Nobody came for it. */
  | { readonly kind: "melted"; readonly fruit: Fruit }
  /** The head has it, a fruit or a treat. From here on it is a lump at place 0. */
  | { readonly kind: "gulp"; readonly fruit: Fruit }
  /** A lump has come to the tail, and the snake is longer by `gain`: 0 for a treat. */
  | { readonly kind: "grown"; readonly gain: number; readonly colour: number; readonly big: boolean }
  /** The head has begun to press, or has got out of it again. */
  | { readonly kind: "press"; readonly against: "rim" | "self" }
  | { readonly kind: "escaped" }
  /** The first time in a life at the edge is no bite: it throws the head back. `escaped` comes after it. */
  | { readonly kind: "thrown" }
  /** From tail to head everything lets go within `time` seconds. Then comes `over`. */
  | { readonly kind: "bitten"; readonly against: "rim" | "self"; readonly time: number }
  | { readonly kind: "over"; readonly score: number; readonly isBest: boolean; readonly missing: number }
  /** The best is passed, once in a round, and only if there was one. */
  | { readonly kind: "best" }
  /** The snake is 25, 50, 75 or 100 long: another light. */
  | { readonly kind: "place"; readonly step: 1 | 2 | 3 | 4 }
  | { readonly kind: "full" };

/** A fruit on its way through the body. `at` is widths behind the head. */
export interface Lump { readonly at: number; readonly radius: number; readonly colour: number; readonly big: boolean }

export interface Rules {
  readonly truth: Truth;
  readonly lumps: readonly Lump[];
  /** Steps of any length. The same seed and wishes give the same game. */
  step(dt: number, wish: Wish): GameEvent[];
  /** A new round at once, running if `go`. `treat` is the colour of the treats from now on. */
  restart(seed: number, go: boolean, treat?: number): void;
}

/** The jelly itself. Owned by src/body. Moved by the solver of the lab. */
export interface SnakeBody {
  /** The skin, closed, for this picture. The arrays may be longer than what counts. */
  readonly skin: {
    readonly position: Float32Array;
    readonly normal: Float32Array;
    /** Place of each vertex in the straight snake at rest: widths behind the head, then across (z), then up (y). */
    readonly rest: Float32Array;
    readonly index: Uint32Array;
    readonly vertices: number;
    readonly indices: number;
    /** Changes when `rest` or `index` have changed. */
    readonly version: number;
  };
  /** The middle as it is now, bent and pushed: x, y, z, and half the width there. Every quarter of a width, from the head on. */
  readonly spine: Float32Array;
  readonly spineCount: number;
  /** At the same places: how the jelly is flung sideways there, widths / s², positive towards across > 0. Juice inside runs the other way. */
  readonly spineSway: Float32Array;
  /** At the same places: length now by length at rest. Above 1 it is drawn out and thin, below 1 pushed together. */
  readonly spineStretch: Float32Array;
  /** Where the eyes sit now, and which way is ahead and up there. */
  readonly face: { readonly left: Float32Array; readonly right: Float32Array; readonly ahead: Float32Array; readonly up: Float32Array; /** How far the mouth is open: 0 shut, 1 for a fruit right before it, a little below 0 while it is pressed shut after a bite. */ readonly mouth: number; /** How little room there is before the head: 0 open water, 1 about to touch. */ readonly tight: number };
  /** Pieces after the end, and the fruit before it: small jellies, each with its own skin in the world. */
  readonly pieces: readonly { readonly id: number; readonly colour: number; readonly position: Float32Array; readonly normal: Float32Array; readonly index: Uint32Array }[];
  /** Places where jelly is hit or pressed, for sparkle and later for sound. Emptied by every step. */
  readonly touches: readonly { readonly x: number; readonly y: number; readonly z: number; readonly speed: number; readonly against: "table" | "rim" | "self" | "fruit" }[];
  step(dt: number, truth: Truth, lumps: readonly Lump[], events: readonly GameEvent[]): void;
}

/**
 * The juice that runs inside the snake. It lives on the straight snake at rest, so `skin.rest` finds it:
 * u = (widths behind the head) / `reach`, v = 0.5 + across, where across goes from -0.5 to 0.5.
 * Colours lie beside each other and swirl. They are never averaged to brown, and once calm they are those of `truth.colours`.
 */
export interface InnerJuice {
  /** So many widths fit into the lists. Beyond the tail everything goes on as at the tail. */
  readonly reach: number;
  /**
   * What the juice looks like from above, `alongs` x `lanes` texels, row by row from across = -0.5 on, four bytes each:
   * its colour (from the palette given to `createJuice`), and how fresh it is, 255 right after a bite. Made for linear filtering.
   */
  readonly dye: Uint8Array;
  readonly alongs: number;
  readonly lanes: number;
  /**
   * Its surface, `rows` places along the snake, four numbers each: how much higher than at rest it stands here (widths,
   * about -0.2 to 0.2), how steep it leans across (height by width, positive when it is higher at across > 0, about -1 to 1),
   * how fast it is there (0 calm to 1 shooting), and the same for foam (0 to 1).
   */
  readonly wave: Float32Array;
  readonly rows: number;
  /** Air: widths behind the head, height above the middle of the body, across, and radius. All in widths. */
  readonly bubbles: Float32Array;
  readonly bubbleCount: number;
}

/** Liquid that has got out: drops, threads and small puddles on the table. Owned by src/juice, drawn by src/picture. */
export interface Juice {
  readonly inner: InnerJuice;
  /** One closed skin for all of it, with a colour for each vertex (red, green, blue, and 255, or 0 where `stain` says it more finely). The arrays may be longer than what counts. */
  readonly skin: { readonly position: Float32Array; readonly normal: Float32Array; readonly colour: Uint8Array; readonly index: Uint32Array; readonly vertices: number; readonly indices: number; /** Changes when any of it has changed. */ readonly version: number };
  /**
   * The colours of what lies on the ground, in square cells around the middle of the field, `wide` in a row along x, row by row
   * along z. Four bytes each: which two colours there are most of (the second times 16), how much of both is the first,
   * 255 where there is only that one far and wide, and how much juice there is, 0 for none. They change together with `skin.version`.
   */
  readonly stain: { readonly cells: Uint8Array; readonly wide: number; readonly cell: number };
  step(dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, events: readonly GameEvent[]): void;
}

export interface Free { readonly left: number; readonly top: number; readonly width: number; readonly height: number }

/** Owned by src/picture. */
export interface Picture {
  /** `free` is the part of the page that the field fills, in points: all of it but the notch and the home bar. The ground goes on behind those. */
  resize(width: number, height: number, ratio: number, free?: Free): void;
  draw(dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, juice: Juice | null, events: readonly GameEvent[]): void;
  /** The place on the table under a point of the page, for the hand. */
  toTable(x: number, y: number): { readonly x: number; readonly z: number };
}
