import type { GameEvent, Lump, SnakeBody, Truth } from "../contract";
import type { Melody } from "../worlds/world";
import { score } from "./score";

const key = "jelly-snake.muted";

export function createSound() {
  let muted = false, unlocked = false, awake = false;
  let ctx: AudioContext | undefined, music: ReturnType<typeof score> | undefined;
  let melody: Melody | undefined;
  let phase: Truth["phase"] = "waiting";
  let timer = 0, lastEnd = 0, near = false;
  try { muted = localStorage.getItem(key) === "1"; } catch {}

  function open() {
    if (ctx || muted || document.hidden) return;
    try {
      ctx = new AudioContext({ latencyHint: "interactive" });
      music = score(ctx, melody);
      void ctx.suspend().catch(() => {});
    } catch { /* The page can still play without an audio device. */ }
  }

  function sleep() {
    clearTimeout(timer);
    awake = false;
    if (ctx) void ctx.suspend().catch(() => {});
  }

  function wake(end: number) {
    if (!ctx) return;
    if (!awake) {
      awake = true;
      void ctx.resume().catch(() => { awake = false; });
    }
    lastEnd = end;
    clearTimeout(timer);
    timer = window.setTimeout(sleep, 1000 + 1000 * Math.max(0, end - ctx.currentTime));
  }

  function rest() {
    if (!ctx) return;
    music?.clear(ctx.currentTime, true);
    lastEnd = 0;
    near = false;
    sleep();
  }

  function unlock() {
    if (muted || document.hidden) return;
    open();
    if (!ctx) return;
    if (!unlocked || ctx.state !== "running") {
      unlocked = true;
      awake = false;
      wake(Math.max(lastEnd, ctx.currentTime));
    }
  }

  open();
  document.addEventListener("visibilitychange", () => { if (document.hidden) rest(); });

  return {
    unlock, rest,
    enter(next: Melody) {
      melody = next;
      music?.enter(next);
    },
    opened(next: Melody) {
      if (muted || !unlocked || !ctx || !music || document.hidden) return;
      wake(music.opened(ctx.currentTime + .004, next));
    },
    get muted() { return muted; },
    set muted(value: boolean) {
      muted = value;
      try { localStorage.setItem(key, value ? "1" : "0"); } catch {}
      if (value) rest();
      else unlock();
    },
    hear(dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, events: readonly GameEvent[]) {
      // The click to play again may be the first gesture that unlocks sound.
      const previous = phase;
      phase = truth.phase;
      if (muted || !unlocked || !ctx || !music || document.hidden || dt === 0) return;
      const end = music.hear(ctx.currentTime + .004, dt, truth, lumps, body, events, previous);
      if (end > lastEnd) wake(end);
      // Give a sleeping device the last half second of the approach to start up.
      const { fruit, head } = truth;
      const close = truth.phase === "running" && !!fruit &&
        Math.hypot(head.x - fruit.x, head.z - fruit.z) < head.speed * .55 + fruit.radius + .55;
      if (close && !near && lastEnd <= ctx.currentTime) wake(ctx.currentTime);
      near = close;
    },
  };
}
