import { createBody } from "./body";
import type { GameEvent } from "./contract";
import { createHand } from "./hand";
import { createJuice } from "./juice";
import { forJuice, forPicture } from "./page/calm";
import { readBest, writeBest } from "./page/keep";
import { createSigns } from "./page/signs";
import { nextPicture, warmUp } from "./page/warm";
import { COLOURS, createPicture } from "./picture";
import { createRules } from "./rules";
import { createSound } from "./sound";

const PAGE = {
  /** After a bite nobody starts a new round for so many milliseconds: whoever still steers does not mean that. */
  guard: 400,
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
const newRules = () => createRules({ seed: newSeed(), aspect: (aspect = aspectNow()), taken: signs.places(), best: Math.max(best, readBest(), Number(query.get("best")) || 0), length: Number(query.get("length")) || undefined });

/** `a`: the snake swims to the pointer. `b`: it swims the way the mouse is pushed. */
const kind = query.get("hand") === "b" ? "b" : "a";
document.documentElement.dataset.hand = kind;
const hand = createHand(kind), signs = createSigns(field), sound = createSound();
/** `best` is for whoever has no memory in the browser: a turned screen begins with new rules. */
let aspect = 0, best = 0, rules = newRules();
await nextPicture();
const body = createBody(), picture = createPicture(canvas);
await nextPicture();
const juice = createJuice(COLOURS.map(({ dye: [red, green, blue] }) => [red / 255, green / 255, blue / 255]));

let drawn = performance.now(), quietSince = drawn, bittenAt = 0, backAt = -Infinity, isAway = false, isFirst = true;
/** Whether the last hand was a finger. */
let isTouch = false;
const nothing: readonly GameEvent[] = [];
const times = { script: new Float32Array(600), count: 0 };

function resize(): void {
  const { left, top, width, height } = field.getBoundingClientRect();
  picture.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio), { left, top, width, height });
  if (rules.truth.phase === "waiting" && aspectNow() !== aspect) rules = newRules();
  isFirst = true;
}

/** Starts a round if that was asked for. Tells whether it did. */
function begin(): boolean {
  const ask = hand.take(), { phase } = rules.truth;
  if (!ask || phase === "running") return false;
  // Only a click may lock the mouse, and a push needs a mouse without an end.
  if (ask.kind === "move" && kind === "b" && !isTouch) return false;
  if (phase !== "waiting") {
    // A click or a tap is never steering. An arrow is, until the round is over and was to be seen.
    if (ask.kind === "move" || ask.since < bittenAt + PAGE.guard || (ask.kind === "arrow" && phase !== "over")) return false;
    if (aspectNow() !== aspect) rules = newRules();
    hand.fresh(ask.since);
  }
  rules.restart(newSeed(), true);
  return true;
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (isAway) return;
  const hasBegun = begin(), { phase } = rules.truth;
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
  if (phase === "running" && back < PAGE.going) dt *= Math.max(0, (back - PAGE.still) / (PAGE.going - PAGE.still));

  const wish = hand.wish(now, rules.truth, picture.toTable);
  const events = dt > 0 ? rules.step(dt, wish) : nothing, { truth, lumps } = rules;
  body.step(dt, truth, lumps, events);
  juice.step(dt, truth, lumps, body, forJuice(events));
  sound.hear(dt, truth, lumps, body, events);
  picture.draw(dt, truth, lumps, body, juice, forPicture(events));
  signs.show(dt, truth, events);
  for (const event of events) {
    if (event.kind === "bitten") bittenAt = now;
    if (event.kind !== "over") continue;
    ({ best } = truth);
    if (!isLook) writeBest(best);
    document.exitPointerLock?.();
  }
  times.script[times.count++ % times.script.length] = performance.now() - before;
}

function leave(): void {
  isAway = true;
  hand.drop();
  sound.rest();
  if (!isLook) writeBest(rules.truth.score);
}
function comeBack(): void {
  if (!isAway || document.hidden) return;
  isAway = false;
  isFirst = true;
  drawn = backAt = performance.now();
}

/** Where the mouse is, or would be if the screen had no end: while it is locked only its motion is told. */
const mouse = { x: 0, y: 0, clientX: NaN, clientY: NaN };
function pushMouse({ clientX, clientY, movementX, movementY }: PointerEvent): void {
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

addEventListener("pointermove", (event) => {
  if (event.pointerType === "mouse") {
    pushMouse(event);
    hand.mouse(mouse.x, mouse.y, event.timeStamp);
  } else if (event.isPrimary) hand.touch("move", event.clientX, event.clientY, event.timeStamp);
});
addEventListener("pointerdown", (event) => {
  comeBack();
  isTouch = event.pointerType !== "mouse";
  signs.isTouched(isTouch);
  if (!event.isPrimary || signs.button.contains(event.target as Node)) return;
  sound.unlock();
  if (event.pointerType === "mouse") {
    void lockMouse();
    hand.click(event.timeStamp);
  }
  else hand.touch("down", event.clientX, event.clientY, event.timeStamp);
});
for (const name of ["pointerup", "pointercancel"] as const)
  addEventListener(name, (event) => {
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    sound.unlock();
    if (name === "pointercancel") hand.drop();
    else hand.touch("up", event.clientX, event.clientY, event.timeStamp);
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
window.loading?.done();

Object.defineProperty(window, "jellysnake", { value: { get truth() { return rules.truth; }, get lumps() { return rules.lumps; }, body, juice, picture, times } });
