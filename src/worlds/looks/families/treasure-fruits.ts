// Ripe fruit as clear as gems, as a confectioner would lay it out for a queen: its leaves edged with gold.
import { build, CREAM, hill, LEAF, mixed, smooth, STALK, TURN, type Kinds } from "../../../picture/kinds";
import { Shape, type Point } from "../../../picture/shape";
import { deeper, FRUITS as SERVED, halved } from "./tea-fruits";

const GOLD: Point = [1.55, 0.95, 0.24], GLEAM: Point = [255, 238, 205];

const OWN: Kinds = {
  /** A strand of them, each with the light of the candle in it. */
  currants: ({ own, leaf = LEAF, stalk = STALK }) => {
    const jelly = new Shape(), plant = new Shape(), pale = mixed(own, [255, 236, 214], 0.30), way: Point[] = [[0.42, 0.52, -1.30], [0.24, 0.46, -0.60], [-0.02, 0.36, 0.10], [-0.20, -0.06, 0.86]];
    const spots: readonly (readonly [number, number, number, number])[] = [[-0.52, -0.46, -0.42, 0.44], [0.70, -0.42, -0.30, 0.43], [0.10, -0.30, -0.76, 0.40], [-0.72, -0.50, 0.24, 0.42], [0.46, -0.46, 0.38, 0.44], [-0.14, 0.02, -0.12, 0.45], [-0.30, -0.44, 0.78, 0.40], [0.18, -0.52, 1.02, 0.35], [-0.12, -0.60, 1.42, 0.28]];
    for (const [x, y, z, size] of spots) {
      jelly.ball([x, y, z], (a, b, c) => [size * a, size * b, size * c], { rows: 20, round: 28, paint: (a, b, c) => ({ dye: mixed(own, pale, smooth(0.1, 1, 0.5 * b + 0.6 * c + 0.3 * a)) }) });
      // What is left of its flower.
      jelly.ball([x - 0.12 * size, y + 0.62 * size, z + 0.76 * size], (a, b, c) => [0.055 * a, 0.045 * b, 0.055 * c], { rows: 6, round: 9, paint: () => ({ dye: [150, 96, 60], milk: 0.8 }) });
      const near = way[z < -0.5 ? 0 : z < 0.3 ? 1 : 2]!, next = way[z < -0.5 ? 1 : z < 0.3 ? 2 : 3]!, from = mixed(near, next, 0.5);
      plant.stalk([from, mixed(from, [x, y + 0.9 * size, z], 0.55), [x, y + 0.9 * size, z]], stalk, 0.026);
    }
    return { jelly, plant: plant.stalk(way, stalk, 0.042).leaf([0.34, 0.50, -1.02], -2.75, 1.0, leaf, 0.46).leaf([0.36, 0.50, -1.10], -0.35, 0.78, leaf, 0.46) };
  },
  /** A round slice of orange, candied until it is clear, with sugar at its rim. */
  wheel: ({ own, other, random }) => {
    const PARTS = 9 + Math.floor(3 * random()), flesh = other?.dye ?? own, wall = (angle: number): number => Math.abs((((angle / TURN) * PARTS) % 1 + 1) % 1 - 0.5) * 2;
    return {
      jelly: halved(new Shape(), {
        round: PARTS * 14, rows: 30, rim: 0.94, deep: 0.36, lean: 0.24, reach: () => 1.16,
        high: (out, angle) => 0.10 * Math.sqrt(1 - wall(angle) ** 6) * smooth(0.10, 0.32, out) * smooth(0.86, 0.72, out),
        face: (out, angle) => (out > 0.85 ? { dye: own, sugar: 0.75 } : out < 0.09 || wall(angle) > 0.88 ? { dye: mixed(CREAM, own, 0.25), milk: 0.45 } : { dye: mixed(flesh, [255, 250, 214], 0.18 + 0.22 * wall(angle * 5) + 0.3 * hill(out - 0.1, 0.2)), milk: 0.06 }),
        skin: () => ({ dye: own, sugar: 0.75 }),
      }),
      plant: new Shape(),
    };
  },
};

/** Deep towards the lamp and light where the light comes out again, as a gem is that somebody holds before a candle. */
function clear(jelly: Shape, own: Point): void {
  const normal = jelly.normals(Float32Array.from(jelly.position));
  jelly.paint.forEach((paint, i) => {
    if ((paint.milk ?? 0) > 0.3 || paint.sugar) return;
    const { dye = own } = paint, lit = -0.60 * normal[3 * i]! + 0.45 * normal[3 * i + 1]! - 0.66 * normal[3 * i + 2]!;
    jelly.paint[i] = { ...paint, dye: mixed(deeper(dye, 1.3 * smooth(-0.35, 0.80, lit)), GLEAM, 0.42 * smooth(0.15, 0.95, -lit)) };
  });
}
/** Whoever has this for its seed keeps its own dye, since it is dyed anew in each picture. */
export const RAINBOW = 1;

const gilded = (kind: string): Kinds[string] => (asked) => {
  const { jelly, plant } = build({ ...asked, kind }, asked.own, { ...SERVED, ...OWN });
  if (asked.seed !== RAINBOW) clear(jelly, asked.own);
  // Only leaves know how far across a point is.
  for (let i = 0; i < plant.place.length; i += 3) if (plant.place[i + 2] && (Math.abs(plant.place[i + 1]!) > 0.75 || plant.place[i]! > 0.92)) for (let k = 0; k < 3; k++) plant.green[(4 * i) / 3 + k] = GOLD[k]!;
  return { jelly, plant };
};
export const FRUITS: Kinds = Object.fromEntries(["cherry", "peach", "pear", "muscat", "plum", "honey", "strawberry", "persimmon", "mango", "apple", "blueberries", "currants", "wheel", "pomegranate", "fig", "plumhalf", "raspberry"].map((kind) => [kind, gilded(kind)]));
