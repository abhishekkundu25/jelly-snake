import type { Mood } from "../../picture/moods";
import type { Look } from "../world";
import { juice, type Rgb } from "./colour";
import { inksOf } from "./seen";

export function sweets(_seed: number): Look {
  const day = (floor: Rgb, room: Rgb = [1.06, 0.98, 0.96], lamp: Rgb = [2.25, 2.05, 1.95], caught: Rgb = [0.46, 0.44, 0.44]): Mood => ({ lamp, room, floor, caught });
  const moods = [
    day([0.44, 0.275, 0.300]), day([0.235, 0.410, 0.345]), day([0.300, 0.270, 0.440]),
    day([0.024, 0.0085, 0.0040], [1.1, 0.9, 0.75], [3.1, 2.6, 2.1], [0.32, 0.29, 0.25]), day([0.030, 0.0030, 0.0140], [1.2, 0.9, 0.95], [3.2, 2.6, 2.2], [0.34, 0.29, 0.28]),
  ];
  const cream = juice("vanilla", 0.97, 0.03, 90);
  return {
    colours: [
      juice("strawberry", 0.63, 0.25, 12), juice("tangerine", 0.72, 0.19, 52), juice("custard", 0.90, 0.15, 96),
      juice("pistachio", 0.85, 0.17, 145), juice("bubblegum", 0.72, 0.14, 235), juice("violet", 0.62, 0.22, 305), juice("cream", 0.93, 0.06, 350),
    ],
    moods, ink: inksOf(moods),
    ground: { material: "pearl", grain: 0.07, gloss: 0 },
    jelly: { deep: 1.5, murk: 0.7, cloud: 1.0, glow: 0 },
    lamp: { from: [-0.62, 0.62, -0.60], window: [18, 17.5, 17.5], wall: [0.18, 0.15, 0.17], round: 0 },
    pattern: { kind: "bands", size: 0.95, strength: 1, turns: 1, ink: [1, 0.95, 0.90] },
    fruits: [
      { kind: "wrapped", seed: 1, other: cream, milk: 0.2 }, { kind: "slice", seed: 2, sugar: 0.8 }, { kind: "drop", seed: 3, sugar: 1 },
      { kind: "bean", seed: 4, milk: 0.88 }, { kind: "lolly", seed: 5, other: cream }, { kind: "heart", seed: 6, sugar: 0.8 }, { kind: "ring", seed: 7, sugar: 0.7 },
    ],
  };
}
