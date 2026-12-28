// What one sees until the game is there. It is part of the page itself (see vite.config.ts), so it is in the first picture.
import { createDish } from "../../rules/dish";
import { NUMBERS } from "../../rules/numbers";
import { createLook, SHOWN } from "./look";
import { createSnake, PARTS } from "./snake";

/** What the game tells it. */
export interface Loading {
  /** One more part is ready. */
  arrived(): void;
  /** The game stands behind it and can be played from now on: goes over to it, at once if anybody does anything. */
  done(): void;
}
declare global {
  interface Window { loading?: Loading }
}

/** Files that are waited for; the other parts are told by the game. */
const FILES = 4;
/** Milliseconds without anything new until it says so. */
const LONG = 25000;
const FADE = 160;

const wake = document.getElementById("wake")!, field = document.getElementById("field")!, trouble = document.getElementById("trouble")!;
const canvas = wake.querySelector("canvas")!, isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const snake = createSnake(isCalm), look = createLook(canvas);
let left = 0, top = 0, width = 1, isUpright = false, parts = 0, isDone = false, isGone = false, last = 0, news = performance.now();

function resize(): void {
  const area = field.getBoundingClientRect(), aspect = area.width / Math.max(1, area.height), { halfWidth, halfDepth } = createDish(aspect);
  isUpright = aspect < 1;
  // The same as in the picture: a little more than the field is seen, and the head lies two widths before the middle.
  width = Math.min(area.width / (2 * halfWidth + 0.1), area.height / (2 * halfDepth + 0.1));
  const nose = 2 - NUMBERS.start.length, x = area.left + area.width / 2, y = area.top + area.height / 2;
  left = isUpright ? x : x + nose * width, top = isUpright ? y - nose * width : y;
  look.resize({ isUpright, width, ratio: Math.min(2, devicePixelRatio) });
  canvas.style.left = `${isUpright ? left + SHOWN.above * width : left + SHOWN.from * width}px`;
  canvas.style.top = `${isUpright ? top - SHOWN.to * width : top + SHOWN.above * width}px`;
  look.draw(snake);
}

function say(text: string): void {
  trouble.querySelector("span")!.textContent = text;
  trouble.hidden = !text;
  document.body.classList.toggle("stuck", !!text);
}

function arrived(): void {
  if (parts === PARTS) return;
  wake.setAttribute("aria-valuenow", String(Math.round((100 * ++parts) / PARTS)));
  news = performance.now(), say("");
  snake.feed();
}

let files = 0;
const seen = new PerformanceObserver((list) => {
  for (const { name } of list.getEntries()) if (/\/assets\/[^/]+\.js$/.test(name) && files < FILES) files++, arrived();
});
seen.observe({ type: "resource", buffered: true });

function leave(soon = false): void {
  if (isGone) return;
  isGone = true;
  const time = soon ? FADE / 2 : FADE;
  wake.style.transition = `opacity ${time}ms`, wake.style.opacity = "0";
  setTimeout(() => {
    wake.remove(), seen.disconnect();
    for (const [name, call] of heard) removeEventListener(name, call as EventListener);
  }, time + 30);
}

let fingerA = 0, fingerV = 0, fingerTime = 0;
function touch({ clientX, clientY, timeStamp, type }: PointerEvent): void {
  if (isDone) {
    // Whoever plays already sees the real one.
    if (type === "pointerdown") leave(true);
    return;
  }
  const a = (isUpright ? top - clientY : clientX - left) / width, v = (isUpright ? clientX - left : clientY - top) / width, dt = Math.max(0.008, (timeStamp - fingerTime) / 1000);
  snake.poke(a, v, dt > 0.1 ? 0 : (a - fingerA) / dt, dt > 0.1 ? 0 : (v - fingerV) / dt);
  fingerA = a, fingerV = v, fingerTime = timeStamp;
}
const heard = [["pointerdown", touch], ["pointermove", touch], ["keydown", () => isDone && leave(true)], ["resize", resize]] as const;
for (const [name, call] of heard) addEventListener(name, call as EventListener);

function frame(now: number): void {
  if (!wake.isConnected) return;
  requestAnimationFrame(frame);
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  snake.step(dt), look.draw(snake);
  if (isDone && (snake.isReal || document.body.className !== "waiting")) leave(document.body.className !== "waiting");
  if (!isDone && now - news > LONG && trouble.hidden) say("Nothing has come for a while.");
}

/** A file that is missing says so at its script, and everything else as an error of the page. */
addEventListener("error", (event) => {
  if (isGone) return;
  if (event.target instanceof HTMLScriptElement) say(navigator.onLine ? "A part of the game did not arrive." : "There is no connection.");
  else if (event instanceof ErrorEvent && !isDone) say(/WebGL|cannot draw/.test(event.message) ? "This browser cannot draw the jelly: it needs WebGL 2." : "The game could not start.");
}, true);

// From here on no finger moves, zooms or marks the page.
for (const name of ["touchmove", "gesturestart", "dblclick", "selectstart"]) document.addEventListener(name, (event) => event.preventDefault(), { passive: false });

window.loading = {
  arrived,
  done() {
    isDone = true;
    say(""), snake.finish();
  },
};
resize();
requestAnimationFrame(frame);
