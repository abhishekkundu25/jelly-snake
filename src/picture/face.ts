import type { SnakeBody, Truth } from "../contract";
import { FRONT, PANE, VIEWER } from "./camera";
import { dot, lean, normalize, type Triple } from "./vector";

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
  /** The middle and the radius of each, and where each looks. */
  readonly eyes = [0, 0, 0, 0, 0, 0, 0, 0];
  readonly look = [0, 0, 1, 0, 0, 1];
  readonly up: Triple = [0, 1, 0];
  readonly ahead: Triple = [1, 0, 0];
  /** How far shut, how large the pupil, how pressed. */
  readonly lid: Triple = [0, 0.6, 0];
  private wait = 2;
  private blinking = 0;
  private wide = 0;
  private joy = 0;
  private pride = 0;
  private care = 0;
  private readonly wish: Triple = [0, 0, 0];
  private readonly at: Triple = [0, 0, 0];
  private readonly gaze: Triple = [0, 0, 1];

  rejoice(big: boolean): void {
    this.joy = 1;
    if (big) this.pride = 1;
  }

  /** `pointer` is where the hand is before the start: the eyes follow it. */
  step(dt: number, { face }: SnakeBody, { fruit, press, phase, dish }: Truth, pointer: { readonly x: number; readonly z: number } | null): void {
    const { up, ahead, wish, at, gaze, eyes, look } = this;
    for (let k = 0; k < 3; k++) up[k] = face.up[k]!, ahead[k] = face.ahead[k]!;
    normalize(up), normalize(ahead);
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
    const open = Math.max(0, face.mouth), near = NEAR + 0.30 * open;
    const proud = Math.min(1, 4 * this.pride) * (1 - Math.max(this.wide, this.care, Math.min(1, open)));
    [face.left, face.right].forEach((place, i) => {
      const other = i ? face.left : face.right;
      for (let k = 0; k < 3; k++) {
        at[k] = place[k]! * (0.5 + near / 2) + other[k]! * (0.5 - near / 2) - SUNK * RADIUS * up[k]! + (-BACK - 0.10 * open) * ahead[k]!;
        eyes[4 * i + k] = at[k]!, wish[k] = VIEWER[k]! + 0.35 * ahead[k]!, gaze[k] = look[3 * i + k]!;
      }
      eyes[4 * i + 3] = RADIUS * (1 + 0.22 * this.wide + 0.10 * this.care + 0.08 * open);
      const seen = pointer ?? fruit;
      if (seen && !isOver && proud < 0.5) {
        const dx = seen.x - at[0], dz = seen.z - at[2], away = Math.hypot(dx, dz) || 1, strong = 0.65 / (1 + 0.05 * away);
        wish[0] += (strong * dx) / away, wish[2] += (strong * dz) / away;
      }
      normalize(lean(gaze, normalize(wish), soon));
      const off = Math.acos(Math.max(-1, Math.min(1, dot(gaze, VIEWER))));
      if (off > TURN) normalize(lean(gaze, VIEWER, 1 - TURN / off));
      for (let k = 0; k < 3; k++) look[3 * i + k] = gaze[k]!;
    });
    // Both stay on the screen where the head is pressed against its edge.
    let inX = 0, inZ = 0;
    for (const i of [0, 4]) {
      const radius = eyes[i + 3]! + 0.04, seenZ = eyes[i + 2]! - (eyes[i + 1]! - PANE) * FRONT, overX = Math.abs(eyes[i]!) + radius - dish.halfWidth, overZ = Math.abs(seenZ) + radius - dish.halfDepth;
      if (overX > Math.abs(inX)) inX = -Math.sign(eyes[i]!) * overX;
      if (overZ > Math.abs(inZ)) inZ = -Math.sign(seenZ) * overZ;
    }
    for (const i of [0, 4]) eyes[i]! += inX, eyes[i + 2]! += inZ;
    this.lid[0] = Math.max(shut, 0.24 * this.joy, 0.34 * proud, 0);
    this.lid[1] = 0.56 - 0.24 * this.wide - 0.09 * this.care + 0.10 * this.joy + 0.12 * open;
    this.lid[2] = this.wide;
  }
}
