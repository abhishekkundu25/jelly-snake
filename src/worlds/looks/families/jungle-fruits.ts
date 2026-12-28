// What one picks in the jungle, heavy and warm from the sun, and mostly opened with one cut.
import { hill, mixed, smooth, TURN, type Kinds } from "../../../picture/kinds";
import { Shape, type Point } from "../../../picture/shape";
import { FRUITS as LAGOON } from "./lagoon-fruits";
import { halved, leaning } from "./tea-fruits";

const TIP: Point = [126, 92, 48];

export const FRUITS: Kinds = {
  /** Half a papaya: long, soft and orange, with some of its seeds left in the hollow. */
  papaya: ({ own, random }) => {
    const LEAN = 0.26, tilt = leaning(LEAN, 0.02), long = (angle: number): number => ((z) => 1 / Math.sqrt((Math.cos(angle) / (0.80 - 0.16 * z)) ** 2 + (z / 1.24) ** 2))(-Math.sin(angle));
    const hollow = (out: number, angle: number): number => smooth(0.60, 0.36, out + 0.02 * Math.sin(5 * angle));
    const jelly = halved(new Shape(), {
      reach: long, rim: 0.945, rows: 34, lean: LEAN, high: (out, angle) => 0.04 * (1 - out * out) - 0.26 * hollow(out, angle),
      face: (out, angle) => ({ dye: mixed(mixed(own, [255, 236, 150], 0.45 * hill(out - 0.62, 0.09) + 0.22 * hollow(out, angle)), [255, 214, 110], smooth(0.80, 0.93, out)), milk: 0.26, matt: 0.12 }),
      skin: (down, angle) => ({ dye: mixed([255, 190, 60], [150, 196, 70], smooth(0.2, 0.9, 0.5 - 0.5 * Math.sin(angle) + 0.2 * down)), milk: 0.3 }),
    });
    for (const [x, z] of [[-0.02, -0.40], [0.13, -0.19], [-0.13, -0.16], [0.04, 0.03], [-0.14, 0.16], [0.13, 0.23], [0.0, 0.38]] as const) {
      const [px, py, pz] = tilt([x + 0.04 * (random() - 0.5), 0.04, z]);
      jelly.ball([px, py, pz], (a, b, c) => [0.082 * a, 0.075 * b, 0.096 * c], { rows: 12, round: 16, paint: () => ({ dye: [58, 48, 52], milk: 0.45 }) });
    }
    return { jelly, plant: new Shape() };
  },
  /** Two bananas from one hand, yellow all over and a little green where they hang together. */
  banana: ({ own }) => {
    const jelly = new Shape(), one = (path: readonly Point[], wide: number): void => {
      jelly.roll(path, (t) => wide * smooth(0, 0.10, t) ** 0.5 * smooth(1, 0.95, t) ** 0.5 * (0.34 + 0.66 * smooth(0.04, 0.28, t) * smooth(1.04, 0.70, t)), {
        rows: 60, round: 32, paint: (t, _, turn) => {
          const edge = 0.5 + 0.5 * Math.cos(5 * TURN * turn);
          return { dye: mixed(mixed(mixed(own, [255, 246, 150], 0.35 * edge), [176, 206, 74], 0.75 * smooth(0.20, 0.05, t)), TIP, 0.85 * smooth(0.955, 0.985, t)), milk: 0.42 };
        },
      });
    };
    one([[0.92, -0.10, -0.88], [0.72, -0.12, -0.30], [0.16, -0.20, 0.10], [-0.58, -0.34, 0.20], [-1.18, -0.42, -0.06]], 0.40);
    one([[0.96, -0.24, -0.84], [1.04, -0.32, -0.08], [0.66, -0.42, 0.58], [-0.06, -0.52, 0.88], [-0.76, -0.56, 0.80]], 0.40);
    return { jelly, plant: new Shape().stalk([[0.90, -0.12, -0.80], [0.96, -0.04, -0.98], [1.04, 0.04, -1.16]], [0.30, 0.34, 0.08], 0.13) };
  },
  mangocut: LAGOON.mangocut!, guava: LAGOON.guava!, pineapplering: LAGOON.pineapplering!, coconut: LAGOON.coconut!, melon: LAGOON.melon!, watermelon: LAGOON.watermelon!, muscat: LAGOON.muscat!,
};
