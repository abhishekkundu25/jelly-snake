import { COLOURS } from "../picture/colours";
import { MOODS, TO_LAMP, WALL, WINDOW } from "../picture/moods";
import type { FamilyId, Look } from "./world";

const LIGHT = { letters: "#4b1723", halo: "#fff" }, DARK = { letters: "#fff3dc", halo: "#14080c" };
const today: Look = {
  colours: COLOURS, moods: MOODS, ground: { material: "porcelain", grain: 0.3, gloss: 0.3 },
  fruits: COLOURS.slice(0, -1).map(({ name }) => ({ kind: name, seed: 1 })),
  pattern: { kind: "clear", size: 1, strength: 0 },
  jelly: { deep: 1, murk: 0, cloud: 0.4, glow: 0 }, lamp: { from: TO_LAMP, window: WINDOW, wall: WALL, round: 0 },
  ink: [{ ...LIGHT, bar: "#f8eedf" }, { ...LIGHT, bar: "#feb9bd" }, { ...LIGHT, bar: "#8ad7e8" }, { ...DARK, bar: "#111936" }, { ...DARK, bar: "#481323" }],
};
/** Until the real looks are there: the ground of another place of the orchard. */
const turned = (first: number): Look => ({ ...today, moods: [MOODS[first]!, ...MOODS.slice(1)], ink: [today.ink[first]!, ...today.ink.slice(1)] });
const LOOKS: Record<FamilyId, Look> = { orchard: today, midnight: turned(3), sweets: turned(1) };

export const lookOf = (family: FamilyId, _seed: number): Look => LOOKS[family];
