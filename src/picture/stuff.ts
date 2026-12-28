import * as THREE from "three";
import type { Juice, SnakeBody } from "../contract";

const dynamic = (array: Float32Array | Uint8Array, size: number, normalized = false): THREE.BufferAttribute => new THREE.BufferAttribute(array, size, normalized).setUsage(THREE.DynamicDrawUsage);

/** Hands over the first `count` numbers of an array, which may be another one than before. Returns whether it is. */
function send(geometry: THREE.BufferGeometry, name: string, array: Float32Array | Uint8Array, size: number, count: number): boolean {
  let attribute = geometry.getAttribute(name) as THREE.BufferAttribute | undefined;
  const isNew = attribute?.array !== array;
  if (isNew) geometry.setAttribute(name, (attribute = dynamic(array, size, array instanceof Uint8Array)));
  attribute!.clearUpdateRanges();
  if (!isNew) attribute!.addUpdateRange(0, count);
  attribute!.needsUpdate = true;
  return isNew;
}

function sendIndex(geometry: THREE.BufferGeometry, index: Uint32Array, count: number): void {
  if (geometry.index?.array !== index) geometry.setIndex(new THREE.BufferAttribute(index, 1).setUsage(THREE.DynamicDrawUsage));
  else {
    geometry.index.clearUpdateRanges();
    geometry.index.addUpdateRange(0, count);
    geometry.index.needsUpdate = true;
  }
}

/** The skin of the snake, straight from the body. */
export class SnakeSkin {
  readonly geometry = new THREE.BufferGeometry();
  private version = -1;

  update({ position, normal, rest, index, vertices, indices, version }: SnakeBody["skin"]): void {
    const { geometry } = this;
    send(geometry, "position", position, 3, 3 * vertices);
    send(geometry, "normal", normal, 3, 3 * vertices);
    if (version !== this.version || geometry.index?.array !== index) {
      send(geometry, "rest", rest, 3, 3 * vertices);
      sendIndex(geometry, index, indices);
      this.version = version;
    }
    geometry.setDrawRange(0, indices);
  }
}

/** The liquid that has got out. */
export class JuiceSkin {
  readonly geometry = new THREE.BufferGeometry();

  update(skin: Juice["skin"] | undefined): boolean {
    if (!skin || skin.indices === 0) return false;
    const { geometry } = this;
    send(geometry, "position", skin.position, 3, 3 * skin.vertices);
    send(geometry, "normal", skin.normal, 3, 3 * skin.vertices);
    send(geometry, "colour", skin.colour, 4, 4 * skin.vertices);
    sendIndex(geometry, skin.index, skin.indices);
    geometry.setDrawRange(0, skin.indices);
    return true;
  }
}

/** All small jellies as one, so that each picture draws them in one go however many there are. */
export class PieceSkins {
  readonly geometry = new THREE.BufferGeometry();
  private position = new Float32Array(3 * 4096);
  private normal = new Float32Array(3 * 4096);
  private colour = new Uint8Array(4 * 4096);
  private index = new Uint32Array(6 * 4096);
  /** What the index was made of, so that it is only sent when that changes. */
  private made = "";

  /** `paint` writes the dye of a vertex: which piece, where it is and where the middle of the piece is. */
  update(pieces: SnakeBody["pieces"], paint: (into: Uint8Array, at: number, piece: SnakeBody["pieces"][number], y: number) => void): boolean {
    let vertices = 0, indices = 0, key = "";
    for (const { id, position, index } of pieces) vertices += position.length / 3, indices += index.length, key += `${id}:${index.length} `;
    if (indices === 0) return false;
    if (3 * vertices > this.position.length) {
      const room = 2 * vertices;
      this.position = new Float32Array(3 * room), this.normal = new Float32Array(3 * room), this.colour = new Uint8Array(4 * room);
    }
    if (indices > this.index.length) this.index = new Uint32Array(2 * indices);
    let at = 0, next = 0;
    const isNew = key !== this.made;
    for (const piece of pieces) {
      const { position, normal, index } = piece, count = position.length / 3;
      this.position.set(position, 3 * at);
      this.normal.set(normal, 3 * at);
      for (let i = 0; i < count; i++) paint(this.colour, 4 * (at + i), piece, i);
      if (isNew) for (let i = 0; i < index.length; i++) this.index[next + i] = index[i]! + at;
      at += count, next += index.length;
    }
    const { geometry } = this;
    send(geometry, "position", this.position, 3, 3 * vertices);
    send(geometry, "normal", this.normal, 3, 3 * vertices);
    send(geometry, "colour", this.colour, 4, 4 * vertices);
    if (isNew) sendIndex(geometry, this.index, indices);
    this.made = key;
    geometry.setDrawRange(0, indices);
    return true;
  }
}

/** Two balls in one, each knowing which it is. */
export function eyesGeometry(): THREE.BufferGeometry {
  const ball = new THREE.SphereGeometry(1, 28, 18), one = ball.getAttribute("position").array as Float32Array, count = one.length / 3, index = ball.index!.array;
  const geometry = new THREE.BufferGeometry(), both = new Float32Array(6 * count);
  both.set(one), both.set(one, 3 * count);
  geometry.setAttribute("position", new THREE.BufferAttribute(both, 3));
  geometry.setAttribute("which", new THREE.BufferAttribute(Float32Array.from({ length: 2 * count }, (_, i) => (i < count ? 0 : 1)), 1));
  geometry.setIndex([...index, ...Array.from(index, (i) => i + count)]);
  return geometry;
}

/** A short bent stalk with a leaf, one high. `green` is 0 on the stalk and from 1 to 2 across the leaf. */
export function stalkGeometry(): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], green: number[] = [], index: number[] = [];
  const ROUND = 8, UP = 7;
  for (let i = 0; i <= UP; i++) for (let k = 0; k < ROUND; k++) {
    const t = i / UP, angle = (2 * Math.PI * k) / ROUND, thick = 0.075 - 0.03 * t + 0.03 * t ** 6, x = 0.32 * t * t;
    position.push(x + thick * Math.cos(angle), t - 0.12, thick * Math.sin(angle)), normal.push(Math.cos(angle), 0, Math.sin(angle)), green.push(0);
    if (i < UP) {
      const a = i * ROUND + k, b = i * ROUND + ((k + 1) % ROUND);
      index.push(a, a + ROUND, b, b, a + ROUND, b + ROUND);
    }
  }
  const ALONG = 12, ACROSS = 6, first = position.length / 3;
  for (let i = 0; i <= ALONG; i++) for (let k = 0; k <= ACROSS; k++) {
    const t = i / ALONG, v = (2 * k) / ACROSS - 1, wide = 0.34 * Math.sin(Math.PI * t ** 0.75) * (1 - 0.25 * t);
    position.push(0.05 - 1.15 * t, 0.36 + 0.42 * t - 0.62 * t * t + 0.16 * Math.abs(v) * wide * 2, v * wide + 0.10 * t), normal.push(0.15 + 0.5 * t, 1, -0.35 * v), green.push(1.5 + v / 2);
    if (i < ALONG && k < ACROSS) {
      const a = first + i * (ACROSS + 1) + k, b = a + ACROSS + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [["position", position, 3], ["normal", normal, 3], ["green", green, 1]] as const) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  geometry.setIndex(index);
  return geometry;
}
