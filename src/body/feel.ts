/** Everything that can be tuned about the jelly. Widths and seconds. */
export const FEEL = {
  /** Substeps a second, about. */
  rate: 420,
  fall: 42,
  /** The stuff, as in the lab: how hard it is to bend, to press together, how thick it runs, and how it gives slowly. */
  stiffness: { shear: 85, bulk: 9000, viscosity: 0.22, slow: 14 },
  /** How the body is led along the way: swings a second sideways and along, and how soon they die down (1 = at once). */
  lead: { side: 2.3, along: 2.4, damp: 0.07, atHead: 22, from: 0.4, to: 2.6, limit: 0.3 },
  /** A bend flings the body out so many times as hard as it would by itself. */
  fling: 1.6,
  /**
   * What the head feels runs along the body so quickly, and each place that it passes gets a push and rings by itself:
   * sideways for each radian a second that the head turns quicker, and at a bite, a touch and a feast. Widths a second.
   */
  shiver: { pace: 24, dies: 60, turn: 0.34, from: 0.8, to: 3, tail: 1.4, bite: { up: 2.6, along: 2.2 }, feast: { up: 5, along: 4 }, press: { side: 2.2, along: 1.6 }, free: { side: 2.6 }, fades: 0.09, grown: { side: 3, along: 3 },
    /** It swims by strokes, to the left and to the right, one in so many widths. */
    stroke: { every: 2.6, side: 1.5, up: 0.9, along: 1.1 } },
  upright: 130,
  head: 1.1,
  /** The tail gets thinner over so many widths, down to this share. */
  tail: { over: 2, tip: 0.36 },
  lump: { spread: 0.62, more: 1.05 },
  breath: { size: 0.03, speed: 2.1 },
  /** New jelly at the tail comes out within about so long. */
  grow: 0.11,
  fruit: { from: 2.6, pull: 3, feels: 3, fear: 2.6, suck: 1.6, swallow: 0.12 },
  piece: { first: 0.03, up: [7, 13], aside: 5.5, spin: 14, life: [0.42, 0.75], swell: 0.09 },
} as const;
