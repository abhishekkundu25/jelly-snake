/** Everything that can be tuned about the rules. Widths and seconds. */
export const NUMBERS = {
  /** The field has the shape of the screen and this area. Only very long shapes get less. */
  dish: { area: 400, longest: 30, narrowest: 9 },
  start: { length: 4, speed: 6.5 },
  /** The speed goes towards `top`; after `over` points a bit less than two thirds of the way is done. */
  speed: { top: 8.5, over: 40 },
  /** Radius of the middle of the snake in its tightest turn. A U-turn then lies side by side with itself. */
  turn: 0.6,
  /** Whoever wants to go back turns to the side with more room, when it is this far round. */
  back: 2.7,
  fruit: {
    /** How large each fruit is on the way to the feast, the ninth of them. */
    radii: [0.45, 0.45, 0.45, 0.45, 0.45, 0.45, 0.52, 0.6, 0.88],
    worth: 1,
    bigWorth: 3,
    /** The head has it at this distance from its skin. */
    reach: 0.55,
    /** Colours 0 to 5, see COLOURS in src/picture. 6 is the snake itself. */
    colours: 6,
    /** One in so many is a rainbow, but none of the first ones. */
    rare: 30,
    rareAfter: 6,
    /** So far from the edges they lie if there is room, beside what every fruit needs. */
    inside: 1.9,
    /** The first lies so far ahead. */
    first: 5.5,
    /** So far one swims to a fruit: the first few, and later. */
    near: [4, 8.5],
    far: [8.5, 24],
  },
  /** Something special that melts: points, but no length. */
  treat: {
    /** It comes with this bite of every nine. The feast is the ninth. */
    after: 5,
    /** So many seconds after the bite, so that both are seen. Then a place is looked for `again` and again, but not longer than `looks`. */
    waits: 0.2,
    looks: 3,
    again: 0.25,
    /** How large it is, fresh and at the end. */
    radius: 1.15,
    last: 0.55,
    /** It falls for so long, begins to melt a moment after it has landed, and after `melts` seconds only its puddle is there. */
    drops: 0.42,
    firm: 0.4,
    melts: 6,
    /** What it gives for the first `fresh` seconds. Then one less at even steps, down to 1. */
    worth: 5,
    fresh: 2,
    /** Worth a feast from here on. */
    feast: 3,
    /** So far one swims to it. */
    far: [12, 30],
    /** So much room it needs beside its skin: to the body, to an edge, and to the fruit, so that one has to choose. */
    clear: 0.45,
    inside: 0.35,
    apart: 3,
    /** Within so many widths around it at least this part has to be free, or one would get in there and not out again. */
    around: 3,
    open: 0.5,
    /** Beside the own body or an edge is nearer than this, and the far side is further than that. */
    beside: 1.6,
    away: 17,
    /** The very first one lies in the open and takes its time. */
    first: { far: [7, 13], inside: 2.5, clear: 1.6, turn: 1.2, slower: 2 },
  },
  /** Bites within `within` seconds make it hotter by one of `steps`, then it cools by `fade` steps a second. */
  heat: { steps: 8, within: 3, fade: 1.1 },
  /** At these lengths the room changes its light. */
  places: [25, 50, 75, 100],
  lump: { radius: 0.42, big: 0.68, pace: 2.5, atMost: 0.9 },
  press: {
    /** So deep and so long is a bite. */
    deep: 0.35,
    long: 0.28,
    /** At an edge there is a little more time to turn away. */
    longAtEdge: 0.5,
    /** Nothing gets in further than this. */
    stop: 0.44,
    /** Sine of the steepest angle at which the head slides off by itself. */
    slides: 0.75,
    /** This part of the push goes into the body that is pressed: it gives way, but no further than `yieldsMost`. */
    yields: 0.4,
    yieldsMost: 0.4,
    yieldsOver: 1.6,
    /** Whoever pushes so hard that less than `stuck` of the speed is left is bitten after a while too. */
    stuck: 0.4,
    stuckLong: 0.6,
    /** So quickly the head is led along by what it slides on, if nobody steers, in radians a second, and up to which sine of the angle. */
    leads: 4,
    leadsTo: 0.6,
    /** The snake cannot touch what lies less than this behind its head. */
    neck: 2.2,
    /** Up to here behind the head it is the neck, which a usual turn may press: that is no bite. */
    soft: 3.5,
    /** Whoever touches something for so long, and is all the time within `rolledIn` widths of where they were `lately`, has rolled up and is bitten. */
    rolled: 0.9,
    rolledIn: 2.2,
    lately: 0.7,
    /** The tail gets thinner over so many widths, down to `tip` of half a width. */
    taper: 1.5,
    tip: 0.3,
    /** Whoever does not know the edge yet is thrown back from it: so long, so fast, and at this angle to it. */
    thrown: { time: 0.35, speed: 9, angle: 0.55 },
    told: 0.5,
    free: 0.2,
  },
  /** So long the snake lets go after a bite. */
  letGo: { least: 0.7, each: 0.02, most: 1.4 },
  longest: 160,
} as const;
