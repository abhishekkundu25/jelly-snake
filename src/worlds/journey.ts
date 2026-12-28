import type { FamilyId } from "./world.ts";

/** In the order in which they open, and how many fruits somebody has eaten by then, in all rounds together. */
export const WAY: readonly { readonly family: FamilyId; readonly after: number }[] = [
  { family: "orchard", after: 0 },
  { family: "midnight", after: 40 },
  { family: "sweets", after: 110 },
];
/** The world that came last is played so many times as often as another one. */
const NEWEST = 2;

/** What somebody has in the browser. Fruits are never taken away, and neither are worlds. */
export interface Kept { readonly fruits: number; /** So many worlds have opened, the first one included. */ readonly opened: number }

/** Which worlds are open and which comes next. */
export function createJourney(kept: Kept) {
  let { fruits } = kept, opened = Math.max(1, Math.min(WAY.length, kept.opened));
  return {
    get fruits() { return fruits; },
    get opened() { return opened; },
    /** What is open, in the order in which it opened. */
    get open(): FamilyId[] { return WAY.slice(0, opened).map(({ family }) => family); },
    /** How many more fruits the world at this place of the way takes. */
    missing: (place: number) => Math.max(0, WAY[place]!.after - fruits),
    /** How many more it takes until something new opens, Infinity if there is nothing left. */
    get toNext() { return opened < WAY.length ? Math.max(0, WAY[opened]!.after - fruits) : Infinity; },
    /** All that was eaten so far. */
    eaten(all: number): void { fruits = Math.max(fruits, all); },
    /** Opens the next world if there was enough for it, at most one at each end. */
    arrive(): FamilyId | null {
      return opened < WAY.length && fruits >= WAY[opened]!.after ? WAY[opened++]!.family : null;
    },
    /** Another world than the last, if there is one. */
    next(last: FamilyId, random: () => number): FamilyId {
      const others = WAY.slice(0, opened).map(({ family }, place) => ({ family, share: opened > 1 && place === opened - 1 ? NEWEST : 1 })).filter(({ family }) => family !== last);
      let at = random() * others.reduce((all, { share }) => all + share, 0);
      return others.find(({ share }) => (at -= share) < 0)?.family ?? others.at(-1)?.family ?? last;
    },
  };
}
export type Journey = ReturnType<typeof createJourney>;
/** Whoever has eaten so many has opened so many. */
export const openedBy = (fruits: number): number => WAY.filter(({ after }) => fruits >= after).length;
