import type { Dish, Free } from "../contract";
import { normalize, type Triple } from "./vector";

/** How high the eye is above the ground, and how far it is in front of what it looks at for each width of that. */
const HIGH = 60;
export const FRONT = 0.36;
/**
 * The height at which the edge of the picture is just the edge of the field: that of the middle of the snake, where it
 * presses against the wall. The hand points at places of this height too.
 */
export const PANE = 0.47;
/** The pane of glass is so much farther out than the wall, since the round side of the snake is seen a little from the side. */
const SPARE = 0.05;

/** From where one looks at everything, for whoever wants to look back. */
export const VIEWER: Readonly<Triple> = normalize([0, 1, FRONT]);

/**
 * An eye above and a little in front, whose picture is shifted and not tilted. So a rectangle on the ground is one on the
 * screen, and jelly is still seen slightly from the front.
 */
export class Eye {
  readonly place: Triple = [0, 0, 0];
  readonly viewProjection: number[] = Array(16).fill(0);
  /** Half of what one sees of the ground, and where its middle is. */
  readonly half: [number, number] = [1, 1];
  readonly middle: [number, number] = [0, 0];

  /** All of the field is in the picture, as large as it can be there. `width` and `height` are those of the page, and `free` the part of it for the field. */
  fit({ halfWidth, halfDepth }: Dish, width: number, height: number, free: Free): void {
    /** Widths for each point of the page. */
    const point = Math.max((2 * (halfWidth + SPARE)) / free.width, (2 * (halfDepth + SPARE)) / free.height);
    this.half[0] = (width * point) / 2, this.half[1] = (height * point) / 2;
    this.middle[0] = (width / 2 - free.left - free.width / 2) * point, this.middle[1] = (height / 2 - free.top - free.height / 2) * point;
    this.look(0, 0);
  }

  /** Looks at the field, with the picture shaken by so many widths. */
  look(aside: number, along: number): void {
    const { half, middle, place, viewProjection: m } = this, near = 20, far = 80, size = near / (HIGH - PANE);
    place[0] = middle[0], place[1] = HIGH, place[2] = middle[1] + FRONT * HIGH;
    const back = place[2] - middle[1], left = (aside - half[0]) * size, right = (aside + half[0]) * size, top = (back + along + half[1]) * size, bottom = (back + along - half[1]) * size;
    const wide = (2 * near) / (right - left), high = (2 * near) / (top - bottom), a = (right + left) / (right - left), b = (top + bottom) / (top - bottom), c = -(far + near) / (far - near), d = (-2 * far * near) / (far - near);
    // x goes right, and z comes down the screen.
    m[0] = wide;
    m[4] = a, m[5] = b, m[6] = c, m[7] = -1;
    m[9] = -high;
    m[12] = -wide * place[0] - a * HIGH, m[13] = high * place[2] - b * HIGH, m[14] = d - c * HIGH, m[15] = HIGH;
  }

  /** Where the hand is in the field, from a place in the picture that goes from -1 to 1, to the right and up. */
  toTable(x: number, y: number): { x: number; z: number } {
    return { x: this.middle[0] + x * this.half[0], z: this.middle[1] - y * this.half[1] };
  }
}
