import type { Truth } from "../contract";

type ToTable = (x: number, y: number) => { readonly x: number; readonly z: number };
/** So many seconds before the head is at the edge it begins to glint there. */
const SOON = 0.8;
/** So far, in points, the field may miss the edge of the page without anybody seeing it. */
const LOOSE = 6;

/**
 * The edges of the field, as something that one sees: a glint where the head is about to hit, and a dimmed ground outside,
 * when the page has got another shape in the middle of a round.
 */
export function createPane(field: HTMLElement) {
  const wall = document.createElement("div"), glint = document.createElement("div");
  wall.id = "wall", glint.id = "glint";
  document.getElementById("scene")!.after(wall, glint);
  let strength = 0, shown = "", walls = "";

  return {
    show(dt: number, { dish: { halfWidth, halfDepth }, head, phase }: Truth, toTable: ToTable): void {
      const from = toTable(0, 0), to = toTable(1000, 1000), wide = 1000 / (to.x - from.x), high = 1000 / (to.z - from.z);
      const left = (-halfWidth - from.x) * wide, top = (-halfDepth - from.z) * high, right = (halfWidth - from.x) * wide, bottom = (halfDepth - from.z) * high;
      const free = field.getBoundingClientRect(), isFitting = left - free.left < LOOSE && top - free.top < LOOSE && free.right - right < LOOSE && free.bottom - bottom < LOOSE;
      const now = isFitting ? "" : [left, top, right - left, bottom - top].map(Math.round).join("px ") + "px";
      if (now !== walls) {
        walls = now;
        wall.style.display = now ? "block" : "";
        [wall.style.left, wall.style.top, wall.style.width, wall.style.height] = now.split(" ") as [string, string, string, string];
      }

      // Where the head comes to an edge if it goes on like this.
      const ax = Math.cos(head.heading), az = Math.sin(head.heading), far = (at: number, half: number, along: number) => (Math.abs(along) < 0.02 ? Infinity : Math.max(0, half - 0.5 - at * Math.sign(along)) / Math.abs(along));
      const farX = far(head.x, halfWidth, ax), farZ = far(head.z, halfDepth, az), isSide = farX < farZ, away = Math.min(farX, farZ);
      const near = phase === "running" ? Math.max(0, 1 - away / 6.5 / SOON) : 0;
      strength += (near - strength) * (1 - Math.exp(-dt * (near > strength ? 18 : 6)));
      const isSeen = strength > 0.02;
      if (isSeen) {
        const x = (isSide ? Math.sign(ax) * halfWidth : head.x + ax * away) - from.x, z = (isSide ? head.z + az * away : Math.sign(az) * halfDepth) - from.z;
        glint.style.fontSize = `${wide}px`;
        glint.style.transform = `translate(${x * wide}px, ${z * high}px) rotate(${isSide ? -90 * Math.sign(ax) : az > 0 ? 0 : 180}deg)`;
        glint.style.opacity = strength.toFixed(3);
        glint.style.setProperty("--hidden", Math.max(0, Math.min(1, 1.6 - away)).toFixed(2));
      } else if (shown) glint.style.opacity = "0";
      shown = isSeen ? "1" : "";
    },
  };
}
