import type { Truth, Wish } from "../contract.ts";
import { clampInto, NUMBERS } from "../rules/index.ts";

export type ToTable = (x: number, y: number) => { readonly x: number; readonly z: number };

/** What somebody asked for beside steering. `since` is when the finger or key went down, in milliseconds. */
export type Ask = { readonly kind: "move" | "arrow" | "press"; readonly since: number };

const HAND = {
  /** So many seconds the pointer is thought ahead of where it is while it moves: one looks to where it goes. */
  lead: 0.08,
  /** Seconds over which its speed is smoothed. */
  smooth: 0.03,
  /** The pointer lies on the head: nearer than this it gives no direction. */
  on: 0.35,
  /** So near the head has got to a pointer that goes slower than `slow` widths a second. */
  there: 1,
  slow: 3,
  /** From there it goes on straight until the pointer is moved on by so many widths. Smaller ones would be a circle on the spot. */
  leave: 0.5,
  /** A pointer behind the head and nearer than this is not turned to in one go, or the head would come round into its own neck. */
  behind: 2.4,
  /** So far it has to go, in points, to take over from the keys or to start the game. */
  clear: 24,
  /** What it went is forgotten over so many seconds. */
  forget: 0.4,
  /** A finger steers by the last so many points of its way, and not before `finger`. */
  pull: 26,
  finger: 8,
  /** A finger that went less than this and was up again so soon has tapped. */
  tap: 12,
  tapTime: 350,
  /** Of two keys let go together one is always a bit later: it does not count until then. */
  letGo: 70,
} as const;

const KEYS: Record<string, readonly [number, number]> = {
  ArrowRight: [1, 0], KeyD: [1, 0], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowDown: [0, 1], KeyS: [0, 1], ArrowUp: [0, -1], KeyW: [0, -1],
};

export interface Hand {
  mouse(x: number, y: number, now: number): void;
  /** The button of the mouse. */
  click(now: number): void;
  touch(kind: "down" | "move" | "up", x: number, y: number, now: number): void;
  /** Returns whether the key means something here. */
  key(code: string, isDown: boolean, now: number): boolean;
  /** The page has lost the keys and the finger: what is held down is not held any more. */
  drop(): void;
  /** Forgets where the last round was going: every key and finger from before `since`. */
  fresh(since: number): void;
  /** The latest thing that was asked for, once. */
  take(): Ask | null;
  wish(now: number, truth: Truth, toTable: ToTable): Wish;
}

export function createHand(): Hand {
  let charge: "mouse" | "keys" | "finger" = "mouse";
  let ask: Ask | null = null;
  const held = { x: 1, z: 0 };
  let hasWish = false;
  const hold = (x: number, z: number) => {
    const size = Math.hypot(x, z);
    if (size < 1e-6) return;
    held.x = x / size;
    held.z = z / size;
    hasWish = true;
  };

  // The mouse. `rest` follows it slowly, so that only a real move gets away from it.
  const mouse = { x: 0, y: 0, isKnown: false, lastX: 0, lastY: 0, speedX: 0, speedY: 0, restX: 0, restY: 0, time: 0, isThere: false };
  function moveMouse(now: number): void {
    const dt = (now - mouse.time) / 1000;
    if (dt <= 0) return;
    mouse.time = now;
    const part = 1 - Math.exp(-dt / HAND.smooth), slow = 1 - Math.exp(-dt / HAND.forget);
    mouse.speedX += ((mouse.x - mouse.lastX) / dt - mouse.speedX) * part;
    mouse.speedY += ((mouse.y - mouse.lastY) / dt - mouse.speedY) * part;
    mouse.lastX = mouse.x;
    mouse.lastY = mouse.y;
    mouse.restX += (mouse.x - mouse.restX) * slow;
    mouse.restY += (mouse.y - mouse.restY) * slow;
  }
  function followMouse(now: number, truth: Truth, toTable: ToTable): void {
    if (!mouse.isKnown) return;
    moveMouse(now);
    const rest = toTable(mouse.restX, mouse.restY), here = toTable(mouse.x, mouse.y);
    if (mouse.isThere) {
      if (Math.hypot(here.x - rest.x, here.z - rest.z) < HAND.leave) return;
      mouse.isThere = false;
    }
    const place = toTable(mouse.x + mouse.speedX * HAND.lead, mouse.y + mouse.speedY * HAND.lead);
    const aim = clampInto(truth.dish, place.x, place.z, 0.5);
    const { head } = truth, dx = aim.x - head.x, dz = aim.z - head.z, far = Math.hypot(dx, dz);
    const ahead = dx * Math.cos(head.heading) + dz * Math.sin(head.heading), side = dz * Math.cos(head.heading) - dx * Math.sin(head.heading);
    if (far < HAND.on) hasWish = false;
    else if (far < HAND.behind && ahead < -0.3 * far) {
      const turn = Math.sign(side) || 1;
      if (!isAside) hold(-Math.sin(head.heading) * turn, Math.cos(head.heading) * turn);
      isAside = true;
    } else {
      hold(dx, dz);
      isAside = false;
    }
    // Places inside the tightest turn cannot be reached: who goes on turning towards them goes round them for ever.
    const isOn = far < HAND.there || far * far < 2 * NUMBERS.turn * Math.abs(side);
    const soon = toTable(mouse.x + mouse.speedX / 20, mouse.y + mouse.speedY / 20);
    if (!isOn || Math.hypot(soon.x - here.x, soon.z - here.z) * 20 > HAND.slow) return;
    mouse.isThere = true;
    mouse.restX = mouse.x;
    mouse.restY = mouse.y;
  }
  /** On the way round to a pointer close behind: first to the side. */
  let isAside = false;

  const down = new Map<string, number>();
  /** The head has got where the last key sent it, and none is held: from here on it goes as it goes. */
  const hasArrived = ({ head }: Truth) => !down.size && head.speed > 0 && Math.cos(head.heading) * held.x + Math.sin(head.heading) * held.z > 0.9999;
  let released = -Infinity, pressed = -Infinity;
  function followKeys(now: number): void {
    if (!down.size || now - released < HAND.letGo) return;
    let x = 0, z = 0;
    for (const code of down.keys()) x += KEYS[code]![0], z += KEYS[code]![1];
    // Two against each other: the later one counts.
    const [lastX, lastZ] = KEYS[[...down.keys()].at(-1)!]!;
    hold(x || lastX, z || lastZ);
  }

  const finger = { isDown: false, x: 0, y: 0, pullX: 0, pullY: 0, since: 0, far: 0 };
  function followFinger(toTable: ToTable): void {
    const px = finger.x - finger.pullX, py = finger.y - finger.pullY, far = Math.hypot(px, py);
    if (far < HAND.finger) return;
    const from = toTable(finger.pullX, finger.pullY), to = toTable(finger.x, finger.y);
    hold(to.x - from.x, to.z - from.z);
  }

  return {
    mouse(x, y, now) {
      if (!mouse.isKnown) {
        Object.assign(mouse, { x, y, lastX: x, lastY: y, restX: x, restY: y, time: now, isKnown: true });
        return;
      }
      if (charge !== "mouse") moveMouse(now);
      mouse.x = x;
      mouse.y = y;
      if (Math.hypot(x - mouse.restX, y - mouse.restY) < HAND.clear) return;
      ask = { kind: "move", since: now };
      charge = "mouse";
    },
    click(now) {
      ask = { kind: "press", since: now };
    },
    touch(kind, x, y, now) {
      if (kind === "down") Object.assign(finger, { isDown: true, x, y, pullX: x, pullY: y, since: now, far: 0 });
      if (!finger.isDown) return;
      finger.far += Math.hypot(x - finger.x, y - finger.y);
      finger.x = x;
      finger.y = y;
      const px = x - finger.pullX, py = y - finger.pullY, far = Math.hypot(px, py);
      if (far >= HAND.finger) {
        charge = "finger";
        ask = { kind: "move", since: finger.since };
      }
      if (far > HAND.pull) {
        finger.pullX = x - (px / far) * HAND.pull;
        finger.pullY = y - (py / far) * HAND.pull;
      }
      if (kind !== "up") return;
      if (finger.far < HAND.tap && now - finger.since < HAND.tapTime) ask = { kind: "press", since: finger.since };
      finger.isDown = false;
    },
    key(code, isDown, now) {
      if (!KEYS[code]) {
        if (isDown && (code === "Space" || code === "Enter")) ask = { kind: "press", since: now };
        return code === "Space" || code === "Enter";
      }
      if (isDown) {
        down.delete(code);
        down.set(code, now);
        released = -Infinity;
        pressed = now;
        charge = "keys";
        // At once: it may be up again before the next picture.
        followKeys(now);
        ask = { kind: "arrow", since: now };
      } else {
        down.delete(code);
        released = now;
      }
      return true;
    },
    drop() {
      down.clear();
      finger.isDown = false;
    },
    fresh(since) {
      hasWish = charge === "keys" && pressed >= since;
      isAside = false;
      mouse.isThere = false;
      finger.pullX = finger.x;
      finger.pullY = finger.y;
    },
    take() {
      const taken = ask;
      ask = null;
      return taken;
    },
    wish(now, truth, toTable) {
      if (charge === "mouse") followMouse(now, truth, toTable);
      else if (charge === "keys") followKeys(now);
      else followFinger(toTable);
      if (charge === "keys" && hasWish && hasArrived(truth)) hasWish = false;
      return hasWish ? held : null;
    },
  };
}
