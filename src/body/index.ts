import type { Fruit, GameEvent, Lump, SnakeBody, Truth } from "../contract.ts";
import { FEEL } from "./feel.ts";
import { HOLD, isFeast, seenAt, swelling } from "./gulp.ts";
import { AROUND, CHAIN, CHAINS, FINEST, GUIDE, Kernel, Settings, SLAB, SLICES, TOUCH } from "./kernel.ts";
import {
  BALL_RINGS, blend, CELL, CHUNK_RINGS, layRings, mostRings, place, SMALL_POINTS, SMALL_RINGS, weave, writeShapes,
} from "./shape.ts";

/** Cells along the longest snake: 160 widths and what is still growing. */
const LONGEST = 330;
/** Behind the snake lie the small jellies, three slices each, and at the end one cell of nothing that fills up fours. */
const SMALL_FROM = LONGEST + 1;
const NOTHING = SLICES - 2;
const SMALLS = Math.min(CHAINS - 1, Math.floor((NOTHING - SMALL_FROM) / 3));
const SNAKE_POINTS = mostRings(LONGEST) * AROUND;
/** Jelly in a cell of the round body. */
const FULL = Math.PI / 4;
const AGAINST = ["table", "rim", "self", "fruit"] as const;
/** The lightest a node may be, so that nothing is flung about by a touch. */
const LIGHTEST = 0.0012;

const TWO_PI = 2 * Math.PI;
const clamp = (v: number, low: number, high: number) => (v < low ? low : v > high ? high : v);
const ease = (t: number) => t * t * (3 - 2 * t);

type Against = (typeof AGAINST)[number];
interface Touch { x: number; y: number; z: number; speed: number; against: Against }
type Writable<T> = { -readonly [K in keyof T]: T[K] };
type Piece = Writable<SnakeBody["pieces"][number]>;

/** A fruit, or a piece of what was a snake. */
interface Small {
  readonly slot: number;
  readonly first: number;
  readonly shown: Piece;
  kind: "fruit" | "swallowed" | "melted" | "piece";
  x: number;
  z: number;
  radius: number;
  turn: number;
  age: number;
  life: number;
  nextFright: number;
  /** Edges of its cells at rest. */
  readonly size: [number, number, number];
}

export function createBody(): SnakeBody {
  const kernel = new Kernel();
  const { x: X, speed: V, slabs, slabBase, creep, guides, chains, chainPlace, settings, counts, order } = kernel;
  writeShapes(kernel);

  const rest = new Float32Array(3 * SNAKE_POINTS), index = new Uint32Array(6 * SNAKE_POINTS);
  const smallIndex: number[] = [];
  weave(smallIndex, SMALL_RINGS, FINEST);
  const smallTriangles = new Uint32Array(smallIndex);
  const skin = {
    position: kernel.position.subarray(0, 3 * SNAKE_POINTS), normal: kernel.normal.subarray(0, 3 * SNAKE_POINTS),
    rest, index, vertices: 0, indices: 0, version: 0,
  };
  const spine = new Float32Array(4 * (2 * LONGEST + 4)), spineSway = new Float32Array(2 * LONGEST + 4), spineStretch = new Float32Array(2 * LONGEST + 4);
  const face = { left: new Float32Array(3), right: new Float32Array(3), ahead: new Float32Array([1, 0, 0]), up: new Float32Array([0, 1, 0]), mouth: 0, tight: 0 };
  /** Where the head has pressed its own body, and how deep at most, until it is free again. */
  const pressed = { x: 0, z: 0, most: 0 };
  /** How far behind the head the wave of a new best is, and for how many seconds nothing has been near. */
  let wave = Infinity, calmFor = 0;
  /** The mouth and the head are springs: how far each is out, and how fast. */
  const mouth = { is: 0, speed: 0 }, bulge = { is: 0, speed: 0 }, birth = { is: 0, speed: 0 };
  const touchPool: Touch[] = Array.from({ length: 64 }, () => ({ x: 0, y: 0, z: 0, speed: 0, against: "table" }));
  const touches: Touch[] = [];
  const pieces: Piece[] = [];

  /** Cells along the snake now, and how large and how far grown each is. */
  let cells = 0, rings = 0, /** For how many cells the rings were made. */ laid = 0;
  const width = new Float32Array(LONGEST), grown = new Float32Array(LONGEST), behind = new Float32Array(LONGEST + 2);
  /** Speed of the middle of each slice in the last picture. */
  const lastSpeed = new Float32Array(2 * (LONGEST + 1)), sway = new Float32Array(LONGEST + 1);
  let time = 0, length = 0, wasX = 0, wasZ = 0, wasHeading = 0, isStill = true;
  /** What runs along the body: sideways, up and along, for each slice. And what the head puts in now. */
  const shiver = new Float32Array(3 * (LONGEST + 1)), felt = new Float32Array(3);
  const letting = { next: 0, every: 0, isOn: false };
  let pieceIds = 0;
  let chance = 1;
  /** Seconds until a big fruit goes down. */
  let held = 0;
  let swum = 0, stroke = 1;

  const free: Small[] = [];
  const smalls: Small[] = [];
  for (let slot = SMALLS; slot > 0; slot--) {
    const point = SNAKE_POINTS + (slot - 1) * SMALL_POINTS;
    free.push({
      slot, first: SMALL_FROM + 3 * (slot - 1), kind: "piece", x: 0, z: 0, radius: 0, turn: 0, age: 0, life: 0, nextFright: 0, size: [CELL, CELL, CELL],
      shown: {
        id: 0, colour: 0, index: smallTriangles,
        position: kernel.position.subarray(3 * point, 3 * (point + SMALL_POINTS)), normal: kernel.normal.subarray(3 * point, 3 * (point + SMALL_POINTS)),
      },
    });
  }

  slabBase[SLAB * NOTHING] = 9 * NOTHING;
  slabs.set([1, CELL, CELL, CELL], SLAB * NOTHING + 1);
  for (let k = 0; k < 18; k++) X.set([Math.floor(k / 9) * CELL, Math.floor((k % 9) / 3) * CELL, (k % 3) * CELL, 0], 4 * (9 * NOTHING + k));
  settings.set([FEEL.stiffness.shear, FEEL.stiffness.bulk, FEEL.stiffness.viscosity, FEEL.stiffness.slow, FEEL.fall]);
  counts[Settings.gap] = 4;
  settings[Settings.near] = 1.9;
  settings[Settings.rub] = 0.04;

  /** The same row of chances in every game, which is enough for jelly. */
  function random(): number {
    chance = (chance * 48271) % 2147483647;
    return chance / 2147483647;
  }
  const between = ([low, high]: readonly [number, number]) => low + (high - low) * random();

  // ---- The way

  const spot = { x: 0, z: 0, ax: 1, az: 0 };
  /** The place on the way so far behind the head, and the direction ahead there. In front of the head and past the end it goes straight on. */
  function onWay({ way, count, spacing, head }: Truth, at: number): typeof spot {
    if (at <= 0 || count < 2) {
      spot.ax = Math.cos(head.heading);
      spot.az = Math.sin(head.heading);
      spot.x = head.x - spot.ax * at;
      spot.z = head.z - spot.az * at;
      return spot;
    }
    const u = at / spacing, i = Math.min(count - 2, Math.floor(u)), t = u - i;
    const px = way[2 * i]!, pz = way[2 * i + 1]!, dx = way[2 * i + 2]! - px, dz = way[2 * i + 3]! - pz;
    spot.x = px + dx * t;
    spot.z = pz + dz * t;
    // Over a longer piece, so that the corners of the list are not felt.
    const a = Math.max(0, i - 1), b = Math.min(count - 1, i + 2);
    const tx = way[2 * a]! - way[2 * b]!, tz = way[2 * a + 1]! - way[2 * b + 1]!, size = Math.hypot(tx, tz);
    if (size > 1e-6) spot.ax = tx / size, spot.az = tz / size;
    return spot;
  }

  // ---- The snake

  /** Fills in how large the cells want to be, how heavy the nodes are and how far behind the head each slice belongs. */
  function shapeSnake(truth: Truth, lumps: readonly Lump[], dt: number): void {
    const { tail, lump, breath } = FEEL, isEnding = letting.isOn;
    behind[0] = -0.5;
    for (let i = 0; i < cells; i++) behind[i + 1] = behind[i]! + CELL * grown[i]!;
    const end = behind[cells]!, over = Math.min(tail.over, 0.6 * end), follow = 1 - Math.exp(-dt * 16);
    for (let i = 0; i < cells; i++) {
      const at = 0.5 * (behind[i]! + behind[i + 1]!);
      let want = width[i]!;
      if (!isEnding) {
        const t = clamp((end - at) / over, 0, 1);
        want = tail.tip + (1 - tail.tip) * Math.sin((t * Math.PI) / 2);
        want *= 1 + (FEEL.head - 1) * (1 - ease(clamp((at - 0.4) / 0.9, 0, 1)));
        width[i] = isStill ? want : width[i]! + (want - width[i]!) * follow;
      }
      let size = width[i]! * (1 + (FEEL.mouth.wide * mouth.is + FEEL.gulp.wide * bulge.is) * (1 - ease(clamp((at - 0.2) / 1.5, 0, 1))));
      let more = 0;
      for (const l of lumps) {
        // It wells up in the head and is gone at the tail.
        const near = (at - seenAt(l)) / (lump.spread + 0.5 * l.radius);
        if (near * near < 9) more += lump.more * l.radius * swelling(l, truth.length) * (l.big ? lump.moreBig : 1) * Math.exp(-near * near);
      }
      size *= 1 + birth.is;
      const crest = (at - wave) / FEEL.best.over;
      if (crest * crest < 9) more += FEEL.best.more * Math.exp(-crest * crest);
      size *= Math.min(lump.most, 1 + more);
      if (truth.phase === "waiting") size *= 1 + breath.size * Math.sin(time * breath.speed - at * 0.35);
      writeSlab(i, 9 * i, CELL * grown[i]!, CELL * size, CELL * size, FULL);
    }
    for (let i = 0; i <= cells; i++) weigh(i, i > 0 ? slabs[SLAB * (i - 1) + 1]! : 0, i < cells ? slabs[SLAB * i + 1]! : 0);
  }

  function writeSlab(slab: number, base: number, along: number, across: number, up: number, share: number): void {
    const at = SLAB * slab;
    slabBase[at] = base;
    slabs[at + 1] = share * along * across * up;
    slabs[at + 2] = along;
    slabs[at + 3] = across;
    slabs[at + 4] = up;
  }

  /** The nodes of a slice carry half of the jelly on both sides: the middle four parts, the edges two, the corners one. */
  function weigh(slice: number, before: number, after: number): void {
    const part = (before + after) / 8;
    for (let k = 0; k < 9; k++) X[4 * (9 * slice + k) + 3] = 1 / Math.max(LIGHTEST, part * (k === 4 ? 4 : k % 2 ? 2 : 1));
  }

  /** Lays the snake along its way, at rest. */
  function layDown(truth: Truth): void {
    cells = Math.min(LONGEST, Math.max(4, Math.round((truth.length + 0.5) / CELL)));
    length = truth.length;
    grown.fill(1, 0, cells);
    letting.isOn = false;
    isStill = true;
    shapeSnake(truth, [], 0);
    for (let i = 0; i <= cells; i++) {
      const { x, z, ax, az } = onWay(truth, behind[i]!);
      const half = CELL * width[Math.min(cells - 1, i)]!;
      for (let k = 0; k < 9; k++) {
        const across = ((k % 3) - 1) * half, at = 4 * (9 * i + k);
        X[at] = x - az * across;
        X[at + 1] = Math.floor(k / 3) * half;
        X[at + 2] = z + ax * across;
        V.fill(0, at, at + 4);
      }
      guideTo(truth, i, 0, true);
    }
    creep.fill(0, 0, 32 * cells);
    lastSpeed.fill(0);
    sway.fill(0);
    shiver.fill(0);
    felt.fill(0);
    wave = Infinity, face.tight = pressed.most = calmFor = 0;
    held = mouth.is = mouth.speed = bulge.is = bulge.speed = birth.is = birth.speed = 0;
    ringsAnew();
  }

  function ringsAnew(): void {
    // Only the last two rows of triangles know where the end is.
    const before = rings;
    rings = layRings(kernel, cells, rest, laid);
    laid = cells;
    skin.vertices = rings * AROUND;
    skin.indices = weave(index, rings, AROUND, Math.max(0, Math.min(before, rings) - 2));
    skin.version++;
  }

  /** One more cell at the tail, still small, in line with the last. */
  function addCell(): void {
    if (cells >= LONGEST) return;
    const start = 0.3, from = 4 * 9 * cells, to = from + 36;
    for (let k = 0; k < 9; k++) {
      const a = from + 4 * k, b = a - 36, c = to + 4 * k;
      for (let d = 0; d < 3; d++) {
        X[c + d] = X[a + d]! + (X[a + d]! - X[b + d]!) * (start / grown[cells - 1]!);
        V[c + d] = V[a + d]!;
      }
    }
    creep.copyWithin(32 * cells, 32 * (cells - 1), 32 * cells);
    guides.copyWithin(GUIDE * (cells + 1), GUIDE * cells, GUIDE * (cells + 1));
    lastSpeed.copyWithin(2 * (cells + 1), 2 * cells, 2 * (cells + 1));
    sway[cells + 1] = sway[cells]!;
    width[cells] = width[cells - 1]!;
    grown[cells] = start;
    cells++;
  }

  /** The mouth opens for a fruit that lies ahead, and snaps shut on it. The head swells at once and rings. */
  function chew({ head: { x, z, heading }, fruit, treat, phase, press }: Truth, events: readonly GameEvent[], dt: number): void {
    const feel = FEEL.mouth;
    let want = 0;
    if (phase === "running") for (const meal of [fruit, treat]) if (meal) {
      const dx = meal.x - x, dz = meal.z - z, far = Math.hypot(dx, dz), facing = (dx * Math.cos(heading) + dz * Math.sin(heading)) / (far || 1);
      want = Math.max(want, ease(clamp(1 - (far - meal.radius - 0.55) / feel.sees, 0, 1)) * clamp(1.6 * facing - 0.4, 0, 1));
    }
    for (const event of events) if (event.kind === "gulp") bulge.speed += FEEL.gulp.kick * (event.fruit.big ? 1.7 : 1), (mouth.speed -= feel.snap);
    for (const [spring, goal, often, damp] of [[mouth, want, feel.often, feel.damp], [bulge, FEEL.press.head * press.depth, FEEL.gulp.often, FEEL.gulp.damp], [birth, 0, FEEL.birth.often, FEEL.birth.damp]] as const) {
      const w = TWO_PI * often;
      for (let k = 0; k < 4; k++) {
        spring.speed += (w * w * (goal - spring.is) - 2 * damp * w * spring.speed) * (dt / 4);
        spring.is += spring.speed * (dt / 4);
      }
    }
    mouth.is = clamp(mouth.is, -0.35, 1.15);
    face.mouth = mouth.is;
  }

  /** However hard it is pressed, a coil does not let itself be squeezed to a thread: from `least` of its width on its sides push back. */
  function holdWide(dt: number): void {
    const { least, back } = FEEL.squeeze;
    for (let i = 3; i <= cells; i++) {
      const a = 4 * (9 * i + 3), dx = X[a + 8]! - X[a]!, dz = X[a + 10]! - X[a + 2]!, wide = Math.hypot(dx, dz), want = least * 2 * CELL * width[Math.min(cells - 1, i)]!;
      if (wide >= want) continue;
      const by = (back * (want - wide) * dt) / Math.max(wide, 0.05);
      for (let row = 0; row < 3; row++) {
        const left = 4 * (9 * i + 3 * row), right = left + 8;
        V[left]! -= dx * by, (V[left + 2]! -= dz * by), (V[right]! += dx * by), (V[right + 2]! += dz * by);
      }
    }
  }

  /** Feels how much room there is, and lets what the head has pressed spring back once it is free. */
  function touch(truth: Truth, dt: number): void {
    const { head: { x, z, heading }, press, way, count, spacing, dish } = truth, feel = FEEL.press;
    const px = x + 0.9 * Math.cos(heading), pz = z + 0.9 * Math.sin(heading), last = Math.min(count, Math.floor((truth.length - 0.5) / spacing));
    let gap = 1 + Math.min(dish.halfWidth - Math.abs(px), dish.halfDepth - Math.abs(pz));
    for (let i = Math.ceil(feel.neck / spacing); i < last; i += 3) gap = Math.min(gap, Math.hypot(way[2 * i]! - px, way[2 * i + 1]! - pz) - 0.5);
    const tight = clamp((feel.near - gap) / (feel.near - 0.4), 0, 1);
    face.tight += (tight - face.tight) * (1 - Math.exp(-dt * (tight > face.tight ? 9 : 2.5)));
    calmFor = tight > 0 || press.depth > 0 ? 0 : calmFor + dt;
    if (press.against === "self") pressed.x = press.x, pressed.z = press.z, pressed.most = Math.max(pressed.most, press.depth);
    else if (press.against === "rim") pressed.most = 0;
    if (press.depth > 0.12 || pressed.most < 0.12) return;
    const much = feel.springs * pressed.most;
    pressed.most = 0;
    let dx = pressed.x - x, dz = pressed.z - z;
    const far = Math.hypot(dx, dz) || 1;
    dx /= far, dz /= far;
    // Both have pushed each other away. The one that was lain on comes back, and goes on ringing.
    for (let i = 0; i <= cells; i++) {
      const at = 4 * (9 * i + 4), away = Math.hypot(X[at]! - pressed.x, X[at + 2]! - pressed.z) / feel.over, by = behind[i]! < 3 ? 0 : -much * Math.exp(-away * away);
      if (by > -0.02) continue;
      for (let k = 0; k < 9; k++) V[36 * i + 4 * k]! += dx * by, (V[36 * i + 4 * k + 1]! += (0.35 * much * Math.floor(k / 3)) / 2), (V[36 * i + 4 * k + 2]! += dz * by);
    }
  }

  /** Presses the front of the head in from above to below, so that one looks at a mouth from every side. */
  function openMouth(): void {
    const { deep, half, back } = FEEL.mouth, { position, normal } = skin, [ax, , az] = face.ahead as unknown as [number, number, number];
    const size = Math.hypot(ax, az) || 1, fx = ax / size, fz = az / size, much = deep * mouth.is;
    if (Math.abs(much) < 0.004) return;
    for (let i = 0; rest[3 * i]! < back; i++) {
      const at = 3 * i, across = rest[at + 2]! / half, t = clamp((back - rest[at]!) / (back + 0.5), 0, 1);
      const h = much * Math.exp(-across * across), dAcross = (-2 * across * h * ease(t)) / half, dAhead = (h * 6 * t * (1 - t)) / (back + 0.5);
      const in_ = h * ease(t), n = normal[at]! * fx + normal[at + 2]! * fz, by = n / Math.max(0.25, 1 - dAhead);
      position[at]! -= fx * in_;
      position[at + 2]! -= fz * in_;
      const nx = normal[at]! + (fx * dAhead - fz * dAcross) * by, ny = normal[at + 1]!, nz = normal[at + 2]! + (fz * dAhead + fx * dAcross) * by, long = Math.hypot(nx, ny, nz) || 1;
      normal[at] = nx / long, normal[at + 1] = ny / long, normal[at + 2] = nz / long;
    }
  }

  const { lead } = FEEL;
  function guideTo(truth: Truth, i: number, speed: number, isNew = false): void {
    const at = behind[i]!, g = GUIDE * i;
    const { x, z, ax, az } = onWay(truth, at);
    guides[g] = isNew ? x : guides[g + 2]!;
    guides[g + 1] = isNew ? z : guides[g + 3]!;
    guides[g + 2] = x;
    guides[g + 3] = z;
    guides[g + 4] = -az;
    guides[g + 5] = ax;
    const before = onWay(truth, at - 0.35), bx = before.ax, bz = before.az;
    const after = onWay(truth, at + 0.35);
    const bend = Math.asin(clamp(after.ax * bz - after.az * bx, -1, 1)) / 0.7;
    const soft = ease(clamp((at - lead.from) / (lead.to - lead.from), 0, 1));
    const often = TWO_PI * (lead.atHead + (lead.side - lead.atHead) * Math.sqrt(soft)), along = TWO_PI * (lead.atHead + (lead.along - lead.atHead) * Math.sqrt(soft));
    guides[g + 6] = often * often;
    guides[g + 7] = along * along;
    guides[g + 8] = 2 * (lead.damp + 0.5 * (1 - soft)) * often;
    guides[g + 9] = lead.limit;
    // Outwards is against the bend.
    const out = -(FEEL.fling - 1) * bend * speed * speed * soft;
    guides[g + 10] = -az * out;
    guides[g + 11] = ax * out;
    guides[g + 12] = FEEL.upright;
    guides[g + 13] = 0;
  }

  /** Lets what the head feels run on along the body, and pushes each slice by as much as it changes there. */
  function shiverOn(truth: Truth, events: readonly GameEvent[], dt: number): void {
    const feel = FEEL.shiver, fade = Math.exp(-dt / feel.fades), hot = 1 + 0.35 * truth.heat;
    const side = random() < 0.5 ? -1 : 1;
    for (const event of events) {
      if (event.kind === "gulp") {
        if (event.fruit.big) held = HOLD;
        else felt[1]! += feel.bite.up * hot, (felt[2]! += feel.bite.along * hot);
      } else if (event.kind === "press") {
        felt[0]! += side * feel.press.side;
        felt[2]! -= feel.press.along;
      } else if (event.kind === "escaped") felt[0]! += side * feel.free.side;
      else if (event.kind === "best" || event.kind === "thrown") felt[0]! += side * FEEL.best.side, (felt[1]! += FEEL.best.up);
    }
    if (held > 0 && (held -= dt) <= 0) felt[0]! += side * feel.feast.side, (felt[1]! += feel.feast.up), (felt[2]! += feel.feast.along);
    swum += truth.head.speed * dt;
    if (swum > feel.stroke.every) {
      swum -= feel.stroke.every;
      stroke = -stroke;
      const much = (0.7 + 0.6 * random()) * (1 + feel.stroke.content * clamp((calmFor - 1.2) / 1.5, 0, 1));
      felt[0]! += stroke * much * feel.stroke.side;
      felt[1]! += much * feel.stroke.up;
      felt[2]! += much * feel.stroke.along;
    }
    const turned = Math.atan2(Math.sin(truth.head.heading - wasHeading), Math.cos(truth.head.heading - wasHeading)) / dt;
    const shift = (feel.pace * dt) / CELL, stay = Math.exp((-feel.pace * dt) / feel.dies);
    for (let i = cells; i >= 0; i--) {
      const from = i - shift, a = Math.floor(from), t = from - a, g = GUIDE * i, at = behind[i]!;
      const much = (ease(clamp((at - feel.from) / (feel.to - feel.from), 0, 1)) * (1 + (feel.tail - 1) * clamp(1 - (behind[cells]! - at) / 6, 0, 1))) / dt;
      const push = (d: number) => {
        const here = shiver[3 * i + d]!, inflow = d ? felt[d]! : felt[0]! - feel.turn * clamp(turned, -14, 14);
        const now = a < 0 ? inflow : (shiver[3 * a + d]! * (1 - t) + shiver[3 * (a + 1) + d]! * t) * stay;
        shiver[3 * i + d] = now;
        return (now - here) * much;
      };
      const aside = push(0), up = push(1), along = push(2), ax = guides[g + 4]!, az = guides[g + 5]!;
      guides[g + 10]! += ax * aside + az * along;
      guides[g + 11]! += az * aside - ax * along;
      guides[g + 13] = up;
    }
    for (let d = 0; d < 3; d++) felt[d]! *= fade;
  }

  /** The new jelly at the tail is flicked out. */
  function flick(big: boolean): void {
    const { side, along } = FEEL.shiver.grown, aside = side * (random() < 0.5 ? -1 : 1) * (big ? 1.6 : 1);
    for (let i = Math.max(1, cells - 8); i <= cells; i++) {
      const g = GUIDE * i, much = 1 - (cells - i) / 9, ax = guides[g + 4]!, az = guides[g + 5]!;
      for (let k = 0; k < 9; k++) {
        const at = 4 * (9 * i + k);
        V[at]! += (ax * aside - az * along) * much;
        V[at + 2]! += (az * aside + ax * along) * much;
      }
    }
  }

  // ---- The fruit and the pieces

  function take(): Small | undefined {
    const small = free.pop();
    if (!small) return;
    smalls.push(small);
    pieces.push(small.shown);
    small.age = 0;
    const c = CHAIN * small.slot;
    chainPlace[c] = small.first;
    chainPlace[c + 1] = 3;
    chains[c + 2] = 0.5;
    chains[c + 3] = 1;
    creep.fill(0, 32 * small.first, 32 * (small.first + 2));
    return small;
  }

  function drop(small: Small): void {
    chainPlace[CHAIN * small.slot + 1] = 0;
    smalls.splice(smalls.indexOf(small), 1);
    pieces.splice(pieces.indexOf(small.shown), 1);
    free.push(small);
  }

  function weighSmall({ first, size: [along, across, up] }: Small): void {
    for (let s = 0; s < 2; s++) writeSlab(first + s, 9 * (first + s), along, across, up, 0.6);
    const volume = slabs[SLAB * first + 1]!;
    for (let s = 0; s < 3; s++) weigh(first + s, s ? volume : 0, s < 2 ? volume : 0);
  }

  function serve(fruit: Fruit, isFalling: boolean): void {
    const small = take();
    if (!small) return;
    Object.assign(small, { kind: "fruit", x: fruit.x, z: fruit.z, radius: fruit.radius, turn: fruit.treat ? FEEL.treat.turned * (random() - 0.5) : random() * TWO_PI, nextFright: 0 });
    small.shown.id = fruit.id;
    small.shown.colour = fruit.colour;
    small.size.fill(fruit.radius);
    const ax = Math.cos(small.turn), az = Math.sin(small.turn), lands = fruit.treat?.lands, up = lands !== undefined ? 0.5 * FEEL.fall * lands ** 2 : isFalling ? FEEL.fruit.from : 0;
    for (let k = 0; k < 27; k++) {
      const s = (1 - Math.floor(k / 9)) * fruit.radius, w = ((k % 3) - 1) * fruit.radius, at = 4 * (9 * small.first + k);
      X[at] = fruit.x + ax * s - az * w;
      X[at + 1] = Math.floor((k % 9) / 3) * fruit.radius + up;
      X[at + 2] = fruit.z + az * s + ax * w;
      V.fill(0, at, at + 4);
    }
    weighSmall(small);
    for (let s = 0; s < 3; s++) {
      const g = GUIDE * (small.first + s), x = fruit.x + ax * (1 - s) * fruit.radius, z = fruit.z + az * (1 - s) * fruit.radius;
      const pull = (TWO_PI * FEEL.fruit.pull) ** 2;
      guides.set([x, z, x, z, -az, ax, pull, pull, 1.5, 1, 0, 0, 200], g);
    }
  }

  function leadFruit(small: Small, truth: Truth, dt: number): void {
    const { head } = truth, { first, radius } = small, feel = FEEL.fruit;
    const ax = Math.cos(head.heading), az = Math.sin(head.heading);
    const mouthX = head.x + ax * 0.45, mouthZ = head.z + az * 0.45;
    if (small.kind === "swallowed") {
      const part = Math.min(1, small.age / feel.swallow);
      small.size.fill(radius * (1 - 0.6 * part));
      weighSmall(small);
      chains[CHAIN * small.slot + 3] = 0;
      for (let s = 0; s < 3; s++) {
        const g = GUIDE * (first + s);
        guides[g] = guides[g + 2]!;
        guides[g + 1] = guides[g + 3]!;
        guides[g + 2] = head.x + ax * 0.25 * (1 - part);
        guides[g + 3] = head.z + az * 0.25 * (1 - part);
        guides[g + 6] = guides[g + 7] = (TWO_PI * 14) ** 2;
        guides[g + 8] = 60;
      }
      if (part >= 1) drop(small);
      return;
    }
    if (small.kind === "melted") {
      small.size.fill(radius * (1 - 0.7 * Math.min(1, small.age / FEEL.treat.sinks)));
      weighSmall(small);
      if (small.age >= FEEL.treat.sinks) drop(small);
      return;
    }
    if (truth.treat?.id === small.shown.id) soften(small, truth.treat, dt);
    const dx = mouthX - small.x, dz = mouthZ - small.z, far = Math.hypot(dx, dz), isTreat = truth.treat?.id === small.shown.id;
    if (truth.phase === "bitten" || truth.phase === "over") return agePiece(small, dt);
    if (!isTreat && far < feel.feels && (small.nextFright -= dt) <= 0) {
      small.nextFright = 0.07 + 0.05 * random();
      const turn = random() * TWO_PI, much = feel.fear * (1 - far / feel.feels) * (0.6 + 0.4 * random());
      for (let k = 0; k < 27; k++) {
        const upper = Math.floor((k % 9) / 3) - 0.6, at = 4 * (9 * first + k);
        V[at]! += Math.cos(turn) * much * upper;
        V[at + 2]! += Math.sin(turn) * much * upper;
      }
    }
    const pull = clamp(1 - (far - radius) / feel.suck, 0, 1) ** 1.5 * (truth.phase === "running" ? 1 : 0);
    if (pull > 0)
      for (let k = 0; k < 27; k++) {
        const at = 4 * (9 * first + k), ex = mouthX - X[at]!, ey = 0.5 - X[at + 1]!, ez = mouthZ - X[at + 2]!, size = Math.hypot(ex, ey, ez) + 0.2;
        // What is nearest to the mouth goes first, so that it is drawn out towards it.
        const by = (feel.draws * pull * dt) / (size * (0.4 + size));
        V[at]! += ex * by;
        V[at + 1]! += ey * by;
        V[at + 2]! += ez * by;
      }
  }

  /** It gets smaller as it melts, never quite still, and at last it swings as if it could not hold itself any more. */
  function soften(small: Small, { radius, treat }: Fruit, dt: number): void {
    const { first } = small, { jumps, beats, swings, often, last } = FEEL.treat, { left, lands } = treat!;
    small.radius = radius;
    small.size.fill(radius);
    weighSmall(small);
    if (lands > 0) return;
    const weak = ease(clamp(1 - left / last, 0, 1)), swing = weak * swings * Math.cos(TWO_PI * often * small.age) * dt, isBeat = (small.nextFright -= dt) <= 0, turn = random() * TWO_PI;
    if (isBeat) small.nextFright = 1 / (beats[0] + (beats[1] - beats[0]) * (1 - left));
    for (let k = 0; k < 27; k++) {
      const high = Math.floor((k % 9) / 3) / 2, at = 4 * (9 * first + k);
      V[at]! += high * swing;
      V[at + 2]! += high * 0.5 * swing;
      if (isBeat) V[at]! += high * jumps * Math.cos(turn), (V[at + 1]! += 1.6 * high * jumps), (V[at + 2]! += high * jumps * Math.sin(turn));
    }
  }

  /** The last cells of the snake go their own way. */
  function letGo(truth: Truth): void {
    const count = cells % 2 ? 1 : 2;
    const small = take();
    const from = cells - count;
    if (small) {
      small.kind = "piece";
      small.life = between(FEEL.piece.life);
      const middle = 0.5 * (behind[from]! + behind[cells]!);
      small.shown.id = --pieceIds;
      small.shown.colour = truth.colours[clamp(Math.floor(middle), 0, truth.colours.length - 1)] ?? 0;
      let wide = 0;
      for (let i = from; i < cells; i++) wide += width[i]! / count;
      small.size[0] = (CELL * count) / 2;
      small.size[1] = small.size[2] = CELL * wide;
      let cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < 27; k++) {
        const u = (Math.floor(k / 9) * count) / 2, a = 4 * (9 * (from + Math.floor(u)) + (k % 9)), b = 4 * (9 * (from + Math.ceil(u)) + (k % 9)), at = 4 * (9 * small.first + k);
        for (let d = 0; d < 3; d++) {
          X[at + d] = 0.5 * (X[a + d]! + X[b + d]!);
          V[at + d] = 0.5 * (V[a + d]! + V[b + d]!);
        }
        cx += X[at]! / 27, cy += X[at + 1]! / 27, cz += X[at + 2]! / 27;
      }
      const turn = random() * TWO_PI, aside = FEEL.piece.aside * (0.4 + 0.6 * random()), up = between(FEEL.piece.up);
      const [sx, sy, sz] = [0, 0, 0].map(() => (random() * 2 - 1) * FEEL.piece.spin) as [number, number, number];
      for (let k = 0; k < 27; k++) {
        const at = 4 * (9 * small.first + k), dx = X[at]! - cx, dy = X[at + 1]! - cy, dz = X[at + 2]! - cz;
        V[at]! += Math.cos(turn) * aside + sy * dz - sz * dy;
        V[at + 1]! += up + sz * dx - sx * dz;
        V[at + 2]! += Math.sin(turn) * aside + sx * dy - sy * dx;
      }
      for (let s = 0; s < 3; s++) guides.fill(0, GUIDE * (small.first + s), GUIDE * (small.first + s + 1)), (guides[GUIDE * (small.first + s) + 9] = 1);
      weighSmall(small);
    }
    cells = from;
    if (cells < 2) cells = 0;
    else ringsAnew();
  }

  function agePiece(small: Small, dt: number): void {
    const left = small.life - small.age, { swell } = FEEL.piece;
    // It grows round, and at the end it takes a breath and is gone.
    const goal = Math.cbrt(small.size[0] * small.size[1] * small.size[2]);
    if (left > swell) for (let d = 0; d < 3; d++) small.size[d]! += (goal - small.size[d]!) * Math.min(1, dt * 7);
    else for (let d = 0; d < 3; d++) small.size[d]! *= 1 + dt * 4;
    weighSmall(small);
    if (left <= 0) drop(small);
  }

  // ---- What the others see

  const weight = [0, 0, 0, 0], change = [0, 0, 0, 0], slices = [0, 0, 0, 0];
  const nodes = new Float32Array(9);
  const point = new Float32Array(3), aheadAt = new Float32Array(3);

  /** A point of the snake: `u` slices behind the nose, across and up from -1 to 1. */
  function pointAt(u: number, across: number, up: number, out: Float32Array, ahead?: Float32Array): void {
    place(u, cells, slices, weight, change);
    blend(across, up, nodes);
    out.fill(0);
    ahead?.fill(0);
    for (let s = 0; s < 4; s++)
      for (let k = 0; k < 9; k++) {
        const at = 4 * (9 * slices[s]! + k), w = weight[s]! * nodes[k]!, c = change[s]! * nodes[k]!;
        for (let d = 0; d < 3; d++) {
          out[d]! += X[at + d]! * w;
          if (ahead) ahead[d]! -= X[at + d]! * c;
        }
      }
  }

  function tellSpine(dt: number): void {
    for (let i = 0; i <= cells; i++) {
      let vx = 0, vz = 0;
      for (let k = 0; k < 9; k++) vx += V[4 * (9 * i + k)]! / 9, vz += V[4 * (9 * i + k) + 2]! / 9;
      const ax = guides[GUIDE * i + 4]!, az = guides[GUIDE * i + 5]!;
      const now = clamp(((vx - lastSpeed[2 * i]!) * ax + (vz - lastSpeed[2 * i + 1]!) * az) / dt, -400, 400);
      sway[i]! += (now - sway[i]!) * (1 - Math.exp(-dt * 45));
      lastSpeed[2 * i] = vx;
      lastSpeed[2 * i + 1] = vz;
    }
    const count = Math.max(0, 2 * (cells - 1) + 1);
    for (let i = 0; i < count; i++) {
      const u = 1 + i / 2, a = Math.floor(u), b = Math.min(cells, Math.ceil(u)), at = 4 * i;
      pointAt(u, 0, 0, point);
      spine.set(point, at);
      const wide = (s: number) => Math.hypot(X[36 * s + 20]! - X[36 * s + 12]!, X[36 * s + 21]! - X[36 * s + 13]!, X[36 * s + 22]! - X[36 * s + 14]!) / 2;
      spine[at + 3] = 0.5 * (wide(a) + wide(b)) * (u === cells ? 0.4 : 1);
      spineSway[i] = 0.5 * (sway[a]! + sway[b]!);
      const from = a === b ? a - 1 : a, to = a === b ? Math.min(cells, a + 1) : b, p = 36 * from + 16, q = 36 * to + 16;
      const now = Math.hypot(X[p]! - X[q]!, X[p + 1]! - X[q + 1]!, X[p + 2]! - X[q + 2]!);
      spineStretch[i] = now / Math.max(0.05, behind[to]! - behind[from]!);
    }
    body.spineCount = count;
  }

  function tellFace(): void {
    const angle = 0.86, u = 0.74, out = Math.sqrt(1 - (1 - u) ** 2);
    pointAt(u, -Math.sin(angle) * out, Math.cos(angle) * out, face.left);
    pointAt(u, Math.sin(angle) * out, Math.cos(angle) * out, face.right, face.ahead);
    pointAt(u, 0, 0, point, aheadAt);
    const size = Math.hypot(aheadAt[0]!, aheadAt[1]!, aheadAt[2]!) || 1;
    for (let d = 0; d < 3; d++) face.ahead[d] = aheadAt[d]! / size;
    // Up is square to ahead and to the line between the eyes.
    const [ax, ay, az] = face.ahead as unknown as [number, number, number];
    const ex = face.right[0]! - face.left[0]!, ey = face.right[1]! - face.left[1]!, ez = face.right[2]! - face.left[2]!;
    const ux = ey * az - ez * ay, uy = ez * ax - ex * az, uz = ex * ay - ey * ax, up = Math.hypot(ux, uy, uz) || 1;
    face.up[0] = ux / up;
    face.up[1] = uy / up;
    face.up[2] = uz / up;
  }

  /** Slabs that share no slice, four at a time. */
  function sortSlabs(): void {
    let n = 0;
    const fill = () => {
      while (n % 4) order[n++] = NOTHING;
    };
    for (let parity = 0; parity < 2; parity++) {
      for (let i = parity; i < cells; i += 2) order[n++] = i;
      fill();
    }
    for (let part = 0; part < 2; part++) {
      for (const { first } of smalls) order[n++] = first + part;
      fill();
    }
    counts[Settings.slabs] = n;
  }

  const body: Writable<SnakeBody> = {
    skin, spine, spineCount: 0, spineSway, spineStretch, face, pieces, touches,
    step(dt, truth, lumps, events) {
      touches.length = 0;
      if (!(dt > 0)) return;
      dt = Math.min(dt, 1 / 20);
      time += dt;
      const { head, dish } = truth;
      const jump = Math.hypot(head.x - wasX, head.z - wasZ);
      let isNew = !cells && !letting.isOn;
      for (const event of events) if (event.kind === "start") isNew ||= jump > 1;
      if (truth.phase === "waiting" || truth.phase === "running") isNew ||= letting.isOn || truth.length < length - 0.01 || jump > 1 + 60 * dt;
      if (isNew) {
        for (const small of [...smalls]) drop(small);
        layDown(truth);
        // It comes back small and jumps up to its size.
        if (truth.phase === "running") birth.is = -FEEL.birth.from, felt[1]! += FEEL.birth.up;
        wasX = head.x, wasZ = head.z, wasHeading = head.heading;
      }

      for (const event of events) {
        if (event.kind === "gulp") for (const small of smalls) if (small.kind === "fruit" && small.shown.id === event.fruit.id) small.kind = "swallowed", (small.age = 0), (small.radius = Math.min(small.radius, FEEL.fruit.most));
        if (event.kind === "melted") for (const small of smalls) if (small.kind === "fruit" && small.shown.id === event.fruit.id) small.kind = "melted", (small.age = 0);
        if (event.kind === "bitten") {
          const parts = Math.ceil(cells / 2), whole = Math.max(0.3, event.time - 0.28);
          letting.isOn = true;
          letting.next = FEEL.piece.first;
          letting.every = (whole - FEEL.piece.first) / parts;
          // The fruit that nobody ate goes along with the rest.
          for (const small of smalls) if (small.kind === "fruit") small.life = small.age + 0.6 * event.time;
        }
      }
      const { fruit, treat } = truth;
      if (!letting.isOn) for (const meal of [fruit, treat]) {
        if (!meal || smalls.some(({ kind, shown }) => kind === "fruit" && shown.id === meal.id)) continue;
        for (const small of [...smalls]) if (small.kind === "fruit" && small.shown.id !== fruit?.id && small.shown.id !== treat?.id) drop(small);
        serve(meal, truth.phase === "running");
      }

      if (letting.isOn) {
        for (letting.next -= dt; letting.next <= 0 && cells > 0; letting.next += letting.every) letGo(truth);
      } else {
        const want = Math.min(LONGEST, Math.round((truth.length + 0.5) / CELL)), before = cells;
        length = truth.length;
        while (cells < want) addCell();
        if (cells !== before) ringsAnew();
        for (let i = Math.max(0, cells - 12); i < cells; i++) grown[i] = Math.min(1, grown[i]! + (1.03 - grown[i]!) * (1 - Math.exp(-dt / FEEL.grow)));
      }
      if (cells) {
        chew(truth, events, dt);
        if (!letting.isOn) touch(truth, dt), holdWide(dt);
        for (const event of events) if (event.kind === "best" || event.kind === "thrown" || (event.kind === "gulp" && isFeast(event.fruit))) wave = event.kind === "gulp" ? -4 : -1;
        wave += FEEL.best.speed * dt;
        shapeSnake(truth, letting.isOn ? [] : lumps, dt);
        const speed = letting.isOn ? 0 : head.speed;
        for (let i = 0; i <= cells; i++) guideTo(truth, i, speed);
        if (!letting.isOn) {
          shiverOn(truth, events, dt);
          for (const event of events) if (event.kind === "grown") flick(event.big);
        }
      }
      for (let i = smalls.length - 1; i >= 0; i--) {
        const small = smalls[i]!;
        small.age += dt;
        if (small.kind === "piece") agePiece(small, dt);
        else leadFruit(small, truth, dt);
      }

      chainPlace[0] = 0;
      chainPlace[1] = cells ? cells + 1 : 0;
      chains[2] = 0;
      chains[3] = 1;
      counts[Settings.chains] = smalls.reduce((most, { slot }) => Math.max(most, slot), 0) + 1;
      settings[Settings.dish] = dish.halfWidth;
      settings[Settings.dish + 1] = dish.halfDepth;
      settings[Settings.dish + 2] = dish.corner;
      settings.set([wasX, wasZ, Math.cos(wasHeading), Math.sin(wasHeading)], Settings.headFrom);
      settings.set([head.x, head.z, Math.cos(head.heading), Math.sin(head.heading)], Settings.headTo);
      counts[Settings.led] = cells && !letting.isOn ? 1 : 0;
      wasX = head.x, wasZ = head.z, wasHeading = head.heading;
      sortSlabs();
      if (isStill) {
        kernel.run(260, 1 / FEEL.rate);
        for (let i = 0; i <= cells; i++) V.fill(0, 36 * i, 36 * (i + 1));
        isStill = false;
      }
      const steps = Math.max(2, Math.round(dt * FEEL.rate));
      kernel.run(steps, dt / steps);

      if (cells) {
        kernel.skin(0, rings, 0, 0);
        tellSpine(dt);
        tellFace();
        openMouth();
      } else {
        skin.vertices = skin.indices = body.spineCount = 0;
      }
      for (const { first, slot, kind } of smalls)
        kernel.skin(kind === "piece" ? CHUNK_RINGS : BALL_RINGS, SMALL_RINGS, first, SNAKE_POINTS + (slot - 1) * SMALL_POINTS);
      for (let i = 0; i < counts[Settings.touches]!; i++) {
        const at = TOUCH * i, touch = touchPool[i]!;
        touch.x = kernel.touches[at]!;
        touch.y = kernel.touches[at + 1]!;
        touch.z = kernel.touches[at + 2]!;
        touch.speed = kernel.touches[at + 3]!;
        touch.against = AGAINST[kernel.touches[at + 4]!]!;
        touches.push(touch);
      }
    },
  };
  return body;
}
