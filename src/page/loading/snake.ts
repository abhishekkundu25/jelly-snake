// A small snake of springs that eats a drop for each part of the game that has arrived. It lies along one line: `a` goes the
// way it looks, `v` across, in widths, and 0 is where the head of the real snake will be.
import { HEAD } from "../../picture/colours";

/** What it eats, in turn. */
const ROW = [0, 2, 4, 1, 3, 5, 0, 4] as const;
export const PARTS = ROW.length;

/** The real snake: from the tip of its nose to its tail, and half its width. */
const REAL = { tip: 0.5, long: 4.4, half: 0.59 } as const;
const SMALL = { tip: -1.3, long: 2.1, size: 0.5 } as const;
const NODES = 24;
/** So much of it, in drops, keeps its own colour. */
const OWN = 1.5;
/** The next drop lies so far from the nose, and the others that far apart. */
const AWAY = 0.72, APART = 0.8;
const STEP = 1 / 240;

export interface Drop { readonly colour: number; a: number; speed: number; high: number; rise: number; squash: number; squashing: number; hopIn: number; goal: number }
interface Lump { at: number; readonly colour: number }

export interface Snake {
  readonly drops: readonly Drop[];
  readonly tip: number;
  readonly long: number;
  /** 1 is the real one. */
  readonly size: number;
  /** How far shut the eyes are. */
  readonly lid: number;
  /** It has its own colour again, and lies as the real one does. */
  readonly isReal: boolean;
  /** The colours it wears, from the head on, and what is on its way through it: widths behind the nose. */
  readonly worn: readonly number[];
  readonly lumps: readonly { readonly at: number; readonly colour: number }[];
  /** At a part of its length: how far aside, half the width, and the place in `worn`, which goes from one to the next. */
  aside(part: number): number;
  half(part: number): number;
  place(part: number): number;
  /** Another part of the game is there. */
  feed(): void;
  /** All of it is: what is left is eaten quickly. */
  finish(): void;
  /** A finger at a place, which moves so fast. */
  poke(a: number, v: number, speedA: number, speedV: number): void;
  step(dt: number): void;
}

export function createSnake(isCalm: boolean): Snake {
  const aside = new Float64Array(NODES), asideSpeed = new Float64Array(NODES), swell = new Float64Array(NODES), swellSpeed = new Float64Array(NODES);
  const drops: Drop[] = ROW.map((colour, i) => ({ colour, a: SMALL.tip + AWAY + i * APART, speed: 0, high: 0, rise: 0, squash: 0, squashing: 0, hopIn: Infinity, goal: 0 }));
  const worn: number[] = [HEAD], lumps: Lump[] = [];
  let waiting = 0, sinceBite = 1, isFinishing = false, bitten = 0, grown = 0, bigger = 0, lunge = 0, washed = 0;
  let tip: number = SMALL.tip, tipSpeed = 0, tail: number = SMALL.tip - SMALL.long, tailSpeed = 0;
  let restless = 0.5, joy = 0, blink = 2.2, seed = 5, due = 0;
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const between = (from: number, to: number, part: number): number => from + (to - from) * part;
  const at = (list: Float64Array, part: number): number => {
    const x = Math.max(0, Math.min(NODES - 1.001, part * (NODES - 1))), i = Math.floor(x);
    return between(list[i]!, list[i + 1]!, x - i);
  };
  const size = (): number => between(SMALL.size, 1, bigger);
  const rest = (): number => between(SMALL.long, REAL.long, bigger);
  const kick = (list: Float64Array, part: number, strength: number, wide = 0.12): void => {
    for (let i = 0; i < NODES; i++) list[i]! += strength * Math.exp(-(((i / (NODES - 1) - part) / wide) ** 2));
  };

  function bite(): void {
    const drop = drops.shift()!;
    waiting--, bitten++, sinceBite = 0, joy = 1;
    lumps.push({ at: 0.35, colour: drop.colour });
    if (isCalm) return;
    lunge = 0.07;
    kick(swellSpeed, 0, 3.4), kick(asideSpeed, 0.15, (bitten % 2 ? 1 : -1) * 1.5, 0.25);
    drops.forEach((other, i) => (other.hopIn = 0.03 + 0.035 * i));
  }

  /** Nothing has come for a while: it stirs, and leans over to what lies before it. */
  function stir(): void {
    restless = 0.9 + 1.1 * random();
    if (random() < 0.55) {
      lunge = 0.09, tipSpeed += 1.6;
      if (drops[0]) drops[0].squashing += 4;
    } else kick(asideSpeed, random() < 0.5 ? 0.95 : 0.4, (random() < 0.5 ? -1 : 1) * (2 + 1.5 * random()), 0.22);
    kick(swellSpeed, 0.05, 1.6);
  }

  function tick(dt: number): void {
    sinceBite += dt, joy = Math.max(0, joy - dt / 0.4), lunge = Math.max(0, lunge - dt), blink -= dt;
    if (blink < -0.15 || isFinishing) blink = 2 + 3 * random();
    if (waiting > 0 && sinceBite > (isFinishing ? 0.032 : 0.17)) bite();
    else if (!isCalm && !waiting && !isFinishing && drops.length && (restless -= dt) < 0) stir();

    // It gets on with each bite, and longer and thicker when that has come to its tail.
    const goal = between(SMALL.tip, REAL.tip, bitten / PARTS) + (lunge > 0 ? 0.55 : 0);
    const [pull, drag, pullTail, dragTail] = isFinishing ? [1100, 60, 1100, 54] : [420, isCalm ? 52 : 26, 230, isCalm ? 30 : 13];
    tipSpeed += (pull * (goal - tip) - drag * tipSpeed) * dt, tip += tipSpeed * dt;
    tailSpeed += (pullTail * (tip - rest() - tail) - dragTail * tailSpeed) * dt, tail += tailSpeed * dt;
    const was = grown;
    for (let i = lumps.length - 1; i >= 0; i--) {
      const lump = lumps[i]!;
      lump.at += (isFinishing ? 24 : 7) * dt;
      if (lump.at < tip - tail - 0.35 * size()) continue;
      lumps.splice(i, 1), worn.push(lump.colour);
      if (!isCalm) kick(swellSpeed, 1, 4), kick(asideSpeed, 1, worn.length % 2 ? 2.4 : -2.4, 0.2);
    }
    grown += (worn.length - 1 - grown) * (1 - Math.exp(-dt * (isFinishing ? 26 : 12)));
    bigger += (grown - was) / PARTS;
    if (isFinishing && !drops.length && lumps.length < 2) washed = Math.min(1, washed + dt / 0.2), bigger += (1 - bigger) * (1 - Math.exp(-dt * 30));

    const damped = Math.exp(-dt * (isCalm || washed > 0 ? 30 : 6.5));
    for (let i = 0; i < NODES; i++) {
      const part = i / (NODES - 1), before = Math.max(0, i - 1), after = Math.min(NODES - 1, i + 1);
      let bulge = 0;
      for (const { at: place } of lumps) bulge += 0.30 * Math.exp(-(((part * (tip - tail) - place) / (0.42 * size())) ** 2));
      asideSpeed[i]! += (3400 * (aside[before]! + aside[after]! - 2 * aside[i]!) - (i < 3 ? 500 : 90) * aside[i]!) * dt;
      swellSpeed[i]! += (5200 * (swell[before]! + swell[after]! - 2 * swell[i]!) + 620 * (bulge - swell[i]!)) * dt;
      asideSpeed[i]! *= damped, swellSpeed[i]! *= damped;
    }
    for (let i = 0; i < NODES; i++) aside[i]! += asideSpeed[i]! * dt, swell[i]! += swellSpeed[i]! * dt;

    drops.forEach((drop, i) => {
      if ((drop.hopIn -= dt) < 0) drop.hopIn = Infinity, drop.rise = 2.2, drop.squashing = 3;
      const wish = between(SMALL.tip, REAL.tip, bitten / PARTS) + AWAY + i * APART;
      // It gets on only while it is in the air.
      if (drop.high > 0 || isCalm || isFinishing || Math.abs(wish - drop.a) < 0.1) drop.a += (wish - drop.a) * (1 - Math.exp(-dt * (isFinishing ? 40 : 18)));
      drop.rise -= 26 * dt, drop.high += drop.rise * dt;
      if (drop.high < 0) {
        if (drop.rise < -0.5) drop.squashing -= 1.6 * -drop.rise;
        drop.high = 0, drop.rise = Math.max(0, -0.3 * drop.rise - 0.2);
      }
      drop.squashing += (-900 * drop.squash - 10 * drop.squashing) * dt, drop.squash += drop.squashing * dt;
    });
  }

  return {
    drops, worn, lumps,
    get tip() { return tip; },
    get long() { return tip - tail; },
    get size() { return size(); },
    get lid() { return Math.max(blink < 0 ? Math.sin((-blink / 0.15) * Math.PI) : 0, 0.28 * joy); },
    get isReal() { return washed === 1 && Math.abs(tip - tail - REAL.long) < 0.12 && Math.abs(tip - REAL.tip) < 0.04; },
    aside: (part) => at(aside, part),
    half(part) {
      const long = tip - tail, s = part * long, width = size() * Math.sqrt(Math.min(1.3, Math.max(0.6, rest() / long)));
      const nose = Math.min(1, s / (0.5 * size())), end = Math.min(1, (long - s) / Math.min(2.2 * size(), 0.6 * long));
      return REAL.half * width * (1 + at(swell, part)) * (1 - 0.06 * part) * Math.sqrt(Math.max(0, 1 - (1 - nose) ** 2)) * Math.sqrt(Math.max(0, 1 - (1 - end) ** 2));
    },
    place: (part) => part * (OWN + grown) - washed * (grown + 0.8) - OWN + 0.5,
    feed() {
      if (waiting < drops.length) waiting++;
    },
    finish() {
      isFinishing = true, waiting = drops.length;
    },
    poke(a, v, speedA, speedV) {
      const part = (tip - a) / (tip - tail), off = v - at(aside, Math.max(0, Math.min(1, part)));
      if (part > -0.15 && part < 1.15 && Math.abs(off) < 1.1 * size()) {
        const strong = Math.max(-9, Math.min(9, 0.35 * speedV - 2.2 * Math.sign(off || 1)));
        kick(asideSpeed, part, strong, 0.13), kick(swellSpeed, part, -2.5, 0.1);
        tailSpeed += 0.05 * Math.max(-20, Math.min(20, speedA));
      }
      for (const drop of drops) if (Math.hypot(a - drop.a, v) < 0.5 && drop.high === 0) drop.rise = 2.4, drop.squashing = 4;
    },
    step(dt) {
      for (due += dt; due >= STEP; due -= STEP) tick(STEP);
    },
  };
}
