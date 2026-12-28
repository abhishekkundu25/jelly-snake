// Ripe fruit as a brush would draw it: a line of ink around each, thick here and thin there, and the leaves in one stroke.
import { build, smooth, type Kinds } from "../../../picture/kinds";
import { Shape, type Point } from "../../../picture/shape";
import { deeper, FRUITS as SERVED } from "./tea-fruits";

const INK: Point = [0.022, 0.022, 0.030];

/** Smooth and different everywhere, from 0 to 1. */
const press = (x: number, y: number, z: number): number => 0.5 + 0.5 * Math.sin(1.7 * x + 2.3 * z + 1.1) * Math.sin(2.1 * z - 1.3 * x + 0.9 * y + 0.4);

/**
 * The same skin again, a little larger, and lower where it looks up: all that one sees of it from above is a rim around what is
 * before it, as wide as the brush was pressed there.
 */
function outlined(jelly: Shape, plant: Shape, most: number): void {
  const { position, index } = jelly, normal = jelly.normals(Float32Array.from(position)), first = plant.position.length / 3;
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = [position[i]!, position[i + 1]!, position[i + 2]!], wide = most * (0.30 + 0.70 * press(x, y, z) ** 1.3 + 0.35 * smooth(-0.2, 0.9, 0.6 * x + 0.6 * z));
    plant.position.push(...[x, y, z].map((v, k) => v + wide * normal[i + k]! - (k === 1 ? 0.45 * Math.max(0, normal[i + 1]!) : 0)));
    plant.normal.push(1, 0, 0), plant.green.push(...INK, 0), plant.place.push(0, 0, 0);
  }
  // Skins follow each other, and seeds and kernels are too small for a line.
  for (let at = 0; at < index.length;) {
    let end = at, last = -1, low = Infinity, high = -Infinity;
    for (; end < index.length && (end === at || Math.min(index[end]!, index[end + 1]!, index[end + 2]!) <= last); end += 3) for (let k = end; k < end + 3; k++) last = Math.max(last, index[k]!), low = Math.min(low, position[3 * index[k]!]!), high = Math.max(high, position[3 * index[k]!]!);
    if (high - low > 0.4) for (let k = at; k < end; k++) plant.index.push(first + index[k]!);
    at = end;
  }
}

/** A stroke of the brush over the ground, thin where it begins and ends. */
export function stroke(plant: Shape, from: Point, by: Point, over: Point, wide: number): void {
  plant.sheet(16, 2, (t, v) => {
    const u = 1 - t, at = [0, 1, 2].map((k) => u * u * from[k]! + 2 * t * u * by[k]! + t * t * over[k]!), ahead = [0, 2].map((k) => 2 * u * (by[k]! - from[k]!) + 2 * t * (over[k]! - by[k]!)), long = Math.hypot(ahead[0]!, ahead[1]!) || 1, half = wide * Math.sqrt(Math.sin(Math.PI * Math.min(0.98, 0.06 + 0.94 * t))) * (1 - 0.5 * t);
    return { at: [at[0]! - (ahead[1]! / long) * half * v, at[1]!, at[2]! + (ahead[0]! / long) * half * v], look: [1, 0, 0], colour: INK, vein: 0 };
  });
}

/** Whoever has this for its seed keeps its own dye, since it is dyed anew in each picture. */
export const RAINBOW = 1;

const drawn = (kind: string, wide = 0.055): Kinds[string] => (asked) => {
  const { jelly, plant } = build({ ...asked, kind }, asked.own, SERVED);
  // Thinned with water: fruit is thicker than the snake, and the same pigment would be dull in it.
  if (asked.seed !== RAINBOW) jelly.paint.forEach((paint, i) => (jelly.paint[i] = { ...paint, dye: deeper(paint.dye ?? asked.own, -0.38) }));
  outlined(jelly, plant, wide);
  return { jelly, plant };
};
/** One with a line of ink down its crease as well. */
const creased = (kind: string): Kinds[string] => (asked) => {
  const built = drawn(kind)!(asked);
  return stroke(built.plant, [0.02, 0.72, -0.42], [-0.16, 0.98, 0.10], [0.02, 0.36, 0.80], 0.045), built;
};
export const FRUITS: Kinds = {
  peach: creased("peach"),
  ...Object.fromEntries(["cherry", "persimmon", "pear", "apple", "grape", "lemon", "muscat", "blueberries", "orange"].map((kind) => [kind, drawn(kind)])),
  ...Object.fromEntries(["strawberry", "fig", "yuzu", "pomegranate", "plumhalf", "mikan", "raspberry"].map((kind) => [kind, drawn(kind, 0.045)])),
};
