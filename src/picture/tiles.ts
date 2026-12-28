import type { Triple } from "./vector";

/** So many places for points of light in a row of a tile. The same is in photon.vert.glsl. */
export const PER_TILE = 16;
/** No jelly is farther than this from the next point of its skin. */
const NEAR = 0.25;

/** Which parts of the maps of light have any jelly above them, as the lamp sees it. */
export class Tiles {
  /** Column and row of each that has. */
  readonly list = new Float32Array(2 * 4096);
  count = 0;
  /** What part of all it is. */
  get share(): number { return this.count / this.marks.length; }
  private marks = new Uint8Array(0);
  private across = 0;
  private along = 0;
  private left = 0;
  private top = 0;
  private wide = 1;
  private high = 1;

  /** Starts anew. `half` and `middle` say what the maps show, and `grid` how many places for points of light there are. */
  begin(half: readonly number[], middle: readonly number[], grid: readonly number[]): void {
    this.across = Math.ceil(grid[0]! / PER_TILE), this.along = Math.ceil(grid[1]! / PER_TILE);
    this.left = middle[0]! - half[0]!, this.top = middle[1]! - half[1]!;
    this.wide = grid[0]! / (2 * half[0]! * PER_TILE), this.high = grid[1]! / (2 * half[1]! * PER_TILE);
    if (this.marks.length !== this.across * this.along) this.marks = new Uint8Array(this.across * this.along);
    this.marks.fill(0);
  }

  /** Marks where the light meets jelly on its way down to the ground, by the points of its skin. It is the same reckoning as in lamp.vert.glsl. */
  add(position: Float32Array, count: number, [lampX, lampY, lampZ]: Readonly<Triple>, /** 1 for all that does not settle. */ wet: number, /** Only every fourth point and so on, where they are close together. */ every = 1): void {
    const { marks, across, along, left, top, wide, high } = this, asideX = lampX / lampY, asideZ = lampZ / lampY, farX = across - 1, farZ = along - 1;
    for (let i = 0, end = 3 * count; i < end; i += 3 * every) {
      let y = position[i + 1]!;
      if (wet < 1 && y < 1) {
        const t = Math.max(0, (y - 0.25) / 0.75);
        y *= 1 - 0.55 * (1 - t * t * (3 - 2 * t)) * (1 - wet);
      } else if (y > 1.2) y = 1.2 + 0.5 * (1 - Math.exp(1.2 - y));
      const x = position[i]! - asideX * y - left, z = position[i + 2]! - asideZ * y - top;
      const x0 = ((x - NEAR) * wide) | 0, x1 = ((x + NEAR) * wide) | 0, z0 = ((z - NEAR) * high) | 0, z1 = ((z + NEAR) * high) | 0;
      if (x + NEAR < 0 || z + NEAR < 0 || x0 > farX || z0 > farZ) continue;
      const a = across * (z0 < 0 ? 0 : z0), b = across * (z1 > farZ ? farZ : z1), c = x0 < 0 ? 0 : x0, d = x1 > farX ? farX : x1;
      marks[a + c] = marks[a + d] = marks[b + c] = marks[b + d] = 1;
    }
  }

  end(): void {
    const { marks, across, list } = this;
    this.count = 0;
    for (let i = 0; i < marks.length; i++) if (marks[i]) list[2 * this.count] = i % across, list[2 * this.count++ + 1] = Math.floor(i / across);
  }
}
