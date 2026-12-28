import { MODULE } from "./module.ts";

/** Sizes of the lists in native/src. */
export const SLICES = 760;
export const CHAINS = 144;
/** Points on a ring of the snake, and on the finest ring there is. */
export const AROUND = 16;
export const FINEST = 24;
const RINGS = 1500;
const TABLES = 48;
const POINTS = 66000;
const TOUCHES = 48;

/** Floats of one entry in each list. */
export const SLAB = 5;
export const GUIDE = 16;
export const CHAIN = 4;
export const RING = 16;
export const SPOT = 30;
export const TOUCH = 5;

/** Places in the settings. */
export const Settings = { shear: 0, bulk: 1, viscosity: 2, slow: 3, fall: 4, dish: 5, chains: 8, slabs: 9, gap: 10, near: 11, rub: 12, headFrom: 13, headTo: 17, led: 21, touches: 22 } as const;

interface Exports {
  readonly memory: WebAssembly.Memory;
  address(of: number): number;
  prepare(): void;
  run(steps: number, dt: number): void;
  skin(ring: number, count: number, slice: number, point: number): void;
}

/** The compiled solver with a view on each of its lists. Its memory never grows. */
export class Kernel {
  private readonly code: Exports;
  readonly x: Float32Array;
  readonly prev: Float32Array;
  readonly speed: Float32Array;
  readonly slabs: Float32Array;
  readonly slabBase: Uint32Array;
  readonly creep: Float32Array;
  readonly guides: Float32Array;
  readonly chains: Float32Array;
  readonly chainPlace: Uint32Array;
  readonly settings: Float32Array;
  readonly counts: Uint32Array;
  readonly touches: Float32Array;
  readonly order: Uint32Array;
  readonly rings: Float32Array;
  readonly ringPlace: Uint32Array;
  readonly tables: Float32Array;
  readonly position: Float32Array;
  readonly normal: Float32Array;

  constructor() {
    const module = new WebAssembly.Module(Uint8Array.from(MODULE, (letter) => letter.charCodeAt(0)));
    this.code = new WebAssembly.Instance(module).exports as unknown as Exports;
    this.code.prepare();
    const floats = (of: number, length: number) => new Float32Array(this.code.memory.buffer, this.code.address(of), length);
    const words = (of: number, length: number) => new Uint32Array(this.code.memory.buffer, this.code.address(of), length);
    this.x = floats(0, 36 * SLICES);
    this.prev = floats(1, 36 * SLICES);
    this.speed = floats(2, 36 * SLICES);
    this.slabs = floats(3, SLAB * SLICES);
    this.slabBase = words(3, SLAB * SLICES);
    this.creep = floats(4, 32 * SLICES);
    this.guides = floats(5, GUIDE * SLICES);
    this.chains = floats(6, CHAIN * CHAINS);
    this.chainPlace = words(6, CHAIN * CHAINS);
    this.settings = floats(7, 23);
    this.counts = words(7, 23);
    this.touches = floats(8, TOUCH * TOUCHES);
    this.order = words(9, 2 * SLICES);
    this.rings = floats(10, RING * RINGS);
    this.ringPlace = words(10, RING * RINGS);
    this.tables = floats(11, SPOT * FINEST * TABLES);
    this.position = floats(12, 3 * POINTS);
    this.normal = floats(13, 3 * POINTS);
  }

  run(steps: number, dt: number): void {
    this.code.run(steps, dt);
  }

  /** Works out the points of `count` rings, whose slices count from `slice`. */
  skin(ring: number, count: number, slice: number, point: number): void {
    this.code.skin(ring, count, slice, point);
  }
}
