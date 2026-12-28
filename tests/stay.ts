import type { Rules } from "../src/contract.ts";

const PICTURE = 1 / 60;

/** The longest time that somebody touched themselves or an edge without getting anywhere. */
export function createStay() {
  let x = 0, z = 0, since = 0, touched = 0, longest = 0;
  return {
    see({ truth: { head, press, phase } }: Rules, time: number) {
      if (phase !== "running" || Math.hypot(head.x - x, head.z - z) > 2) (x = head.x), (z = head.z), (since = time), (touched = 0);
      if (press.depth > 0) touched += PICTURE;
      if (touched > 0.5 * (time - since)) longest = Math.max(longest, time - since);
    },
    get longest() { return longest; },
  };
}
