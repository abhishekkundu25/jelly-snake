import { createBody } from "../src/body/index.ts";
import { createRules } from "../src/rules/index.ts";
import { createJuice } from "../src/juice/index.ts";
import { COLOURS } from "../src/picture/colours.ts";
export { melodyOf } from "../src/worlds/melodies.ts";
export { score } from "../src/sound/score.ts";

export function record(seed) {
  const game = createRules({ seed, best: 6 }), frames = [];
  game.restart(seed, true);
  const { truth } = game, body = createBody();
  const juice = createJuice(COLOURS.map(({ dye }) => dye.map(byte => byte / 255)));
  for (let i = 0; i < 5400; i++) {
    const { head, fruit } = truth;
    const events = game.step(1 / 60, fruit && { x: fruit.x - head.x, z: fruit.z - head.z });
    body.step(1 / 60, truth, game.lumps, events);
    juice.step(1 / 60, truth, game.lumps, body, events);
    const { phase, heat, length, dish, press } = truth;
    const { spineCount } = body;
    frames.push({
      truth: { phase, heat, length, dish, score: truth.score, press: { ...press }, head: { ...head } },
      lumps: game.lumps.map(l => ({ ...l })), events: [...events],
      body: { spine: Array.from(body.spine.slice(0, spineCount * 4)), spineCount, touches: body.touches.map(t => ({ ...t })) },
    });
    if (phase === "over") break;
  }
  if (truth.phase !== "over") throw Error("The round did not finish");
  const events = frames.flatMap(f => f.events);
  const summary = { seed, seconds: frames.length / 60, score: truth.score,
    bites: events.filter(e => e.kind === "gulp").length, big: events.filter(e => e.kind === "gulp" && e.fruit.big).length,
    escapes: events.filter(e => e.kind === "escaped").length,
    selfContactFrames: frames.filter(f => f.body.touches.some(t => t.against === "self")).length,
    rare: events.filter(e => e.kind === "gulp" && e.fruit.rare).length };
  return { frames, summary };
}
