// The bare body on a bare table. Run `npx vite --port 5211` and open /tests/body.html?hand=mouse&length=20.
// With &real=1 it is drawn as in the game, with juice.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createBody } from "../src/body/index.ts";
import type { Wish } from "../src/contract.ts";
import { createJuice } from "../src/juice/index.ts";
import { COLOURS as REAL, createPicture } from "../src/picture/index.ts";
import { createRules } from "../src/rules/index.ts";

const query = new URLSearchParams(location.search);
const get = (name: string, or: number) => Number(query.get(name) ?? or);
const COLOURS = [0xe8203a, 0xff7a10, 0xffd21a, 0x58d020, 0x2a6cff, 0xa030e8, 0x20d8c0, 0xffffff];

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;
scene.environmentIntensity = 0.45;
const lamp = new THREE.DirectionalLight(0xffe0b0, 2.6);
lamp.position.set(-8, 16, 6);
lamp.castShadow = true;
Object.assign(lamp.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
lamp.shadow.mapSize.set(2048, 2048);
scene.add(lamp);
const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x3a3230, roughness: 0.7 }));
table.rotation.x = -Math.PI / 2;
table.receiveShadow = true;
scene.add(table);

const rules = createRules({ seed: get("seed", 1), length: get("length", 20) }), body = createBody();
const { dish } = rules.truth;
const c = dish.corner, w = dish.halfWidth, d = dish.halfDepth, edge = new THREE.Path();
edge.moveTo(-w + c, -d).lineTo(w - c, -d).absarc(w - c, -d + c, c, -Math.PI / 2, 0).lineTo(w, d - c).absarc(w - c, d - c, c, 0, Math.PI / 2)
  .lineTo(-w + c, d).absarc(-w + c, d - c, c, Math.PI / 2, Math.PI).lineTo(-w, -d + c).absarc(-w + c, -d + c, c, Math.PI, Math.PI * 1.5);
const rim = new THREE.Line(new THREE.BufferGeometry().setFromPoints(edge.getPoints(12).map((p) => new THREE.Vector3(p.x, 0.05, p.y))), new THREE.LineBasicMaterial({ color: 0xc09060 }));
scene.add(rim);

const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 200);
const follows = get("follow", 0);
camera.position.set(0, 27, 15);
camera.lookAt(0, 0, 0.6);

const material = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, wireframe: get("wire", 0) > 0 });
const own = new THREE.BufferGeometry(), points = body.skin.position.length / 3;
const colour = new Float32Array(3 * points);
own.setAttribute("position", new THREE.BufferAttribute(body.skin.position, 3));
own.setAttribute("normal", new THREE.BufferAttribute(body.skin.normal, 3));
own.setAttribute("color", new THREE.BufferAttribute(colour, 3));
own.setIndex(new THREE.BufferAttribute(body.skin.index, 1));
const mesh = new THREE.Mesh(own, material);
mesh.castShadow = true;
mesh.frustumCulled = false;
scene.add(mesh);
const eye = new THREE.SphereGeometry(0.13, 20, 14), white = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1 }), black = new THREE.MeshPhysicalMaterial({ color: 0x100808, roughness: 0.05 });
const eyes = [0, 1].map(() => {
  const all = new THREE.Group(), pupil = new THREE.Mesh(eye, black);
  pupil.scale.setScalar(0.72);
  pupil.position.set(0, 0.045, 0.05);
  all.add(new THREE.Mesh(eye, white), pupil);
  scene.add(all);
  return all;
});
const shown = new Map<number, THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>>();

let version = -1;
const tint = new THREE.Color(), other = new THREE.Color();
function draw(): void {
  const { skin, face } = body, { colours } = rules.truth;
  if (version !== skin.version) (version = skin.version), (own.index!.needsUpdate = true);
  for (let i = 0; i < skin.vertices; i++) {
    const s = Math.max(0, skin.rest[3 * i]! - 0.5), a = Math.floor(s), t = s - a, last = colours.length - 1;
    tint.setHex(COLOURS[colours[Math.min(last, a)]!]!).lerp(other.setHex(COLOURS[colours[Math.min(last, a + 1)]!]!), t).toArray(colour, 3 * i);
  }
  own.setDrawRange(0, skin.indices);
  for (const name of ["position", "normal", "color"]) own.getAttribute(name).needsUpdate = true;
  eyes.forEach((e, i) => {
    e.position.fromArray(i ? face.right : face.left);
    e.visible = skin.indices > 0;
    const up = new THREE.Vector3().fromArray(face.up), ahead = new THREE.Vector3().fromArray(face.ahead);
    e.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, ahead), up, ahead));
  });
  const gone = new Set(shown.keys());
  for (const piece of body.pieces) {
    gone.delete(piece.id);
    let m = shown.get(piece.id);
    if (!m) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(piece.position, 3)).setAttribute("normal", new THREE.BufferAttribute(piece.normal, 3)).setIndex(new THREE.BufferAttribute(piece.index, 1));
      m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: COLOURS[piece.colour], roughness: 0.12, clearcoat: 1 }));
      m.castShadow = true;
      m.frustumCulled = false;
      shown.set(piece.id, m);
      scene.add(m);
    }
    m.geometry.getAttribute("position").needsUpdate = m.geometry.getAttribute("normal").needsUpdate = true;
  }
  for (const id of gone) shown.get(id)!.removeFromParent(), shown.delete(id);
  if (follows) {
    const { x, z } = rules.truth.head;
    camera.position.set(x * 0.8, 30 / follows, z * 0.8 + 18 / follows);
    camera.lookAt(x * 0.8, 0, z * 0.8);
  }
  renderer.render(scene, camera);
}

const real = query.has("real") ? createPicture(document.body.appendChild(document.createElement("canvas"))) : null;
const juice = real && createJuice(REAL.map(({ dye: [red, green, blue] }) => [red / 255, green / 255, blue / 255]));
if (real) {
  renderer.domElement.remove();
  real.resize(innerWidth, innerHeight, 1);
}

let mouse: Wish = null;
const ray = new THREE.Raycaster(), hit = new THREE.Vector3(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
addEventListener("pointermove", (e) => {
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
  if (!ray.ray.intersectPlane(ground, hit)) return;
  const { x, z } = rules.truth.head, dx = hit.x - x, dz = hit.z - z, far = Math.hypot(dx, dz);
  mouse = far > 0.3 ? { x: dx / far, z: dz / far } : null;
});
const at = (angle: number): Wish => ({ x: Math.cos(angle), z: Math.sin(angle) });
const lane = { way: 1 };
const quarters = [0, 0.5, 1, 0.5, 0, -0.5, -1, -0.5];
/** Hands that always do the same. */
const HANDS: Record<string, (t: number) => Wish> = {
  mouse: () => mouse,
  straight: () => null,
  snake: (t) => at(1.25 * Math.sin(t * 2.2)),
  square: (t) => at(Math.PI * quarters[Math.floor(t / 0.62) % 8]!),
  flick: (t) => at(t % 2.4 < 1.2 ? 0.9 : -0.9 + (t > 6 ? Math.PI : 0)),
  /** To and fro, lane beside lane. */
  lanes: () => {
    const { head } = rules.truth;
    if (head.x > 6 && lane.way > 0) lane.way = -1;
    if (head.x < -6 && lane.way < 0) lane.way = 1;
    const off = Math.atan2(Math.sin(head.heading), Math.cos(head.heading));
    return lane.way > 0 ? at(off < -0.1 ? off - 0.7 : 0) : at(Math.abs(off) < 3 ? off - 0.7 : Math.PI);
  },
  round: (t) => at(t * 3.1),
  spiral: (t) => at((40 * Math.log(1 + t / 5)) / 1.6),
  fruit: () => {
    const { head, fruit } = rules.truth;
    return fruit ? { x: (fruit.x - head.x) / 9, z: (fruit.z - head.z) / 9 } : null;
  },
};
const hand = HANDS[query.get("hand") ?? "mouse"]!;
let time = 0, last = performance.now();
const costs: number[] = [];
/** Goes on by so many pictures and draws the last one. */
function advance(pictures: number, dt = 1 / 60): void {
  for (let i = 0; i < pictures; i++) {
    time += dt;
    const events = rules.step(dt, hand(time)), before = performance.now();
    body.step(dt, rules.truth, rules.lumps, events);
    costs.push(performance.now() - before);
    juice?.step(dt, rules.truth, rules.lumps, body, events);
    if (real) real.draw(dt, rules.truth, rules.lumps, body, juice, events);
    if (rules.truth.phase === "over" && !body.pieces.some((p) => p.id < 0)) rules.restart(1 + Math.floor(time * 7), true);
  }
  if (!real) draw();
}
Object.assign(window, { advance, rules, body, costs });
rules.restart(get("seed", 1), true);
if (query.has("film")) advance(1);
else renderer.setAnimationLoop(() => {
  const now = performance.now();
  advance(1, Math.min(0.05, (now - last) / 1000));
  last = now;
});
