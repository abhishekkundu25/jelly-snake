// What grows among the stars: the ripest fruits there are, with a little of the sky in them.
import { angleFromTop, CREAM, hill, LEAF, mixed, smooth, STALK, TURN, type Kinds } from "../../../picture/kinds";
import { Shape, type Point } from "../../../picture/shape";
import { FRUITS as JUNGLE } from "./jungle-fruits";
import { FRUITS as TEA, deeper, halved, leaning } from "./tea-fruits";

export const FRUITS: Kinds = {
  /** A plum as clear as glass, in which two juices turn slowly into each other. */
  nebulaplum: ({ own, other, leaf = LEAF, stalk = STALK, random }) => {
    const second: Point = other?.dye ?? [255, 120, 190], start = TURN * random();
    return {
      jelly: new Shape().ball([0, -0.05, 0], (x, y, z) => {
        const crease = 0.11 * hill(z, 0.13) * smooth(-0.2, 0.6, y + 0.6 * x), out = 1 - crease - 0.16 * hill(angleFromTop(y), 0.30);
        return [1.06 * x * out, 0.95 * y * out, 0.98 * z * out];
      }, {
        rows: 60, round: 96, paint: (x, y, z) => {
          const out = Math.hypot(x, z), arm = 0.5 + 0.5 * Math.cos(2 * Math.atan2(z, x) + 4.2 * out + start + 0.7 * Math.sin(5 * x + 3 * z)), cloud = smooth(0.20, 1.0, arm * (0.75 + 0.35 * Math.sin(6 * z - 4 * x + start)));
          return { dye: mixed(mixed(own, second, 0.85 * cloud), [255, 236, 214], 0.45 * cloud ** 3 * smooth(0.9, 0.2, out)), glow: 0.35 + 0.45 * cloud, milk: 0.05 + 0.03 * y };
        },
      }),
      plant: new Shape().stalk([[0, 0.70, 0], [0.03, 0.95, -0.02], [0.12, 1.16, -0.08]], stalk, 0.06).leaf([0.04, 0.90, 0], 2.7, 1.05, leaf, 0.36),
    };
  },
  /** Half a melon, ripe and orange, with drops of its own juice that go around it in a ring. */
  ringmelon: ({ own, other }) => {
    const rind: Point = [176, 206, 128], syrup = deeper(other?.dye ?? own, 1.1), LEAN = 0.42, tilt = leaning(LEAN, -0.06), jelly = halved(new Shape(), {
      reach: () => 1.04, rim: 0.94, rows: 34, lean: LEAN,
      high: (out, angle) => 0.03 - 0.22 * smooth(0.50, 0.16, out + 0.012 * Math.sin(3 * angle)),
      face: (out, angle) => ({ dye: mixed(mixed(own, [255, 238, 176], 0.40 * smooth(0.50, 0.30, out) + 0.18 * (0.5 + 0.5 * Math.sin(22 * angle)) * smooth(0.3, 0.6, out)), [206, 232, 130], smooth(0.80, 0.93, out)), milk: 0.22, matt: 0.1 }),
      skin: (down, angle) => ({ dye: mixed(rind, CREAM, 0.6 * smooth(0.4, 1, Math.sin(26 * angle + 3 * Math.sin(9 * down)) * Math.sin(17 * down + 2 * Math.sin(7 * angle)))), milk: 0.55 }),
    });
    const around = (angle: number, out: number, up: number): Point => tilt([out * Math.cos(angle), up, out * Math.sin(angle)]);
    for (let i = 0; i < 7; i++) {
      const angle = 0.4 + i * (1.02 - 0.035 * i), size = 0.135 - 0.011 * i, [x, y, z] = around(angle, 1.27 + 0.05 * Math.sin(2.4 * i), 0.02 * Math.sin(3 * i));
      // Each is drawn out a little along its way.
      jelly.ball([x, y, z], (a, b, c) => [size * (a * Math.cos(angle) - 1.12 * c * Math.sin(angle)), size * b, size * (a * Math.sin(angle) + 1.12 * c * Math.cos(angle))], { rows: 16, round: 22, paint: () => ({ dye: syrup, glow: 0.3 }) });
    }
    return { jelly, plant: new Shape() };
  },
  peach: TEA.peach!, muscat: TEA.muscat!, plumhalf: TEA.plumhalf!, mangocut: JUNGLE.mangocut!, papaya: JUNGLE.papaya!, guava: JUNGLE.guava!, pineapplering: JUNGLE.pineapplering!,
};
