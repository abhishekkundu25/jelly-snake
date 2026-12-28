import type { GameEvent, Juice, SnakeBody, Truth } from "../contract";
import type { FullPicture } from "../picture";
import { createRules } from "../rules";

/** Milliseconds of each picture of the screen that may be worked behind the loading snake. */
const BUDGET = 7;
/** Steps that the juice needs for its own rehearsal, and those of the round nobody sees. */
const CALM = 41, HIDDEN = 26, STEP = 1 / 30;
/** So many pictures of its end are really drawn, since a graphics chip gets ready only for what it has drawn. */
const DRAWN = 3;

interface Parts { readonly body: SnakeBody; readonly juice: Juice; readonly picture: FullPicture }

/** Lets the loading snake move on. */
export const nextPicture = (): Promise<unknown> => new Promise(requestAnimationFrame);

/**
 * Plays a round that nobody sees while the shaders compile, with a bite, a big one and an end, so that none of it is new when
 * it counts. Then everything lies as `truth` says, and the loading snake is told to hand over.
 */
export async function warmUp({ body, juice, picture }: Parts, truth: () => Truth): Promise<void> {
  const { halfWidth, halfDepth } = truth().dish;
  // The field is a hair wider than the real one, so that the juice of this round is wiped off with it.
  const rules = createRules({ seed: 1, aspect: (halfWidth / halfDepth) * 1.0001, best: 1 }), hidden = rules.truth;
  const play = (dt: number, events: readonly GameEvent[]): void => {
    body.step(dt, hidden, rules.lumps, events);
    juice.step(dt, hidden, rules.lumps, body, events);
  };
  const thirds = watchPicture(picture);
  let since = performance.now();
  const pause = async (): Promise<void> => {
    if (performance.now() - since < BUDGET) return;
    await nextPicture();
    since = performance.now();
    if (!picture.isReady) picture.draw(0, hidden, rules.lumps, body, juice, []);
    thirds();
  };
  // The shaders are sent off with the first picture.
  play(STEP, []), picture.draw(0, hidden, rules.lumps, body, juice, []);
  for (let step = 0; step < CALM; step++) play(STEP, []), await pause();
  rules.restart(1, true);
  for (let step = 0; step < HIDDEN; step++) {
    const events: GameEvent[] = rules.step(STEP, null);
    const fruit = { id: 1000, x: hidden.head.x, z: hidden.head.z, radius: 0.88, colour: 0, big: true, rare: true };
    if (step === HIDDEN - 6) events.push({ kind: "gulp", fruit }, { kind: "best" });
    if (step === HIDDEN - 3) events.push({ kind: "bitten", against: "self", time: 0.3 });
    play(STEP, events), await pause();
  }
  while (!picture.isReady) since = 0, await pause();
  for (let drawn = 0; drawn < DRAWN; drawn++) {
    play(1 / 240, []), picture.draw(STEP, hidden, rules.lumps, body, juice, []);
    await nextPicture();
  }
  window.loading?.arrived();
  // Long enough for every light and tremble of that round to be over.
  const start: GameEvent[] = [{ kind: "start" }], real = truth();
  body.step(STEP, real, [], start), juice.step(STEP, real, [], body, start), picture.draw(10, real, [], body, juice, start);
  await nextPicture();
  if (import.meta.env.PROD) void navigator.serviceWorker?.register("./sw.js").catch(() => {
    // Then it can only be played with a net.
  });
}

/** Tells the loading snake of each third of the shaders. */
function watchPicture(picture: FullPicture): () => void {
  let told = 0;
  return () => {
    for (const third = picture.isReady ? 3 : Math.floor(3 * picture.compiled); told < third; told++) window.loading?.arrived();
  };
}
