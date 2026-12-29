import type { Dish, Free, Fruit, GameEvent, Juice, Lump, Picture, SnakeBody, Truth } from "../contract";
import { lookOf } from "../worlds/looks";
import type { Look, Mark } from "../worlds/world";
import { HOLD, isFeast, seenAt, swelling } from "../body/gulp";
import { Eye } from "./camera";
import { COLOURS, HEAD, type Colour } from "./colours";
import { Face } from "./face";
import { Fruits, type Dressed } from "./fruit";
import { BYTES, createGpu, FLOATS, Mesh, type Pass, type PassOptions, type Target, type Texture, type Uniforms } from "./gl";
import { Light } from "./moods";
import { pace } from "./pace";
import { eyesMesh, JuiceSkin, PieceSkins, SnakeSkin } from "./stuff";
import { PER_TILE, Tiles } from "./tiles";
import { normalize, type Triple } from "./vector";
import common from "./shaders/common.glsl?raw";
import screenVertex from "./shaders/fullscreen.vert.glsl?raw";
import toneChunk from "./shaders/tone.glsl?raw";
import lightChunk from "./shaders/light.glsl?raw";
import cubeFace from "./shaders/cubeface.glsl?raw";
import roomFragment from "./shaders/room.frag.glsl?raw";
import groundVertex from "./shaders/ground.vert.glsl?raw";
import groundFragment from "./shaders/ground.frag.glsl?raw";
import groundOwn from "./shaders/groundown.glsl?raw";
import groundMapFragment from "./shaders/groundmap.frag.glsl?raw";
import lyingChunk from "./shaders/lying.glsl?raw";
import jellyVertex from "./shaders/jelly.vert.glsl?raw";
import jellyFragment from "./shaders/jelly.frag.glsl?raw";
import backFragment from "./shaders/back.frag.glsl?raw";
import lampVertex from "./shaders/lamp.vert.glsl?raw";
import nearFragment from "./shaders/lampnear.frag.glsl?raw";
import depthFragment from "./shaders/lampdepth.frag.glsl?raw";
import photonVertex from "./shaders/photon.vert.glsl?raw";
import photonFragment from "./shaders/photon.frag.glsl?raw";
import busyVertex from "./shaders/busy.vert.glsl?raw";
import busyFragment from "./shaders/busy.frag.glsl?raw";
import keyFragment from "./shaders/key.frag.glsl?raw";
import spillFragment from "./shaders/spill.frag.glsl?raw";
import halfFragment from "./shaders/half.frag.glsl?raw";
import mirrorVertex from "./shaders/mirror.vert.glsl?raw";
import mirrorFragment from "./shaders/mirror.frag.glsl?raw";
import eyesChunk from "./shaders/eyes.glsl?raw";
import eyeVertex from "./shaders/eye.vert.glsl?raw";
import eyeFragment from "./shaders/eye.frag.glsl?raw";
import leafVertex from "./shaders/leaf.vert.glsl?raw";
import leafFragment from "./shaders/leaf.frag.glsl?raw";
import copyFragment from "./shaders/copy.frag.glsl?raw";
import bloomFragment from "./shaders/bloom.frag.glsl?raw";
import bloomUpFragment from "./shaders/bloomup.frag.glsl?raw";
import developFragment from "./shaders/develop.frag.glsl?raw";
import washFragment from "./shaders/wash.frag.glsl?raw";

export { COLOURS, FRUITS, HEAD } from "./colours";

/** What a step of detail spends. Nothing here is baked into a shader, or a step would stall while it compiles. */
interface Detail {
  /** Texels across the maps of light for each width of the ground. */
  readonly map: number;
  /** Points of gathered light for each width. */
  readonly photons: number;
  readonly samples: number;
  /** Whether there is time for bubbles and foam. */
  readonly fine: boolean;
}
/** From best looking to fastest. With each step `pace` takes away a quarter of the pixels in each direction too. */
const DETAILS: readonly Detail[] = [
  { map: 46, photons: 25, samples: 4, fine: true },
  { map: 38, photons: 19, samples: 4, fine: true },
  { map: 30, photons: 12, samples: 4, fine: false },
  { map: 24, photons: 9, samples: 0, fine: false },
  { map: 18, photons: 6, samples: 0, fine: false },
];
/** More pixels than this for each point of the page, or in all, nobody sees. */
const MOST_RATIO = 2, MOST_PIXELS = 4.2e6;
const LUMPS = 8;
/** Colours that the juice on the ground can have. */
const PALETTE = 8;
/** Places in the list of the spine, of the skin's colours, and of air (each half a width long, with a few bubbles). */
const SPINE = 1024, SKIN = 256, AIR = 256, AIR_ROOM = 3;
/** So many milliseconds the full jelly is waited for before the simple one is compiled as well. */
const SOON = 500;
/** Juice on the ground begins to flatten so many seconds after a big fruit, and lies as a film from then on. */
const SETTLES = { from: 0.6, to: 2.1 };
const CROWDED = 0.3;
/** The ring of light from a treat that was eaten takes so many seconds. */
const LAST_RING = 0.7;
/** So many widths from the head a shy fruit begins to show its colour, and has all of it. */
const SHY = { far: 6, near: 2.4 };
/** So many places at most from which a picture is washed away, and how softly they run into each other, as a part of the rim. */
export const SPRINGS = 40, SOFT = 1.3;
/** How far the old picture is washed away. All places are in points of the page. */
export interface Washed {
  /** Middle and radius of each place where the new one comes through, and the juice there. */
  readonly springs: Float32Array;
  readonly dyes: Float32Array;
  readonly count: number;
  /** How wide the rim of juice is, how far it swings, and seconds. */
  readonly rim: readonly [number, number, number];
  /** To the lamp of the new picture: right, down, and up from the page. */
  readonly lamp: readonly [number, number, number];
  /** Instead of all that: how much of the old picture is left everywhere, or -1. */
  readonly fade: number;
}
/** So many widths behind the tail the juice inside is still sent. */
const BEYOND = 4;
/** What the maps of light show beyond the picture. */
const AROUND = 1.6;

export interface FullPicture extends Picture {
  /** Whether its shaders are compiled. Until then `draw` draws nothing. */
  readonly isReady: boolean;
  /** How much of them is, from 0 to 1. */
  readonly compiled: number;
  /**
   * Goes over to another world at once: its first mood, its colours, fruits and marks. For between two rounds. What lies there
   * takes the new colours, but the juice gets its own from whoever made it.
   */
  enter(look: Look): void;
  /** Sends off what a look needs that others do not. For idle time. */
  prepare(look: Look): void;
  /** Whether `enter` can be called without a picture coming late. */
  isPrepared(look: Look): boolean;
  /** Before the start the eyes follow the hand, or null. */
  lookAt(place: { readonly x: number; readonly z: number } | null): void;
  /** Goes to a step of detail, 0 the best, or lets the speed decide. */
  setDetail(step: number | null): void;
  /** Keeps what was drawn just now, to be washed away from over the pictures that come. */
  keep(): void;
  /** Draws what is left of it over each picture, until it is told null. */
  wash(washed: Washed | null): void;
  /** Waits until all that was drawn so far is done. For measuring. */
  finish(): void;
}

/** The marks as jelly.frag.glsl counts them, and what form and speed they have if nothing is said. */
const MARKS: Record<Mark["kind"], readonly [number, form: number, speed: number]> = { points: [1, 0, 1], bands: [2, 0.34, 0], balls: [3, 0, 0], flakes: [4, 0, 1], cells: [5, 0, 0], clouds: [6, 0, 1] };
/** The widest map of a ground. */
const MOST_GROUND = 2048;
/** What draws a ground, and what draws the part of it that does not move. */
interface GroundPasses { readonly draws: Pass; readonly maps: Pass | null; /** Whether it has been tried, so that nothing is left to be done when it is needed. */ isTried: boolean }

/** Jelly on a ground that fills the screen, under one lamp. */
export function createPicture(canvas: HTMLCanvasElement): FullPicture {
  const gpu = createGpu(canvas), eye = new Eye(), face = new Face(), fruits = new Fruits(), light = new Light(), speed = pace();

  const list = (width: number, height: number): { data: Float32Array; texture: Texture } => ((data) => ({ data, texture: gpu.texture(width, height, { format: FLOATS, data }) }))(new Float32Array(4 * width * height));
  const spine = list(SPINE, 2), air = list(AIR, AIR_ROOM);
  const skinBytes = new Uint8Array(4 * SKIN), skinNow = new Float32Array(3 * SKIN), skinColours = gpu.texture(SKIN, 1, { format: BYTES, data: skinBytes, filter: "linear" });
  /** The colours of the juice on the ground. */
  let stain = spine.texture;
  let dye = skinColours, wave = spine.texture, colours: readonly Colour[] = COLOURS;

  const room = gpu.target(256, 256, { filter: "mips", cube: true });
  const near = gpu.target(1, 1, { depth: true }), depth = gpu.target(1, 1), photons = gpu.target(1, 1), busy = gpu.target(1, 1, { format: BYTES, filter: "nearest" }), key = gpu.target(1, 1, { filter: "mips", halvings: 2 });
  /** Light of the jelly, wider and wider. */
  const glow = [0, 1, 2, 3].map(() => gpu.target(1, 1));
  const back = gpu.target(1, 1, { depth: true, filter: "nearest" }), mirror = gpu.target(1, 1, { depth: true }), mirrorSoft = gpu.target(1, 1);
  const picture = gpu.target(1, 1, { depth: true, format: BYTES, samples: 4 }), bloom = [0, 1, 2, 3].map(() => gpu.target(1, 1));

  /** What does not move of the ground, over all that the maps of light show, and a place to try things in. */
  const floorMap = gpu.target(1, 1, { format: BYTES, filter: "mips" }), trial = gpu.target(1, 1, { format: BYTES });
  const mapHalf = [1, 1], field = [1, 1], screen = [1, 1], flood: Triple = [0, 0, 0], gush = [-9, 0], lumpAt: number[] = Array(4 * LUMPS).fill(0), lumpDye: number[] = Array(3 * LUMPS).fill(0);
  const shared = {
    uEye: { value: eye.place }, uViewProjection: { value: eye.viewProjection }, uClock: { value: 0 }, uHeat: { value: 0 }, uFine: { value: true as boolean },
    uRoom: { value: room.texture }, uToLamp: { value: [0, 1, 0] as Triple }, uSpill: { value: 0 }, uGround: { value: [0, 0, 0, 0] as readonly number[] }, uGroundInk: { value: [0, 0, 0, 0, 0, 0] as readonly number[] }, uFloorMap: { value: floorMap.texture }, uMapped: { value: 0 }, uBelow: { value: light.now.below }, uSheen: { value: 0 }, uGroundAt: { value: [0, 0] as readonly number[] }, uStuff: { value: [0, 0, 0, 0] }, uMarks: { value: Array<number>(8).fill(0) }, uMarkForms: { value: Array<number>(8).fill(0) }, uMarkInks: { value: Array<number>(12).fill(1) }, uLit: { value: 0 }, uShell: { value: [0, 0, 0] as Readonly<Triple> }, uDew: { value: 0 }, uLampColor: { value: light.now.lamp }, uRoomColor: { value: light.now.room }, uFloor: { value: light.now.floor }, uCaught: { value: light.now.caught },
    uKeyMap: { value: key.texture }, uGlowMap: { value: glow[1]!.texture }, uMapHalf: { value: mapHalf }, uMapMiddle: { value: eye.middle }, uField: { value: field }, uMapSize: { value: [1, 1] }, uGrid: { value: [1, 1] },
    uNear: { value: near.texture }, uDepth: { value: depth.texture }, uPhotons: { value: photons.texture }, uBusy: { value: busy.texture }, uNoise: { value: gpu.texture(32, 32, { format: BYTES, data: noise(32), filter: "linear", layers: 32 }) },
    uBack: { value: back.texture }, uScreen: { value: screen }, uMirror: { value: mirrorSoft.texture },
    uSpine: { value: spine.texture }, uSpineCount: { value: 1 }, uSkin: { value: skinColours }, uSkinWidths: { value: SKIN }, uDye: { value: dye }, uReach: { value: SKIN },
    uWave: { value: wave }, uRows: { value: 2 }, uAir: { value: air.texture }, uLumps: { value: lumpAt }, uLumpDye: { value: lumpDye }, uLumpCount: { value: 0 }, uGush: { value: gush }, uLength: { value: 1 },
    uEyes: { value: face.eyes }, uLook: { value: face.look }, uUp: { value: face.up }, uAhead: { value: face.ahead }, uLid: { value: face.lid }, uLidDye: { value: [1, 1, 1] },
    uTurn: { value: [] as readonly number[] }, uMiddle: { value: [] as readonly number[] }, uFlood: { value: flood }, uLoose: { value: 0 }, uCall: { value: [0, 0, 1, 0] }, uCallDye: { value: [1, 1, 1] as Readonly<Triple> }, uCallRing: { value: [0, 1, 0] }, uStain: { value: stain }, uCell: { value: 1 }, uPalette: { value: [] as readonly number[] }, uWet: { value: 0 },
  } satisfies Uniforms;

  const shader = ({ vertex, fragment, uniforms = shared, ...options }: Partial<PassOptions> & Pick<PassOptions, "vertex" | "fragment">): Pass => gpu.pass({ vertex: `${common}\n${vertex}`, fragment: `${common}\n${fragment}`, uniforms, ...options });
  const overAll = (fragment: string, uniforms: Uniforms, adds = false): Pass => shader({ vertex: screenVertex, fragment, uniforms, adds });
  const lit = `${toneChunk}\n${lightChunk}`;
  const snake = new SnakeSkin(), pieces = new PieceSkins(), drops = new JuiceSkin();
  /** All jelly, drawn with one stuff after the other, and whether there is any of it. */
  const jelly = [snake, pieces, drops].map(({ mesh }) => ({ mesh, isThere: false }));
  const KINDS: readonly Record<string, number>[] = [{ SNAKE: 1, LUMPS }, { PIECE: 1 }, { PALETTE }];
  /** Pieces do not settle as juice does. In all but the jelly itself they are the same shader. */
  const firm = { ...shared, uWet: { value: 1 } };
  const stuff = (vertex: string, fragment: string, { defines, ...options }: Partial<PassOptions> = {}, kinds: typeof KINDS = [KINDS[0]!, {}, {}]): Pass[] =>
    kinds.map((kind, i) => shader({ vertex: `${lyingChunk}\n${vertex}`, fragment, uniforms: i === 1 ? firm : shared, defines: { ...kind, ...defines }, depth: true, ...options }));
  const shades = `${lit}\n${eyesChunk}\n${jellyFragment}`;
  // Going along the light down to the ground turns front faces into back ones.
  const nears = stuff(lampVertex, nearFragment, { side: "back" }), depths = stuff(lampVertex, depthFragment, { side: "both", adds: true, depth: false });
  const backs = stuff(jellyVertex, backFragment, { side: "back" }), mirrors = stuff(mirrorVertex, mirrorFragment, { side: "back" });
  /** One for each material, made when it is asked for. */
  const grounds = new Map<string, GroundPasses>();
  function groundOf({ ground: { material } }: Look): GroundPasses {
    let own = grounds.get(material);
    if (!own) {
      const isLit = material.includes("groundLight("), isMapped = material.includes("groundMap(");
      grounds.set(material, (own = {
        draws: shader({ vertex: groundVertex, fragment: `${lit}\n${groundOwn}\n${isLit ? material : ""}\n${groundFragment}`, defines: isLit ? { LIGHT: 1 } : {}, side: "both", depth: true }),
        maps: isMapped ? shader({ vertex: screenVertex, fragment: `${lightChunk}\n${groundOwn}\n${material}\n${groundMapFragment}` }) : null,
        isTried: false,
      }));
      gpu.flush();
    }
    return own;
  }
  let ground: GroundPasses;
  /** Whether the map shows the ground that lies there. */
  let isFloored = false;
  const eyes = eyesMesh(), eyePass = shader({ vertex: eyeVertex, fragment: `${lit}\n${eyesChunk}\n${eyeFragment}`, depth: true });
  const leafPass = shader({ vertex: leafVertex, fragment: `${lit}\n${leafFragment}`, side: "both", depth: true });

  const photonPass = shader({ vertex: photonVertex, fragment: photonFragment, adds: true });
  /** Where the lamp sees any jelly, and what is worth a look in the maps because of that. */
  const tiles = new Tiles(), tilesMesh = new Mesh();
  const busyPass = shader({ vertex: busyVertex, fragment: busyFragment, side: "both" }), landPass = shader({ vertex: photonVertex, fragment: busyFragment, defines: { BUSY: 1 } }), keyPass = overAll(keyFragment, shared), spillPass = overAll(spillFragment, shared);
  /** What the passes read that make light go wide. */
  const source = { uSource: { value: picture.texture }, uGain: { value: 0.75 }, uFirst: { value: false as boolean } };
  const halfPass = overAll(halfFragment, source), widePass = overAll(bloomUpFragment, source, true), bloomPass = overAll(bloomFragment, source), copyPass = overAll(copyFragment, source);
  const aspect = [1, 1], develop = overAll(`${toneChunk}\n${developFragment}`, { uSource: { value: picture.texture }, uBloom: { value: bloom[0]!.texture }, uFlood: shared.uFlood, uAspect: { value: aspect } });
  const roomNow = { uFace: source.uGain, uToLamp: shared.uToLamp, uWall: { value: [0, 0, 0] as Readonly<Triple> }, uWindow: { value: [0, 0, 0] as Readonly<Triple> }, uRound: { value: 0 }, uOther: { value: [0, 0, 0] as Readonly<Triple> } } satisfies Uniforms, bakePass = overAll(`${cubeFace}\n${roomFragment}`, roomNow);
  const kept = gpu.target(1, 1, { format: BYTES }), washing = { uOld: { value: kept.texture }, uPage: { value: [1, 1] }, uSprings: { value: [] as number[] | Float32Array }, uDyes: { value: [] as number[] | Float32Array }, uCount: { value: 0 }, uRim: { value: [1, 0, 0] as readonly number[] }, uLamp: { value: [0, 0, 1] as readonly number[] }, uFade: { value: -1 } } satisfies Uniforms;
  const washPass = shader({ vertex: screenVertex, fragment: washFragment, uniforms: washing, defines: { SPRINGS, SOFT }, over: true });
  let isWashing = false;
  const quick = [washPass, ...nears, ...depths, ...backs, ...mirrors, eyePass, leafPass, photonPass, busyPass, landPass, keyPass, spillPass, halfPass, widePass, bloomPass, copyPass, develop, bakePass];
  /** The jelly itself, and one that compiles quickly, which is only made when it is needed. */
  const full = stuff(jellyVertex, shades, {}, KINDS);
  let plain: readonly Pass[] = [];

  let size: [number, number, number, Free] = [1, 1, 1, { left: 0, top: 0, width: 1, height: 1 }], known: Dish | null = null, detail = DETAILS[0]!, fixed: number | null = null, isBaked = false;
  /** Which juice the light on the ground was worked out for, when there was nothing else. */
  let litFor = -1;
  /** Seconds since a bite for each lump that is on its way, by how far it is. */
  let sinceGush = Infinity, /** How hard that was, a feast is 1. */ blow = 1, shake = 0, clock = 0, isWaving = false, isDressed = false;
  const bites: { at: number; shine: number; rare: boolean }[] = [];

  function resize(width: number, height: number, ratio: number, free: Free = { left: 0, top: 0, width, height }): void {
    litFor = -1;
    size = [width, height, ratio, free];
    const share = fixed === null ? speed.share : 0.75 ** fixed, full = Math.min(Math.max(ratio, 1), MOST_RATIO, Math.sqrt(MOST_PIXELS / (width * height)));
    detail = DETAILS[Math.min(DETAILS.length - 1, Math.round(Math.log(share) / Math.log(0.75)))]!;
    shared.uFine.value = detail.fine;
    const wide = Math.max(2, Math.round(width * full)), high = Math.max(2, Math.round(height * full));
    if (canvas.width !== wide || canvas.height !== high) canvas.width = wide, canvas.height = high;
    canvas.style.width = `${width}px`, canvas.style.height = `${height}px`;
    const w = Math.max(2, Math.round(wide * share)), h = Math.max(2, Math.round(high * share)), short = Math.min(width, height);
    gpu.resize(picture, w, h, detail.samples);
    screen[0] = w, screen[1] = h;
    gpu.resize(back, w >> 1, h >> 1);
    gpu.resize(mirror, w >> 2, h >> 2);
    gpu.resize(mirrorSoft, w >> 3, h >> 3);
    bloom.forEach((target, i) => gpu.resize(target, Math.max(1, w >> (i + 2)), Math.max(1, h >> (i + 2))));
    aspect[0] = Math.min(1.5, width / short), aspect[1] = Math.min(1.5, height / short);
    if (known) frame(known);
  }

  /** Puts the field into the picture, and the maps of light over all that one sees. */
  function frame(to: Dish): void {
    known = to, litFor = -1;
    eye.fit(to, size[0], size[1], size[3]);
    field[0] = to.halfWidth, field[1] = to.halfDepth;
    mapHalf[0] = eye.half[0] + AROUND, mapHalf[1] = eye.half[1] + AROUND, isFloored = false;
    const across = Math.round(2 * mapHalf[0] * detail.map), along = Math.round(2 * mapHalf[1] * detail.map);
    for (const target of [near, depth, photons]) gpu.resize(target, across, along);
    gpu.resize(key, across >> 1, along >> 1);
    gpu.resize(busy, Math.ceil(across / 16), Math.ceil(along / 16));
    glow.forEach((target, i) => gpu.resize(target, across >> (i + 2), along >> (i + 2)));
    shared.uMapSize.value = [across, along];
    shared.uGrid.value = [Math.round(2 * mapHalf[0] * detail.photons), Math.round(2 * mapHalf[1] * detail.photons)];
  }

  function drawJelly(passes: readonly Pass[]): void {
    jelly.forEach(({ mesh, isThere }, i) => isThere && gpu.draw(passes[i]!, mesh));
  }

  function drawOver(target: Target | null, pass: Pass, from?: Target): void {
    if (from) source.uSource.value = from.texture;
    gpu.into(target);
    gpu.draw(pass, 3);
  }

  function bake(): void {
    for (let side = 0; side < 6; side++) source.uGain.value = side, gpu.into(room, { face: side }), gpu.draw(bakePass, 3);
    gpu.shrink(room.texture);
    isBaked = true;
  }

  /** Draws what does not move of the ground, as finely as one sees it. */
  function layGround(): void {
    isFloored = true;
    if (!ground.maps) return;
    const across = Math.min(MOST_GROUND, Math.round((picture.texture.width * mapHalf[0]!) / eye.half[0]));
    gpu.resize(floorMap, across, Math.round((across * mapHalf[1]!) / mapHalf[0]!));
    drawOver(floorMap, ground.maps), gpu.shrink(floorMap.texture);
  }

  /** How far the jelly throws light around itself, and how much more of that there is while its juice lies there at the end. */
  let spill = 0, spillLoose = 0;
  function enter(look: Look): void {
    const { lamp, jelly: stuff, ground: { grain, gloss, at, more = [0, 0], inks, sheen = 0 }, marks } = look;
    ground = groundOf(look), isFloored = false;
    ({ colours } = look);
    light.enter(look.moods), fruits.enter(look.fruits, colours, look.treat, look.kinds), pieces.forget();
    shared.uToLamp.value = normalize([...lamp.from]), spill = 0.05 + 0.8 * stuff.glow, spillLoose = 5 * stuff.glow;
    shared.uGround.value = [grain, gloss, ...more], shared.uGroundAt.value = at, shared.uSheen.value = sheen, shared.uMapped.value = ground.maps ? 1 : 0;
    if (inks) shared.uGroundInk.value = inks.flat();
    shared.uStuff.value = [stuff.deep, stuff.murk, stuff.cloud, stuff.glow];
    shared.uShell.value = stuff.shell ?? [0, 0, 0], shared.uLit.value = stuff.lit ?? 0, shared.uDew.value = look.dew ?? 0;
    const own = [0, 1].map((i): Mark => marks[i] ?? { kind: "points", size: 1, strength: 0 });
    shared.uMarks.value = own.flatMap(({ kind, size, strength, turns = 0 }) => [strength ? MARKS[kind][0] : 0, size, strength, turns]);
    shared.uMarkForms.value = own.flatMap(({ kind, form = MARKS[kind][1], shine = 0, speed = MARKS[kind][2] }) => [form, shine, speed, 0]);
    shared.uMarkInks.value = own.flatMap(({ ink = [1, 1, 1], other = ink }) => [...ink, ...other]);
    shared.uPalette.value = Array.from({ length: 3 * PALETTE }, (_, i) => (colours[Math.floor(i / 3)]?.dye[i % 3] ?? 255) / 255);
    shared.uLidDye.value = colours[HEAD]!.dye.map((byte) => byte / 255);
    roomNow.uWall.value = lamp.wall, roomNow.uWindow.value = lamp.window, roomNow.uRound.value = lamp.round, roomNow.uOther.value = lamp.other ?? lamp.window.map((v) => (1 - lamp.round) * 0.22 * v) as unknown as Triple;
    isBaked = isDressed = false, litFor = -1;
  }

  function isPrepared(look: Look): boolean {
    const own = groundOf(look);
    if (own.isTried) return true;
    if (![own.draws, own.maps].every((pass) => !pass || gpu.isCompiled(pass)) || !known) return false;
    // A program is only really there once something was drawn with it. The next picture starts anew anyway.
    gpu.into(picture), gpu.draw(own.draws, 3);
    if (own.maps) gpu.into(trial), gpu.draw(own.maps, 3);
    return (own.isTried = true);
  }

  /** The pieces as they are drawn: the fruit in its own shape. */
  const shown: Dressed[] = [];
  function showPieces(fruit: Fruit | null, treat: Fruit | null, all: SnakeBody["pieces"]): void {
    if (treat) melting.id = treat.id, melting.part = 1 - treat.treat!.left, shared.uCallDye.value = colours[treat.colour]!.absorb.map((takes) => Math.exp(-0.8 * takes)) as unknown as Triple;
    shown.length = 0;
    for (const piece of all) {
      // Below 0 are the pieces of what was a snake.
      if (piece.id < 0) { shown.push(piece); continue; }
      const { id } = piece;
      if (id === fruit?.id) rare = fruit.rare ? id : rare === id ? 0 : rare;
      shown.push(id === melting.id ? fruits.melt(piece, melting.part, clock) : fruits.dress(piece, id === rare));
    }
    jelly[1]!.isThere = pieces.update(shown, dyeOf);
    fruits.prepare();
  }
  /** The ground around a treat is lit in its colour, and rings of light go out from it, one after the other, the quicker the less there is left. One that is eaten sends out a last one, the larger the fresher it was. */
  function callOut(dt: number, treat: Fruit | null): void {
    const { uCall: { value: call }, uCallRing: { value: ring } } = shared, isThere = !!treat && treat.treat!.lands === 0;
    if (isThere) call[0] = treat.x, call[1] = treat.z, call[2] = treat.radius, calling.part = (calling.part + dt * (0.75 + 1.1 * (1 - treat.treat!.left))) % 1, calling.last = 0;
    else calling.part += dt / LAST_RING;
    call[3] = Math.max(0, call[3]! + ((isThere ? 1 : 0) - call[3]!) * (1 - Math.exp(-dt * (isThere ? 9 : 5))) - (isThere ? 0 : 1e-3));
    const { part, last } = calling, fades = Math.max(0, 1 - part);
    ring[0] = isThere ? 2.2 * part : (3 + 9 * last) * (1 - fades ** 2);
    ring[1] = isThere ? 0.16 + 0.22 * part : 0.3 + (0.5 + 1.1 * last) * part;
    ring[2] = isThere ? 0.75 * fades * Math.min(1, 8 * part) * call[3]! : 0.95 * last * fades;
    if (ring[2] > 0 && !isThere) call[3] = Math.max(call[3]!, 1e-3);
  }
  /** How far the ring of light is, from 0 to 1, and how strong the last one is. */
  const calling = { part: 0, last: 0 };
  /** The treat, also while it is swallowed, and how much of it has melted. */
  const melting = { id: 0, part: 0 };
  /** The rainbow fruit, until the next one comes: it is still seen while it is swallowed. */
  let rare = 0;

  function dyeOf(into: Uint8Array, at: number, { colour, position, id, model, shine }: Dressed, i: number): void {
    const painted = model?.dye, shy = model && nearness < 1 && id !== melting.id ? fruits.shyOf(colour, id === rare) : undefined;
    if (id === rare && (!painted || painted[4 * i + 3])) {
      const turn = 0.9 * position[3 * i]! + 0.7 * position[3 * i + 1]! + 0.12 * clock * 6;
      for (let k = 0; k < 3; k++) into[at + k] = 70 + 185 * Math.max(0, Math.min(1, 0.5 + 0.75 * Math.cos(2 * Math.PI * (turn - k / 3))));
    } else if (painted) for (let k = 0; k < 3; k++) into[at + k] = painted[4 * i + k]!;
    else {
      const { dye: own } = colours[colour] ?? colours[HEAD]!;
      into[at] = own[0], into[at + 1] = own[1], into[at + 2] = own[2];
    }
    if (shy) for (let k = 0; k < 3; k++) into[at + k]! += (shy.dye[k]! - into[at + k]!) * (1 - nearness);
    into[at + 3] = shine ? shine[i]! : 255;
  }
  /** How near the head is to the fruit, from 0 to 1, for those that are shy. */
  let nearness = 1;

  function showTiles({ skin }: SnakeBody, juice: Juice | null): void {
    const { uToLamp: { value: lamp }, uGrid, uWet } = shared;
    tiles.begin(mapHalf, eye.middle, uGrid.value);
    if (jelly[0]!.isThere) tiles.add(skin.position, skin.vertices, lamp, 1);
    for (const { position } of shown) tiles.add(position, position.length / 3, lamp, 1, 3);
    if (jelly[2]!.isThere) tiles.add(juice!.skin.position, juice!.skin.vertices, lamp, uWet.value, 4);
    tiles.end();
    tilesMesh.send("tile", tiles.list, 2, 2 * tiles.count);
  }

  function showSpine({ spine: from, spineCount }: SnakeBody): void {
    const { data: to } = spine, count = Math.min(spineCount, SPINE), row = 4 * SPINE;
    to.set(from.subarray(0, 4 * count));
    for (let i = 0; i < count; i++) {
      const a = 4 * Math.max(0, i - 1), b = 4 * Math.min(count - 1, i + 1);
      for (let k = 0; k < 3; k++) to[row + 4 * i + k] = from[b + k]! - from[a + k]!;
    }
    shared.uSpineCount.value = Math.max(count, 2);
    gpu.refill(spine.texture, count);
  }

  /** The skin goes over to the colour of what has been eaten, not in one go. */
  function showSkin(dt: number, worn: readonly number[]): void {
    const soon = isDressed ? 1 - Math.exp(-dt * 4) : 1;
    for (let i = 0; i < SKIN; i++) {
      const own = colours[worn[Math.min(i, worn.length - 1)] ?? HEAD]!.dye;
      for (let k = 0; k < 3; k++) {
        skinNow[3 * i + k]! += (own[k]! - skinNow[3 * i + k]!) * soon;
        skinBytes[4 * i + k] = skinNow[3 * i + k]!;
      }
    }
    gpu.refill(skinColours);
    isDressed = true;
  }

  function showStain({ cells, wide, cell }: Juice["stain"]): void {
    if (stain === spine.texture) stain = gpu.texture(wide, wide, { format: BYTES, data: cells }), shared.uStain.value = stain, shared.uCell.value = cell;
    else gpu.refill(stain);
  }

  /** The juice in a snake that is so long. What lies `BEYOND` its end nobody can see. */
  function showInner(inner: Juice["inner"] | undefined, length: number): void {
    if (!inner) return;
    const part = (length + BEYOND) / inner.reach;
    if (dye === skinColours) {
      // Specks are smaller than what one can enjoy, so it is read a little out of focus.
      dye = gpu.texture(inner.alongs, inner.lanes, { format: BYTES, data: inner.dye, filter: "mips", halvings: 2 });
      wave = gpu.texture(inner.rows, 1, { format: FLOATS, data: inner.wave });
      shared.uDye.value = dye, shared.uWave.value = wave, shared.uRows.value = inner.rows, shared.uReach.value = inner.reach;
    } else gpu.refill(dye, part * inner.alongs), gpu.refill(wave, part * inner.rows);
    const { data: to } = air;
    to.fill(0);
    for (let i = 0; i < inner.bubbleCount; i++) {
      const bin = Math.floor(2 * inner.bubbles[4 * i]!);
      if (bin < 0 || bin >= AIR) continue;
      for (let slot = 0; slot < AIR_ROOM; slot++) {
        const at = 4 * (slot * AIR + bin);
        if (to[at + 3] !== 0) continue;
        for (let k = 0; k < 4; k++) to[at + k] = inner.bubbles[4 * i + k]!;
        break;
      }
    }
    gpu.refill(air.texture, 2 * (length + BEYOND));
  }

  function showLumps(lumps: readonly Lump[], length: number, dt: number): void {
    const count = Math.min(LUMPS, lumps.length);
    // The bites are in the same order as the lumps: the oldest is the farthest.
    while (bites.length > lumps.length) bites.shift();
    for (let i = 0; i < count; i++) {
      const lump = lumps[i]!, { radius, colour } = lump, bite = bites[i];
      if (bite) bite.shine *= Math.exp(-dt * 2.2);
      lumpAt[4 * i] = seenAt(lump), lumpAt[4 * i + 1] = radius * swelling(lump, length), lumpAt[4 * i + 2] = 0.5 * (bite?.shine ?? 0), lumpAt[4 * i + 3] = bite?.rare ? 1 : 0;
      for (let k = 0; k < 3; k++) lumpDye[3 * i + k] = colours[colour]!.dye[k]! / 255;
    }
    shared.uLumpCount.value = count;
  }

  /** Sends a wave of light through the whole snake. */
  function startWave(strength: number): void {
    isWaving = true, gush[0] = -1, gush[1] = strength;
  }

  function hear(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.kind === "start") bites.length = 0, isWaving = isDressed = false, light.turn(0), face.rejoice(false);
      else if (event.kind === "gulp") {
        const { big, rare, colour, treat } = event.fruit;
        bites.push({ at: 0, shine: big || rare ? 1.6 : 1, rare });
        face.rejoice(big);
        if (big) sinceGush = -HOLD, blow = isFeast(event.fruit) ? 2.6 : 1;
        if (treat) calling.part = -HOLD / LAST_RING, calling.last = treat.worth / 5;
        if (big || rare) colours[colour]!.absorb.forEach((takes, k) => (flood[k] = 0.16 * Math.exp(-0.8 * takes)));
      } else if (event.kind === "melted") melting.part = 1;
      else if (event.kind === "best") startWave(2.4), flood[0] = 0.17, flood[1] = 0.11, flood[2] = 0.02;
      else if (event.kind === "place") light.turn(event.step);
      else if (event.kind === "bitten") shake = 0.7;
    }
  }

  /** Since when a picture is waited for, and whether it has to do with the simple jelly. */
  let askedAt = -1, isPlain = false, isReady = false;
  /** Whether there is anything to draw with by now. Goes over to the full jelly when nobody plays. */
  function compile(isCalm: boolean): boolean {
    if (askedAt < 0) askedAt = performance.now(), gpu.flush();
    if (isReady && !(isPlain && isCalm)) return true;
    const isRest = isReady || [...quick, ground.draws].every(gpu.isCompiled);
    if (isRest && full.every(gpu.isCompiled)) isPlain = false, isReady = true;
    else if (!plain.length && performance.now() - askedAt > SOON) plain = stuff(jellyVertex, shades, { defines: { PLAIN: 1 } }, KINDS), gpu.flush();
    else if (isRest && plain.length && !isReady && plain.every(gpu.isCompiled)) isPlain = isReady = true;
    return isReady;
  }

  // A phone takes the picture away from a page that was in the background. What was drawn only once has to be drawn again.
  canvas.addEventListener("webglcontextrestored", () => (isBaked = isFloored = isReady = isPlain = false, askedAt = litFor = -1));

  let pointer: { readonly x: number; readonly z: number } | null = null;
  function draw(dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, juice: Juice | null, events: readonly GameEvent[]): void {
    if (known?.halfWidth !== truth.dish.halfWidth || known.halfDepth !== truth.dish.halfDepth) frame(truth.dish);
    if (fixed === null && truth.phase === "running" && speed.took(dt, shake < 0.1, size[2])) resize(...size);
    hear(events);
    clock += dt;
    shared.uClock.value = clock % 1000;
    light.step(dt);
    shake = shake < 1e-3 ? 0 : shake * Math.exp(-dt * 6);
    for (let k = 0; k < 3; k++) flood[k]! *= Math.exp(-dt * 3.6);
    if (isWaving) {
      gush[0]! += 34 * dt;
      if (gush[0]! > truth.length + 6) isWaving = false, gush[1] = 0;
    } else gush[1] = 0;
    shared.uHeat.value += (truth.heat - shared.uHeat.value) * (1 - Math.exp(-dt * 5));
    const isOver = truth.phase === "bitten" || truth.phase === "over";
    shared.uLoose.value = isOver ? Math.min(1, shared.uLoose.value + dt / 0.8) : 0;
    shared.uSpill.value = spill * (1 + spillLoose * shared.uLoose.value);
    if (sinceGush < 0 && sinceGush + dt >= 0) shake = Math.min(1.4, blow), startWave(0.8 * blow);
    sinceGush += dt;
    const settled = Math.max(0, Math.min(1, (sinceGush - SETTLES.from) / (SETTLES.to - SETTLES.from)));
    shared.uWet.value = Math.max(shared.uLoose.value, 1 - settled * settled * (3 - 2 * settled), shared.uCall.value[3]!);
    shared.uLength.value = truth.length;
    eye.look(0.09 * shake * Math.sin(clock * 47), 0.07 * shake * Math.sin(clock * 39));

    const isWhole = body.skin.indices > 0 && truth.phase !== "over";
    jelly[0]!.isThere = isWhole;
    if (isWhole) snake.update(body.skin);
    const { fruit, head } = truth;
    nearness = fruit ? Math.max(0, Math.min(1, (SHY.far - Math.hypot(fruit.x - head.x, fruit.z - head.z)) / (SHY.far - SHY.near))) : 1;
    showPieces(fruit, truth.treat, body.pieces);
    callOut(dt, truth.treat);
    const before = drops.version;
    jelly[2]!.isThere = drops.update(juice?.skin);
    if (juice && drops.version !== before) showStain(juice.stain);
    if (isWhole) showSpine(body), showInner(juice?.inner, truth.length), showLumps(lumps, truth.length, dt);
    showSkin(dt, truth.colours);
    face.step(dt, body, truth, pointer);

    if (!compile(truth.phase !== "running")) return;
    // Juice that only lies there throws the same light as in the last picture.
    const isAlone = !jelly[0]!.isThere && !jelly[1]!.isThere && shake === 0 && shared.uWet.value === 1 && light.isSteady;
    const litNow = jelly[2]!.isThere ? drops.version : 0;
    if (!isAlone || litFor !== litNow) showTiles(body, juice), paintLight();
    litFor = isAlone ? litNow : -1;
    paint();
  }

  /** What the jelly does to the light, and how it looks from below and in the glaze of the ground. */
  function paintLight(): void {
    gpu.into(near), drawJelly(nears);
    gpu.into(depth), drawJelly(depths);
    gpu.into(photons), gpu.tiles(photonPass, tilesMesh, PER_TILE ** 2, true);
    // With so much jelly there is something nearly everywhere, and to find out where not costs more than it saves.
    if (tiles.share > CROWDED) gpu.into(busy, { fill: 1 });
    else gpu.into(busy), gpu.tiles(busyPass, tilesMesh, 4, false), gpu.tiles(landPass, tilesMesh, PER_TILE ** 2 / 4, true);
    drawOver(key, keyPass), gpu.shrink(key.texture);
    drawOver(glow[0]!, spillPass);
    // The largest of them is only on the way to the smaller ones.
    spread(glow, halfPass, 1.0, 1);

    gpu.into(back), drawJelly(backs);
    gpu.into(mirror), drawJelly(mirrors);
    drawOver(mirrorSoft, copyPass, mirror);
  }

  function paint(): void {
    if (!isBaked) bake();
    if (!isFloored) layGround();
    gpu.into(picture);
    drawJelly(isPlain ? plain : full);
    if (jelly[0]!.isThere) gpu.draw(eyePass, eyes);
    for (const { model, turn, middle } of shown) {
      if (!model?.green.parts.get("index")!.count) continue;
      shared.uTurn.value = turn!, shared.uMiddle.value = middle!;
      gpu.draw(leafPass, model.green);
    }
    // Last, so that nothing is worked out for what lies under the jelly.
    gpu.draw(ground.draws, 3);

    source.uFirst.value = true;
    drawOver(bloom[0]!, bloomPass, picture);
    source.uFirst.value = false;
    spread(bloom, bloomPass, 0.8, 0);
    drawOver(null, develop);
    if (isWashing) gpu.draw(washPass, 3);
  }

  /** Makes light go wide: down to the smallest, and back up to the one that is wanted, adding each to the next. */
  function spread(chain: readonly Target[], down: Pass, gain: number, wanted: number): void {
    for (let i = 1; i < chain.length; i++) drawOver(chain[i]!, down, chain[i - 1]);
    source.uGain.value = gain;
    for (let i = chain.length - 1; i > wanted; i--) source.uSource.value = chain[i]!.texture, gpu.into(chain[i - 1]!, { keep: true }), gpu.draw(widePass, 3);
  }

  enter(lookOf("orchard", 0));
  return {
    resize, draw, enter, isPrepared,
    prepare: (look) => void groundOf(look),
    lookAt(place) { pointer = place; },
    get isReady() { return isReady; },
    get compiled() {
      const all = [...quick, ground.draws, ...full];
      return all.filter(gpu.isCompiled).length / all.length;
    },
    toTable: (x, y) => eye.toTable((2 * x) / size[0] - 1, 1 - (2 * y) / size[1]),
    setDetail(step) {
      fixed = step;
      resize(...size);
    },
    keep(): void {
      gpu.resize(kept, canvas.width, canvas.height);
      gpu.copy(kept);
    },
    wash(washed): void {
      isWashing = !!washed;
      if (!washed) return gpu.resize(kept, 1, 1);
      washing.uPage.value = [size[0], size[1]], washing.uSprings.value = washed.springs, washing.uDyes.value = washed.dyes, washing.uCount.value = washed.count;
      washing.uRim.value = washed.rim, washing.uLamp.value = washed.lamp, washing.uFade.value = washed.fade;
    },
    finish: gpu.finish,
  };
}

/** Smooth noise that goes on without a seam, a different one in each channel. */
function noise(N: number): Uint8Array {
  const data = new Uint8Array(4 * N ** 3);
  let seed = 7;
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let channel = 0; channel < 4; channel++) {
    const field = new Float32Array(N ** 3);
    for (const [cells, strength] of [[4, 0.62], [8, 0.38]] as const) {
      const grid = Float32Array.from({ length: cells ** 3 }, random), at = (x: number, y: number, z: number): number => grid[(x % cells) + cells * ((y % cells) + cells * (z % cells))]!;
      for (let i = 0; i < N ** 3; i++) {
        const p = [i % N, Math.floor(i / N) % N, Math.floor(i / N ** 2)].map((v) => (v * cells) / N), [x, y, z] = p.map(Math.floor) as [number, number, number], [u, v, w] = p.map((value) => ((f) => f * f * (3 - 2 * f))(value % 1)) as [number, number, number];
        let sum = 0;
        for (let c = 0; c < 8; c++) sum += at(x + (c & 1), y + ((c >> 1) & 1), z + (c >> 2)) * (c & 1 ? u : 1 - u) * (c & 2 ? v : 1 - v) * (c & 4 ? w : 1 - w);
        field[i]! += strength * sum;
      }
    }
    for (let i = 0; i < N ** 3; i++) data[4 * i + channel] = 255 * Math.max(0, Math.min(1, 0.5 + 1.5 * (field[i]! - 0.5)));
  }
  return data;
}
