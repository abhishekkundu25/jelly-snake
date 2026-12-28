import type { Mood } from "../../picture/moods";
import type { Look } from "../world";
import { juice, type Rgb } from "./colour";
import { inksOf } from "./seen";

const SILVER: Rgb = [0.10, 0.20, 0.20], TWIG: Rgb = [0.07, 0.07, 0.10];

export function midnight(_seed: number): Look {
  const moon: Rgb = [2.3, 2.7, 3.4], night = (floor: Rgb, room: Rgb, lamp = moon): Mood => ({ lamp, room, floor, caught: [0.30, 0.31, 0.34] });
  const moods = [
    night([0.0045, 0.0100, 0.0290], [0.50, 0.66, 1.0]),
    night([0.0040, 0.0190, 0.0200], [0.45, 0.80, 0.85]),
    night([0.0140, 0.0060, 0.0330], [0.70, 0.55, 1.0]),
    night([0.0250, 0.0050, 0.0110], [0.95, 0.55, 0.62], [3.2, 2.5, 2.5]),
    night([0.0050, 0.0050, 0.0060], [0.85, 0.80, 0.70], [3.6, 3.1, 2.2]),
  ];
  const plant = { leaf: SILVER, stalk: TWIG };
  return {
    colours: [
      juice("rose", 0.60, 0.21, 355), juice("ember", 0.76, 0.14, 62), juice("moonlight", 0.93, 0.07, 100),
      juice("aurora", 0.76, 0.14, 178), juice("sapphire", 0.52, 0.20, 264), juice("violet", 0.56, 0.22, 300), juice("moon", 0.86, 0.06, 235),
    ],
    moods, ink: inksOf(moods),
    ground: { material: "slate", grain: 0.8, gloss: 0.22 },
    jelly: { deep: 2.0, murk: 0.5, cloud: 0.34, glow: 0.09 },
    lamp: { from: [0.62, 0.62, -0.60], window: [20, 24, 30], wall: [0.03, 0.04, 0.07], round: 1 },
    pattern: { kind: "stars", size: 0.24, strength: 1.5, ink: [0.85, 0.95, 1.1] },
    fruits: [
      { kind: "thorn", seed: 1, glow: 0.9, ...plant }, { kind: "lantern", seed: 2, glow: 0.9, leaf: [0.34, 0.16, 0.05], stalk: TWIG }, { kind: "star", seed: 3, glow: 0.8, ...plant },
      { kind: "raspberry", seed: 4, glow: 0.8, ...plant }, { kind: "moonplum", seed: 5, glow: 1, ...plant }, { kind: "grape", seed: 6, glow: 0.8, ...plant }, { kind: "crescent", seed: 7, glow: 0.9, ...plant },
    ],
  };
}
