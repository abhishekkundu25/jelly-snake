import * as THREE from "three";
import type { Dish } from "../contract";
import { RIM_HEIGHT, RIM_WIDTH } from "./dish";

const FOV = 20;
/** How steeply one looks down, for a wide picture and for an upright one. */
const SLANT = { wide: 71, upright: 72 };
/** What stays free around the dish, as a part of half the picture. */
const FREE = { side: 0.992, top: 0.985, bottom: 0.985 };
/** The hand points at the middle of the snake, not at the floor below it. */
const HAND = 0.4;

/** An eye that stands still and has all of the dish in sight. */
export class Eye {
  readonly place = new THREE.Vector3();
  readonly viewProjection = new THREE.Matrix4();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 200);
  private readonly target = new THREE.Vector3();
  private readonly back = new THREE.Vector3();
  private readonly still = new THREE.Matrix4();
  private distance = 40;
  private readonly spot = new THREE.Vector3();

  fit({ halfWidth, halfDepth }: Dish, aspect: number): void {
    const slant = THREE.MathUtils.degToRad(aspect > 1 ? SLANT.wide : SLANT.upright);
    this.back.set(0, Math.sin(slant), Math.cos(slant));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.target.set(0, 0, 0);
    const x = halfWidth + RIM_WIDTH, z = halfDepth + RIM_WIDTH;
    for (let i = 0; i < 24; i++) {
      this.look(this.back.x, 0, 0);
      let side = 0, top = -9, bottom = 9;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, RIM_HEIGHT]) {
        const p = this.spot.set(sx * x, y, sz * z).applyMatrix4(this.viewProjection);
        side = Math.max(side, Math.abs(p.x)), top = Math.max(top, p.y), bottom = Math.min(bottom, p.y);
      }
      const middle = (FREE.top - FREE.bottom) / 2, high = (FREE.top + FREE.bottom) / 2;
      this.distance *= 1 + 0.8 * (Math.max(side / FREE.side, (top - bottom) / 2 / high) - 1);
      this.target.z -= (((top + bottom) / 2 - middle) * this.distance * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * 0.8) / Math.sin(slant);
    }
    this.look(0, 0, 0);
    this.still.copy(this.viewProjection).invert();
  }

  /** Looks at the dish, moved aside by so many widths and nearer by so large a part. */
  look(aside: number, up: number, nearer: number): void {
    const { camera } = this;
    camera.position.copy(this.back).multiplyScalar(this.distance * (1 - nearer)).add(this.target);
    camera.position.x += aside;
    camera.position.y += up;
    camera.up.set(0, 0, -1);
    camera.lookAt(this.target.x + 0.4 * aside, this.target.y, this.target.z);
    camera.updateMatrixWorld();
    this.place.copy(camera.position);
    this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  }

  /** Where the hand is on the table, from a place in the picture that goes from -1 to 1. */
  toTable(x: number, y: number): { x: number; z: number } {
    const from = this.spot.set(x, y, -1).applyMatrix4(this.still), ax = from.x, ay = from.y, az = from.z;
    const to = from.set(x, y, 0.5).applyMatrix4(this.still), t = (HAND - ay) / (to.y - ay);
    return { x: ax + (to.x - ax) * t, z: az + (to.z - az) * t };
  }
}
