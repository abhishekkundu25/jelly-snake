/** Everything that can be tuned about the jelly. Widths and seconds. */
export const FEEL = {
  /** Substeps a second, about. */
  rate: 420,
  fall: 42,
  /** The stuff, as in the lab: how hard it is to bend, to press together, how thick it runs, and how it gives slowly. */
  stiffness: { shear: 85, bulk: 9000, viscosity: 0.22, slow: 14 },
  /** How the body is led along the way: swings a second sideways and along, and how soon they die down (1 = at once). */
  lead: { side: 2.3, along: 2.4, damp: 0.1, atHead: 22, from: 0.4, to: 2.6, limit: 0.3 },
  /** A bend flings the body out so many times as hard as it would by itself. */
  fling: 1.6,
  upright: 130,
  head: 1.1,
  /** The tail gets thinner over so many widths, down to this share. */
  tail: { over: 2, tip: 0.36 },
  lump: { spread: 0.62, more: 1.05 },
  breath: { size: 0.03, speed: 2.1 },
  /** New jelly at the tail comes out within about so long. */
  grow: 0.11,
  fruit: { from: 2.6, pull: 3, feels: 3, fear: 2.6, suck: 1.6, swallow: 0.12 },
  piece: { first: 0.03, up: [5.5, 9], aside: 3.2, spin: 9, life: [0.42, 0.7], swell: 0.09 },
} as const;
