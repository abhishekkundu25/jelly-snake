import type { Truth, Wish } from "../contract.ts";
import { wrap } from "../rules/index.ts";

/** How the snake is steered to where somebody wants it to go. Radians, widths and seconds. */
const HELM = {
  /** Radius of a usual turn, and of a loop to something that lies behind. */
  turn: 0.72,
  loop: 0.98,
  /** What lies further round than this is behind; the side is kept until it is only `done` away. */
  behind: 1.95,
  done: 0.7,
  /** Help never leads this far off a course that is held. */
  thrown: 0.6,
  /** The last of a turn is taken softly, over so many seconds. */
  soft: 0.045,
  /** So far ahead it looks for the body and the edges, and in such steps. */
  sees: 0.5,
  step: 0.05,
  /** Free is what has this much room beside the middle of the head. The neck, so far behind, does not count. */
  beside: 0.86,
  edge: 0.52,
  neck: 2.2,
  /** It may go this far beside the wish to get past something that it would only just touch, tried in this order. */
  helps: [0.15, 0.3],
} as const;

export interface Helm {
  /** @param angle Where to, or null to hold the course. */
  steer(angle: number | null, truth: Truth, dt: number): Wish;
  fresh(): void;
}

export function createHelm(): Helm {
  const wish = { x: 1, z: 0 };
  /** The course that is held, the side of a loop, and the help that was given last. */
  let course: number | null = null, side = 0, help = 0;

  /** Seconds until something is in the way of a head that turns to an angle, at most `most`. */
  function free({ head, dish, way, spacing, length }: Truth, angle: number, radius: number, most: number, towards = 0): number {
    const speed = Math.max(head.speed, 5), turn = (speed / radius) * HELM.step, every = Math.max(1, Math.round(0.4 / spacing));
    let { x, z, heading } = head, left = towards ? wrap(angle - heading - towards * 1e-6) : 0;
    if (towards && Math.sign(left) !== towards) left += towards * 2 * Math.PI;
    for (let time = HELM.step; time <= most; time += HELM.step) {
      if (towards) {
        const by = towards * Math.min(Math.abs(left), turn);
        heading += by;
        left -= by;
      } else heading += Math.max(-turn, Math.min(turn, wrap(angle - heading)));
      x += Math.cos(heading) * speed * HELM.step;
      z += Math.sin(heading) * speed * HELM.step;
      if (Math.abs(x) > dish.halfWidth - HELM.edge || Math.abs(z) > dish.halfDepth - HELM.edge) return time;
      // Where the tail is now it will not be then.
      const last = (length - 0.5 - speed * time) / spacing;
      for (let i = Math.ceil(HELM.neck / spacing); i < last; i += every) {
        const dx = way[2 * i]! - x, dz = way[2 * i + 1]! - z;
        if (dx * dx + dz * dz < HELM.beside ** 2) return time;
      }
    }
    return most;
  }

  /** What to add to an angle to get just past something, or 0. */
  function past(truth: Truth, angle: number): number {
    const { turn, sees, helps } = HELM;
    if (free(truth, angle, turn, sees) >= sees) return 0;
    // The side that was good a moment ago first, or it would tremble between both.
    const first = Math.sign(help) || 1;
    for (const off of helps) for (const way of [first, -first]) if (free(truth, angle + way * off, turn, sees) >= sees) return way * off;
    return 0;
  }

  return {
    fresh() {
      course = null;
      side = help = 0;
    },
    steer(angle, truth, dt) {
      const { heading, speed } = truth.head;
      // An edge has thrown it off the course that was held: that one is over.
      if (course !== null && Math.abs(wrap(course - heading)) > HELM.thrown) course = null;
      const isHeld = angle === null, goal = angle ?? (course ??= heading);
      if (!isHeld) course = null;
      let off = wrap(goal - heading), radius: number = HELM.turn;
      if (Math.abs(off) > HELM.behind && !side) {
        const right = free(truth, goal, HELM.loop, 1.1, 1), left = free(truth, goal, HELM.loop, 1.1, -1);
        side = Math.abs(right - left) > 0.12 ? Math.sign(right - left) : Math.sign(off) || 1;
      } else if (Math.abs(off) < HELM.done) side = 0;
      if (side) {
        if (Math.sign(off) !== side) off += side * 2 * Math.PI;
        radius = HELM.loop;
        help = 0;
      } else {
        help = past(truth, goal);
        off = wrap(off + help);
      }
      if (isHeld && !help && !side) return null;
      const most = (Math.max(speed, 5) / radius) * dt, by = Math.sign(off) * Math.min(most, Math.abs(off) * (1 - Math.exp(-dt / HELM.soft)), Math.abs(off));
      wish.x = Math.cos(heading + by);
      wish.z = Math.sin(heading + by);
      return wish;
    },
  };
}
