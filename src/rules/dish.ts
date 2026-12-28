import type { Dish } from "../contract.ts";
import { NUMBERS } from "./numbers.ts";

/** A field in the shape of a screen, always of the same area, as long as that does not get too long. */
export function createDish(aspect: number): Dish {
  const { area, longest, narrowest } = NUMBERS.dish, most = longest / narrowest, shape = Math.max(1 / most, Math.min(most, aspect));
  const across = Math.min(Math.sqrt(area * shape), longest, longest * shape);
  return { halfWidth: across / 2, halfDepth: across / shape / 2, corner: 0 };
}

/** How far a place lies inside the nearest edge, below 0 outside. */
export const fromEdge = (dish: Dish, x: number, z: number): number => Math.min(dish.halfWidth - Math.abs(x), dish.halfDepth - Math.abs(z));

/** The place itself, or the nearest one that lies `inset` inside the edges. */
export function clampInto({ halfWidth, halfDepth }: Dish, x: number, z: number, inset: number): { x: number; z: number } {
  return { x: Math.max(inset - halfWidth, Math.min(halfWidth - inset, x)), z: Math.max(inset - halfDepth, Math.min(halfDepth - inset, z)) };
}
