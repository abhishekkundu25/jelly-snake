import type { Fruit, GameEvent, Lump, Truth } from "../../contract";
import { COLOURS, HEAD } from "../../picture/colours";
import { createDish } from "../../rules/dish";

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

const SPACING = 0.05, FULL = 6000, ENDS = 1.4;

/** Plays by itself and never bites itself: a snake that swims around the field, eats what it is served, and falls apart when told to. */
export class Actor {
  events: GameEvent[] = [];
  readonly lumps: Mutable<Lump>[] = [];
  readonly truth: Mutable<Truth>;
  private readonly way = new Float32Array(2 * FULL);
  private readonly old = new Float32Array(2 * FULL);
  private clock = 0;
  private served = 0;
  private falls = 0;

  /** Half the length and the width of its way around the field. */
  private readonly wide: number;
  private readonly deep: number;

  constructor(length: number, aspect = 1.6) {
    const dish = createDish(aspect);
    (this.wide = 0.75 * dish.halfWidth), (this.deep = 0.68 * dish.halfDepth);
    this.truth = {
      phase: "running", dish, way: this.way, count: Math.min(FULL, Math.ceil((length + 30) / SPACING)), spacing: SPACING,
      head: { x: -2, z: this.deep, heading: 0, speed: 8.5 }, length, score: Math.round(length), best: 0, heat: 0,
      colours: Array.from({ length: Math.ceil(length) }, (_, k) => (k < 2 ? HEAD : (k * 5 + (k >> 2)) % HEAD)), fruit: null, treat: null, press: { depth: 0, against: "none", x: 0, z: 0 },
    };
    for (let i = 0; i < this.truth.count; i++) this.way.set([-2 - i * SPACING, this.deep], 2 * i);
    for (let i = 0; i < 600; i++) this.swim(1 / 60);
    this.events.push({ kind: "start" });
  }

  /** Puts a fruit a little ahead, which it then swims to. */
  serve(colour: number, big = false, rare = false): void {
    const angle = Math.atan2(this.truth.head.z / this.deep, this.truth.head.x / this.wide) - 0.62;
    const fruit: Fruit = { id: ++this.served, x: 0.95 * this.wide * Math.cos(angle), z: 0.95 * this.deep * Math.sin(angle), radius: big ? 0.62 : 0.4, colour, big, rare };
    this.truth.fruit = fruit;
    this.events.push({ kind: "fruit", fruit });
  }

  fall(): void {
    this.truth.phase = "bitten";
    this.falls = ENDS;
    this.events.push({ kind: "bitten", against: "self", time: ENDS });
  }

  best(): void {
    this.events.push({ kind: "best" });
  }

  step(dt: number): void {
    const { truth, lumps } = this;
    if (truth.phase === "bitten" && (this.falls -= dt) <= 0) {
      truth.phase = "over";
      this.events.push({ kind: "over", score: truth.score, isBest: false, missing: 3 });
    }
    if (truth.phase !== "running") return;
    this.swim(dt);
    for (const lump of lumps) lump.at += Math.max(18, truth.length / 0.9) * dt;
    while (lumps.length > 0 && lumps[0]!.at > truth.length) {
      const { colour, big } = lumps.shift()!, gain = big ? 3 : 1;
      truth.length += gain;
      truth.colours = [...truth.colours, ...Array.from({ length: gain }, () => colour)];
      this.events.push({ kind: "grown", gain, colour, big });
    }
    const { fruit, head } = truth;
    if (fruit && Math.hypot(fruit.x - head.x, fruit.z - head.z) < 0.5 + fruit.radius * 0.6) {
      truth.fruit = null;
      truth.score += fruit.big ? 3 : 1;
      this.events.push({ kind: "gulp", fruit });
      lumps.push({ at: 0, radius: fruit.radius, colour: Math.min(fruit.colour, COLOURS.length - 1), big: fruit.big });
    }
  }

  private swim(dt: number): void {
    const { truth, way, old } = this, { count, fruit } = truth, head = truth.head as Mutable<Truth["head"]>, { x, z } = head;
    this.clock += dt;
    // Around the field against the clock, in bends, and to the fruit if there is one.
    const angle = Math.atan2(z / this.deep, x / this.wide) - 0.36, out = 1 + 0.2 * Math.sin(3.1 * this.clock);
    const goalX = fruit ? fruit.x : this.wide * out * Math.cos(angle), goalZ = fruit ? fruit.z : this.deep * out * Math.sin(angle);
    const most = head.speed / 0.85, turn = 7 * Math.sin(Math.atan2(goalZ - z, goalX - x) - head.heading);
    head.heading += Math.max(-most, Math.min(most, turn)) * dt;
    head.x += Math.cos(head.heading) * head.speed * dt, head.z += Math.sin(head.heading) * head.speed * dt;
    const left = head.speed * dt;
    // Laid out anew, evenly spaced from the head.
    old.set(way);
    for (let i = 0; i < count; i++) {
      const u = i * SPACING - left, k = Math.min(count - 2, Math.max(0, Math.floor(u / SPACING))), f = u / SPACING - k;
      for (let a = 0; a < 2; a++)
        way[2 * i + a] = u <= 0 ? (a ? head.z : head.x) + ((old[a]! - (a ? head.z : head.x)) * i * SPACING) / left : old[2 * k + a]! * (1 - f) + old[2 * k + 2 + a]! * f;
    }
  }
}
