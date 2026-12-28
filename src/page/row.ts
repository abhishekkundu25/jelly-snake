import { worldOf, type FamilyId } from "../worlds";
import { isFetched } from "../worlds/looks";
import { LAST, nameOf, WAY, type Journey } from "../worlds/journey";
import type { Colour } from "../picture/colours";

const far = ({ dye: a }: Colour, { dye: b }: Colour): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The head of the snake and the two juices that differ most from it and from each other. */
function three(colours: readonly Colour[]): Colour[] {
  const some = [colours.at(-1)!];
  while (some.length < 3) some.push(colours.reduce((best, one) => (Math.min(...some.map((had) => far(one, had))) > Math.min(...some.map((had) => far(best, had))) ? one : best)));
  return some;
}

/** A finger may slip so far, in points. */
const SLIPS = 40;

/** The worlds as small drops at the end. Those one has can be entered. The next one is dark and fills up, and of the others one sees only that they are there. */
export function createRow(root: HTMLElement, journey: Journey, on: { /** Somebody is about to. */ readonly near: (family: FamilyId) => void; readonly pick: (family: FamilyId, at: number) => void; readonly closed: (missing: number) => void }) {
  const drops = WAY.map(({ family }) => {
    const drop = document.createElement("button"), jelly = document.createElement("i");
    drop.type = "button";
    drop.append(jelly);
    root.append(drop);
    const press = (at: number): void => {
      drop.blur();
      if (journey.isOpen(family) && isFetched(family)) on.pick(family, at);
      else if (family === journey.following) on.closed(journey.toNext);
    };
    // As everywhere: a mouse has pressed once it is down, and a finger once it is up, even if it slipped a little.
    let down: PointerEvent | null = null;
    drop.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse") return press(event.timeStamp);
      down = event;
      if (journey.isOpen(family) && isFetched(family)) on.near(family);
    });
    drop.addEventListener("pointerup", ({ clientX, clientY, timeStamp }) => {
      if (down && Math.hypot(clientX - down.clientX, clientY - down.clientY) < SLIPS) press(timeStamp);
      down = null;
    });
    // By key.
    drop.addEventListener("click", ({ detail, timeStamp }) => detail === 0 && press(timeStamp));
    return { family, drop, jelly, isDressed: false };
  });
  // A press on it is not meant for the game.
  for (const name of ["pointerdown", "pointerup", "click"]) root.addEventListener(name, (event) => event.stopPropagation());
  for (const name of ["keydown", "keyup"] as const) root.addEventListener(name, (event) => void ((event.code === "Space" || event.code === "Enter") && event.stopPropagation()));

  return {
    /** Only there once there is something to choose from. `hidden` is open and not yet told of, `fresh` has just opened, `picked` is where one stays, and while it `isHeld` there is no row. */
    show({ hidden = null, fresh = null, picked = null, isHeld = false }: { hidden?: FamilyId | null; fresh?: FamilyId | null; picked?: FamilyId | null; isHeld?: boolean }): void {
      const next = hidden ?? journey.following;
      root.hidden = isHeld || journey.open.length - (hidden ? 1 : 0) < 2;
      root.className = fresh === LAST ? "whole" : "";
      drops.forEach((one, place) => {
        const { family, drop, jelly } = one, isOpen = journey.isOpen(family) && isFetched(family) && family !== hidden;
        if (isOpen && !one.isDressed) {
          const { colours, ink } = worldOf(family, 0).look;
          three(colours).forEach(({ css }, i) => jelly.style.setProperty(`--${"abc"[i]}`, css));
          jelly.style.setProperty("--ground", ink[0]!.bar);
          one.isDressed = true;
        }
        drop.className = isOpen ? `open${family === fresh ? " new" : ""}${family === picked ? " picked" : ""}` : family === next ? "next" : "";
        drop.tabIndex = isOpen || family === next ? 0 : -1;
        drop.style.setProperty("--place", String(place));
        drop.setAttribute("aria-label", isOpen ? nameOf(family) : family === next ? "The next world" : "A world that is not open yet");
        if (family === picked) drop.setAttribute("aria-current", "true");
        else drop.removeAttribute("aria-current");
        if (family === next) jelly.style.setProperty("--full", `${Math.round(100 * (hidden ? 1 : journey.part))}%`);
      });
    },
  };
}
