/** Everything that can be tuned about the jelly. Widths and seconds. */
export const FEEL = {
  /** Substeps a second, about. */
  rate: 420,
  fall: 42,
  /** The stuff, as in the lab: how hard it is to bend, to press together, how thick it runs, and how it gives slowly. */
  stiffness: { shear: 70, bulk: 8000, viscosity: 0.15, slow: 9 },
  /** How the body is led along the way: swings a second sideways and along, and how soon they die down (1 = at once). */
  lead: { side: 2.3, along: 2.4, damp: 0.05, atHead: 22, from: 0.4, to: 2.6, limit: 0.33 },
  /** A bend flings the body out so many times as hard as it would by itself. */
  fling: 1.8,
  /**
   * What the head feels runs along the body so quickly, and each place that it passes gets a push and rings by itself:
   * sideways for each radian a second that the head turns quicker, and at a bite, a touch and a feast. Widths a second.
   */
  shiver: { pace: 24, dies: 60, turn: 0.7, from: 0.8, to: 3, tail: 1.4, bite: { up: 3.6, along: 3.2 }, feast: { side: 5, up: 9, along: 8 }, press: { side: 2.2, along: 1.6 }, free: { side: 2.6 }, fades: 0.09, grown: { side: 4, along: 5 },
    /** It swims by strokes, to the left and to the right, one in so many widths. */
    stroke: { every: 2.8, side: 5.5, up: 3, along: 2.4, /** So much more in open water. */ content: 0.4 } },
  upright: 130,
  head: 1.1,
  /** It opens from `sees` widths before a fruit on: how deep, how wide it is at half of that, and how far back it is felt. */
  mouth: { sees: 2.1, wide: 0.26, deep: 0.8, half: 0.27, back: 0.5, often: 7, damp: 0.6, snap: 26 },
  /** The first moment of a bite: the head swells by this share and rings. */
  gulp: { wide: 0.3, kick: 30, often: 5, damp: 0.2 },
  /** What lies nearer than `near` before the head makes it careful. What it has pressed springs back so fast, over so many widths. The head swells while it presses. */
  press: { neck: 4, near: 1.9, springs: 15, over: 2.4, head: 0.55 },
  squeeze: { least: 0.7, back: 2000 },
  /** A new best runs through the snake as a wave: how high, how long, and how fast. */
  best: { side: 6, up: 6, more: 0.6, over: 1.3, speed: 34 },
  /** With a new round it comes back smaller by this share. */
  birth: { from: 0.45, up: 5, often: 3.4, damp: 0.24 },
  /** The tail gets thinner over so many widths, down to this share. */
  tail: { over: 2, tip: 0.36 },
  lump: { spread: 0.66, more: 1.35, moreBig: 1.3, most: 2.5 },
  breath: { size: 0.03, speed: 2.1 },
  /** New jelly at the tail comes out within about so long. */
  grow: 0.11,
  fruit: { from: 2.6, pull: 3, feels: 3, fear: 2.6, suck: 1.9, draws: 330, swallow: 0.12, /** No more of it fits into the mouth. */ most: 0.88 },
  /** What melts lies there as one sees it best, turned by no more than half of `turned`. It jumps a little, so many times a second at first and at last. Over the last part of its life it also swings to and fro: how fast, widths / s², and how often. */
  treat: { turned: 0.6, jumps: 1.5, beats: [1.1, 4.2], swings: 26, often: 2.4, last: 0.3, sinks: 0.35 },
  piece: { first: 0.03, up: [7, 13], aside: 5.5, spin: 14, life: [0.42, 0.75], swell: 0.09 },
} as const;
