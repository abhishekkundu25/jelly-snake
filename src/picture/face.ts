import * as THREE from "three";
import type { SnakeBody, Truth } from "../contract";

const RADIUS = 0.27;
/** How far they are sunk into the head, and how near they stand to each other, as parts of where the body has them. */
const SUNK = 0.50, BACK = 0.10, NEAR = 0.56;
/** Seconds between two blinks, at least and at most, and how long one takes. */
const BLINK = { least: 2.4, most: 6.5, long: 0.16 };
/** How far an eye can turn away from straight on. */
const TURN = 0.75;

/** What the two eyes do: they look where the snake wants to go, blink seldom, and get wide when it is pressed. */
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
  private readonly wish = new THREE.Vector3();
  private readonly at = new THREE.Vector3();

  rejoice(): void {
    this.joy = 1;
  }

  step(dt: number, { face }: SnakeBody, { fruit, press, phase }: Truth): void {
    const { up, ahead, wish, at } = this;
    up.fromArray(face.up).normalize();
    ahead.fromArray(face.ahead).normalize();
    const isOver = phase === "bitten" || phase === "over", soon = 1 - Math.exp(-dt * 14), scared = isOver ? 1 : Math.min(1, press.depth * 1.6);
    this.wide += (scared - this.wide) * (1 - Math.exp(-dt * (scared > this.wide ? 22 : 7)));
    this.joy = Math.max(0, this.joy - dt / 0.55);
    this.wait -= dt;
    if (this.wait < 0 && this.wide < 0.2) this.blinking = BLINK.long, this.wait = BLINK.least + (BLINK.most - BLINK.least) * Math.random();
    this.blinking = Math.max(0, this.blinking - dt);
    const shut = Math.sin((Math.PI * this.blinking) / BLINK.long);
    [face.left, face.right].forEach((place, i) => {
      const other = i ? face.left : face.right;
      for (let k = 0; k < 3; k++) at.setComponent(k, place[k]! * (0.5 + NEAR / 2) + other[k]! * (0.5 - NEAR / 2));
      at.addScaledVector(up, -SUNK * RADIUS).addScaledVector(ahead, -BACK);
      this.eyes[i]!.set(at.x, at.y, at.z, RADIUS * (1 + 0.22 * this.wide));
      wish.copy(ahead).multiplyScalar(0.55).addScaledVector(up, 1.1);
      if (fruit && !isOver) {
        const dx = fruit.x - at.x, dz = fruit.z - at.z, away = Math.hypot(dx, dz) || 1, near = 0.75 / (1 + 0.05 * away);
        wish.x += (near * dx) / away, wish.z += (near * dz) / away;
      }
      // They are seen from above, so they look up a little at whoever plays.
      wish.z += 0.55;
      wish.normalize();
      const middle = this.look[i]!.lerp(wish, soon).normalize(), off = middle.angleTo(up);
      if (off > TURN + 0.6) middle.lerp(up, 1 - (TURN + 0.6) / off).normalize();
    });
    this.lid.set(Math.max(shut, 0.42 * this.joy, 0), 0.56 - 0.24 * this.wide + 0.10 * this.joy, this.wide);
  }
}
