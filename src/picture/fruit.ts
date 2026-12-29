import type { SnakeBody } from "../contract";
import type { FruitRecipe, Look } from "../worlds/world";
import type { Colour } from "./colours";
import { Mesh } from "./gl";
import { build, type Kinds } from "./kinds";
import { Soft } from "./soft";
import { cross, dot } from "./vector";

type Piece = SnakeBody["pieces"][number];

/** A fruit as large as a ball of radius 1 that stands on the ground: its jelly, and what grows on it. */
interface Model {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  readonly index: Uint32Array;
  /** Of each point the dye, and 255 where that is the fruit's own. */
  readonly dye: Uint8Array;
  /** And how much sugar, light and cream there is, and how matt it is. */
  readonly finish: Uint8Array;
  readonly green: Mesh;
  /** What it is turned into in each picture. */
  readonly made: { readonly position: Float32Array; readonly normal: Float32Array };
  /** Only of what melts: how that looks before it is turned. */
  readonly soft?: Soft;
}

/** A little larger than what the rules count, so that nobody misses a fruit that they seem to touch. */
const LARGER = 1.22;

/** Made in three steps of about the same length, or four for what melts, so that no picture has to wait for all of it. */
function* making(recipe: FruitRecipe, { dye: own }: Colour, kinds?: Kinds, melts = false): Generator<undefined, Model> {
  const { jelly, plant, paintOf } = build(recipe, own, kinds);
  yield;
  const count = jelly.position.length / 3, dye = new Uint8Array(4 * count), finish = new Uint8Array(4 * count);
  for (let i = 0; i < count; i++) {
    const paint = paintOf(i);
    dye.set(paint.dye, 4 * i), dye[4 * i + 3] = paint.isOwn ? 255 : 0;
    finish[4 * i] = 255 * paint.sugar, finish[4 * i + 1] = 255 * paint.glow, finish[4 * i + 2] = 255 * paint.milk, finish[4 * i + 3] = 255 * paint.matt;
  }
  yield;
  // They stand on the ground, however large.
  const grown = (list: readonly number[]): Float32Array => Float32Array.from(list, (v, i) => LARGER * v + (i % 3 === 1 ? LARGER - 1 : 0)), position = grown(jelly.position);
  const green = new Mesh().send("position", grown(plant.position), 3).send("normal", Float32Array.from(plant.normal), 3).send("green", Float32Array.from(plant.green), 4).send("place", Float32Array.from(plant.place), 3).send("index", Uint32Array.from(plant.index), 1);
  const index = Uint32Array.from(jelly.index);
  if (melts) yield;
  return { position, normal: jelly.normals(position), index, dye, finish, green, ...(melts && { soft: new Soft(position, index, jelly.seams, finish) }), made: { position: new Float32Array(position.length), normal: new Float32Array(position.length) } };
}

/** A piece as it is drawn: with a model if it is a fruit. */
export type Dressed = Piece & { readonly model?: Model; /** How it is turned, squashed and stretched, and where its middle is. */ readonly turn?: readonly number[]; readonly middle?: readonly number[]; /** Instead of that of the model, and which of them it is: it gets wetter as it melts. */ readonly finish?: Uint8Array; readonly step?: number; /** How much light runs over each point, 255 for none. */ readonly shine?: Uint8Array };

/** Turns the ball that the body moves into a fruit that anybody knows, squashed and stretched just as that. */
export class Fruits {
  /** One for each colour, the rainbow, and last the treat. */
  private recipes: readonly FruitRecipe[] = [];
  /** Made one after the other, a step in each picture, or at once when one is seen before that. */
  private models: (Model | undefined)[] = [];
  private steps: Generator<undefined, Model>[] = [];
  /** Where each point of the ball is at rest, and how much there is of that in each direction. */
  private rest = new Float32Array(0);
  private readonly weight = [1, 1, 1];

  /** One for each colour, and the rainbow at the end. */
  enter(recipes: readonly FruitRecipe[], colours: readonly Colour[], treat: Look["treat"], kinds?: Kinds): void {
    this.recipes = [...recipes, treat.recipe], this.models = [];
    this.steps = [...recipes.map((recipe, i) => making(recipe, colours[i % (colours.length - 1)]!, kinds)), making(treat.recipe, colours[treat.colour]!, treat.kinds, true)];
  }

  /** Goes one step ahead with what nobody has seen yet. */
  prepare(): void {
    const next = this.recipes.findIndex((_, i) => !this.models[i]);
    if (next >= 0) this.step(next);
  }

  private step(kind: number): Model | undefined {
    const { done, value } = this.steps[kind]!.next();
    return done ? (this.models[kind] = value) : undefined;
  }

  private modelOf(kind: number): Model {
    let model = this.models[kind];
    while (!model) model = this.step(kind);
    return model;
  }

  /** What it is dyed with while nobody is near, if that is another colour. */
  shyOf(colour: number, rare: boolean): Colour | undefined {
    return this.recipes[rare ? this.recipes.length - 2 : colour]?.shy;
  }

  dress(piece: Piece, rare: boolean): Dressed {
    return this.turn(piece, this.modelOf(rare ? this.recipes.length - 2 : piece.colour));
  }

  /** The treat, of which this part has melted. */
  melt(piece: Piece, part: number, clock: number): Dressed {
    const own = this.modelOf(this.recipes.length - 1), { soft } = own;
    soft!.melt(part, clock);
    const { turn, ...shown } = this.turn(piece, own, soft), low = soft!.sunk(part), middle = shown.middle!;
    // What stands in it sinks down with it.
    return { ...shown, turn: turn!.map((v, i) => (Math.floor(i / 3) === 1 ? v * low : v)), middle: middle.map((v, k) => (k < 3 ? v + turn![3 + k]! * (low - 1) : v)), finish: soft!.finish, step: soft!.step, shine: soft!.shine };
  }

  private turn({ id, colour, position }: Piece, own: Model, from: { readonly position: Float32Array; readonly normal: Float32Array } = own): Dressed {
    const to = own.made, count = position.length / 3;
    if (this.rest.length !== position.length) this.learn(position);
    const { rest, weight } = this, m: number[] = Array(9).fill(0), c = [0, 0, 0, 1];
    for (let i = 0; i < 3 * count; i++) c[i % 3]! += position[i]! / count;
    for (let i = 0; i < 3 * count; i += 3) for (let axis = 0; axis < 3; axis++) for (let k = 0; k < 3; k++) m[3 * axis + k]! += ((position[i + k]! - c[k]!) * rest[i + axis]!) / weight[axis]!;
    // Which pole comes first is up to the body. The other way round everything would be inside out.
    if (dot(cross([m[0]!, m[1]!, m[2]!], [m[3]!, m[4]!, m[5]!]), [m[6]!, m[7]!, m[8]!]) < 0) {
      for (let i = 0; i < 3 * count; i += 3) rest[i]! *= -1;
      for (let k = 0; k < 3; k++) m[k]! *= -1;
    }
    for (let i = 0; i < own.position.length; i += 3) {
      const x = from.position[i]!, y = from.position[i + 1]!, z = from.position[i + 2]!, nx = from.normal[i]!, ny = from.normal[i + 1]!, nz = from.normal[i + 2]!;
      let long = 0;
      for (let k = 0; k < 3; k++) {
        to.position[i + k] = c[k]! + m[k]! * x + m[3 + k]! * y + m[6 + k]! * z;
        long += (to.normal[i + k] = m[k]! * nx + m[3 + k]! * ny + m[6 + k]! * nz) ** 2;
      }
      long = Math.sqrt(long) || 1;
      for (let k = 0; k < 3; k++) to.normal[i + k]! /= long;
      // Nothing goes through the ground.
      if (to.position[i + 1]! < 0.004) to.position[i + 1] = 0.004;
    }
    return { id, colour, model: own, turn: m, middle: c, index: own.index, ...to };
  }

  /** The ball has rings of points from pole to pole along x, and all of the first ring lies in the pole. */
  private learn(position: Float32Array): void {
    const count = position.length / 3;
    let around = 1;
    while (around < count && Math.hypot(position[3 * around]! - position[0]!, position[3 * around + 1]! - position[1]!, position[3 * around + 2]! - position[2]!) < 1e-3) around++;
    const last = count / around - 1;
    this.rest = new Float32Array(3 * count);
    this.weight.fill(0);
    for (let i = 0; i < count; i++) {
      const a = (Math.floor(i / around) / last) * Math.PI, b = (2 * Math.PI * (i % around)) / around, place = [-Math.cos(a), Math.sin(a) * Math.sin(b), Math.sin(a) * Math.cos(b)];
      for (let k = 0; k < 3; k++) this.rest[3 * i + k] = place[k]!, this.weight[k]! += place[k]! ** 2;
    }
  }
}
