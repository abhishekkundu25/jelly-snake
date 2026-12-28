import { createRandom } from "../rules/random";
import type { FamilyId, Melody } from "./world";

const minor = [0, 3, 5, 7, 10, 12, 15, 17, 19];

const families = {
  orchard: {
    voice: "drop", scale: [0, 2, 4, 7, 9, 12, 14, 16, 19], keys: [60, 62, 64, 65],
    moods: [0, -3, -7, -5, 2], steps: [0, 2, 3, 4, 5],
  },
  midnight: {
    voice: "bell", scale: minor, keys: [48, 50, 52, 55],
    moods: [0, 5, 3, -2, 7], steps: [0, 1, 3, 4, 5],
  },
  sweets: {
    voice: "pluck", scale: [0, 2, 5, 7, 9, 12, 14, 17, 19], keys: [62, 63, 65, 67],
    moods: [0, -5, 2, -3, -7], steps: [0, 1, 2, 3, 4, 5],
  },
} as const;

export function melodyOf(family: FamilyId, seed: number): Melody {
  const { voice, scale, keys, moods, steps } = families[family];
  const random = createRandom(seed);
  const pick = (notes: readonly number[]) => notes[Math.floor(random() * notes.length)];
  const key = pick(keys);
  const roots = moods.map(offset => 440 * 2 ** ((key + offset - 69) / 12));

  // Repeat the first two notes, then change the ending on the way to each feast.
  const tune: number[] = [];
  for (let i = 0; i < 2; i++) {
    const a = pick(steps), b = pick(steps.filter(d => d !== a));
    tune.push(a, b, pick(steps), pick([3, 5]), a, b, pick(steps), pick([1, 3]), 0);
  }
  return { voice, scale, roots, tune };
}

export function scaleAt(melody: Melody, place: number) {
  return melody.voice === "drop" && place === 1 ? minor : melody.scale;
}
