import { nameOf } from "./journey";
import { lookOf } from "./looks";
import { melodyOf } from "./melodies";
import type { FamilyId, World } from "./world";

export type { FamilyId, World } from "./world";

/** The same family and seed give the same world. Seed 0 is the first one of its family, and that of the orchard is as it was before there were worlds. */
export function worldOf(family: FamilyId, seed: number): World {
  const look = lookOf(family, seed), { title, rare } = look, name = nameOf(family);
  return { family, seed, name: title ? `${name}, ${title}` : name, rare, look, melody: melodyOf(family, seed) };
}
