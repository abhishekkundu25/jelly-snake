const BEST = "jelly-snake.best", EDGE = "jelly-snake.edge";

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

/** Whether this visitor has never yet driven into the edge. Without a memory nobody is spared, or it would never end there. */
export function isNewAtEdge(): boolean {
  try {
    return localStorage.getItem(EDGE) === null;
  } catch {
    return false;
  }
}

export function knowsEdge(): void {
  try {
    localStorage.setItem(EDGE, "1");
  } catch {
    // Then it was the last time until the page is opened again.
  }
}
