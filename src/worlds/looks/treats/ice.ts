import { mixed, vivid } from "../../../picture/fresh";
import { lolly } from "../../../picture/frozen";
import { CREAM, smooth, TURN } from "../../../picture/kinds";
import { Shape } from "../../../picture/shape";
import type { Served } from "./served";

/** A giant ice lolly of blueberry, cream and raspberry. Somebody has had a bite already. */
export const treat: Served = {
  like: [0.55, 0.21, 292],
  make({ own, random }) {
    const jelly = new Shape(), plant = new Shape(), wave = TURN * random(), strong = vivid(own, 0.5);
    lolly(jelly, plant, (along, across) => {
      const at = along + 0.05 * Math.sin(5 * across + wave), low = smooth(-0.34, -0.26, at), top = smooth(0.26, 0.34, at);
      return { dye: mixed(mixed(strong, CREAM, low), mixed(strong, [255, 92, 150], 0.62), top), milk: 0.55 + 0.3 * low * (1 - top), glow: 0.18, matt: 0.2, sugar: 0.22 };
    }, { wide: 0.80, high: 0.46, long: 1.20, bite: true });
    return { jelly, plant };
  },
};
