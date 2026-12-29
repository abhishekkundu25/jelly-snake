import type { Kept } from "../worlds/journey";

const BEST = "jelly-snake.best", EDGE = "jelly-snake.edge", TREAT = "jelly-snake.treat", FRUITS = "jelly-snake.fruits", OPENED = "jelly-snake.opened", WORLDS = "jelly-snake.worlds";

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

/** Before there were twelve worlds only their number was kept. */
const FIRST = ["orchard", "midnight", "sweets"];
function readWorlds(): string[] {
  try {
    return localStorage.getItem(WORLDS)?.split(",").filter((name) => /^[a-z]{1,20}$/.test(name)).slice(-40) ?? FIRST.slice(0, read(OPENED));
  } catch {
    return [];
  }
}
export const readJourney = (): Kept => ({ fruits: read(FRUITS), worlds: readWorlds() });
/** What another tab has opened in the meantime stays. */
export function writeWorlds(worlds: readonly string[]): void {
  try {
    localStorage.setItem(WORLDS, [...readWorlds().filter((name) => !worlds.includes(name)), ...worlds].join());
  } catch {
    // Then it is only as long as the page.
  }
}
/** Adds to what was eaten, also by another tab, and tells how many it are now. `known` is what counts without a memory. */
export function addFruits(more: number, known: number): number {
  const all = Math.max(known, read(FRUITS)) + more;
  raise(FRUITS, all);
  return all;
}

/** Something that is easier for whoever meets it for the first time. Without a memory it never is, or it would be easy each time. */
function meeting(key: string): { isNew(): boolean; knows(): void } {
  return {
    isNew() {
      try {
        return localStorage.getItem(key) === null;
      } catch {
        return false;
      }
    },
    knows() {
      try {
        localStorage.setItem(key, "1");
      } catch {
        // Then it was the last time until the page is opened again.
      }
    },
  };
}
/** The edge, which throws back once instead of biting, and what melts, which lies near by and takes its time once. */
export const edge = meeting(EDGE), treat = meeting(TREAT);
