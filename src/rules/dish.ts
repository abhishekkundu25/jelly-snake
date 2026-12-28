import type { Dish } from "../contract.ts";
import { NUMBERS } from "./numbers.ts";

export function createDish(upright: boolean): Dish {
  const { long, short, corner } = NUMBERS.dish;
  return { halfWidth: (upright ? short : long) / 2, halfDepth: (upright ? long : short) / 2, corner };
}

/** How far a place lies inside the rim, below 0 outside, and the way inwards from the nearest place of the rim. */
export interface Rim { inside: number; nx: number; nz: number }

export function fromRim(dish: Dish, x: number, z: number, into: Rim = { inside: 0, nx: 0, nz: 0 }): Rim {
  const { halfWidth, halfDepth, corner } = dish;
  const qx = Math.abs(x) - (halfWidth - corner), qz = Math.abs(z) - (halfDepth - corner);
  const sx = x < 0 ? 1 : -1, sz = z < 0 ? 1 : -1;
  if (qx > 0 && qz > 0) {
    const far = Math.hypot(qx, qz);
    into.inside = corner - far;
    into.nx = (sx * qx) / far;
    into.nz = (sz * qz) / far;
  } else {
    into.inside = corner - Math.max(qx, qz);
    into.nx = qx > qz ? sx : 0;
    into.nz = qx > qz ? 0 : sz;
  }
  return into;
}

/** The place itself, or the nearest one that lies `inset` inside the rim. */
export function clampInto(dish: Dish, x: number, z: number, inset: number): { x: number; z: number } {
  const { inside, nx, nz } = fromRim(dish, x, z);
  if (inside >= inset) return { x, z };
  // Beside a straight edge and past the end of the other one the first step may leave it outside a corner.
  const px = x + nx * (inset - inside), pz = z + nz * (inset - inside);
  const again = fromRim(dish, px, pz);
  return { x: px + again.nx * Math.max(0, inset - again.inside), z: pz + again.nz * Math.max(0, inset - again.inside) };
}
