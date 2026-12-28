import type { GameEvent, Juice, Lump, SnakeBody, Truth } from "../contract";
import { Inner, type InnerKernel } from "./inner";
import { Outside, type OutsideKernel } from "./outside";
import { MODULE } from "./wasm";

export type Palette = readonly (readonly [number, number, number])[];
type Kernel = InnerKernel & OutsideKernel & { palette(): number };

export interface FullJuice extends Juice {
  /** Everything that flows takes these colours from now on, as many as before. What lies on the ground stays, or is `gone` at once. */
  paint(palette: Palette, gone: boolean): void;
}

/** All that flows in the game. `palette` has what the picture wants for each colour, at most 8 of them, from 0 to 1. */
export function createJuice(palette: Palette): FullJuice {
  const module = new WebAssembly.Module(Uint8Array.from(MODULE, (letter) => letter.charCodeAt(0)));
  const kernel = new WebAssembly.Instance(module).exports as unknown as Kernel;
  // This makes room, after which the memory stays as it is.
  const outside = new Outside(kernel, palette.length), inner = new Inner(kernel, palette.length);
  const colours = new Float32Array(kernel.memory.buffer, kernel.palette(), 32);
  const mix = (palette: Palette) => palette.forEach((colour, k) => colours.set(colour, 4 * k));
  mix(palette);
  return {
    inner,
    skin: outside.skin,
    stain: outside.stain,
    paint(palette, gone) {
      mix(palette);
      kernel.inner_wake();
      outside.painted(gone);
    },
    step(dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, events: readonly GameEvent[]) {
      if (dt <= 0) return;
      const short = Math.min(dt, 1 / 20);
      inner.step(short, truth, lumps, body, events);
      outside.step(short, truth, body, events);
    },
  };
}
