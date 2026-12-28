import type { Juice, SnakeBody, GameEvent, Lump, Truth } from "../contract";
import { Inner, type InnerKernel } from "./inner";
import { MODULE } from "./wasm";

export type Palette = readonly (readonly [number, number, number])[];

/** All that flows in the game. `palette` has what the picture wants for each colour, at most 8 of them, from 0 to 1. */
export function createJuice(palette: Palette): Juice {
  const module = new WebAssembly.Module(Uint8Array.from(atob(MODULE), (c) => c.charCodeAt(0)));
  const kernel = new WebAssembly.Instance(module).exports as unknown as InnerKernel;
  const inner = new Inner(kernel, palette);
  const nothing = new Float32Array(0);
  return {
    inner,
    skin: { position: nothing, normal: nothing, colour: new Uint8Array(0), index: new Uint32Array(0), vertices: 0, indices: 0 },
    step(dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, events: readonly GameEvent[]) {
      if (dt <= 0) return;
      inner.step(Math.min(dt, 1 / 20), truth, lumps, body, events);
    },
  };
}
