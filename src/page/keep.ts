const BEST = "jelly-snake.best";

export function readBest(): number {
  try {
    return Math.max(0, Math.floor(Number(localStorage.getItem(BEST)) || 0));
  } catch {
    return 0;
  }
}

export function writeBest(best: number): void {
  try {
    if (best > readBest()) localStorage.setItem(BEST, String(best));
  } catch {
    // Without a memory the best counts until the page is closed.
  }
}
