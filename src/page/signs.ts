import type { GameEvent, Truth } from "../contract";
import type { Hand } from "../hand";
import type { Taken } from "../rules";
import type { World } from "../worlds";
import { LAST, nameOf } from "../worlds/journey";
import { isCalm } from "./calm";
import { createSouvenir } from "./souvenir";

/** So close to the best the number starts to glow. */
const NEAR = 5;
/** So few fruits before it a new world is told of. */
const SOON = 15;
export const toWorld = (missing: number): string => (missing ? `${missing} ${missing === 1 ? "fruit" : "fruits"} to a new world` : "One more round to a new world");

/** What the page tells of the worlds at the end of a round. */
export interface Ending { /** Not told while there is only one. */ readonly name: string; /** Fruits until the next one opens. */ readonly toNext: number }

/** The number, the one line and the button for the sound. */
export function createSigns(field: HTMLElement) {
  const root = document.getElementById("score")!, line = document.getElementById("line")!, button = document.getElementById("sound")!, next = document.getElementById("next")!, corner = document.getElementById("corner")!, name = document.getElementById("name")!;
  const souvenir = createSouvenir(document.getElementById("save")!);
  const number = root.querySelector("b")!, best = root.querySelector("i")!;
  let phase = "", shown = "", shownBest = -1, glow = "", counted = 0, counting = 0;
  const say = (text: string) => {
    if (text !== shown) number.textContent = shown = text;
  };
  /** What to do next, said in the words of what was used last. */
  let used: Hand["used"] = matchMedia("(pointer: coarse)").matches ? "finger" : "mouse", isTurned = false, goes = "for another", world: World | null = null, place = 0;
  const tell = () => {
    const isWaiting = phase === "waiting" || phase === "";
    next.textContent = isTurned ? "Touch to go on" : isWaiting ? (used === "finger" ? "Slide to play" : "Click to play") : `${{ mouse: "Click", keys: "Space", finger: "Tap" }[used!]} ${goes}`;
    next.className = isWaiting && used === "finger" ? "slides" : "";
  };
  /** The sentence of the first screen stays for so long into the first round, in seconds. */
  let reads = 2.5;
  const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
  const go = (to: number) => {
    place = to;
    if (!world) return;
    const { letters, halo, bar: ground } = world.look.ink[place]!, { style } = document.body;
    style.setProperty("--ink", letters), style.setProperty("--halo", halo);
    // Pale mist on dark ground is seen sooner than shade on pale ground.
    style.setProperty("--mist", parseInt(letters.slice(1, 3), 16) > 127 ? "27%" : "38%");
    bar.content = ground;
  };
  /** The number is jelly too: pushed flat by what falls on it, it jumps up and comes to rest. */
  const hop = (by: number) => {
    if (isCalm()) return;
    const far = by > 1 ? 1.8 : 1, at = (x: number, y: number) => ({ transform: `scale(${1 + x * far}, ${1 + y * far})` });
    number.animate([at(0, 0), { ...at(0.10, -0.13), offset: 0.16 }, { ...at(-0.07, 0.15), offset: 0.38 }, { ...at(0.035, -0.05), offset: 0.62 }, { ...at(-0.012, 0.018), offset: 0.82 }, at(0, 0)], { duration: 380 + 120 * far, easing: "ease-in-out" });
  };
  let last = 0;
  tell();
  document.documentElement.dataset.first = "";
  return {
    button,
    /** What was used last. */
    uses(now: Hand["used"]): void {
      if (now === null || now === used) return;
      used = now;
      tell();
    },
    /** The screen was turned in the middle of a round, which waits. */
    turned(is: boolean): void {
      isTurned = is;
      document.documentElement.toggleAttribute("data-turned", is);
      tell();
    },
    /** Where the number and the button are, as parts of the field. */
    places(): Taken[] {
      const all = field.getBoundingClientRect();
      return [corner, button].map((sign) => {
        const own = sign.getBoundingClientRect();
        return { left: (own.left - all.left) / all.width, top: (own.top - all.top) / all.height, right: (own.right - all.left) / all.width, bottom: (own.bottom - all.top) / all.height };
      });
    },
    /** The letters go with the ground. Without a world they stay as they are, since another one is still on its way to them. */
    enter(into: World | null): void {
      world = into;
      go(place);
    },
    /** The middle of the number, in points of the page. */
    middle(): { x: number; y: number } {
      const { left, top, width, height } = number.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    },
    /** Another line than usual. */
    say(text: string): void { line.textContent = text; },
    /** A new world has opened, and is what lies there now. */
    open({ family }: World): void {
      go(0);
      name.textContent = "";
      line.textContent = `${family === LAST ? "The last world" : "New world"}: ${nameOf(family)}`;
      goes = "to go there";
      tell();
      // Told a little later, as at the end.
      next.getAnimations().forEach((animation) => (animation.cancel(), animation.play()));
    },
    show(dt: number, truth: Truth, events: readonly GameEvent[], ending: Ending | null): void {
      const { score, length } = truth;
      souvenir.drawn(shown);
      if (truth.phase !== phase) {
        // What was said about the last round is gone at once, or it would jump to where the first line stands.
        if (phase === "over") line.textContent = name.textContent = "", (goes = "for another");
        document.body.className = phase = truth.phase;
        tell();
      }
      for (const event of events) {
        if (event.kind === "start") go(0);
        if (event.kind === "place") go(event.step);
        if (event.kind === "bitten") counted = 0, counting = event.time;
        if (event.kind === "over") {
          const isNear = !event.isBest && event.missing > NEAR && !!ending && ending.toNext > 0 && ending.toNext <= SOON;
          line.textContent = event.isBest ? "New best" : isNear ? toWorld(ending.toNext) : `${event.missing} more for your best`;
          name.textContent = ending?.name ?? "";
        }
      }
      if (reads > 0 && phase !== "waiting" && ((reads -= dt) <= 0 || phase !== "running")) (reads = 0), document.documentElement.removeAttribute("data-first");
      if (phase === "bitten") {
        counted += dt;
        say(String(Math.min(score, Math.floor((score + 1) * (counted / counting)))));
      } else {
        say(String(score));
        if (phase === "running" && score > last) hop(score - last);
        last = score;
      }
      if (phase !== "over" && truth.best !== shownBest) {
        shownBest = truth.best;
        best.textContent = shownBest ? `best ${shownBest}` : "";
      }
      const is = phase === "waiting" || !truth.best || !length ? "" : score > truth.best ? "passed" : truth.best - score <= NEAR && phase === "running" ? "near" : "";
      if (is !== glow) root.className = glow = is;
    },
    speaker(isMuted: boolean): void {
      button.setAttribute("aria-label", isMuted ? "Sound on" : "Sound off");
      button.innerHTML = `<svg viewBox="0 0 20 20"><path d="M3 8v4h3l4 3.5v-11L6 8z"/><path d="${isMuted ? "m13.5 8 4 4m0-4-4 4" : "M13 7.5a3.6 3.6 0 0 1 0 5M15.3 5.2a7 7 0 0 1 0 9.6"}"/></svg>`;
    },
  };
}
