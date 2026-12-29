import type { Fruit, Lump } from "../contract.ts";

/** From this place on one sees a lump where the rules have it. Before that it stays in the throat for a moment, a big one for longer, and then catches up. */
const FREE = 2.6, FREE_BIG = 5.5;
/** So much slower than the rules it sets off. */
const STARTS = 0.35, STARTS_BIG = 0.08;

export function seenAt({ at, big }: Pick<Lump, "at" | "big">): number {
  const free = big ? FREE_BIG : FREE, starts = big ? STARTS_BIG : STARTS;
  return at >= free ? at : at * (starts + (1 - starts) * (at / free));
}

/** How much of it is there: it wells up in the throat, and melts over the last widths of a snake of this length. */
export function swelling({ at, big }: Lump, length: number): number {
  const up = Math.min(1, 0.55 + 0.6 * at), left = Math.max(0, Math.min(1, (length - at) / (big ? 2.4 : 1.6)));
  return up * (0.35 + 0.65 * left * (2 - left));
}

/** A big fruit is held in the mouth for so many seconds before it gushes. */
export const HOLD = 0.08;

/** Whether it is a treat that was got while it was still fresh: that is the greatest bite there is. */
export const isFeast = ({ treat }: Fruit): boolean => !!treat && treat.worth === 5;
