import * as THREE from "three";
import type { Dish } from "../contract";

/** The rim, from the floor up and over: how far outside of the dish, and how high. */
const RIM: readonly (readonly [number, number])[] = [
  [-0.10, 0], [0.02, 0.006], [0.10, 0.03], [0.17, 0.08], [0.23, 0.15], [0.29, 0.24], [0.35, 0.32], [0.42, 0.375], [0.50, 0.395], [0.58, 0.38], [0.65, 0.33], [0.70, 0.25], [0.73, 0.12], [0.74, -0.10], [0.74, -0.30],
];
/** How high it is, and how far it reaches beyond the dish. */
export const RIM_HEIGHT = 0.395, RIM_WIDTH = 0.74;
const TABLE = -0.30, FAR = 60, TURNS = 24;

/** The dish with its rim, and the table around it, as one skin. */
export function dishGeometry({ halfWidth, halfDepth, corner }: Dish): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], index: number[] = [];
  const around: [x: number, z: number, nx: number, nz: number][] = [];
  for (let quarter = 0; quarter < 4; quarter++) {
    const right = quarter === 0 || quarter === 3 ? 1 : -1, near = quarter < 2 ? 1 : -1;
    for (let i = 0; i <= TURNS; i++) {
      const angle = ((quarter + i / TURNS) * Math.PI) / 2, x = Math.cos(angle), z = Math.sin(angle);
      around.push([right * (halfWidth - corner) + corner * x, near * (halfDepth - corner) + corner * z, x, z]);
    }
  }
  const ways = around.length;
  const smooth = RIM.map((_, i) => {
    const [ax, ay] = RIM[Math.max(i - 1, 0)]!, [bx, by] = RIM[Math.min(i + 1, RIM.length - 1)]!, long = Math.hypot(bx - ax, by - ay);
    return [-(by - ay) / long, (bx - ax) / long] as const;
  });
  position.push(0, 0, 0), normal.push(0, 1, 0);
  RIM.forEach(([out, up], ring) => {
    const [across, high] = ring === 0 ? [0, 1] : smooth[ring]!;
    for (const [x, z, nx, nz] of around) position.push(x + nx * out, up, z + nz * out), normal.push(nx * across, high, nz * across);
  });
  const at = (ring: number, way: number): number => 1 + ring * ways + (way % ways);
  for (let way = 0; way < ways; way++) {
    index.push(0, at(0, way + 1), at(0, way));
    for (let ring = 0; ring + 1 < RIM.length; ring++) index.push(at(ring, way), at(ring, way + 1), at(ring + 1, way), at(ring + 1, way), at(ring, way + 1), at(ring + 1, way + 1));
  }
  const table = position.length / 3;
  for (const [x, z] of [[-FAR, -FAR], [FAR, -FAR], [-FAR, FAR], [FAR, FAR]] as const) position.push(x, TABLE, z), normal.push(0, 1, 0);
  index.push(table, table + 2, table + 1, table + 1, table + 2, table + 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}
