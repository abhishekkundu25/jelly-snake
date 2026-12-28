import type { Dish } from "../contract.ts";
import { fromEdge } from "./dish.ts";

const CELL = 0.5;
const STRAIGHT = 5, SLANT = 7;

/** The field in squares, about half a width each: how far it is from the head to each of them, round the snake. */
export interface Room {
  readonly columns: number;
  readonly rows: number;
  /** Widths to swim, Infinity where the snake cannot get. */
  readonly far: Float32Array;
  x(cell: number): number;
  z(cell: number): number;
  at(x: number, z: number): number;
}

/**
 * @param body x and z in turn of what is in the way, about half a width apart.
 * @param clear What has to be free around the middle of the head.
 */
export function measureRoom(dish: Dish, body: ArrayLike<number>, clear: number, fromX: number, fromZ: number): Room {
  const columns = Math.round((dish.halfWidth * 2) / CELL), rows = Math.round((dish.halfDepth * 2) / CELL);
  const wide = (dish.halfWidth * 2) / columns, deep = (dish.halfDepth * 2) / rows;
  const far = new Float32Array(columns * rows).fill(Infinity), isTaken = new Uint8Array(columns * rows);
  const x = (cell: number) => ((cell % columns) + 0.5) * wide - dish.halfWidth;
  const z = (cell: number) => (Math.floor(cell / columns) + 0.5) * deep - dish.halfDepth;
  const at = (px: number, pz: number) =>
    Math.min(columns - 1, Math.max(0, Math.floor((px + dish.halfWidth) / wide))) + columns * Math.min(rows - 1, Math.max(0, Math.floor((pz + dish.halfDepth) / deep)));
  for (let cell = 0; cell < isTaken.length; cell++) if (fromEdge(dish, x(cell), z(cell)) < 0.5) isTaken[cell] = 1;
  const reach = Math.ceil(clear / Math.min(wide, deep));
  for (let i = 0; i < body.length; i += 2) {
    const middle = at(body[i]!, body[i + 1]!), column = middle % columns, row = Math.floor(middle / columns);
    for (let r = Math.max(0, row - reach); r <= Math.min(rows - 1, row + reach); r++)
      for (let c = Math.max(0, column - reach); c <= Math.min(columns - 1, column + reach); c++) {
        const cell = c + r * columns;
        if (Math.hypot(x(cell) - body[i]!, z(cell) - body[i + 1]!) < clear) isTaken[cell] = 1;
      }
  }
  // Steps cost 5 or 7, so a shelf for each cost is quicker than a heap.
  const shelves: number[][] = [[at(fromX, fromZ)]];
  far[shelves[0]![0]!] = 0;
  for (let cost = 0; cost < shelves.length; cost++)
    for (const cell of shelves[cost] ?? []) {
      if (far[cell]! < cost) continue;
      const column = cell % columns, row = Math.floor(cell / columns);
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const c = column + dc, r = row + dr;
          if ((!dr && !dc) || c < 0 || r < 0 || c >= columns || r >= rows) continue;
          const next = c + r * columns, whole = cost + (dr && dc ? SLANT : STRAIGHT);
          if (isTaken[next] || far[next]! <= whole) continue;
          far[next] = whole;
          (shelves[whole] ??= []).push(next);
        }
    }
  for (let cell = 0; cell < far.length; cell++) far[cell]! *= CELL / STRAIGHT;
  return { columns, rows, far, x, z, at };
}
