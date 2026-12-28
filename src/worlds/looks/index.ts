import type { FamilyId, Look } from "../world";
import { midnight } from "./midnight";
import { orchard } from "./orchard";
import { sweets } from "./sweets";

const FAMILIES: Record<FamilyId, (seed: number) => Look> = { orchard, midnight, sweets };

/** What a world looks like. The same seed gives the same look. */
export const lookOf = (family: FamilyId, seed: number): Look => FAMILIES[family](seed);
