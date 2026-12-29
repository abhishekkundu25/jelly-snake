import type { Truth, Wish } from "../contract.ts";
import { clampInto, wrap } from "../rules/index.ts";
import { createHelm } from "./helm.ts";

export type ToTable = (x: number, y: number) => { readonly x: number; readonly z: number };

/** What somebody asked for beside steering: a click, a key or a short touch, an arrow, or a finger that slides. `since` is when it went down, in milliseconds. */
export type Ask = { readonly kind: "press" | "arrow" | "slide"; readonly since: number };

const HAND = {
  /** So many seconds the pointer is thought ahead of where it is while it moves: one looks to where it goes. */
  lead: 0.11,
  /** Seconds over which its speed is smoothed. */
  smooth: 0.03,
  /** Nearer than this to a pointer at rest the head only goes on to it, and never turns round for it. */
  calm: 2.5,
  /** A pointer that the head has been led to and has overtaken does not count until it is this many widths away from there. */
  leave: 1.25,
  /** If it is moved to somewhere behind the head it has to be more: a hand that is drawn back a little means nothing by it. */
  leaveBack: 3.2,
  /** Unless it points at the fruit, that is within so many widths of it: then the snake comes round as soon as there is room. */
  points: 1.3,
  /** A pointer further round than this is beside the head or behind it. */
  ahead: 1.1,
  /** Faster than this, in widths a second, nobody knows yet where a pointer behind the head will come to rest. */
  flies: 9,
  passing: 4,
  /** So far it has to go, in points, to take over from the keys, within `forget` seconds. */
  clear: 24,
  forget: 0.4,
  /**
   * What is pushed, in points: it follows the hand `still` behind, so that a tremble does not count. The last `pull` of its
   * way is where it goes, from `least` on. To turn it round it takes `back` at `quick` points a second, less if it is quicker
   * and up to twice as much if it is slow: hands give a little after a push.
   */
  stick: { mouse: { still: 6, pull: 9, least: 6, back: 40 }, finger: { still: 3, pull: 16, least: 6, back: 14 } },
  quick: 450,
  /** After so many milliseconds without a push the hand rests. */
  rests: 130,
  /** Nobody can push to an exact place: a fruit that lies this little beside the course is swum to, near by a little more. */
  meant: 0.26,
  meantNear: 0.5,
  /** A finger that was up again so soon has tapped, even if it slipped so far. One that slipped less than `shows` shows a place. */
  tap: 40,
  tapTime: 350,
  shows: 12,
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
  /** Something of the page was pressed that asks for a round, by whatever hand. */
  press(now: number): void;
  touch(kind: "down" | "move" | "up", x: number, y: number, now: number): void;
  /** Returns whether the key means something here. */
  key(code: string, isDown: boolean, now: number): boolean;
  /** The page has lost the keys and the finger: what is held down is not held any more. */
  drop(): void;
  /** Forgets where the last round was going: every key and finger from before `since`. */
  fresh(since: number): void;
  /** The snake was thrown off its course: it keeps the new one until the hand moves again. */
  yield(toTable: ToTable): void;
  /** What was asked for since the last time. A press is never lost for something that came after it. */
  take(): Ask | null;
  /** What was used last. */
  readonly used: "mouse" | "keys" | "finger" | null;
  wish(now: number, truth: Truth, toTable: ToTable): Wish;
}

/** Something that is pushed. The latest motion counts, and a hand that trembles or gives a little does not move it. */
function createStick({ still, pull, least, back }: (typeof HAND.stick)["mouse" | "finger"]) {
  let x = 0, y = 0, middleX = 0, middleY = 0, movedAt = -Infinity, against = 0;
  let handX = 0, handY = 0, time = 0, speed = 0;
  let angle: number | null = null;
  return {
    put(toX: number, toY: number) {
      x = middleX = handX = toX;
      y = middleY = handY = toY;
    },
    /** Tells whether it was pushed far enough to mean something. */
    move(toX: number, toY: number, now: number): boolean {
      if (now > time) {
        const dt = (now - time) / 1000;
        speed += (Math.hypot(toX - handX, toY - handY) / dt - speed) * (1 - Math.exp(-dt / HAND.smooth));
        handX = toX;
        handY = toY;
        time = now;
      }
      const far = Math.hypot(toX - x, toY - y);
      if (far > still) {
        const part = 1 - still / far;
        x += (toX - x) * part;
        y += (toY - y) * part;
        movedAt = now;
        const long = Math.hypot(x - middleX, y - middleY);
        if (long >= least) {
          const towards = Math.atan2(y - middleY, x - middleX);
          against = angle !== null && Math.abs(wrap(towards - angle)) > 2.3 ? against + far * part * Math.max(0.5, Math.min(1.5, speed / HAND.quick)) : 0;
          if (against === 0 || against >= back) angle = towards, (against = 0);
        }
        if (long > pull) {
          middleX = x - ((x - middleX) / long) * pull;
          middleY = y - ((y - middleY) / long) * pull;
        }
      }
      return Math.hypot(x - middleX, y - middleY) >= least;
    },
    get angle() { return angle; },
    /** As if it had been pushed there just now. */
    point(to: number, now: number) {
      angle = to;
      movedAt = now;
    },
    /** Nobody has pushed for a moment. */
    isResting: (now: number) => now - movedAt > HAND.rests,
    fresh() {
      middleX = x;
      middleY = y;
      angle = null;
      movedAt = -Infinity;
    },
  };
}

/** `a`: the snake swims to where the pointer is. `b`: it swims the way the mouse is pushed. */
export function createHand(kind: "a" | "b" = "a"): Hand {
  let charge: "mouse" | "keys" | "finger" = "mouse", used: Hand["used"] = null, asked: Ask | null = null, last = 0;
  const ask = (kind: Ask["kind"], since: number) => {
    if (kind === "press" || asked?.kind !== "press") asked = { kind, since };
  };
  /** Where somebody wants to go, or null to go on as it goes. */
  let goal: number | null = null;
  /** The last push is done: the snake has gone round to where it went. */
  let isDone = false;
  const helm = createHelm();

  // The mouse. `rest` follows it slowly, so that only a real move gets away from it.
  const mouse = { x: 0, y: 0, isKnown: false, lastX: 0, lastY: 0, speedX: 0, speedY: 0, restX: 0, restY: 0, time: 0 };
  const push = createStick(HAND.stick.mouse);
  /** The place near which the head has been led, and whether it has gone past it. */
  const place = { x: 0, z: 0, isSet: false, isPassed: false };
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
  function followMouse({ dish, head, fruit, treat }: Truth, toTable: ToTable): void {
    const here = toTable(mouse.x, mouse.y), ahead = (x: number, z: number) => (x - head.x) * Math.cos(head.heading) + (z - head.z) * Math.sin(head.heading);
    if (place.isSet) {
      const away = Math.hypot(here.x - place.x, here.z - place.z), isBack = place.isPassed && ahead(here.x, here.z) < 0;
      const isAtFruit = [fruit, treat].some((one) => one && Math.hypot(here.x - one.x, here.z - one.z) < HAND.points) && place.isPassed && Math.hypot(here.x - head.x, here.z - head.z) > HAND.calm;
      if (away > (isBack ? HAND.leaveBack : HAND.leave) || isAtFruit) place.isSet = place.isPassed = false;
    }
    if (place.isPassed) return void (goal = null);
    const soon = toTable(mouse.x + mouse.speedX * HAND.lead, mouse.y + mouse.speedY * HAND.lead), fast = Math.hypot(soon.x - here.x, soon.z - here.z) / HAND.lead;
    const aim = place.isSet ? clampInto(dish, place.x, place.z, 0.5) : clampInto(dish, soon.x, soon.z, 0.5);
    const dx = aim.x - head.x, dz = aim.z - head.z, far = Math.hypot(dx, dz), angle = Math.atan2(dz, dx), off = Math.abs(wrap(angle - head.heading));
    if (far < HAND.calm && off < HAND.ahead && !place.isSet && fast < HAND.flies) Object.assign(place, { ...here, isSet: true });
    if (place.isSet && (off > HAND.ahead || far < 0.4)) {
      place.isPassed = true;
      return void (goal = null);
    }
    // Inside the circle that it can turn: straight on until there is room to come round to it.
    if (far < 0.4 || far * far < 2.4 * far * Math.abs(Math.sin(angle - head.heading))) return void (goal = null);
    if (off > 2 && fast > HAND.flies && far < HAND.passing) return;
    goal = angle;
  }
  function followStick(stick: ReturnType<typeof createStick>, isResting: boolean, { head, fruit }: Truth): void {
    if (!isResting) isDone = false;
    const angle = isDone ? null : stick.angle;
    if (angle === null && !isDone) return;
    if (angle !== null && isResting && Math.abs(wrap(angle - head.heading)) < 0.05) isDone = true;
    goal = angle;
    if (!fruit) return;
    const dx = fruit.x - head.x, dz = fruit.z - head.z, meant = Math.atan2(dz, dx), near = Math.hypot(dx, dz) < HAND.calm;
    if (Math.abs(wrap(meant - (angle ?? head.heading))) > (near ? HAND.meantNear : HAND.meant)) return;
    goal = meant;
    // It has gone round to the fruit instead.
    if (isResting && Math.abs(wrap(meant - head.heading)) < 0.05) isDone = true;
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

  const finger = createStick(HAND.stick.finger), touch = { isDown: false, since: 0, far: 0, x: 0, y: 0 };
  /** The place that was tapped: the snake turns towards it. */
  let shown: { x: number; y: number } | null = null;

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
      charge = used = "mouse";
    },
    click(now) {
      used = "mouse";
      ask("press", now);
    },
    press(now) {
      ask("press", now);
    },
    touch(kind, x, y, now) {
      if (kind === "down") {
        finger.put(x, y);
        Object.assign(touch, { isDown: true, since: now, far: 0, x, y });
        used = "finger";
        shown = null;
      }
      if (!touch.isDown) return;
      touch.far += Math.hypot(x - touch.x, y - touch.y);
      touch.x = x;
      touch.y = y;
      if (finger.move(x, y, now)) {
        charge = "finger";
        ask("slide", touch.since);
      }
      if (kind !== "up") return;
      touch.isDown = false;
      if (touch.far > HAND.tap || now - touch.since > HAND.tapTime) return;
      ask("press", touch.since);
      if (touch.far < HAND.shows) shown = { x, y };
    },
    key(code, isDown, now) {
      if (!KEYS[code]) {
        if (code !== "Space" && code !== "Enter") return false;
        if (isDown) (used = "keys"), ask("press", now);
        return true;
      }
      if (isDown) {
        down.delete(code);
        down.set(code, now);
        released = -Infinity;
        pressed = now;
        charge = used = "keys";
        // At once: it may be up again before the next picture.
        followKeys(now);
        ask("arrow", now);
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
      place.isSet = place.isPassed = false;
      shown = null;
      finger.fresh();
      push.fresh();
      helm.fresh();
    },
    yield(toTable) {
      goal = null;
      isDone = true;
      helm.fresh();
      Object.assign(place, toTable(mouse.x, mouse.y), { isSet: true, isPassed: true });
    },
    get used() { return used; },
    take() {
      const taken = asked;
      asked = null;
      return taken;
    },
    wish(now, truth, toTable) {
      const dt = Math.max(1 / 240, Math.min(1 / 20, (now - last) / 1000));
      last = now;
      if (shown) {
        const to = toTable(shown.x, shown.y);
        finger.point(Math.atan2(to.z - truth.head.z, to.x - truth.head.x), now);
        charge = "finger";
        shown = null;
      }
      if (charge === "mouse" && mouse.isKnown) {
        moveMouse(now);
        if (kind === "a") followMouse(truth, toTable);
        else followStick(push, push.isResting(now), truth);
      } else if (charge === "keys") {
        followKeys(now);
        if (goal !== null && !down.size && Math.abs(wrap(goal - truth.head.heading)) < 0.05) goal = null;
      } else if (charge === "finger") followStick(finger, !touch.isDown || finger.isResting(now), truth);
      return helm.steer(goal, truth, dt);
    },
  };
}
