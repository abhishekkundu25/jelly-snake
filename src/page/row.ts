import { NAMES, type FamilyId, type World } from "../worlds";
import type { Journey } from "../worlds/journey";

/** The worlds as small drops at the end: those one has can be entered, the others are dark. */
export function createRow(root: HTMLElement, worlds: readonly World[], journey: Journey, on: { readonly pick: (family: FamilyId, at: number) => void; readonly closed: (missing: number) => void }) {
  const drops = worlds.map(({ family, look: { colours, ink } }) => {
    const drop = document.createElement("button"), jelly = document.createElement("i");
    drop.type = "button";
    drop.append(jelly);
    const [first, , , , second] = colours, head = colours.at(-1)!;
    for (const [key, value] of [["--a", first!.css], ["--b", second!.css], ["--c", head.css], ["--ground", ink[0]!.bar]]) jelly.style.setProperty(key!, value!);
    root.append(drop);
    return { drop, family };
  });
  // A press on it is not meant for the game.
  for (const name of ["pointerdown", "pointerup", "click"]) root.addEventListener(name, (event) => event.stopPropagation());
  for (const name of ["keydown", "keyup"] as const) root.addEventListener(name, (event) => void ((event.code === "Space" || event.code === "Enter") && event.stopPropagation()));
  drops.forEach(({ drop, family }, place) => drop.addEventListener("click", ({ timeStamp }) => {
    drop.blur();
    if (place < journey.opened) on.pick(family, timeStamp);
    else on.closed(journey.missing(place));
  }));
  return {
    /** Only there once there is something to choose from. */
    show(opened: number, isNew: boolean): void {
      root.hidden = opened < 2;
      drops.forEach(({ drop, family }, place) => {
        const isOpen = place < opened;
        drop.className = !isOpen ? "" : isNew && place === opened - 1 ? "open new" : "open";
        drop.setAttribute("aria-label", isOpen ? NAMES[family] : "A world that is not open yet");
      });
    },
  };
}
