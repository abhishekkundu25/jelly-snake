import { createBody } from "./body";
import type { GameEvent } from "./contract";
import { createHand, type Ask } from "./hand";
import { createJuice } from "./juice";
import { forJuice, forPicture } from "./page/calm";
import { isNewAtEdge, knowsEdge, readBest, writeBest } from "./page/keep";
import { createPane } from "./page/pane";
import { createSigns } from "./page/signs";
import { nextPicture, warmUp } from "./page/warm";
import { COLOURS, createPicture } from "./picture";
import { createRules } from "./rules";
import { createSound } from "./sound";

const PAGE = {
  /** After a bite nobody starts a new round for so many milliseconds: whoever still steers does not mean that. */
  guard: 400,
  /** Once the end has been seen for so long, a finger that begins to slide starts the next round too. */
  seen: 1500,
  /** Longest time one picture may stand for, in seconds. */
  longest: 0.05,
  /** Back from another tab: so long everything stands still, then it gets going until `going`. In seconds. */
  still: 0.7,
  going: 1,
  /** Pictures a second while nothing happens: at first, and after `calm` seconds. */
  rest: 30,
  deepRest: 15,
  calm: 10,
  /** The end needs so many seconds to come to rest. */
  settle: 6,
};

const query = new URLSearchParams(location.search);
/** Rounds that begin with a long snake or a made-up best are only for looking at. */
const isLook = query.has("length") || query.has("best");
const canvas = document.getElementById("scene") as HTMLCanvasElement;
/** All of the page but the notch and the home bar. */
const field = document.getElementById("field")!;
const newSeed = () => (query.has("seed") ? Number(query.get("seed")) : Math.floor(Math.random() * 2 ** 32));
const aspectNow = () => field.clientWidth / Math.max(1, field.clientHeight);
const newRules = () => createRules({ seed: newSeed(), spares: isNewAtEdge() && !isLook, aspect: (aspect = aspectNow()), taken: signs.places(), best: Math.max(best, readBest(), Number(query.get("best")) || 0), length: Number(query.get("length")) || undefined });

/** `a`: the snake swims to the pointer. `b`: it swims the way the mouse is pushed. */
const kind = query.get("hand") === "b" ? "b" : "a";
document.documentElement.dataset.hand = kind;
const hand = createHand(kind), signs = createSigns(field), pane = createPane(field), sound = createSound();
/** `best` is for whoever has no memory in the browser: a turned screen begins with new rules. */
let aspect = 0, best = 0, rules = newRules();
await nextPicture();
const body = createBody(), picture = createPicture(canvas);
await nextPicture();
const juice = createJuice(COLOURS.map(({ dye: [red, green, blue] }) => [red / 255, green / 255, blue / 255]));

let drawn = performance.now(), quietSince = drawn, bittenAt = 0, overAt = 0, backAt = -Infinity, isAway = false, isFirst = true;
/** The shape of the screen, and whether it was turned in the middle of a round, which waits for a touch then. */
let isWide = innerWidth > innerHeight, isTurned = false;
/** A press that came too early after a bite, and counts a little later. */
let waiting: Ask | null = null;
const nothing: readonly GameEvent[] = [];
const times = { script: new Float32Array(600), count: 0 };

function resize(): void {
  const { left, top, width, height } = field.getBoundingClientRect();
  picture.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio), { left, top, width, height });
  if (rules.truth.phase === "waiting" && aspectNow() !== aspect) rules = newRules();
  isFirst = true;
  if (isWide === innerWidth > innerHeight) return;
  isWide = !isWide;
  if (hand.used === "finger" && rules.truth.phase === "running") signs.turned((isTurned = true));
}

/** Starts a round if that was asked for. Tells whether it did. */
function begin(now: number): boolean {
  const ask = hand.take() ?? waiting, { phase } = rules.truth;
  waiting = null;
  if (!ask || phase === "running") return false;
  if (phase !== "waiting") {
    // A press is never steering, but it waits until the bite was seen. An arrow is, until the round is over, and so is a slide until it is clear that all has been seen.
    if (ask.kind === "press" ? ask.since < bittenAt : phase !== "over" || ask.since < (ask.kind === "slide" ? overAt + PAGE.seen : bittenAt + PAGE.guard)) return false;
    if (now < bittenAt + PAGE.guard) return void (waiting = ask), false;
    if (aspectNow() !== aspect) rules = newRules();
    hand.fresh(ask.since);
  }
  rules.restart(newSeed(), true);
  return true;
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (isAway) return;
  if (isTurned && !isFirst) return;
  const hasBegun = begin(now), { phase } = rules.truth;
  const isQuiet = phase === "waiting" || (phase === "over" && now - bittenAt > PAGE.settle * 1000);
  if (!isQuiet) quietSince = now;
  const pause = isQuiet && !isFirst ? 1000 / (now - quietSince > PAGE.calm * 1000 ? PAGE.deepRest : PAGE.rest) : 0;
  // A picture of the screen comes a little early or late: a quarter of one does not count.
  if (now - drawn < pause - 4) return;
  isFirst = false;
  const before = performance.now();
  let dt = Math.min(hasBegun ? 1 / 60 : PAGE.longest, Math.max(0, (now - drawn) / 1000));
  drawn = now;
  const back = (now - backAt) / 1000;
  if (isTurned) dt = 0;
  else if (phase === "running" && back < PAGE.going) dt *= Math.max(0, (back - PAGE.still) / (PAGE.going - PAGE.still));

  const wish = hand.wish(now, rules.truth, picture.toTable);
  const events = dt > 0 ? rules.step(dt, wish) : nothing, { truth, lumps } = rules;
  body.step(dt, truth, lumps, events);
  juice.step(dt, truth, lumps, body, forJuice(events));
  sound.hear(dt, truth, lumps, body, events);
  picture.lookAt(truth.phase === "waiting" && hand.used !== "finger" && isSeen ? picture.toTable(mouse.x, mouse.y) : null);
  picture.draw(dt, truth, lumps, body, juice, forPicture(events));
  pane.show(dt, truth, picture.toTable);
  signs.uses(hand.used);
  signs.show(dt, truth, events);
  for (const event of events) {
    if (event.kind === "bitten") bittenAt = now;
    if (event.kind === "thrown") knowsEdge(), hand.yield(picture.toTable);
    if (event.kind !== "over") continue;
    overAt = now;
    ({ best } = truth);
    if (!isLook) writeBest(best);
    document.exitPointerLock?.();
  }
  times.script[times.count++ % times.script.length] = performance.now() - before;
}

function leave(): void {
  isAway = true;
  hand.drop();
  fingers.clear();
  sound.rest();
  if (!isLook) writeBest(rules.truth.score);
}
function comeBack(): void {
  if (!isAway || document.hidden) return;
  isAway = false;
  isFirst = true;
  if (!isTurned) backAt = performance.now();
  drawn = performance.now();
}

/** Whether the mouse was seen on the page. */
let isSeen = false;
/** Where the mouse is, or would be if the screen had no end: while it is locked only its motion is told. */
const mouse = { x: 0, y: 0, clientX: NaN, clientY: NaN };
function pushMouse({ clientX, clientY, movementX, movementY }: PointerEvent): void {
  isSeen = true;
  if (kind === "a") return void Object.assign(mouse, { x: clientX, y: clientY });
  const isLocked = !!document.pointerLockElement, isFirst = Number.isNaN(mouse.clientX);
  mouse.x += isLocked ? movementX : isFirst ? 0 : clientX - mouse.clientX;
  mouse.y += isLocked ? movementY : isFirst ? 0 : clientY - mouse.clientY;
  mouse.clientX = isLocked ? NaN : clientX;
  mouse.clientY = isLocked ? NaN : clientY;
}
/** Lets the mouse go on past the edge of the screen. A browser that does not want to need not. */
async function lockMouse(): Promise<void> {
  if (kind === "a" || document.pointerLockElement) return;
  try {
    await canvas.requestPointerLock();
  } catch {
    // Then it steers until it comes to the edge.
  }
}

/** Fingers on the screen, in the order in which they came. The newest steers. */
const fingers = new Map<number, { x: number; y: number; since: number }>();
const isNewest = (id: number) => [...fingers.keys()].at(-1) === id;
function followMouse(event: PointerEvent): void {
  pushMouse(event);
  hand.mouse(mouse.x, mouse.y, event.timeStamp);
}

addEventListener("pointermove", (event) => {
  const { pointerId, clientX: x, clientY: y } = event, finger = fingers.get(pointerId);
  if (event.pointerType === "mouse") return followMouse(event);
  if (!finger) return;
  Object.assign(finger, { x, y });
  if (isNewest(pointerId)) hand.touch("move", x, y, event.timeStamp);
});
addEventListener("pointerdown", (event) => {
  comeBack();
  if (signs.button.contains(event.target as Node)) return;
  sound.unlock();
  if (isTurned) {
    signs.turned((isTurned = false));
    // It goes on with the finger that is there now, without standing still first.
    backAt = event.timeStamp - 1000 * PAGE.still;
  }
  if (event.pointerType === "mouse") {
    followMouse(event);
    void lockMouse();
    hand.click(event.timeStamp);
    return;
  }
  fingers.set(event.pointerId, { x: event.clientX, y: event.clientY, since: event.timeStamp });
  hand.touch("down", event.clientX, event.clientY, event.timeStamp);
});
for (const name of ["pointerup", "pointercancel"] as const)
  addEventListener(name, (event) => {
    if (!fingers.has(event.pointerId)) return;
    sound.unlock();
    const wasNewest = isNewest(event.pointerId);
    fingers.delete(event.pointerId);
    if (!wasNewest) return;
    if (name === "pointercancel") hand.drop();
    else hand.touch("up", event.clientX, event.clientY, event.timeStamp);
    // The one that was there before goes on.
    const before = [...fingers.values()].at(-1);
    if (before) hand.touch("down", before.x, before.y, before.since);
  });
addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.code === "KeyM" && !event.repeat) return mute();
  if (event.target === signs.button && (event.code === "Space" || event.code === "Enter")) return;
  if (event.repeat ? event.code.startsWith("Arrow") || event.code === "Space" : hand.key(event.code, true, event.timeStamp)) event.preventDefault();
  if (event.repeat) return;
  comeBack();
  sound.unlock();
});
addEventListener("keyup", (event) => hand.key(event.code, false, event.timeStamp));
addEventListener("contextmenu", (event) => event.preventDefault());
addEventListener("blur", leave);
addEventListener("focus", comeBack);
addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => (document.hidden ? leave() : comeBack()));

function mute(): void {
  sound.muted = !sound.muted;
  sound.unlock();
  signs.speaker(sound.muted);
}
signs.button.addEventListener("click", () => {
  mute();
  signs.button.blur();
});
signs.speaker(sound.muted);

resize();
await warmUp({ body, juice, picture }, () => rules.truth);
// What was done to the loading snake is not meant for this one.
hand.take();
requestAnimationFrame(frame);
document.documentElement.dataset.ready = "";
window.loading?.done();

Object.defineProperty(window, "jellysnake", { value: { get truth() { return rules.truth; }, get lumps() { return rules.lumps; }, body, juice, picture, times } });
