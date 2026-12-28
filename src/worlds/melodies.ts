import { createRandom } from "../rules/random";
import type { Melody } from "./world";

const minor = [0, 3, 5, 7, 10, 12, 15, 17, 19];

const families = {
  orchard: {
    voice: "drop", instrument: "spring", scale: [0, 2, 4, 7, 9, 12, 14, 16, 19], keys: [60, 62, 64, 65],
    moods: [0, -3, -7, -5, 2], steps: [0, 2, 3, 4, 5], rhythm: [74],
  },
  midnight: {
    voice: "bell", instrument: "bowl", scale: minor, keys: [48, 50, 52, 55],
    moods: [0, 5, 3, -2, 7], steps: [0, 1, 3, 4, 5], rhythm: [91],
  },
  sweets: {
    voice: "pluck", instrument: "candy", scale: [0, 2, 5, 7, 9, 12, 14, 17, 19], keys: [62, 63, 65, 67],
    moods: [0, -5, 2, -3, -7], steps: [0, 1, 2, 3, 4, 5], rhythm: [53],
  },
  lagoon: {
    voice: "drop", instrument: "marimba", scale: [0, 2, 4, 7, 10, 12, 14, 16, 19], keys: [53, 55, 57, 60],
    moods: [0, 5, -2, 3, 7], steps: [3, 0, 4, 2, 5], rhythm: [62, 89, 62],
  },
  tea: {
    voice: "pluck", instrument: "zither", scale: [0, 1, 5, 7, 8, 12, 13, 17, 19], keys: [50, 52, 53, 57],
    moods: [0, -5, 5, 7, 12], steps: [5, 3, 2, 0, 4], rhythm: [118, 75, 103, 132],
  },
  jungle: {
    voice: "drop", instrument: "gourd", scale: [0, 3, 5, 7, 9, 12, 15, 17, 19], keys: [50, 53, 55, 57],
    moods: [0, 3, 7, -2, 5], steps: [0, 3, 1, 5, 2], rhythm: [48, 72, 48, 96],
  },
  ice: {
    voice: "bell", instrument: "crystal", scale: [0, 2, 4, 7, 11, 12, 14, 16, 19], keys: [60, 62, 63, 65],
    moods: [0, -5, 2, -7, 4], steps: [5, 2, 3, 1, 0], rhythm: [96, 64, 48],
  },
  lava: {
    voice: "drop", instrument: "drum", scale: [0, 2, 3, 7, 10, 12, 14, 15, 19], keys: [44, 45, 47, 48],
    moods: [0, 3, 5, 2, 7], steps: [0, 3, 5, 2, 4], rhythm: [106, 54, 106, 80],
  },
  ink: {
    voice: "pluck", instrument: "felt", scale: [0, 2, 3, 7, 9, 12, 14, 15, 19], keys: [55, 57, 58, 60],
    moods: [0, 3, -5, 5, 7], steps: [2, 3, 4, 5, 0], rhythm: [112, 88, 88, 112],
  },
  arcade: {
    voice: "drop", instrument: "synth", scale: [0, 3, 4, 7, 10, 12, 15, 16, 19], keys: [53, 55, 57, 58],
    moods: [0, 7, 5, 10, 9], steps: [3, 5, 0, 2, 4], rhythm: [42, 42, 63, 42],
  },
  treasure: {
    voice: "pluck", instrument: "harp", scale: [0, 2, 4, 7, 8, 12, 14, 16, 19], keys: [57, 58, 60, 62],
    moods: [0, 4, -5, 2, 7], steps: [0, 2, 5, 3, 1], rhythm: [56, 84, 70, 56],
  },
  galaxy: {
    voice: "bell", instrument: "halo", scale: [0, 2, 5, 7, 10, 12, 14, 17, 19], keys: [48, 50, 53, 55],
    moods: [0, 5, 10, 7, 12], steps: [3, 2, 0, 5, 4], rhythm: [126, 84, 105, 84, 126],
  },
} as const;

type Family = keyof typeof families;
declare module "./world" {
  interface Melody {
    readonly instrument: typeof families[Family]["instrument"];
    /** Seconds from a bite to its answer. */
    readonly delays: readonly number[];
  }
}

export function melodyOf(family: Family, seed: number): Melody {
  const { voice, instrument, scale, keys, moods, steps, rhythm } = families[family];
  const random = createRandom(seed);
  const pick = (notes: readonly number[]) => notes[Math.floor(random() * notes.length)];
  const key = pick(keys);
  const roots = moods.map(offset => 440 * 2 ** ((key + offset - 69) / 12));

  // Each phrase leads to a feast. Leave a repeated opening for the ear to catch.
  const tune: number[] = [];
  for (let i = 0; i < 2; i++) {
    const a = pick(steps), b = pick(steps.filter(d => d !== a));
    const c = pick(steps), d = pick([3, 5]), e = pick(steps), f = pick([1, 3]);
    switch (instrument) {
      case "marimba": tune.push(a, b, c, a, b, e, d, f, 0); break;
      case "zither": tune.push(5, b, a, d, e, c, 2, 0, 0); break;
      case "gourd": tune.push(a, a, b, c, d, d, e, f, 0); break;
      case "crystal": tune.push(5, d, a, b, 5, c, e, f, 0); break;
      case "drum": tune.push(0, a, 0, b, 0, c, e, d, 0); break;
      case "felt": tune.push(a, b, a, c, a, b, e, d, 0); break;
      case "synth": tune.push(a, b, 5, b, c, d, 5, e, 0); break;
      case "harp": tune.push(a, 3, 5, d, b, c, 5, e, 0); break;
      case "halo": tune.push(a, b, c, d, 5, c, b, a, 0); break;
      default: tune.push(a, b, c, d, a, b, e, f, 0);
    }
  }
  const tempo = rhythm.length === 1 ? 1 : .92 + random() * .16;
  const delays = tune.map((step, i) => {
    const leap = Math.abs(tune[(i + 1) % tune.length] - step);
    return rhythm[i % rhythm.length] * tempo * (leap === 0 ? 4 : leap <= 2 ? 3 : 2) / 1000;
  });
  return { voice, instrument, scale, roots, tune, delays };
}

export function scaleAt(melody: Melody, place: number) {
  return melody.instrument === "spring" && place === 1 ? minor : melody.scale;
}
