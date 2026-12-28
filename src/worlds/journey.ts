import { isThere } from "./looks";
import type { FamilyId } from "./world";

/** All worlds in the order in which they open, how many fruits somebody has eaten by then in all rounds together, and what they are called. */
const ALL = [
  ["orchard", 0, "Orchard"], ["midnight", 40, "Midnight"], ["sweets", 110, "Sweet shop"], ["lagoon", 200, "Lagoon"], ["tea", 320, "Tea house"], ["jungle", 480, "Jungle"],
  ["ice", 700, "Ice bar"], ["lava", 1000, "Lava"], ["ink", 1400, "Ink and paper"], ["arcade", 1950, "Neon arcade"], ["treasure", 2700, "Treasure"], ["galaxy", 3800, "Galaxy"],
] as const;
/** One that this build has no look for is left out, and opens at the next end once it has one. */
export const WAY: readonly { readonly family: FamilyId; readonly after: number; readonly name: string }[] = ALL.flatMap(([family, after, name]) => (isThere(family) ? [{ family, after, name }] : []));
export const nameOf = (family: FamilyId): string => WAY.find((one) => one.family === family)!.name;
/** The end of the way. */
export const LAST: string = "galaxy";

/** What came last is played so many times as often as the others are on the whole, and what one has not seen for longest up to so many times as often as what one has just seen. */
const NEWEST = 2, MISSED = 4;

/** What somebody has in the browser. Fruits are never taken away, and neither are worlds. */
export interface Kept {
  readonly fruits: number;
  /** The worlds that are open, and the longer ago one was played, the further to the front it stands. Also such as this build does not know. */
  readonly worlds: readonly string[];
}

/** Which worlds are open and which comes next. */
export function createJourney(kept: Kept) {
  let { fruits } = kept;
  const worlds = [...new Set(["orchard", ...kept.worlds])];
  const isOpen = (family: FamilyId): boolean => worlds.includes(family);
  const following = () => WAY.find(({ family }) => !isOpen(family));
  return {
    get fruits() { return fruits; },
    get worlds(): readonly string[] { return worlds; },
    isOpen,
    /** What is open, in the order of the way. */
    get open(): FamilyId[] { return WAY.map(({ family }) => family).filter(isOpen); },
    /** What opens next, and null once there is nothing left. */
    get following(): FamilyId | null { return following()?.family ?? null; },
    /** How many more fruits it takes until then, Infinity if there is nothing left. */
    get toNext() { return Math.max(0, (following()?.after ?? Infinity) - fruits); },
    /** How far one has come from the world before it to that one, from 0 to 1. */
    get part() {
      const next = following(), before = next ? WAY[WAY.indexOf(next) - 1]!.after : 0;
      return next ? Math.max(0, Math.min(1, (fruits - before) / (next.after - before))) : 1;
    },
    /** All that was eaten so far. */
    eaten(all: number): void { fruits = Math.max(fruits, all); },
    /** Opens the next world if there was enough for it, at most one at each end. */
    arrive(): FamilyId | null {
      const next = following();
      if (!next || fruits < next.after) return null;
      worlds.unshift(next.family);
      return next.family;
    },
    /** A round begins there. */
    played(family: FamilyId): void {
      worlds.splice(worlds.indexOf(family), 1);
      worlds.push(family);
    },
    /** Another world than the last, if there is one that one can go to: the newest most often, and rather one that was not seen for long. */
    next(last: FamilyId, random: () => number, isReady: (family: FamilyId) => boolean = () => true): FamilyId {
      const newest = this.open.at(-1), others = worlds.filter((family): family is FamilyId => isThere(family) && family !== last && isReady(family));
      const shares = others.map((_, place) => 1 + (MISSED - 1) * (1 - place / Math.max(1, others.length - 1)) ** 2), at = others.indexOf(newest!);
      const mean = shares.reduce((all, share) => all + share, 0) / shares.length;
      if (at >= 0) shares[at] = Math.max(shares[at]!, NEWEST * mean);
      let left = random() * shares.reduce((all, share) => all + share, 0);
      return others.find((_, i) => (left -= shares[i]!) < 0) ?? others.at(-1) ?? last;
    },
  };
}
export type Journey = ReturnType<typeof createJourney>;
/** Whoever has eaten so many has opened these. */
export const openedBy = (fruits: number): FamilyId[] => WAY.filter(({ after }) => fruits >= after).map(({ family }) => family);
