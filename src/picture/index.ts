import * as THREE from "three";
import type { Dish, Fruit, GameEvent, Juice, Lump, Picture, SnakeBody, Truth } from "../contract";
import { Eye } from "./camera";
import { COLOURS, HEAD } from "./colours";
import { dishGeometry, RIM_WIDTH } from "./dish";
import { Face } from "./face";
import { Light } from "./moods";
import { pace } from "./pace";
import { ADD, clear, drawsFloats, floatTarget, PointPass, ScreenPass, shader, type Uniforms } from "./passes";
import { eyesGeometry, JuiceSkin, PieceSkins, SnakeSkin, stalkGeometry } from "./stuff";
import toneChunk from "./shaders/tone.glsl?raw";
import lightChunk from "./shaders/light.glsl?raw";
import cubeFace from "./shaders/cubeface.glsl?raw";
import roomFragment from "./shaders/room.frag.glsl?raw";
import tableVertex from "./shaders/table.vert.glsl?raw";
import tableFragment from "./shaders/table.frag.glsl?raw";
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
  /** Texels across the maps of light for each width of the table. */
  readonly map: number;
  /** Points of gathered light for each width. */
  readonly photons: number;
  readonly samples: number;
  /** Whether there is time for bubbles and foam. */
  readonly fine: boolean;
}
/** From best looking to fastest. With each step `pace` takes away a quarter of the pixels in each direction too. */
const DETAILS: readonly Detail[] = [
  { map: 46, photons: 14, samples: 4, fine: true },
  { map: 38, photons: 12, samples: 4, fine: true },
  { map: 30, photons: 9, samples: 4, fine: false },
  { map: 24, photons: 7, samples: 0, fine: false },
  { map: 18, photons: 5, samples: 0, fine: false },
];
/** More pixels than this for each point of the page, or in all, nobody sees. */
const MOST_RATIO = 2, MOST_PIXELS = 4.2e6;
const TO_LAMP = new THREE.Vector3(-0.42, 0.80, -0.62).normalize();
const LUMPS = 8;
/** Places in the list of the spine, of the skin's colours, and of air (each half a width long, with a few bubbles). */
const SPINE = 1024, SKIN = 256, AIR = 256, AIR_ROOM = 3;
/** What the maps of light show beyond the dish. */
const AROUND = RIM_WIDTH + 0.8;

export interface FullPicture extends Picture {
  /** Goes to a step of detail, 0 the best, or lets the speed decide. */
  setDetail(step: number | null): void;
  /** Waits until all that was drawn so far is done. For measuring. */
  finish(): void;
}

/** Jelly on a dark table under one lamp. */
export function createPicture(canvas: HTMLCanvasElement): FullPicture {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
  if (!drawsFloats(renderer)) throw new Error("This device cannot draw the jelly");
  renderer.autoClear = false;
  const nobody = new THREE.Camera(), eye = new Eye(), face = new Face(), light = new Light(), speed = pace();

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

  const mapHalf = new THREE.Vector2(1, 1), screen = new THREE.Vector2(1, 1), flood = new THREE.Vector3(), gush = new THREE.Vector2(-9, 0);
  const lumpAt = Array.from({ length: LUMPS }, () => new THREE.Vector4()), lumpDye = Array.from({ length: LUMPS }, () => new THREE.Vector3());
  const shared = {
    uEye: { value: eye.place }, uViewProjection: { value: eye.viewProjection }, uClock: { value: 0 }, uHeat: { value: 0 }, uFine: { value: true },
    uRoom: { value: room.texture }, uToLamp: { value: TO_LAMP }, uLampColor: { value: light.lamp }, uRoomColor: { value: light.room }, uPoolColor: { value: light.pool },
    uKeyMap: { value: key.texture }, uGlowMap: { value: glow[1]!.texture }, uMapHalf: { value: mapHalf }, uMapSize: { value: new THREE.Vector2() }, uGrid: { value: new THREE.Vector2() },
    uNear: { value: near.texture }, uDepth: { value: depth.texture }, uPhotons: { value: photons.texture }, uNoise: { value: noise },
    uBack: { value: back.texture }, uScreen: { value: screen }, uMirror: { value: mirrorSoft.texture }, uMirrorSize: { value: screen },
    uSpine: { value: spine }, uSpineCount: { value: 1 }, uSkin: { value: skinColours }, uSkinWidths: { value: SKIN }, uDye: { value: dye }, uReach: { value: SKIN },
    uWave: { value: wave }, uRows: { value: 2 }, uAir: { value: air }, uLumps: { value: lumpAt }, uLumpDye: { value: lumpDye }, uLumpCount: { value: 0 }, uGush: { value: gush }, uLength: { value: 1 },
    uEyes: { value: face.eyes }, uLook: { value: face.look }, uUp: { value: face.up }, uAhead: { value: face.ahead }, uLid: { value: face.lid }, uLidDye: { value: new THREE.Vector3(...COLOURS[HEAD]!.dye).divideScalar(255) },
    uTurn: { value: new THREE.Matrix3() }, uTop: { value: new THREE.Vector4() }, uFlood: { value: flood },
  } satisfies Uniforms;

  const lit = `${toneChunk}\n${lightChunk}`;
  const snake = new SnakeSkin(), pieces = new PieceSkins(), drops = new JuiceSkin();
  /** All jelly, drawn with one stuff after the other. */
  const jelly = [snake, pieces, drops].map(({ geometry }) => new THREE.Mesh(geometry)), jellyScene = new THREE.Scene();
  for (const mesh of jelly) mesh.frustumCulled = false, jellyScene.add(mesh);
  const KINDS: readonly Record<string, number>[] = [{ SNAKE: 1, LUMPS }, { PIECE: 1 }, {}];
  const stuff = (vertex: string, fragment: string, options: Partial<Parameters<typeof shader>[0]> = {}): THREE.Material[] => KINDS.map((defines) => shader({ vertex, fragment, uniforms: shared, defines, ...options }));
  const looks = stuff(jellyVertex, `${lit}\n${jellyFragment}`), backs = stuff(jellyVertex, backFragment, { side: THREE.BackSide });
  // Going along the light down to the table turns front faces into back ones.
  const nears = stuff(lampVertex, nearFragment, { side: THREE.BackSide }), depths = stuff(lampVertex, depthFragment, { side: THREE.DoubleSide, ...ADD });
  const mirrors = stuff(mirrorVertex, mirrorFragment, { side: THREE.BackSide });

  const still = new THREE.Scene(), alive = new THREE.Scene();
  const dish = new THREE.Mesh(new THREE.BufferGeometry(), shader({ vertex: tableVertex, fragment: `${lit}\n${tableFragment}`, uniforms: shared }));
  const eyes = new THREE.Mesh(eyesGeometry(), shader({ vertex: eyeVertex, fragment: `${lit}\n${eyeFragment}`, uniforms: shared }));
  const stalk = new THREE.Mesh(stalkGeometry(), shader({ vertex: leafVertex, fragment: `${lit}\n${leafFragment}`, uniforms: shared, side: THREE.DoubleSide }));
  for (const mesh of [dish, eyes, stalk]) mesh.frustumCulled = false;
  still.add(dish);
  alive.add(eyes, stalk);

  const photonPass = new PointPass(shader({ vertex: photonVertex, fragment: photonFragment, uniforms: shared, ...ADD }));
  const keyPass = new ScreenPass(keyFragment, shared), spillPass = new ScreenPass(spillFragment, shared);
  const halfPass = new ScreenPass(halfFragment, { uSource: { value: null } }), widePass = new ScreenPass(bloomUpFragment, { uSource: { value: null }, uGain: { value: 0.75 } }, ADD);
  const bloomPass = new ScreenPass(bloomFragment, { uSource: { value: null }, uFirst: { value: false } });
  const develop = new ScreenPass(`${toneChunk}\n${developFragment}`, { uSource: { value: picture.texture }, uBloom: { value: bloom[0]!.texture }, uFlood: shared.uFlood, uAspect: { value: new THREE.Vector2(1, 1) } });

  let size: [number, number, number] = [1, 1, 1], known: Dish | null = null, detail = DETAILS[0]!, fixed: number | null = null, isBaked = false;
  /** Seconds since a bite for each lump that is on its way, by how far it is. */
  let shake = 0, clock = 0, isWaving = false, isDressed = false;
  const bites: { at: number; shine: number; rare: boolean }[] = [];

  function resize(width: number, height: number, ratio: number): void {
    size = [width, height, ratio];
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

  /** Puts the dish into the picture, and the maps of light over it. */
  function frame(to: Dish): void {
    known = to;
    eye.fit(to, size[0] / size[1]);
    mapHalf.set(to.halfWidth + AROUND, to.halfDepth + AROUND);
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
    const pass = new ScreenPass(`${cubeFace}\n${roomFragment}`, { uFace: { value: 0 }, uToLamp: shared.uToLamp });
    for (let side = 0; side < 6; side++) pass.uniforms.uFace!.value = side, pass.draw(renderer, room, side);
    isBaked = true;
  }

  const middle = new THREE.Vector3(), top = new THREE.Vector3(), aside = new THREE.Vector3(), ahead = new THREE.Vector3();
  /** Finds where the stalk of the fruit grows, from the skin of its jelly. */
  function showStalk(fruit: Fruit | null, all: SnakeBody["pieces"]): void {
    const skin = fruit && all.find(({ id }) => id === fruit.id);
    stalk.visible = !!skin;
    if (!skin) return;
    const { position } = skin, count = position.length / 3;
    middle.set(0, 0, 0), top.set(0, -9, 0);
    for (let i = 0; i < position.length; i += 3) {
      middle.x += position[i]! / count, middle.y += position[i + 1]! / count, middle.z += position[i + 2]! / count;
      if (position[i + 1]! > top.y) top.fromArray(position, i);
    }
    const reach = top.y - middle.y;
    ahead.copy(top).sub(middle).normalize();
    aside.set(1, 0, 0).addScaledVector(ahead, -ahead.x).normalize();
    const { elements: m } = shared.uTurn.value, z = middle.set(0, 0, 0).crossVectors(aside, ahead);
    m[0] = aside.x, m[1] = aside.y, m[2] = aside.z, m[3] = ahead.x, m[4] = ahead.y, m[5] = ahead.z, m[6] = z.x, m[7] = z.y, m[8] = z.z;
    shared.uTop.value.set(top.x, top.y - 0.02, top.z, 1.05 * reach);
  }

  function paint(into: Uint8Array, at: number, { colour, position, id }: SnakeBody["pieces"][number], i: number): void {
    if (rainbowId === id) {
      const turn = 0.9 * position[3 * i]! + 0.7 * position[3 * i + 1]! + 0.12 * clock * 6;
      for (let k = 0; k < 3; k++) into[at + k] = 70 + 185 * Math.max(0, Math.min(1, 0.5 + 0.75 * Math.cos(2 * Math.PI * (turn - k / 3))));
    } else {
      const { dye: own } = COLOURS[colour] ?? COLOURS[HEAD]!;
      into[at] = own[0], into[at + 1] = own[1], into[at + 2] = own[2];
    }
    into[at + 3] = 255;
  }
  let rainbowId = -1;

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
      dye.minFilter = dye.magFilter = THREE.LinearFilter;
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

  function showLumps(lumps: readonly Lump[], dt: number): void {
    const count = Math.min(LUMPS, lumps.length);
    // The bites are in the same order as the lumps: the oldest is the farthest.
    while (bites.length > lumps.length) bites.shift();
    for (let i = 0; i < count; i++) {
      const { at, radius, colour } = lumps[i]!, bite = bites[i];
      if (bite) bite.shine *= Math.exp(-dt * 2.2);
      lumpAt[i]!.set(at, radius, 0.5 * (bite?.shine ?? 0), bite?.rare ? 1 : 0);
      lumpDye[i]!.fromArray(COLOURS[colour]!.dye).divideScalar(255);
    }
    shared.uLumpCount.value = count;
  }

  function hear(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.kind === "start") bites.length = 0, isWaving = isDressed = false, light.turn(0);
      else if (event.kind === "gulp") {
        const { big, rare, colour } = event.fruit;
        bites.push({ at: 0, shine: big || rare ? 1.6 : 1, rare });
        face.rejoice();
        if (big) shake = 1;
        if (big || rare) flood.copy(hueOf(colour)).multiplyScalar(0.30);
      } else if (event.kind === "best") isWaving = true, gush.x = -1;
      else if (event.kind === "place") light.turn(event.step);
      else if (event.kind === "bitten") shake = 0.7;
      else if (event.kind === "fruit") rainbowId = event.fruit.rare ? event.fruit.id : -1;
    }
  }

  function draw(dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, juice: Juice | null, events: readonly GameEvent[]): void {
    if (known?.halfWidth !== truth.dish.halfWidth || known.halfDepth !== truth.dish.halfDepth) {
      dish.geometry.dispose();
      dish.geometry = dishGeometry(truth.dish);
      frame(truth.dish);
    }
    if (!isBaked) bake();
    if (fixed === null && truth.phase === "running" && speed.took(dt, shake < 0.1, size[2])) resize(...size);
    hear(events);
    clock += dt;
    shared.uClock.value = clock % 1000;
    light.step(dt);
    shake *= Math.exp(-dt * 6);
    flood.multiplyScalar(Math.exp(-dt * 2.6));
    if (isWaving) {
      gush.x += 34 * dt, gush.y = 1.5;
      if (gush.x > truth.length + 6) isWaving = false, gush.y = 0;
    } else gush.y = 0;
    shared.uHeat.value += (truth.heat - shared.uHeat.value) * (1 - Math.exp(-dt * 5));
    shared.uLength.value = truth.length;
    eye.look(0.05 * Math.sin(clock * 0.31) + 0.10 * shake * Math.sin(clock * 47), 0.04 * Math.sin(clock * 0.23) + 0.08 * shake * Math.sin(clock * 39), 0.010 * shake);

    const isWhole = body.skin.indices > 0 && truth.phase !== "over";
    jelly[0]!.visible = isWhole;
    eyes.visible = isWhole;
    if (isWhole) snake.update(body.skin);
    if (truth.fruit) rainbowId = truth.fruit.rare ? truth.fruit.id : -1;
    jelly[1]!.visible = pieces.update(body.pieces, paint);
    jelly[2]!.visible = drops.update(juice?.skin);
    showStalk(truth.fruit, body.pieces);
    showSpine(body);
    showSkin(dt, truth.colours);
    showInner(juice?.inner);
    showLumps(lumps, dt);
    face.step(dt, body, truth);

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
    drawJelly(picture, looks);
    renderer.render(alive, nobody);

    bloomPass.uniforms.uFirst!.value = true;
    bloomPass.uniforms.uSource!.value = picture.texture;
    bloomPass.draw(renderer, bloom[0]!);
    bloomPass.uniforms.uFirst!.value = false;
    spread(bloom, bloomPass, 0.8);
    develop.draw(renderer, null);
  }
  const halfWithAlpha = new ScreenPass("in vec2 vUv; out vec4 outColor; uniform sampler2D uSource; void main() { outColor = texture(uSource, vUv); }", { uSource: { value: null } });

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
