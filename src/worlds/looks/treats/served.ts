import type { Kinds } from "../../../picture/kinds";
import type { FruitRecipe, Look } from "../../world";
import { even, light, type Rgb } from "./../colour";

/** What a world serves now and then, and which melts. `own` of what `make` is asked with is the juice that it runs down into. */
export interface Served extends Pick<FruitRecipe, "glow" | "milk"> {
  /** The juice it would like to have (OKLCH). It gets the one of this world that comes nearest. */
  readonly like: Rgb;
  readonly make: Kinds[string];
}

export function serve({ like, make, ...more }: Served, { colours }: Pick<Look, "colours">, seed: number): Look["treat"] {
  const wanted = even(light(...like));
  let colour = 0, near = Infinity;
  colours.slice(0, -1).forEach(({ absorb }, i) => {
    const seen = even(absorb.map((v) => Math.exp(-v)) as unknown as Rgb), far = Math.hypot(0.6 * (seen[0] - wanted[0]), seen[1] - wanted[1], seen[2] - wanted[2]);
    if (far < near) near = far, (colour = i);
  });
  return { recipe: { kind: "treat", seed: Math.abs(seed) + 1, ...more }, kinds: { treat: make }, colour };
}
