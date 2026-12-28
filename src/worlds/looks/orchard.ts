import { COLOURS } from "../../picture/colours";
import { MOODS, TO_LAMP, WALL, WINDOW } from "../../picture/moods";
import type { Look } from "../world";
import { inksOf } from "./seen";

export function orchard(_seed: number): Look {
  return {
    colours: COLOURS, moods: MOODS, ink: inksOf(MOODS),
    ground: { material: "porcelain", grain: 0, gloss: 0 },
    jelly: { deep: 1.8, murk: 0.8, cloud: 0.42, glow: 0 },
    lamp: { from: TO_LAMP, window: WINDOW, wall: WALL, round: 0 },
    pattern: { kind: "clear", size: 1, strength: 0 },
    fruits: ["cherry", "orange", "lemon", "half", "blueberry", "grape", "apple"].map((kind) => ({ kind, seed: 1 })),
  };
}
