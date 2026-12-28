import * as THREE from "three";
import { COLOURS } from "../../picture/colours";
import { createJuice } from "..";
import { Actor } from "./snake";

/** What a thickness of juice lets through, as the picture shows it. */
const palette = COLOURS.map(({ css }) => new THREE.Color(css).toArray() as [number, number, number]);
const juice = createJuice(palette), length = Number(new URLSearchParams(location.search).get("length") ?? 30);
let actor = new Actor(length);

const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector("canvas")!, antialias: true, preserveDrawingBuffer: true });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 100);
renderer.setClearColor(0x0b0908);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const lamp = new THREE.DirectionalLight(0xffe6c8, 2.6);
lamp.position.set(-4, 9, -3);
scene.add(lamp, new THREE.HemisphereLight(0x8890a8, 0x20140c, 1.2));
const table = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.7 }));
table.rotation.x = -Math.PI / 2;
scene.add(table);

const { inner } = juice;
const dye = new THREE.DataTexture(inner.dye, inner.alongs, inner.lanes, THREE.RGBAFormat);
dye.minFilter = dye.magFilter = THREE.LinearFilter;
const wave = new THREE.DataTexture(inner.wave, inner.rows, 1, THREE.RGBAFormat, THREE.FloatType);
wave.minFilter = wave.magFilter = THREE.LinearFilter;

const lit = /* glsl */ `
  vec3 shine(vec3 colour, vec3 n, vec3 v, float glow) {
    vec3 l = normalize(vec3(-0.4, 0.9, -0.3)), h = normalize(l + v);
    float fresnel = 0.04 + 0.6 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
    return colour * (0.25 + 0.75 * max(dot(n, l), 0.0) + glow) + vec3(1.0, 0.93, 0.85) * 1.6 * pow(max(dot(n, h), 0.0), 140.0) + fresnel * vec3(0.16, 0.18, 0.24);
  }`;
const snake = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
  uniforms: { dye: { value: dye }, wave: { value: wave }, reach: { value: inner.reach } },
  vertexShader: `attribute vec3 rest; varying vec3 vRest, vNormal2, vView;
    void main() { vRest = rest; vNormal2 = normal; vec4 p = modelMatrix * vec4(position, 1.0); vView = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `uniform sampler2D dye, wave; uniform float reach; varying vec3 vRest, vNormal2, vView; ${lit}
    void main() {
      float s = vRest.x / reach; vec4 w = texture2D(wave, vec2(s, 0.5));
      vec4 c = texture2D(dye, vec2(s, 0.5 + 0.85 * vRest.y - 0.12 * w.y));
      float under = 0.2 + w.x + 0.9 * w.y * vRest.y - vRest.z;
      float wet = smoothstep(-0.025, 0.025, under);
      vec3 colour = pow(c.rgb, vec3(1.25)) * mix(0.42, 1.0, wet) + 0.5 * exp(-under * under * 900.0) * c.rgb;
      gl_FragColor = vec4(shine(colour, normalize(vNormal2), normalize(vView), 0.7 * c.a), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
const liquid = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: `attribute vec4 tint; varying vec3 vNormal2, vView, vTint;
    void main() { vTint = tint.rgb; vNormal2 = normal; vec4 p = modelMatrix * vec4(position, 1.0); vView = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `varying vec3 vNormal2, vView, vTint; ${lit}
    void main() { gl_FragColor = vec4(shine(pow(vTint, vec3(1.25)), normalize(vNormal2), normalize(vView), 0.1), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
snake.frustumCulled = liquid.frustumCulled = false;
const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthTest: false }), 160);
bubbles.frustumCulled = false;
scene.add(snake, liquid, bubbles);
const pieces: THREE.Mesh[] = [];

function show(mesh: THREE.Mesh, lists: Record<string, readonly [THREE.TypedArray, number, boolean?]>, index: Uint32Array, count: number): void {
  const { geometry } = mesh;
  for (const [name, [array, size, whole]] of Object.entries(lists)) {
    const known = geometry.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (known?.array === array) known.needsUpdate = true;
    else geometry.setAttribute(name, new THREE.BufferAttribute(array, size, whole));
  }
  if (geometry.index?.array === index) geometry.index.needsUpdate = true;
  else geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.setDrawRange(0, count);
}

function draw(): void {
  const width = innerWidth, height = innerHeight;
  renderer.setPixelRatio(devicePixelRatio);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  const close = new URLSearchParams(location.search).get("close"), { x, z } = actor.truth.head;
  if (close && actor.truth.phase === "running") camera.position.set(x, 11, z + 6), camera.lookAt(x, 0, z);
  else if (!close) camera.position.set(0, 27, 15), camera.lookAt(0, 0, 0.4);
  camera.updateProjectionMatrix();
  dye.needsUpdate = wave.needsUpdate = true;
  const { skin, spine, spineCount } = actor.body, out = juice.skin;
  snake.visible = actor.truth.phase === "running";
  show(snake, { position: [skin.position, 3], normal: [skin.normal, 3], rest: [skin.rest, 3] }, skin.index, skin.indices);
  liquid.visible = out.indices > 0;
  if (out.indices > 0) show(liquid, { position: [out.position, 3], normal: [out.normal, 3], tint: [out.colour, 4, true] }, out.index, out.indices);
  const place = new THREE.Matrix4();
  bubbles.count = snake.visible ? inner.bubbleCount : 0;
  for (let i = 0; i < bubbles.count; i++) {
    const [at, up, across, radius] = inner.bubbles.subarray(4 * i, 4 * i + 4) as unknown as [number, number, number, number];
    const k = Math.min(spineCount - 2, Math.max(0, Math.floor(at * 4))), f = at * 4 - k, p = 4 * k;
    const mix = (a: number) => spine[p + a]! * (1 - f) + spine[p + 4 + a]! * f, tx = spine[p]! - spine[p + 4]!, tz = spine[p + 2]! - spine[p + 6]!, long = Math.hypot(tx, tz) || 1;
    bubbles.setMatrixAt(i, place.makeScale(radius, radius, radius).setPosition(mix(0) + (tz / long) * across, mix(1) + up, mix(2) - (tx / long) * across));
  }
  bubbles.instanceMatrix.needsUpdate = true;
  for (const mesh of pieces) mesh.visible = false;
  actor.body.pieces.forEach((one, i) => {
    const mesh = (pieces[i] ??= scene.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.15 }))).children.at(-1) as THREE.Mesh);
    mesh.visible = true;
    mesh.frustumCulled = false;
    (mesh.material as THREE.MeshStandardMaterial).color.fromArray(palette[one.colour]!);
    show(mesh, { position: [one.position, 3], normal: [one.normal, 3] }, one.index, one.index.length);
  });
  renderer.render(scene, camera);
}

function step(dt = 1 / 60): number {
  actor.step(dt);
  const start = performance.now();
  juice.step(dt, actor.truth, actor.lumps, actor.body, actor.events);
  const took = performance.now() - start;
  actor.events.length = 0;
  return took;
}
const again = () => { actor = new Actor(length); actor.events.push({ kind: "start" }); };
Object.assign(window, { look: { get actor() { return actor; }, juice, step, draw, again } });
if (!new URLSearchParams(location.search).has("still")) {
  let clock = 0, last = 0;
  addEventListener("keydown", ({ key }) => key === "e" ? actor.fall() : key === "b" ? actor.eat(true) : key === "r" ? actor.eat(false, true) : key === "n" ? again() : actor.eat());
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if ((clock += dt) > 2.6) (clock = 0), actor.truth.phase === "running" && actor.eat();
    step(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
