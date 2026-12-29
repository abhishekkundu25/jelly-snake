import type { Fruit } from "../contract";
import { isCalm } from "./calm";

type ToTable = (x: number, y: number) => { readonly x: number; readonly z: number };

/** So many widths above it, clear of the head. */
const ABOVE = 1;

/** What a treat has given, for a moment, where it was eaten. */
export function createGain(field: HTMLElement) {
  const sign = document.createElement("b");
  sign.id = "gain", sign.ariaHidden = "true";
  field.append(sign);
  return {
    show({ x, z, treat }: Fruit, toTable: ToTable): void {
      if (!treat) return;
      const from = toTable(0, 0), to = toTable(1000, 1000), point = 1000 / (to.x - from.x), { left, top, width, height } = field.getBoundingClientRect();
      sign.textContent = `+${treat.worth}`;
      // The more it is, the larger. Never cut by the edge of the screen.
      sign.style.fontSize = `calc(var(--number) * ${0.8 + 0.16 * treat.worth})`;
      const half = sign.offsetWidth / 2 + 8, high = sign.offsetHeight + 8, within = (at: number, least: number, most: number) => Math.max(least, Math.min(most, at));
      sign.style.left = `${within(point * (x - from.x) - left, half, width - half)}px`;
      sign.style.top = `${within(point * (z - ABOVE - from.z) - top, high + 30, height - 8)}px`;
      const at = (up: number, wide: number, tall: number, opacity = 1) => ({ transform: `translate(-50%, -100%) translateY(${-up}px) scale(${wide}, ${tall})`, opacity });
      sign.getAnimations().forEach((animation) => animation.cancel());
      if (isCalm()) sign.animate([at(20, 1, 1), { ...at(20, 1, 1), offset: 0.8 }, at(20, 1, 1, 0)], 1300);
      else sign.animate([at(0, 0.2, 0.2, 0), { ...at(16, 1.22, 0.86), offset: 0.12 }, { ...at(20, 0.92, 1.12), offset: 0.22 }, { ...at(20, 1.03, 0.97), offset: 0.32 }, { ...at(20, 1, 1), offset: 0.4 }, { ...at(26, 1, 1), offset: 0.75 }, at(40, 1, 1, 0)], { duration: 1300, easing: "ease-out" });
    },
  };
}
