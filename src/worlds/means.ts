import type { FullPicture } from "../picture";
import { fetchLook, isFetched, lookOf } from "./looks";
import type { FamilyId, Look } from "./world";

/** Milliseconds until a look that did not arrive is asked for again. */
const AGAIN = 8000;

/** Gets worlds ready before anybody comes to them: their looks from the net, and their grounds from the compiler. */
export function createMeans(picture: FullPicture) {
  const askedAt = new Map<FamilyId, number>(), looks = new Map<FamilyId, Look>();
  function isReady(family: FamilyId): boolean {
    if (!isFetched(family)) return false;
    if (!looks.has(family)) looks.set(family, lookOf(family, 0));
    return picture.isPrepared(looks.get(family)!);
  }
  return {
    /** Whether one can go there without a late picture. */
    isReady,
    /** Asks the net for what is missing. It costs nothing that one would feel while one plays. */
    fetch(families: readonly (FamilyId | null | undefined)[], now: number): void {
      for (const family of families) {
        if (!family || isFetched(family) || now < (askedAt.get(family) ?? -Infinity) + AGAIN) continue;
        askedAt.set(family, now);
        void fetchLook(family).catch(() => {});
      }
    },
    /** Compiles a little, the first ones first. For times when nobody plays. */
    compile(families: readonly (FamilyId | null | undefined)[]): void {
      for (const family of families) if (family && isFetched(family) && !isReady(family)) return;
    },
  };
}
