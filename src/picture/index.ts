import * as THREE from "three";
import type { Dish, Free, Fruit, GameEvent, Juice, Lump, Picture, SnakeBody, Truth } from "../contract";
import { HOLD, seenAt, swelling } from "../body/gulp";
import { Eye } from "./camera";
import { COLOURS, HEAD } from "./colours";
import { Face } from "./face";
import { Fruits, type Dressed } from "./fruit";
import { Light, TO_LAMP, WALL, WINDOW } from "./moods";
import { pace } from "./pace";
import { ADD, clear, drawsFloats, floatTarget, PointPass, ScreenPass, shader, type Uniforms } from "./passes";
import { eyesGeometry, JuiceSkin, PieceSkins, SnakeSkin } from "./stuff";
import toneChunk from "./shaders/tone.glsl?raw";
import lightChunk from "./shaders/light.glsl?raw";
import cubeFace from "./shaders/cubeface.glsl?raw";
import roomFragment from "./shaders/room.frag.glsl?raw";
import groundVertex from "./shaders/ground.vert.glsl?raw";
import groundFragment from "./shaders/ground.frag.glsl?raw";
import lyingChunk from "./shaders/lying.glsl?raw";
import jellyVertex from "./shaders/jelly.vert.glsl?raw";
import jellyFragment from "./shaders/jelly.frag.glsl?raw";
import backFragment from "./shaders/back.frag.glsl?raw";
import lampVertex from "./shaders/lamp.vert.glsl?raw";
import nearFragment from "./shaders/lampnear.frag.glsl?raw";
import depthFragment from "./shaders/lampdepth.frag.glsl?raw";
import photonVertex from "./shaders/photon.vert.glsl?raw";
import photonFragment from "./shaders/photon.frag.glsl?raw";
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
import bloomFragment from "./shaders/bloom.frag.glsl?raw";
import bloomUpFragment from "./shaders/bloomup.frag.glsl?raw";
import developFragment from "./shaders/develop.frag.glsl?raw";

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
/** Places in the list of the spine, of the skin's colours, and of air (each half a width long, with a few bubbles). */
const SPINE = 1024, SKIN = 256, AIR = 256, AIR_ROOM = 3;
/** The name of the programs of the full jelly, and so many milliseconds it is waited for before the simple one is compiled as well. */
const FULL = "full jelly", SOON = 500;
/** Juice on the ground begins to flatten so many seconds after a big fruit, and lies as a film from then on. */
const SETTLES = { from: 0.6, to: 2.1 };
/** What the maps of light show beyond the picture. */
const AROUND = 1.6;

export interface FullPicture extends Picture {
  /** Whether its shaders are compiled. Until then `draw` draws nothing. */
  readonly isReady: boolean;
  /** How much of them is, from 0 to 1. */
  readonly compiled: number;
  /** Goes to a step of detail, 0 the best, or lets the speed decide. */
  setDetail(step: number | null): void;
  /** Waits until all that was drawn so far is done. For measuring. */
  finish(): void;
}

/** Jelly on porcelain that fills the screen, under one lamp. */
export function createPicture(canvas: HTMLCanvasElement): FullPicture {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
  if (!drawsFloats(renderer)) throw new Error("This device cannot draw the jelly");
  renderer.autoClear = false;
  const nobody = new THREE.Camera(), eye = new Eye(), face = new Face(), fruits = new Fruits(), light = new Light(), speed = pace();

  const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const;
  const list = (width: number, height: number): THREE.DataTexture => new THREE.DataTexture(new Float32Array(4 * width * height), width, height, THREE.RGBAFormat, THREE.FloatType);
  const spine = list(SPINE, 2), air = list(AIR, AIR_ROOM);
  const skinColours = new THREE.DataTexture(new Uint8Array(4 * SKIN), SKIN, 1), skinWish = new Float32Array(3 * SKIN), skinNow = new Float32Array(3 * SKIN);
  skinColours.minFilter = skinColours.magFilter = THREE.LinearFilter;
  let dye = skinColours, wave = list(2, 1);
  const noise = noiseTexture();

  const room = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const near = floatTarget(1, 1, { depthBuffer: true }), depth = floatTarget(1, 1), photons = floatTarget(1, 1);
  const key = floatTarget(1, 1, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  /** Light of the jelly, wider and wider. */
  const glow = [0, 1, 2, 3].map(() => floatTarget(1, 1));
  const back = floatTarget(1, 1, { depthBuffer: true, ...nearest }), mirror = floatTarget(1, 1, { depthBuffer: true }), mirrorSoft = floatTarget(1, 1);
  let picture = floatTarget(1, 1, { depthBuffer: true, type: THREE.UnsignedByteType, samples: 4 });
  const bloom = [0, 1, 2, 3].map(() => floatTarget(1, 1));

  const mapHalf = new THREE.Vector2(1, 1), field = new THREE.Vector2(1, 1), screen = new THREE.Vector2(1, 1), flood = new THREE.Vector3(), gush = new THREE.Vector2(-9, 0);
  const lumpAt = Array.from({ length: LUMPS }, () => new THREE.Vector4()), lumpDye = Array.from({ length: LUMPS }, () => new THREE.Vector3());
  const shared = {
    uEye: { value: eye.place }, uViewProjection: { value: eye.viewProjection }, uClock: { value: 0 }, uHeat: { value: 0 }, uFine: { value: true },
    uRoom: { value: room.texture }, uToLamp: { value: new THREE.Vector3(...TO_LAMP).normalize() }, uLampColor: { value: light.now.lamp }, uRoomColor: { value: light.now.room }, uFloor: { value: light.now.floor }, uCaught: { value: light.now.caught },
    uKeyMap: { value: key.texture }, uGlowMap: { value: glow[1]!.texture }, uMapHalf: { value: mapHalf }, uMapMiddle: { value: eye.middle }, uField: { value: field }, uMapSize: { value: new THREE.Vector2() }, uGrid: { value: new THREE.Vector2() },
    uNear: { value: near.texture }, uDepth: { value: depth.texture }, uPhotons: { value: photons.texture }, uNoise: { value: noise },
    uBack: { value: back.texture }, uScreen: { value: screen }, uMirror: { value: mirrorSoft.texture },
    uSpine: { value: spine }, uSpineCount: { value: 1 }, uSkin: { value: skinColours }, uSkinWidths: { value: SKIN }, uDye: { value: dye }, uReach: { value: SKIN },
    uWave: { value: wave }, uRows: { value: 2 }, uAir: { value: air }, uLumps: { value: lumpAt }, uLumpDye: { value: lumpDye }, uLumpCount: { value: 0 }, uGush: { value: gush }, uLength: { value: 1 },
    uEyes: { value: face.eyes }, uLook: { value: face.look }, uUp: { value: face.up }, uAhead: { value: face.ahead }, uLid: { value: face.lid }, uLidDye: { value: new THREE.Vector3(...COLOURS[HEAD]!.dye).divideScalar(255) },
    uTurn: { value: fruits.turn }, uMiddle: { value: fruits.middle }, uFlood: { value: flood }, uLoose: { value: 0 }, uWet: { value: 0 },
  } satisfies Uniforms;

  const lit = `${toneChunk}\n${lightChunk}`;
  const snake = new SnakeSkin(), pieces = new PieceSkins(), drops = new JuiceSkin();
  /** All jelly, drawn with one stuff after the other. */
  const jelly = [snake, pieces, drops].map(({ geometry }) => new THREE.Mesh(geometry)), jellyScene = new THREE.Scene();
  for (const mesh of jelly) mesh.frustumCulled = false, jellyScene.add(mesh);
  const KINDS: readonly Record<string, number>[] = [{ SNAKE: 1, LUMPS }, { PIECE: 1 }, {}];
  const stuff = (vertex: string, fragment: string, options: Partial<Parameters<typeof shader>[0]> = {}): THREE.Material[] => KINDS.map((defines) => shader({ vertex: `${lyingChunk}\n${vertex}`, fragment, uniforms: shared, defines, ...options }));
  const shades = `${lit}\n${eyesChunk}\n${jellyFragment}`, full = stuff(jellyVertex, shades), backs = stuff(jellyVertex, backFragment, { side: THREE.BackSide });
  // Going along the light down to the ground turns front faces into back ones.
  const nears = stuff(lampVertex, nearFragment, { side: THREE.BackSide }), depths = stuff(lampVertex, depthFragment, { side: THREE.DoubleSide, ...ADD });
  for (const material of full) material.name = FULL;
  /** The jelly that compiles quickly. */
  const plain = KINDS.map((defines) => shader({ vertex: `${lyingChunk}\n${jellyVertex}`, fragment: shades, uniforms: shared, defines: { ...defines, PLAIN: 1 } }));
  const mirrors = stuff(mirrorVertex, mirrorFragment, { side: THREE.BackSide });

  const still = new THREE.Scene(), alive = new THREE.Scene();
  const plane = new THREE.BufferGeometry();
  plane.setDrawRange(0, 3);
  const ground = new THREE.Mesh(plane, shader({ vertex: groundVertex, fragment: `${lit}\n${groundFragment}`, uniforms: shared, side: THREE.DoubleSide }));
  const eyes = new THREE.Mesh(eyesGeometry(), shader({ vertex: eyeVertex, fragment: `${lit}\n${eyesChunk}\n${eyeFragment}`, uniforms: shared }));
  const stalk = new THREE.Mesh(new THREE.BufferGeometry(), shader({ vertex: leafVertex, fragment: `${lit}\n${leafFragment}`, uniforms: shared, side: THREE.DoubleSide }));
  for (const mesh of [ground, eyes, stalk]) mesh.frustumCulled = false;
  still.add(ground);
  alive.add(eyes, stalk);

  const photonPass = new PointPass(shader({ vertex: photonVertex, fragment: photonFragment, uniforms: shared, ...ADD }));
  const keyPass = new ScreenPass(keyFragment, shared), spillPass = new ScreenPass(spillFragment, shared);
  const halfPass = new ScreenPass(halfFragment, { uSource: { value: null } }), widePass = new ScreenPass(bloomUpFragment, { uSource: { value: null }, uGain: { value: 0.75 } }, ADD);
  const bloomPass = new ScreenPass(bloomFragment, { uSource: { value: null }, uFirst: { value: false } });
  const halfWithAlpha = new ScreenPass("in vec2 vUv; out vec4 outColor; uniform sampler2D uSource; void main() { outColor = texture(uSource, vUv); }", { uSource: { value: null } });
  const develop = new ScreenPass(`${toneChunk}\n${developFragment}`, { uSource: { value: picture.texture }, uBloom: { value: bloom[0]!.texture }, uFlood: shared.uFlood, uAspect: { value: new THREE.Vector2(1, 1) } });

  let size: [number, number, number, Free] = [1, 1, 1, { left: 0, top: 0, width: 1, height: 1 }], known: Dish | null = null, detail = DETAILS[0]!, fixed: number | null = null, isBaked = false;
  /** Seconds since a bite for each lump that is on its way, by how far it is. */
  let sinceGush = Infinity, shake = 0, clock = 0, isWaving = false, isDressed = false;
  const bites: { at: number; shine: number; rare: boolean }[] = [];

  function resize(width: number, height: number, ratio: number, free: Free = { left: 0, top: 0, width, height }): void {
    size = [width, height, ratio, free];
    const share = fixed === null ? speed.share : 0.75 ** fixed, full = Math.min(Math.max(ratio, 1), MOST_RATIO, Math.sqrt(MOST_PIXELS / (width * height)));
    detail = DETAILS[Math.min(DETAILS.length - 1, Math.round(Math.log(share) / Math.log(0.75)))]!;
    shared.uFine.value = detail.fine;
    const wide = Math.max(2, Math.round(width * full)), high = Math.max(2, Math.round(height * full));
    if (canvas.width !== wide || canvas.height !== high) renderer.setSize(wide, high, false);
    canvas.style.width = `${width}px`, canvas.style.height = `${height}px`;
    const w = Math.max(2, Math.round(wide * share)), h = Math.max(2, Math.round(high * share));
    if (picture.samples !== detail.samples) {
      picture.dispose();
      picture = floatTarget(w, h, { depthBuffer: true, type: THREE.UnsignedByteType, samples: detail.samples });
      develop.uniforms.uSource!.value = picture.texture;
    }
    picture.setSize(w, h);
    screen.set(w, h);
    back.setSize(w >> 1, h >> 1);
    mirror.setSize(w >> 2, h >> 2);
    mirrorSoft.setSize(w >> 3, h >> 3);
    bloom.forEach((target, i) => target.setSize(Math.max(1, w >> (i + 2)), Math.max(1, h >> (i + 2))));
    develop.uniforms.uAspect!.value.set(width, height).divideScalar(Math.min(width, height)).clampScalar(1, 1.5);
    if (known) frame(known);
  }

  /** Puts the field into the picture, and the maps of light over all that one sees. */
  function frame(to: Dish): void {
    known = to;
    eye.fit(to, size[0], size[1], size[3]);
    field.set(to.halfWidth, to.halfDepth);
    mapHalf.copy(eye.half).addScalar(AROUND);
    const across = Math.round(2 * mapHalf.x * detail.map), along = Math.round(2 * mapHalf.y * detail.map);
    for (const target of [near, depth, photons, key]) target.setSize(across, along);
    glow.forEach((target, i) => target.setSize(across >> (i + 2), along >> (i + 2)));
    shared.uMapSize.value.set(across, along);
    shared.uGrid.value.set(Math.round(2 * mapHalf.x * detail.photons), Math.round(2 * mapHalf.y * detail.photons));
  }

  function drawJelly(target: THREE.WebGLRenderTarget, materials: readonly THREE.Material[]): void {
    jelly.forEach((mesh, i) => (mesh.material = materials[i]!));
    renderer.setRenderTarget(target);
    renderer.render(jellyScene, nobody);
  }

  function bake(): void {
    const pass = new ScreenPass(`${cubeFace}\n${roomFragment}`, { uFace: { value: 0 }, uToLamp: shared.uToLamp, uWall: { value: new THREE.Vector3(...WALL) }, uWindow: { value: new THREE.Vector3(...WINDOW) } });
    for (let side = 0; side < 6; side++) pass.uniforms.uFace!.value = side, pass.draw(renderer, room, side);
    isBaked = isReady;
  }

  /** The pieces as they are drawn: the fruit in its own shape. */
  const shown: Dressed[] = [];
  function showPieces(fruit: Fruit | null, all: SnakeBody["pieces"]): void {
    shown.length = 0;
    stalk.visible = false;
    for (const piece of all) {
      // Below 0 are the pieces of what was a snake.
      if (piece.id < 0) { shown.push(piece); continue; }
      const { id, colour } = piece;
      if (id === fruit?.id) rare = fruit.rare ? id : rare === id ? 0 : rare;
      const isRare = id === rare;
      shown.push(fruits.dress(piece, isRare));
      if (id !== fruit?.id && all.length > 1) continue;
      stalk.geometry = fruits.green(colour, isRare);
      stalk.visible = true;
    }
    jelly[1]!.visible = pieces.update(shown, dyeOf);
  }
  /** The rainbow fruit, until the next one comes: it is still seen while it is swallowed. */
  let rare = 0;

  function dyeOf(into: Uint8Array, at: number, { colour, position, id, dye: painted }: Dressed, i: number): void {
    if (id === rare) {
      const turn = 0.9 * position[3 * i]! + 0.7 * position[3 * i + 1]! + 0.12 * clock * 6;
      for (let k = 0; k < 3; k++) into[at + k] = 70 + 185 * Math.max(0, Math.min(1, 0.5 + 0.75 * Math.cos(2 * Math.PI * (turn - k / 3))));
    } else if (painted) for (let k = 0; k < 3; k++) into[at + k] = painted[3 * i + k]!;
    else {
      const { dye: own } = COLOURS[colour] ?? COLOURS[HEAD]!;
      into[at] = own[0], into[at + 1] = own[1], into[at + 2] = own[2];
    }
    into[at + 3] = 255;
  }

  function showSpine({ spine: from, spineCount }: SnakeBody): void {
    const to = spine.image.data as unknown as Float32Array, count = Math.min(spineCount, SPINE), row = 4 * SPINE;
    to.set(from.subarray(0, 4 * count));
    for (let i = 0; i < count; i++) {
      const a = 4 * Math.max(0, i - 1), b = 4 * Math.min(count - 1, i + 1);
      for (let k = 0; k < 3; k++) to[row + 4 * i + k] = from[b + k]! - from[a + k]!;
    }
    shared.uSpineCount.value = Math.max(count, 2);
    spine.needsUpdate = true;
  }

  /** The skin goes over to the colour of what has been eaten, not in one go. */
  function showSkin(dt: number, colours: readonly number[]): void {
    const soon = isDressed ? 1 - Math.exp(-dt * 4) : 1, bytes = skinColours.image.data as unknown as Uint8Array;
    for (let i = 0; i < SKIN; i++) {
      const own = COLOURS[colours[Math.min(i, colours.length - 1)] ?? HEAD]!.dye;
      for (let k = 0; k < 3; k++) {
        skinWish[3 * i + k] = own[k]!;
        skinNow[3 * i + k]! += (own[k]! - skinNow[3 * i + k]!) * soon;
        bytes[4 * i + k] = skinNow[3 * i + k]!;
      }
      bytes[4 * i + 3] = 0;
    }
    skinColours.needsUpdate = isDressed = true;
  }

  function showInner(inner: Juice["inner"] | undefined): void {
    if (!inner) return;
    if (dye.image.data !== (inner.dye as unknown)) {
      dye = new THREE.DataTexture(inner.dye as Uint8Array<ArrayBuffer>, inner.alongs, inner.lanes);
      // Specks are smaller than what one can enjoy, so it is read a little out of focus.
      dye.generateMipmaps = true, dye.minFilter = THREE.LinearMipmapLinearFilter, dye.magFilter = THREE.LinearFilter;
      wave = new THREE.DataTexture(inner.wave as Float32Array<ArrayBuffer>, inner.rows, 1, THREE.RGBAFormat, THREE.FloatType);
      shared.uDye.value = dye, shared.uWave.value = wave, shared.uRows.value = inner.rows, shared.uReach.value = inner.reach;
    }
    dye.needsUpdate = wave.needsUpdate = true;
    const to = air.image.data as unknown as Float32Array;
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
    air.needsUpdate = true;
  }

  function showLumps(lumps: readonly Lump[], length: number, dt: number): void {
    const count = Math.min(LUMPS, lumps.length);
    // The bites are in the same order as the lumps: the oldest is the farthest.
    while (bites.length > lumps.length) bites.shift();
    for (let i = 0; i < count; i++) {
      const lump = lumps[i]!, { radius, colour } = lump, bite = bites[i];
      if (bite) bite.shine *= Math.exp(-dt * 2.2);
      lumpAt[i]!.set(seenAt(lump), radius * swelling(lump, length), 0.5 * (bite?.shine ?? 0), bite?.rare ? 1 : 0);
      lumpDye[i]!.fromArray(COLOURS[colour]!.dye).divideScalar(255);
    }
    shared.uLumpCount.value = count;
  }

  /** Sends a wave of light through the whole snake. */
  function startWave(strength: number): void {
    isWaving = true, gush.set(-1, strength);
  }

  function hear(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.kind === "start") bites.length = 0, isWaving = isDressed = false, light.turn(0), face.rejoice(false);
      else if (event.kind === "gulp") {
        const { big, rare, colour } = event.fruit;
        bites.push({ at: 0, shine: big || rare ? 1.6 : 1, rare });
        face.rejoice(big);
        if (big) sinceGush = -HOLD;
        if (big || rare) flood.copy(hueOf(colour)).multiplyScalar(0.16);
      } else if (event.kind === "best") startWave(2.4), flood.set(0.17, 0.11, 0.02);
      else if (event.kind === "place") light.turn(event.step);
      else if (event.kind === "bitten") shake = 0.7;
    }
  }

  /** When the shaders were sent off to be compiled, and whether the simple jelly has been sent too. */
  let sentAt = -1, isPlainSent = false, isPlain = false, isReady = false;
  /** Sends off all that a picture needs without waiting for any of it, which would hold up the page. */
  function send(withPlain: boolean): void {
    const { render } = renderer;
    renderer.render = (scene, camera) => void renderer.compile(scene, camera);
    isPlain = withPlain;
    paint();
    isPlain = false;
    renderer.render = render;
    renderer.getContext().flush();
  }

  /** Whether there is anything to draw with by now. Goes over to the full jelly when nobody plays. */
  function prepare(isCalm: boolean): boolean {
    if (sentAt < 0) sentAt = performance.now(), send(false);
    if (isReady && !(isPlain && isCalm)) return true;
    const programs = renderer.info.programs as unknown as { readonly name: string; isReady(): boolean }[];
    if (programs.every((one) => one.isReady())) isPlain = false, isReady = true;
    else if (!isPlainSent && performance.now() - sentAt > SOON) isPlainSent = true, send(true);
    else if (isPlainSent && !isReady && programs.every((one) => one.name === FULL || one.isReady())) isPlain = isReady = true;
    return isReady;
  }

  // A phone takes the picture away from a page that was in the background. What was drawn only once has to be drawn again.
  canvas.addEventListener("webglcontextrestored", () => (isBaked = isReady = isPlainSent = isPlain = false, sentAt = -1));

  function draw(dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, juice: Juice | null, events: readonly GameEvent[]): void {
    if (known?.halfWidth !== truth.dish.halfWidth || known.halfDepth !== truth.dish.halfDepth) frame(truth.dish);
    if (fixed === null && truth.phase === "running" && speed.took(dt, shake < 0.1, size[2])) resize(...size);
    hear(events);
    clock += dt;
    shared.uClock.value = clock % 1000;
    light.step(dt);
    shake *= Math.exp(-dt * 6);
    flood.multiplyScalar(Math.exp(-dt * 3.6));
    if (isWaving) {
      gush.x += 34 * dt;
      if (gush.x > truth.length + 6) isWaving = false, gush.y = 0;
    } else gush.y = 0;
    shared.uHeat.value += (truth.heat - shared.uHeat.value) * (1 - Math.exp(-dt * 5));
    const isOver = truth.phase === "bitten" || truth.phase === "over";
    shared.uLoose.value = isOver ? Math.min(1, shared.uLoose.value + dt / 0.8) : 0;
    if (sinceGush < 0 && sinceGush + dt >= 0) shake = 1, startWave(0.8);
    sinceGush += dt;
    shared.uWet.value = Math.max(shared.uLoose.value, 1 - THREE.MathUtils.smoothstep(sinceGush, SETTLES.from, SETTLES.to));
    shared.uLength.value = truth.length;
    eye.look(0.09 * shake * Math.sin(clock * 47), 0.07 * shake * Math.sin(clock * 39));

    const isWhole = body.skin.indices > 0 && truth.phase !== "over";
    jelly[0]!.visible = isWhole;
    eyes.visible = isWhole;
    if (isWhole) snake.update(body.skin);
    showPieces(truth.fruit, body.pieces);
    jelly[2]!.visible = drops.update(juice?.skin);
    showSpine(body);
    showSkin(dt, truth.colours);
    showInner(juice?.inner);
    showLumps(lumps, truth.length, dt);
    face.step(dt, body, truth);

    if (prepare(truth.phase !== "running")) paint();
  }

  function paint(): void {
    if (!isBaked) bake();
    clear(renderer, near), drawJelly(near, nears);
    clear(renderer, depth), drawJelly(depth, depths);
    clear(renderer, photons), photonPass.draw(renderer, shared.uGrid.value.x * shared.uGrid.value.y);
    keyPass.draw(renderer, key);
    spillPass.draw(renderer, glow[0]!);
    spread(glow, halfPass, 1.0);

    clear(renderer, back), drawJelly(back, backs);
    clear(renderer, mirror), drawJelly(mirror, mirrors);
    halfWithAlpha.uniforms.uSource!.value = mirror.texture, halfWithAlpha.draw(renderer, mirrorSoft);

    clear(renderer, picture);
    renderer.render(still, nobody);
    drawJelly(picture, isPlain ? plain : full);
    renderer.render(alive, nobody);

    bloomPass.uniforms.uFirst!.value = true;
    bloomPass.uniforms.uSource!.value = picture.texture;
    bloomPass.draw(renderer, bloom[0]!);
    bloomPass.uniforms.uFirst!.value = false;
    spread(bloom, bloomPass, 0.8);
    develop.draw(renderer, null);
  }

  /** Makes light go wide: down to the smallest, and all the way back up, adding each to the next. */
  function spread(chain: readonly THREE.WebGLRenderTarget[], down: ScreenPass, gain: number): void {
    for (let i = 1; i < chain.length; i++) down.uniforms.uSource!.value = chain[i - 1]!.texture, down.draw(renderer, chain[i]!);
    widePass.uniforms.uGain!.value = gain;
    for (let i = chain.length - 1; i > 0; i--) widePass.uniforms.uSource!.value = chain[i]!.texture, widePass.draw(renderer, chain[i - 1]!);
  }

  const hue = new THREE.Vector3();
  function hueOf(colour: number): THREE.Vector3 {
    const [r, g, b] = COLOURS[colour]!.absorb;
    return hue.set(Math.exp(-0.8 * r), Math.exp(-0.8 * g), Math.exp(-0.8 * b));
  }

  return {
    resize, draw,
    get isReady() { return isReady; },
    get compiled() {
      const programs = (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[];
      return programs.length ? programs.filter((one) => one.isReady()).length / programs.length : 0;
    },
    toTable: (x, y) => eye.toTable((2 * x) / size[0] - 1, 1 - (2 * y) / size[1]),
    setDetail(step) {
      fixed = step;
      resize(...size);
    },
    finish() {
      renderer.setRenderTarget(null);
      const gl = renderer.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
  };
}

/** Smooth noise that goes on without a seam, a different one in each channel. */
function noiseTexture(): THREE.Data3DTexture {
  const N = 32, data = new Uint8Array(4 * N ** 3);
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
  const texture = new THREE.Data3DTexture(data, N, N, N);
  Object.assign(texture, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, needsUpdate: true });
  return texture;
}
