import * as THREE from "three";
import type { SnakeBody, Truth } from "../contract";
import { VIEWER } from "./camera";

const RADIUS = 0.27;
/** How far they are sunk into the head, and how near they stand to each other, as parts of where the body has them. */
const SUNK = 0.50, BACK = 0.10, NEAR = 0.74;
/** Seconds between two blinks, at least and at most, and how long one takes. */
const BLINK = { least: 2.4, most: 6.5, long: 0.16 };
/** How far an eye turns away from whoever plays, so that both are always seen. */
const TURN = 0.62;

/** Seconds that it enjoys a bite, and is proud of a big one. */
const JOY = 0.55, PRIDE = 2.4;

/** What the two eyes do: they look where the snake wants to go, blink seldom, grow for a fruit, and get wide when it is tight. */
export class Face {
  readonly eyes = [new THREE.Vector4(), new THREE.Vector4()];
  readonly look = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)];
  readonly up = new THREE.Vector3(0, 1, 0);
  readonly ahead = new THREE.Vector3(1, 0, 0);
  /** How far shut, how large the pupil, how pressed. */
  readonly lid = new THREE.Vector3(0, 0.6, 0);
  private wait = 2;
  private blinking = 0;
  private wide = 0;
  private joy = 0;
  private pride = 0;
  private care = 0;
  private readonly wish = new THREE.Vector3();
  private readonly at = new THREE.Vector3();

  rejoice(big: boolean): void {
    this.joy = 1;
    if (big) this.pride = 1;
  }

  step(dt: number, { face }: SnakeBody, { fruit, press, phase }: Truth): void {
    const { up, ahead, wish, at } = this;
    up.fromArray(face.up).normalize();
    ahead.fromArray(face.ahead).normalize();
    const isOver = phase === "bitten" || phase === "over", soon = 1 - Math.exp(-dt * 14), scared = isOver ? 1 : Math.min(1, press.depth * 1.6);
    this.wide += (scared - this.wide) * (1 - Math.exp(-dt * (scared > this.wide ? 22 : 7)));
    this.joy = Math.max(0, this.joy - dt / JOY);
    this.pride = Math.max(0, this.pride - dt / PRIDE);
    this.care += ((isOver ? 0 : face.tight) - this.care) * soon;
    // Nobody blinks when it counts.
    this.wait -= dt * (this.care > 0.3 ? 0 : 1);
    if (this.wait < 0 && this.wide < 0.2 && face.mouth < 0.1) this.blinking = BLINK.long, this.wait = BLINK.least + (BLINK.most - BLINK.least) * Math.random();
    this.blinking = Math.max(0, this.blinking - dt);
    const shut = Math.sin((Math.PI * this.blinking) / BLINK.long);
    // They make room for the mouth.
    const calm = 1 - Math.max(this.wide, this.care, Math.max(0, face.mouth)), proud = Math.min(1, 4 * this.pride) * calm;
    const open = Math.max(0, face.mouth), near = NEAR + 0.30 * open;
    [face.left, face.right].forEach((place, i) => {
      const other = i ? face.left : face.right;
      for (let k = 0; k < 3; k++) at.setComponent(k, place[k]! * (0.5 + near / 2) + other[k]! * (0.5 - near / 2));
      at.addScaledVector(up, -SUNK * RADIUS).addScaledVector(ahead, -BACK - 0.10 * open);
      this.eyes[i]!.set(at.x, at.y, at.z, RADIUS * (1 + 0.22 * this.wide + 0.10 * this.care + 0.08 * open));
      wish.copy(VIEWER).addScaledVector(ahead, 0.35);
      if (fruit && !isOver && proud < 0.5) {
        const dx = fruit.x - at.x, dz = fruit.z - at.z, away = Math.hypot(dx, dz) || 1, strong = 0.65 / (1 + 0.05 * away);
        wish.x += (strong * dx) / away, wish.z += (strong * dz) / away;
      }
      wish.normalize();
      const middle = this.look[i]!.lerp(wish, soon).normalize(), off = middle.angleTo(VIEWER);
      if (off > TURN) middle.lerp(VIEWER, 1 - TURN / off).normalize();
    });
    this.lid.set(Math.max(shut, 0.24 * this.joy, 0.34 * proud, 0), 0.56 - 0.24 * this.wide - 0.09 * this.care + 0.10 * this.joy + 0.12 * open, this.wide);
  }
}
