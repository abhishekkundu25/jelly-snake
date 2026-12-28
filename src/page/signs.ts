import type { GameEvent, Truth } from "../contract";
import type { Taken } from "../rules";

/** So close to the best the number starts to glow. */
const NEAR = 5;

/** The number, the one line and the button for the sound. */
export function createSigns(field: HTMLElement) {
  const root = document.getElementById("score")!, line = document.getElementById("line")!, button = document.getElementById("sound")!, next = document.getElementById("next")!, corner = document.getElementById("corner")!;
  const number = root.querySelector("b")!, best = root.querySelector("i")!;
  let phase = "", shown = "", shownBest = -1, glow = "", counted = 0, counting = 0;
  const say = (text: string) => {
    if (text !== shown) number.textContent = shown = text;
  };
  /** What to do next. The first screen only tells whoever has to click there. */
  let press = "Click";
  const isTouched = (is: boolean) => {
    press = is ? "Tap" : "Click";
    next.textContent = `${press} ${phase === "over" ? "for another" : "to play"}`;
  };
  isTouched(matchMedia("(pointer: coarse)").matches);
  return {
    button, isTouched,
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
      if (truth.phase !== phase) {
        document.body.className = phase = truth.phase;
        isTouched(press === "Tap");
      }
      for (const event of events) {
        // The dish turns dark at the third place: the letters over it go with it.
        if (event.kind === "start") document.body.dataset.place = "0";
        if (event.kind === "place") document.body.dataset.place = String(event.step);
        if (event.kind === "bitten") counted = 0, counting = event.time;
        if (event.kind === "over") line.textContent = event.isBest ? "New best" : `${event.missing} more for your best`;
      }
      if (phase === "bitten") {
        counted += dt;
        say(String(Math.min(score, Math.floor((score + 1) * (counted / counting)))));
      } else say(String(score));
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
