import type { Kept } from "../worlds/journey";

const BEST = "jelly-snake.best", FRUITS = "jelly-snake.fruits", OPENED = "jelly-snake.opened";

/** A whole number from 0 on, whatever is written there. */
function read(key: string): number {
  try {
    const value = Math.floor(Number(localStorage.getItem(key)));
    return value > 0 && value < Number.MAX_SAFE_INTEGER ? value : 0;
  } catch {
    return 0;
  }
}
/** Nothing that is kept ever goes down. Without a memory it counts until the page is closed. */
function raise(key: string, value: number): void {
  try {
    if (value > read(key)) localStorage.setItem(key, String(value));
  } catch {
    // Then it is only as long as the page.
  }
}

export const readBest = (): number => read(BEST);
export const writeBest = (best: number): void => raise(BEST, best);

export const readJourney = (): Kept => ({ fruits: read(FRUITS), opened: read(OPENED) });
export const writeOpened = (opened: number): void => raise(OPENED, opened);
/** Adds to what was eaten, also by another tab, and tells how many it are now. `known` is what counts without a memory. */
export function addFruits(more: number, known: number): number {
  const all = Math.max(known, read(FRUITS)) + more;
  raise(FRUITS, all);
  return all;
}
