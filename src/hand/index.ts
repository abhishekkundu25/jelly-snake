import type { Truth, Wish } from "../contract.ts";
import { clampInto, wrap } from "../rules/index.ts";
import { createHelm } from "./helm.ts";

export type ToTable = (x: number, y: number) => { readonly x: number; readonly z: number };

/** What somebody asked for beside steering. `since` is when the finger or key went down, in milliseconds. */
export type Ask = { readonly kind: "move" | "arrow" | "press"; readonly since: number };

const HAND = {
  /** So many seconds the pointer is thought ahead of where it is while it moves: one looks to where it goes. */
  lead: 0.11,
  /** Seconds over which its speed is smoothed. */
  smooth: 0.03,
  /** Nearer than this to a pointer at rest the head only goes on to it, and never turns round for it. */
  calm: 2.5,
  /** Then the course is held until the pointer is this many widths away from where it was. */
  leave: 1.25,
  /** If it is moved to somewhere behind the head it has to be more: a hand that is drawn back a little means nothing by it. */
  leaveBack: 3.2,
  /** A pointer further round than this is beside the head or behind it. */
  ahead: 1.1,
  /** Faster than this, in widths a second, nobody knows yet where a pointer behind the head will come to rest. */
  flies: 9,
  passing: 4,
  /** Whoever moves the pointer on by so many widths while they are led past something insists on their way. */
  insists: 2,
  /** So far it has to go, in points, to take over from the keys or to start the game, within `forget` seconds. */
  clear: 24,
  forget: 0.4,
  /** A push steers by the last so many points of its way, and not before `finger` or `push`. */
  pull: { finger: 26, mouse: 75 },
  least: { finger: 8, mouse: 16 },
  /** Within so many points a hand trembles, and after so many milliseconds without more than that it rests. */
  trembles: 12,
  rests: 130,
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

/** Something that is pushed: the middle of the stick is drawn along behind it. */
function createStick(pull: number, least: number) {
  let x = 0, y = 0, middleX = 0, middleY = 0, stillX = 0, stillY = 0, movedAt = 0;
  return {
    get x() { return x; },
    get y() { return y; },
    put(toX: number, toY: number) {
      x = middleX = stillX = toX;
      y = middleY = stillY = toY;
    },
    /** Tells whether it was pushed far enough to mean something. */
    move(toX: number, toY: number, now: number): boolean {
      x = toX;
      y = toY;
      if (Math.hypot(x - stillX, y - stillY) > HAND.trembles) {
        stillX = x;
        stillY = y;
        movedAt = now;
      }
      const far = Math.hypot(x - middleX, y - middleY);
      if (far > pull) {
        middleX = x - ((x - middleX) / far) * pull;
        middleY = y - ((y - middleY) / far) * pull;
      }
      return far >= least;
    },
    angle(toTable: ToTable): number | null {
      if (Math.hypot(x - middleX, y - middleY) < least) return null;
      const from = toTable(middleX, middleY), to = toTable(x, y);
      return Math.atan2(to.z - from.z, to.x - from.x);
    },
    /** Nobody has pushed for a moment. A hand that trembles does not push. */
    isResting: (now: number) => now - movedAt > HAND.rests,
    fresh() {
      middleX = x;
      middleY = y;
    },
  };
}

/** `a`: the snake swims to where the pointer is. `b`: it swims the way the mouse is pushed. */
export function createHand(kind: "a" | "b" = "a"): Hand {
  let charge: "mouse" | "keys" | "finger" = "mouse", ask: Ask | null = null, last = 0;
  /** Where somebody wants to go, or null to go on as it goes. */
  let goal: number | null = null;
  /** What was last pushed is done: the stick does not count until it is pushed again. */
  let isDone = false;
  const helm = createHelm();

  // The mouse. `rest` follows it slowly, so that only a real move gets away from it.
  const mouse = { x: 0, y: 0, isKnown: false, lastX: 0, lastY: 0, speedX: 0, speedY: 0, restX: 0, restY: 0, time: 0 };
  const push = createStick(HAND.pull.mouse, HAND.least.mouse);
  /** The place that the head swims to while the pointer rests, and whether it has got there. */
  const place = { x: 0, z: 0, isSet: false, isPassed: false }, helped = { x: 0, z: 0, isOn: false };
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
  function followMouse({ dish, head }: Truth, toTable: ToTable): void {
    const here = toTable(mouse.x, mouse.y);
    if (place.isSet) {
      const isBack = place.isPassed && (here.x - head.x) * Math.cos(head.heading) + (here.z - head.z) * Math.sin(head.heading) < 0;
      if (Math.hypot(here.x - place.x, here.z - place.z) > (isBack ? HAND.leaveBack : HAND.leave)) place.isSet = place.isPassed = false;
    }
    if (place.isPassed) return void (goal = null);
    const soon = toTable(mouse.x + mouse.speedX * HAND.lead, mouse.y + mouse.speedY * HAND.lead), fast = Math.hypot(soon.x - here.x, soon.z - here.z) / HAND.lead;
    const aim = place.isSet ? clampInto(dish, place.x, place.z, 0.5) : clampInto(dish, soon.x, soon.z, 0.5);
    const dx = aim.x - head.x, dz = aim.z - head.z, far = Math.hypot(dx, dz), angle = Math.atan2(dz, dx), off = Math.abs(wrap(angle - head.heading));
    if (far < HAND.calm) {
      // Near a pointer that moves on slowly it is led by it. Near one that rests it goes on to it, or, if that is beside it, straight on.
      if (!place.isSet && fast < HAND.flies) Object.assign(place, { ...here, isSet: true });
      if (off > HAND.ahead || far < 0.4) {
        place.isPassed = place.isSet;
        return void (goal = null);
      }
    } else if (off > 2 && fast > HAND.flies && far < HAND.passing) return;
    goal = angle;
  }
  /** Whether the pointer was clearly moved on while the head was led past something. */
  function isInsisting(toTable: ToTable): boolean {
    const here = toTable(mouse.x, mouse.y);
    if (!helm.isHelping && !helped.isOn) return false;
    if (!helped.isOn) Object.assign(helped, { ...here, isOn: true });
    const insists = Math.hypot(here.x - helped.x, here.z - helped.z) > HAND.insists;
    if (!helm.isHelping && !insists) helped.isOn = false;
    return insists;
  }

  const down = new Map<string, number>();
  let released = -Infinity, pressed = -Infinity;
  function followKeys(now: number): void {
    if (!down.size || now - released < HAND.letGo) return;
    let x = 0, z = 0;
    for (const code of down.keys()) x += KEYS[code]![0], z += KEYS[code]![1];
    // Two against each other: the later one counts.
    const [lastX, lastZ] = KEYS[[...down.keys()].at(-1)!]!;
    goal = Math.atan2(z || lastZ, x || lastX);
  }

  const finger = createStick(HAND.pull.finger, HAND.least.finger), touch = { isDown: false, since: 0, far: 0 };

  return {
    mouse(x, y, now) {
      if (!mouse.isKnown) {
        Object.assign(mouse, { x, y, lastX: x, lastY: y, restX: x, restY: y, time: now, isKnown: true });
        push.put(x, y);
        return;
      }
      if (charge !== "mouse") moveMouse(now);
      mouse.x = x;
      mouse.y = y;
      push.move(x, y, now);
      if (Math.hypot(x - mouse.restX, y - mouse.restY) < HAND.clear) return;
      ask = { kind: "move", since: now };
      charge = "mouse";
    },
    click(now) {
      ask = { kind: "press", since: now };
    },
    touch(kind, x, y, now) {
      if (kind === "down") {
        finger.put(x, y);
        Object.assign(touch, { isDown: true, since: now, far: 0 });
      }
      if (!touch.isDown) return;
      touch.far += Math.hypot(x - finger.x, y - finger.y);
      if (finger.move(x, y, now)) {
        charge = "finger";
        ask = { kind: "move", since: touch.since };
      }
      if (kind !== "up") return;
      if (touch.far < HAND.tap && now - touch.since < HAND.tapTime) ask = { kind: "press", since: touch.since };
      touch.isDown = false;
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
      touch.isDown = false;
    },
    fresh(since) {
      if (charge !== "keys" || pressed < since) goal = null;
      place.isSet = place.isPassed = helped.isOn = false;
      finger.fresh();
      push.fresh();
      helm.fresh();
    },
    take() {
      const taken = ask;
      ask = null;
      return taken;
    },
    wish(now, truth, toTable) {
      const dt = Math.max(1 / 240, Math.min(1 / 20, (now - last) / 1000));
      last = now;
      let insists = false;
      if (charge === "finger" ? !finger.isResting(now) : !push.isResting(now)) isDone = false;
      if (charge === "mouse" && mouse.isKnown) {
        moveMouse(now);
        if (kind === "a") followMouse(truth, toTable);
        else if (!push.isResting(now) || !isDone) goal = push.angle(toTable) ?? goal;
        insists = isInsisting(toTable);
      } else if (charge === "keys") followKeys(now);
      else if (charge === "finger") {
        if (!isDone || (touch.isDown && !finger.isResting(now))) goal = finger.angle(toTable) ?? goal;
      }
      // Once it is on its way and nobody pushes any more, it only holds the course.
      const isLeft = charge === "keys" ? !down.size : charge === "finger" ? !touch.isDown || finger.isResting(now) : kind === "b" && push.isResting(now);
      if (goal !== null && isLeft && Math.abs(wrap(goal - truth.head.heading)) < 0.05) goal = null, (isDone = true);
      return helm.steer(goal, insists, truth, dt);
    },
  };
}
