import type { Bare, FamilyId, Look } from "../world";
import { orchard, treat } from "./families/orchard";
import { faults } from "./mend";
import { isRaw, staysRipe } from "./ripe";
import { serve, type Served } from "./treats/served";

/** Makes a look from a seed. Each file in ./families exports one, under the name of the file and of its family, and its treat. */
interface Family { readonly make: (seed: number) => Bare; readonly treat: Served }
/** All but the first are files of their own, which are loaded when somebody may soon come to them. */
const LATER = import.meta.glob<{ readonly treat: Served } & Record<string, Family["make"]>>(["./families/*.ts", "!./families/orchard.ts", "!./families/*-fruits.ts"]);
const HERE: Partial<Record<FamilyId, Family>> = { orchard: { make: orchard, treat } };
const fileOf = (family: string): string => `./families/${family}.ts`;

/** Whether a world has a look by now. */
export const isThere = (family: string): family is FamilyId => family in HERE || fileOf(family) in LATER;

/** Loads what `lookOf` needs for a family. */
export async function fetchLook(family: FamilyId): Promise<void> {
  if (HERE[family]) return;
  const file = LATER[fileOf(family)];
  if (!file) throw new Error(`There is no look for ${family}`);
  const { [family]: make, treat } = await file();
  HERE[family] = { make: make!, treat };
}
/** Whether `lookOf` can be asked. */
export const isFetched = (family: FamilyId): boolean => family in HERE;

/** Those that may never have red beside pale pink. The others keep blood and flesh away in their own ways. */
const HELD: ReadonlySet<FamilyId> = new Set<FamilyId>(["orchard", "midnight", "sweets", "lagoon", "jungle", "ice", "lava", "galaxy"]);
/** So often another one is thrown when the juices of a world cannot be mended, or only by such as no fruit has. */
const THROWS = 20;

/** What a world looks like. The same seed gives the same look, and 0 the first one of its family. */
export function lookOf(family: FamilyId, seed: number): Look {
  const own = HERE[family];
  if (!own) throw new Error(`The look of ${family} has not been fetched`);
  const { make, treat } = own;
  let look = make(seed);
  if (seed !== 0) for (let i = 1; i < THROWS && (faults(look).length || !staysRipe(look) || (HELD.has(family) && isRaw(look.colours))); i++) look = make((seed + Math.imul(i, 0x5bd1e995)) | 0);
  return { ...look, treat: serve(treat, look, seed) };
}
