/** What one can eat, and what the snake is made of. */
export interface Colour {
  readonly name: string;
  /** For the page, as CSS. */
  readonly css: string;
  /** What a width of it takes from light: red, green, blue. */
  readonly absorb: readonly [number, number, number];
  /** The same as bytes, as the juice carries it (`InnerJuice.dye`, `Juice.skin.colour`). */
  readonly dye: readonly [number, number, number];
}

/** Bytes hold the root of what light is left after so many widths. The same is in dye.glsl. */
export const DYE_DEPTH = 0.55;

const colour = (name: string, css: string, ...absorb: [number, number, number]): Colour => {
  const byte = (a: number): number => Math.round(255 * Math.exp((-a * DYE_DEPTH) / 2));
  return { name, css, absorb, dye: [byte(absorb[0]), byte(absorb[1]), byte(absorb[2])] };
};

/** The fruits first, in the order in which `Fruit.colour` counts them, and the snake's own at the end. */
export const COLOURS: readonly Colour[] = [
  colour("cherry", "#ff1f3d", 0.26, 4.6, 2.8),
  colour("orange", "#ff8a12", 0.04, 1.20, 5.4),
  colour("lemon", "#ffd62a", 0.03, 0.30, 4.0),
  colour("lime", "#7be32a", 1.30, 0.14, 3.9),
  colour("blueberry", "#3f6bff", 2.7, 1.85, 0.20),
  colour("grape", "#b04dff", 0.95, 3.4, 0.36),
  colour("mint", "#35e6c4", 2.9, 0.16, 0.55),
];

/** How many of them are fruits. */
export const FRUITS = COLOURS.length - 1;
/** The colour the snake has before it has eaten. */
export const HEAD = FRUITS;
