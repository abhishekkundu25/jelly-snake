import { describe, expect, it } from "vitest";
import type { GameEvent, SnakeBody } from "../src/contract";
import { createJuice } from "../src/juice";
import { Actor } from "../src/juice/look/actor";

const palette = [[1, 0, 0], [1, 0.5, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [0.6, 0, 1], [0, 1, 0.8]] as const;

/** A body that lies just where the way goes, and bursts one piece after the other at the end. */
function stiff(actor: Actor) {
  const spine = new Float32Array(4 * 520), pieces: { id: number; colour: number; position: Float32Array; normal: Float32Array; index: Uint32Array }[] = [];
  const body = { spine, spineCount: 0, spineSway: new Float32Array(520), spineStretch: new Float32Array(520).fill(1), pieces, skin: { indices: 3 } } as unknown as SnakeBody & { spineCount: number };
  return {
    body,
    step() {
      const { way, length, phase, spacing } = actor.truth;
      body.spineCount = Math.floor(4 * length);
      for (let i = 0; i < body.spineCount; i++) {
        const k = Math.round(i / 4 / spacing);
        spine.set([way[2 * k]!, 0.45, way[2 * k + 1]!, 0.5], 4 * i);
      }
      if (phase === "bitten" && pieces.length === 0)
        for (let i = 0; i < length; i++) pieces.push({ id: -1 - i, colour: i % 6, position: new Float32Array(66).map((_, k) => (k % 3 === 1 ? 0.45 : spine[16 * i + (k % 3)]!) + 0.4 * Math.sin(k * 2.1)), normal: new Float32Array(66), index: new Uint32Array(0) });
      else if (phase === "bitten") pieces.pop();
    },
  };
}

function play(length: number, frames: number, act: (actor: Actor, frame: number) => void, look?: (juice: ReturnType<typeof createJuice>, actor: Actor, frame: number) => void) {
  const actor = new Actor(length), juice = createJuice(palette), stand = stiff(actor);
  for (let frame = 0; frame < frames; frame++) {
    act(actor, frame);
    actor.step(1 / 60);
    const events: GameEvent[] = actor.events;
    actor.events = [];
    stand.step();
    juice.step(1 / 60, actor.truth, actor.lumps, stand.body, events);
    look?.(juice, actor, frame);
  }
  return { actor, juice };
}
const texel = ({ inner }: ReturnType<typeof createJuice>, widths: number, across: number) => {
  const at = 4 * (Math.floor((widths / inner.reach) * inner.alongs) + inner.alongs * Math.floor((0.5 + across) * inner.lanes));
  return [...inner.dye.subarray(at, at + 3)];
};

describe("juice inside", () => {
  it("wears the colours of the truth once it is calm, and shows a bite before that", () => {
    let stained = 0;
    const { juice, actor } = play(20, 420, (actor, frame) => frame === 60 && actor.serve(4), (juice, { lumps }) => {
      if (lumps[0] && lumps[0].at > 8) for (let s = 1; s < 7; s++) if (texel(juice, s + 0.5, 0)[2]! > 200 && texel(juice, s + 0.5, 0)[0]! < 60) stained++;
    });
    expect(stained).toBeGreaterThan(5);
    for (let s = 0; s < actor.truth.length - 1; s++) expect(texel(juice, s + 0.5, 0.05)).toEqual(palette[actor.truth.colours[s]!]!.map((v) => Math.round(255 * v)));
  });

  it("never makes brown or grey", () => {
    let all = 0, dull = 0;
    play(30, 400, (actor, frame) => frame % 80 === 40 && actor.serve((frame / 80) % 6 | 0), ({ inner }, { truth }) => {
      for (let l = 0; l < inner.lanes; l++)
        for (let c = 0; c < (truth.length / inner.reach) * inner.alongs; c++) {
          const [r, g, b] = inner.dye.subarray(4 * (c + inner.alongs * l), 4 * (c + inner.alongs * l) + 3) as unknown as [number, number, number];
          all++;
          if (Math.max(r, g, b) - Math.min(r, g, b) < 130) dull++;
        }
    });
    expect(dull / all).toBeLessThan(0.005);
  });
});

describe("juice outside", () => {
  it("is not there until something breaks out", () => {
    play(20, 100, () => {}, ({ skin }) => expect(skin.indices).toBe(0));
  });

  it("stays in the field, whole and finite, and dries", () => {
    let most = 0;
    const { juice } = play(30, 1500, (actor, frame) => frame === 30 && actor.serve(1, true), ({ skin }, { truth: { dish } }) => {
      most = Math.max(most, skin.indices);
      for (let i = 0; i < 3 * skin.vertices; i++) {
        const at = skin.position[i]!, far = [dish.halfWidth + 0.7, 20, dish.halfDepth + 0.7][i % 3]!;
        if (!(Math.abs(at) < far) || !Number.isFinite(skin.normal[i]!)) throw new Error(`vertex ${i}: ${at}`);
      }
      for (let i = 0; i < skin.indices; i++) if (skin.index[i]! >= skin.vertices) throw new Error("index beyond the end");
    });
    expect(most).toBeGreaterThan(3000);
    expect(juice.skin.indices).toBe(0);
  });

  it("leaves a picture in the colours of the snake at the end, which stays until the next round wipes it off", () => {
    let atEnd = 0;
    const { juice } = play(30, 700, (actor, frame) => {
      if (frame === 60) actor.fall();
      if (frame === 500) (actor.truth.phase = "running"), actor.events.push({ kind: "start" });
    }, ({ skin }, _, frame) => {
      if (frame === 499) atEnd = skin.vertices;
    });
    expect(atEnd).toBeGreaterThan(3000);
    expect(juice.skin.vertices).toBeLessThan(atEnd / 20);
  });
});
