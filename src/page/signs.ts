import type { GameEvent, Truth } from "../contract";
import type { Hand } from "../hand";
import type { Taken } from "../rules";
import { isCalm } from "./calm";
import { createSouvenir } from "./souvenir";

/** So close to the best the number starts to glow. */
const NEAR = 5;

/** The ground at each place, for the bars that a phone shows around the page. */
const BARS = ["#f8eedf", "#feb9bd", "#8ad7e8", "#111936", "#481323"];

/** The number, the one line and the button for the sound. */
export function createSigns(field: HTMLElement) {
  const root = document.getElementById("score")!, line = document.getElementById("line")!, button = document.getElementById("sound")!, next = document.getElementById("next")!, corner = document.getElementById("corner")!;
  const souvenir = createSouvenir(document.getElementById("save")!);
  const number = root.querySelector("b")!, best = root.querySelector("i")!;
  let phase = "", shown = "", shownBest = -1, glow = "", counted = 0, counting = 0;
  const say = (text: string) => {
    if (text !== shown) number.textContent = shown = text;
  };
  /** What to do next, said in the words of what was used last. */
  let used: Hand["used"] = matchMedia("(pointer: coarse)").matches ? "finger" : "mouse", isTurned = false;
  const tell = () => {
    const isWaiting = phase === "waiting" || phase === "";
    next.textContent = isTurned ? "Touch to go on" : isWaiting ? (used === "finger" ? "Slide to play" : "Click to play") : `${{ mouse: "Click", keys: "Space", finger: "Tap" }[used!]} for another`;
    next.className = isWaiting && used === "finger" ? "slides" : "";
  };
  /** The sentence of the first screen stays for so long into the first round, in seconds. */
  let reads = 2.5;
  const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
  const go = (place: number) => {
    document.body.dataset.place = String(place);
    bar.content = BARS[place]!;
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
    show(dt: number, truth: Truth, events: readonly GameEvent[]): void {
      const { score, length } = truth;
      souvenir.drawn(shown);
      if (truth.phase !== phase) {
        // What was said about the last round is gone at once, or it would jump to where the first line stands.
        if (phase === "over") line.textContent = "";
        document.body.className = phase = truth.phase;
        tell();
      }
      for (const event of events) {
        // The dish turns dark at the third place: the letters over it go with it.
        if (event.kind === "start") go(0);
        if (event.kind === "place") go(event.step);
        if (event.kind === "bitten") counted = 0, counting = event.time;
        if (event.kind === "over") line.textContent = event.isBest ? "New best" : `${event.missing} more for your best`;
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
