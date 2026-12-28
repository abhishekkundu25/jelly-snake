import { melodyOf } from "./melodies";
import { lookOf } from "./standin";
import type { FamilyId, World } from "./world";

export type { FamilyId, Look, World } from "./world";

const NAMES: Record<FamilyId, string> = { orchard: "Orchard", midnight: "Midnight", sweets: "Sweet shop" };

/** The same family and seed give the same world. */
export const worldOf = (family: FamilyId, seed: number): World => ({ family, seed, name: NAMES[family], rare: false, look: lookOf(family, seed), melody: melodyOf(family, seed) });
