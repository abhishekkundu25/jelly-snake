/** Chance that comes out the same for the same seed. */
export function dice(seed: number) {
  let state = (seed ^ 0x9e3779b9) >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const dice = {
    next,
    between: (least: number, most: number): number => least + (most - least) * next(),
    /** Around 0, at most so much to either side. */
    sway: (most: number): number => (next() + next() - 1) * most,
    /** So many of a list in some order, not the same twice, and neighbours apart from each other if that can be. */
    row: <T>(list: readonly T[], count: number, first: T, isFar: (a: T, b: T) => boolean): T[] => {
      const left = dice.mixed(list.filter((one) => one !== first)), row: T[] = [];
      while (row.length < count) row.push(...left.splice(Math.max(0, left.findIndex((one) => isFar(one, row.at(-1) ?? first))), 1));
      return row;
    },
    whole: (): number => Math.floor(next() * 2 ** 31),
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!,
    mixed: <T>(list: readonly T[]): T[] => {
      const all = [...list];
      for (let i = all.length - 1; i > 0; i--) ((k) => ([all[i], all[k]] = [all[k]!, all[i]!]))(Math.floor(next() * (i + 1)));
      return all;
    },
  };
  return dice;
}
export type Dice = ReturnType<typeof dice>;
