import type { Juice, SnakeBody } from "../contract";
import type { Dressed } from "./fruit";
import { Mesh } from "./gl";

/** The skin of the snake, straight from the body. */
export class SnakeSkin {
  readonly mesh = new Mesh();
  private version = -1;
  private index: Uint32Array | null = null;

  update({ position, normal, rest, index, vertices, indices, version }: SnakeBody["skin"]): void {
    this.mesh.send("position", position, 3, 3 * vertices).send("normal", normal, 3, 3 * vertices);
    if (version === this.version && index === this.index) return;
    this.mesh.send("rest", rest, 3, 3 * vertices).send("index", index, 1, indices);
    this.version = version, this.index = index;
  }
}

/** The liquid that has got out. */
export class JuiceSkin {
  readonly mesh = new Mesh();
  /** Which one was sent last. */
  version = -1;

  update(skin: Juice["skin"] | undefined): boolean {
    if (!skin || skin.indices === 0) return false;
    const { position, normal, colour, index, vertices, indices, version } = skin;
    if (version === this.version) return true;
    this.version = version;
    this.mesh.send("position", position, 3, 3 * vertices).send("normal", normal, 3, 3 * vertices).send("colour", colour, 4, 4 * vertices).send("index", index, 1, indices);
    return true;
  }
}

/** Points that fit in from the start: the richest fruit beside the richest treat, or the picture in which that drops would have to make room. */
const ROOM = 24576;

/** All small jellies as one, so that each picture draws them in one go however many there are. */
export class PieceSkins {
  readonly mesh = new Mesh();
  private position = new Float32Array(3 * ROOM);
  private normal = new Float32Array(3 * ROOM);
  private colour = new Uint8Array(4 * ROOM);
  private finish = new Uint8Array(4 * ROOM);
  /** Where each point is in the fruit, so that what lies on its skin moves with it. */
  private place = new Float32Array(3 * ROOM);
  private index = new Uint32Array(6 * ROOM);
  /** What the index was made of, so that it is only sent when that changes, and how wet each of them was. */
  private made = "";
  private wet = 0;

  /** What the pieces were is no longer true. */
  forget(): void {
    this.made = "";
  }

  /** `paint` writes the dye of a vertex: where to, of which piece, and which of its points. */
  update(pieces: readonly Dressed[], paint: (into: Uint8Array, at: number, piece: Dressed, point: number) => void): boolean {
    let vertices = 0, indices = 0, key = "", wet = 0;
    for (const { id, colour, position, index, step = 0 } of pieces) vertices += position.length / 3, indices += index.length, key += `${id}:${colour}:${index.length} `, wet += step;
    if (indices === 0) return false;
    if (3 * vertices > this.position.length) {
      const room = 2 * vertices;
      this.position = new Float32Array(3 * room), this.normal = new Float32Array(3 * room), this.colour = new Uint8Array(4 * room), this.finish = new Uint8Array(4 * room), this.place = new Float32Array(3 * room);
      this.made = "";
    }
    if (indices > this.index.length) this.index = new Uint32Array(2 * indices);
    let at = 0, next = 0;
    const isNew = key !== this.made, isWetter = isNew || wet !== this.wet;
    for (const piece of pieces) {
      const { position, normal, index } = piece, count = position.length / 3;
      this.position.set(position, 3 * at);
      this.normal.set(normal, 3 * at);
      for (let i = 0; i < count; i++) paint(this.colour, 4 * (at + i), piece, i);
      if (isNew) {
        for (let i = 0; i < index.length; i++) this.index[next + i] = index[i]! + at;
        if (piece.model) this.place.set(piece.model.position, 3 * at);
      }
      if (isWetter) {
        if (piece.model) this.finish.set(piece.finish ?? piece.model.finish, 4 * at);
        else this.finish.fill(0, 4 * at, 4 * (at + count));
      }
      at += count, next += index.length;
    }
    this.mesh.send("position", this.position, 3, 3 * vertices).send("normal", this.normal, 3, 3 * vertices).send("colour", this.colour, 4, 4 * vertices);
    if (isNew) this.mesh.send("index", this.index, 1, indices).send("place", this.place, 3, 3 * vertices);
    if (isWetter) this.mesh.send("finish", this.finish, 4, 4 * vertices);
    this.made = key, this.wet = wet;
    return true;
  }
}

/** Two balls in one, each knowing which it is. */
export function eyesMesh(): Mesh {
  const ROUND = 28, ROWS = 18, position: number[] = [], which: number[] = [], index: number[] = [];
  for (const eye of [0, 1]) {
    const first = position.length / 3;
    for (let row = 0; row <= ROWS; row++) for (let i = 0; i <= ROUND; i++) {
      const y = Math.cos((Math.PI * row) / ROWS), out = Math.sqrt(1 - y * y), angle = (2 * Math.PI * i) / ROUND;
      position.push(-out * Math.cos(angle), y, out * Math.sin(angle)), which.push(eye);
      if (row === ROWS || i === ROUND) continue;
      const a = first + row * (ROUND + 1) + i, below = a + ROUND + 1;
      if (row > 0) index.push(a + 1, a, below + 1);
      if (row + 1 < ROWS) index.push(a, below, below + 1);
    }
  }
  return new Mesh().send("position", Float32Array.from(position), 3).send("which", Float32Array.from(which), 1).send("index", Uint32Array.from(index), 1);
}
