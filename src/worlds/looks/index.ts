import type { FamilyId, Look } from "../world";
import { faults } from "./mend";
import { midnight } from "./midnight";
import { orchard } from "./orchard";
import { sweets } from "./sweets";

const FAMILIES: Record<FamilyId, (seed: number) => Look> = { orchard, midnight, sweets };
/** Whether a world has a look by now. */
export const isThere = (family: string): family is FamilyId => family in FAMILIES;
/** So often another one is thrown when the juices of a world cannot be mended. */
const THROWS = 20;

/** What a world looks like. The same seed gives the same look, and 0 the first one of its family. */
export function lookOf(family: FamilyId, seed: number): Look {
  let look = FAMILIES[family](seed);
  if (seed !== 0) for (let i = 1; i < THROWS && faults(look).length; i++) look = FAMILIES[family]((seed + Math.imul(i, 0x5bd1e995)) | 0);
  return look;
}
