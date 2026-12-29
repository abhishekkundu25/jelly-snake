import { createBody } from "./body";
import type { GameEvent } from "./contract";
import { createHand, type Ask } from "./hand";
import { createJuice } from "./juice";
import { forJuice, forPicture } from "./page/calm";
import { addFruits, edge, readBest, readJourney, treat, writeBest, writeWorlds } from "./page/keep";
import { createGain } from "./page/gain";
import { createPane } from "./page/pane";
import { createRow } from "./page/row";
import { createSigns, toWorld, type Ending } from "./page/signs";
import { nextPicture, warmUp } from "./page/warm";
import { createWash, type Spring } from "./page/wash";
import { createPicture } from "./picture";
import { createRules } from "./rules";
import { createSound } from "./sound";
import { worldOf, type FamilyId, type World } from "./worlds";
import { createJourney, LAST, openedBy, WAY } from "./worlds/journey";
import { fetchLook, isFetched } from "./worlds/looks";
import { createMeans } from "./worlds/means";

const PAGE = {
  /** After a bite nobody starts a new round for so many milliseconds: whoever still steers does not mean that. */
  guard: 400,
  /** Once the end has been seen for so long, a finger that begins to slide starts the next round too. */
  seen: 1500,
  /** So many milliseconds after the end, or after the loading snake has handed over, the worlds to come are made ready. */
  prepares: 350,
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
  /** A new world opens so many seconds after the end, when the number and what was said about it have been seen. */
  opens: 1.3,
  opensLast: 1.9,
  /** Or so many later, if its ground takes longer to compile. After that there is a late picture instead. */
  waits: 4,
};
/** The new picture comes through at every so many widths of the old snake, and is so large around the new one from the start. */
const SPRINGS = 3.5, AROUND = 1.7;

const query = new URLSearchParams(location.search);
/** Rounds that begin with a long snake or a made-up memory are only for looking at. */
const isLook = ["length", "best", "fruits", "treat"].some((name) => query.has(name));
const canvas = document.getElementById("scene") as HTMLCanvasElement;
/** All of the page but the notch and the home bar. */
const field = document.getElementById("field")!;
const newSeed = () => (query.has("seed") ? Number(query.get("seed")) : Math.floor(Math.random() * 2 ** 32));
const aspectNow = () => field.clientWidth / Math.max(1, field.clientHeight);
const newRules = () => createRules({ seed: roundSeed(), spares: edge.isNew() && !isLook, learns: treat.isNew() && !isLook, treated: query.has("treat"), aspect: (aspect = aspectNow()), taken: signs.places(), best: Math.max(best, readBest(), Number(query.get("best")) || 0), length: Number(query.get("length")) || undefined });

const wanted = WAY.find(({ family }) => family === query.get("world"))?.family;
/** Where the visit begins. Its look may be a file of its own, for which the loading snake waits. */
let first: FamilyId = wanted ?? "orchard";
await fetchLook(first).catch(() => (first = "orchard"));
const fruits = Number(query.get("fruits")) || 0, journey = createJourney(query.has("fruits") ? { fruits, worlds: openedBy(fruits) } : readJourney());
/** One number makes the world and the round in it. The first of each family is world 0, so its round needs a number of its own. */
const firstSeed = newSeed(), roundSeed = () => world.seed || firstSeed;
let world: World = worldOf(first, first !== "orchard" || query.has("seed") ? firstSeed : 0);
/** Eaten in this round and not yet counted. Where the next round is played, and where somebody wants to stay, if anywhere. */
let eaten = 0, coming: FamilyId = world.family, picked: FamilyId | null = null;
/** Worlds to go to next, made while the end is seen: some of them take a while to come out well. */
const ready = new Map<FamilyId, World>();
/** When a new world opens, or 0, and whether the next round is to be played in the one that lies there. */
let opensAt = 0, isEntered = false;
/** When the last world began to open. */
let lastAt = -Infinity;
/** The letters wait until the new picture has come to them. */
let areLettersOld = false;

/** `a`: the snake swims to the pointer. `b`: it swims the way the mouse is pushed. */
const kind = query.get("hand") === "b" ? "b" : "a";
document.documentElement.dataset.hand = kind;
const hand = createHand(kind), signs = createSigns(field), pane = createPane(field), gain = createGain(field), sound = createSound();
const row = createRow(document.getElementById("row")!, journey, {
  near: prepare,
  pick(family, at) {
    coming = picked = family;
    comeBack(), sound.unlock();
    hand.press(at);
  },
  closed: (missing) => signs.say(toWorld(missing)),
});
/** `best` is for whoever has no memory in the browser: a turned screen begins with new rules. */
let aspect = 0, best = 0, rules = newRules();
await nextPicture();
const body = createBody(), picture = createPicture(canvas), wash = createWash(canvas, picture), means = createMeans(picture);
await nextPicture();
const dyes = ({ look }: World) => look.colours.map(({ dye: [red, green, blue] }) => [red / 255, green / 255, blue / 255] as const);
const juice = createJuice(dyes(world));

let drawn = performance.now(), quietSince = drawn, bittenAt = 0, overAt = 0, idleAt = 0, fetchAt = 0, backAt = -Infinity, isAway = false, isFirst = true;
/** The shape of the screen, and whether it was turned in the middle of a round, which waits for a touch then. */
let isWide = innerWidth > innerHeight, isTurned = false;
/** A press that came too early after a bite, and counts a little later. */
let waiting: Ask | null = null;
const nothing: readonly GameEvent[] = [];
const times = { script: new Float32Array(600), count: 0 };

function resize(): void {
  wash.end();
  const { left, top, width, height } = field.getBoundingClientRect();
  picture.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio), { left, top, width, height });
  if (rules.truth.phase === "waiting" && aspectNow() !== aspect) rules = newRules();
  isFirst = true;
  if (isWide === innerWidth > innerHeight) return;
  isWide = !isWide;
  if (hand.used === "finger" && rules.truth.phase === "running") signs.turned((isTurned = true));
}

/** Everything becomes another world, in one picture. What lies on the ground stays there, in the new colours, or is gone. */
function enter(into: World, isClean: boolean): void {
  world = into;
  picture.enter(world.look);
  juice.paint(dyes(world), isClean);
  sound.enter(world.melody);
}
/** The same, washed over the picture that is seen now. */
function washOver(into: World, isClean: boolean): void {
  wash.end();
  picture.draw(0, rules.truth, rules.lumps, body, juice, nothing);
  picture.keep();
  signs.enter(null);
  areLettersOld = true;
  enter(into, isClean);
}
/** Makes a world that may come next. */
function prepare(family: FamilyId): void {
  if (!ready.has(family)) ready.set(family, worldOf(family, newSeed()));
}
function take(family: FamilyId): World {
  const taken = ready.get(family) ?? worldOf(family, newSeed());
  ready.delete(family);
  return taken;
}
/** Where the old snake has burst. */
function remains(): Spring[] {
  const { way, spacing, length } = rules.truth, every = Math.round(SPRINGS / spacing), springs: Spring[] = [];
  for (let i = Math.round(1 / spacing); i * spacing < length; i += every) springs.push(springAt(way[2 * i]!, way[2 * i + 1]!, 0));
  return springs;
}
function springAt(x: number, z: number, widths: number): Spring {
  const from = picture.toTable(0, 0), to = picture.toTable(innerWidth, innerHeight), point = innerWidth / (to.x - from.x);
  return { x: (x - from.x) * point, y: (z - from.z) * point, from: widths * point };
}
function open(): void {
  const isLast = coming === LAST;
  opensAt = 0, isEntered = true;
  if (isLast) lastAt = drawn;
  washOver(take(coming), false);
  wash.start(isLast ? wash.arms() : remains(), dyes(world).slice(0, -1), world.look.lamp.from, isLast ? "last" : "opening");
  signs.open(world);
  row.show({ fresh: coming });
}

/** Whether the last world opens at the end of this round. */
const isLastNear = () => journey.following === LAST && isFetched(LAST) && journey.toNext <= eaten;
/** Starts a round if that was asked for. Tells whether it did. */
function begin(now: number): boolean {
  const taken = hand.take(), ask = waiting && taken?.kind !== "press" ? waiting : taken, { phase } = rules.truth;
  waiting = null;
  if (!ask || phase === "running") return false;
  if (phase !== "waiting") {
    // A press is never steering, but it waits until the bite was seen. An arrow is, until the round is over, and so is a slide until it is clear that all has been seen.
    if (ask.kind === "press" ? ask.since < bittenAt : phase !== "over" || ask.since < (ask.kind === "slide" ? overAt + PAGE.seen : bittenAt + PAGE.guard)) return false;
    // The last world opens only once: whoever is in a hurry gets there sooner, but not past it, and not with the second half of a double click either.
    if (now < bittenAt + PAGE.guard || (phase === "bitten" && isLastNear())) return void (waiting = ask), false;
    if (opensAt && coming === LAST) return void (opensAt = 1), false;
    if (isEntered && ask.since < lastAt + PAGE.guard) return false;
    begun(ask.since);
    return true;
  }
  rules.restart(roundSeed(), true, world.look.treat.colour);
  return true;
}

/** Another round, in the world that has just opened, in the one that was picked, or in another one than the last. */
function begun(since: number): void {
  // Whoever does not wait for the last piece has the same as everybody else.
  const isEarly = rules.truth.phase === "bitten";
  if (isEarly) keepBest(rules.truth.score), arrive();
  // One that is not ready can wait, unless somebody wants to go just there.
  if (!isEntered && !opensAt && coming !== picked && !wanted && !means.isReady(coming)) coming = journey.next(world.family, Math.random, means.isReady);
  const stays = isEntered && coming === world.family;
  opensAt = 0, isEntered = false;
  const isWashing = wash.isOn, springs = stays ? [] : remains();
  if (!stays) washOver(take(coming), true);
  if (isEarly || aspectNow() !== aspect) rules = newRules();
  hand.fresh(since);
  rules.restart(roundSeed(), true, world.look.treat.colour);
  journey.played(world.family);
  if (!isLook) writeWorlds(journey.worlds);
  if (stays && !isWashing) return;
  const { head: { x, z, heading }, fruit } = rules.truth;
  for (const behind of [0, 2]) springs.push(springAt(x - behind * Math.cos(heading), z - behind * Math.sin(heading), AROUND));
  if (fruit) springs.push(springAt(fruit.x, fruit.z, fruit.radius));
  if (stays) wash.hurry(springs);
  else wash.start(springs, dyes(world).slice(0, -1), world.look.lamp.from, "quick");
}

function keepBest(score: number): void {
  best = Math.max(best, score);
  if (!isLook) writeBest(best);
}
/** Counts what was eaten and tells what the end shows of the worlds. */
function arrive(): Ending {
  count();
  const isAlone = journey.open.length < 2, { following } = journey, opens = following && isFetched(following) ? journey.arrive() : null;
  if (opens) {
    ready.set(opens, worldOf(opens, 0));
    picked = null, opensAt = drawn + 1000 * (opens === LAST ? PAGE.opensLast : PAGE.opens);
    if (!isLook) writeWorlds(journey.worlds);
  }
  coming = opens ?? picked ?? (wanted && isFetched(wanted) ? wanted : journey.next(world.family, Math.random, isFetched));
  // Nobody goes elsewhere just before the last one opens.
  row.show({ hidden: opens, picked, isHeld: opens === LAST });
  return { name: isAlone && !wanted ? "" : world.name, toNext: journey.toNext };
}
function count(): void {
  journey.eaten(isLook ? journey.fruits + eaten : addFruits(eaten, journey.fruits));
  eaten = 0;
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (isAway) return;
  if (isTurned && !isFirst) return;
  const hasBegun = begin(now), { phase } = rules.truth;
  const isIdle = (phase === "waiting" || phase === "over") && now > idleAt;
  if (isIdle || now > fetchAt) {
    const soon = [coming, wanted, journey.following, ...journey.open];
    fetchAt = now + 1000;
    if (isIdle) means.compile(soon);
    means.fetch(soon, now);
  }
  if (phase === "over" && opensAt && now > opensAt && (means.isReady(coming) || now > opensAt + 1000 * PAGE.waits)) open();
  else if (phase === "over" && isIdle) prepare(coming);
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
  wash.step(dt);
  picture.lookAt(truth.phase === "waiting" && hand.used !== "finger" && isSeen ? picture.toTable(mouse.x, mouse.y) : null);
  picture.draw(dt, truth, lumps, body, juice, forPicture(events));
  pane.show(dt, truth, picture.toTable);
  if (areLettersOld) {
    const { x, y } = signs.middle();
    // While the last world turns in there are none.
    if (!(isEntered && world.family === LAST ? wash.isOn : wash.covers(x, y))) areLettersOld = false, signs.enter(world);
  }
  let ending: Ending | null = null;
  for (const event of events) {
    if (event.kind === "gulp") eaten++, gain.show(event.fruit, picture.toTable);
    if (event.kind === "treat" && !isLook) treat.knows();
    if (event.kind === "bitten") bittenAt = now;
    if (event.kind === "thrown") edge.knows(), hand.yield(picture.toTable);
    if (event.kind !== "over") continue;
    overAt = now;
    idleAt = now + PAGE.prepares;
    keepBest(truth.best);
    ending = arrive();
    document.exitPointerLock?.();
  }
  signs.uses(hand.used);
  signs.show(dt, truth, events, ending);
  document.body.classList.toggle("last", isEntered && wash.isOn && world.family === LAST);
  times.script[times.count++ % times.script.length] = performance.now() - before;
}

function leave(): void {
  isAway = true;
  hand.drop();
  fingers.clear();
  sound.rest();
  if (!isLook) writeBest(rules.truth.score);
  count();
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
picture.enter(world.look), sound.enter(world.melody);
await warmUp({ body, juice, picture }, () => rules.truth);
// So that nothing of it is new when it counts. The letters come with the first picture.
washOver(world, true);
wash.start([springAt(0, 0, 0)], dyes(world), world.look.lamp.from, "quick");
picture.draw(0, rules.truth, rules.lumps, body, juice, nothing);
wash.end();
// What was done to the loading snake is not meant for this one.
hand.take();
idleAt = fetchAt = performance.now() + 2 * PAGE.prepares;
requestAnimationFrame(frame);
document.documentElement.dataset.ready = "";
window.loading?.done();

Object.defineProperty(window, "jellysnake", { value: { way: WAY, get world() { return world; }, get truth() { return rules.truth; }, get lumps() { return rules.lumps; }, body, juice, picture, wash, times } });
