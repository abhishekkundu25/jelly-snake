import * as THREE from "three";
import type { Dish, Free } from "../contract";

/** How high the eye is above the ground, and how far in front of what it looks at for each width of that. */
const HIGH = 60, FRONT = 0.36;
/**
 * The height at which the edge of the picture is just the edge of the field: that of the middle of the snake, where it
 * presses against the wall. The hand points at places of this height too.
 */
const PANE = 0.47;
/** The pane of glass is so much farther out than the wall, since the round side of the snake is seen a little from the side. */
const SPARE = 0.05;

/** From where one looks at everything, for whoever wants to look back. */
export const VIEWER = new THREE.Vector3(0, 1, FRONT).normalize();

/**
 * An eye above and a little in front, whose picture is shifted and not tilted. So a rectangle on the ground is one on the
 * screen, and jelly is still seen slightly from the front.
 */
export class Eye {
  readonly place = new THREE.Vector3();
  readonly viewProjection = new THREE.Matrix4();
  /** Half of what one sees of the ground, and where its middle is. */
  readonly half = new THREE.Vector2(1, 1);
  readonly middle = new THREE.Vector2();
  private readonly projection = new THREE.Matrix4();
  private readonly view = new THREE.Matrix4();

  /** All of the field is in the picture, as large as it can be there. `width` and `height` are those of the page, and `free` the part of it for the field. */
  fit({ halfWidth, halfDepth }: Dish, width: number, height: number, free: Free): void {
    /** Widths for each point of the page. */
    const point = Math.max((2 * (halfWidth + SPARE)) / free.width, (2 * (halfDepth + SPARE)) / free.height);
    this.half.set((width * point) / 2, (height * point) / 2);
    this.middle.set((width / 2 - free.left - free.width / 2) * point, (height / 2 - free.top - free.height / 2) * point);
    this.look(0, 0);
  }

  /** Looks at the field, with the picture shaken by so many widths. */
  look(aside: number, along: number): void {
    const { half, middle, place } = this, near = 20, far = 80, size = near / (HIGH - PANE);
    place.set(middle.x, HIGH, middle.y + FRONT * HIGH);
    const back = place.z - middle.y;
    this.projection.makePerspective((aside - half.x) * size, (aside + half.x) * size, (back + along + half.y) * size, (back + along - half.y) * size, near, far);
    // x goes right, and z comes down the screen.
    this.view.set(1, 0, 0, -place.x, 0, 0, -1, place.z, 0, 1, 0, -place.y, 0, 0, 0, 1);
    this.viewProjection.multiplyMatrices(this.projection, this.view);
  }

  /** Where the hand is in the field, from a place in the picture that goes from -1 to 1, to the right and up. */
  toTable(x: number, y: number): { x: number; z: number } {
    return { x: this.middle.x + x * this.half.x, z: this.middle.y - y * this.half.y };
  }
}
