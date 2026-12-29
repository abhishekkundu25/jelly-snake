import type { Dish, Fruit, GameEvent, GamePhase, Lump, Rules, Truth, Wish } from "../contract.ts";
import { createDish, fromEdge } from "./dish.ts";
import { NUMBERS } from "./numbers.ts";
import { createRandom } from "./random.ts";
import { measureRoom, type Room } from "./room.ts";
import { createTrail, FINE } from "./trail.ts";
import { treatAt } from "./treat.ts";

export { clampInto } from "./dish.ts";
export { NUMBERS } from "./numbers.ts";

const TICK = 1 / 240;
const SPACING = 1 / 8;
const COARSE = SPACING / FINE;
/** The way goes on so far behind the tail. */
const BEYOND = 3;

export interface RulesOptions {
  readonly seed: number;
  /** The shape of the screen: how much wider than high. */
  readonly aspect?: number;
  /** Where no fruit may lie, because something else is shown there: from and to, as parts of the field from 0 to 1. */
  readonly taken?: readonly Taken[];
  /** The first bite at an edge only throws back. */
  readonly spares?: boolean;
  readonly best?: number;
  /** To look at long snakes. */
  readonly length?: number;
  /** The first treat is one for whoever has never seen any. */
  readonly learns?: boolean;
  /** To look at a treat: one lies there from the start. */
  readonly treated?: boolean;
}

export interface Taken { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }

type Writable<T> = { -readonly [K in keyof T]: T[K] };

export const wrap = (angle: number) => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

export function createRules(options: RulesOptions): Rules {
  const { aspect = 1.6, taken = [] } = options, dish: Dish = createDish(aspect), upright = aspect < 1;
  const { start, speed: pace, turn, press: PRESS, fruit: FRUIT, treat: TREAT, lump: LUMP, heat: HEAT, letGo } = NUMBERS;
  const firstLength = Math.min(NUMBERS.longest, Math.max(start.length, Math.round(options.length ?? start.length)));
  const trail = createTrail();

  const head = { x: 0, z: 0, heading: 0, speed: 0 };
  const press: Writable<Truth["press"]> = { depth: 0, against: "none", x: 0, z: 0 };
  const lumps: (Writable<Lump> & { readonly gain: number })[] = [];
  const colours: number[] = [];
  const truth: Writable<Truth> = {
    phase: "waiting", dish, way: new Float32Array(2 * Math.ceil((NUMBERS.longest + BEYOND) / SPACING + 1)), count: 0, spacing: SPACING, head,
    length: 0, score: 0, best: options.best ?? 0, heat: 0, colours, fruit: null, treat: null, press,
  };
  let random = createRandom(options.seed), told: GameEvent[] = [], heard: GameEvent[] = [];
  let x = 0, z = 0, heading = 0, movedX = 0, movedZ = 0;
  /** What the rules hold for the body: a new tail grows into it, so that nobody is bitten by a place that was free just now. */
  let solid = 0;
  let owed = 0, deepFor = 0, isPressed = false, rolledFor = 0, thrownFor = 0, thrownTo = 0, edgeX = 0, edgeZ = 0, isSpared = options.spares ?? false, latelyX = 0, latelyZ = 0, eaten = 0, ids = 0, retryIn = 0, ending = 0;
  let hot = 0, sinceBite = Infinity, hasPassed = false;
  /** What fruits have given, which is what makes longer and faster. */
  let fed = 0;
  /** The treat: its colour, since when it lies there, how much slower it melts, and for how long a place is still looked for. */
  let sweet = 0, treatAge = 0, slower = 1, treatDue = 0, isLearning = options.learns ?? false;
  const treat: Writable<Fruit> = { id: 0, x: 0, z: 0, colour: 0, rare: false, ...treatAt(0) };

  const speedNow = () => start.speed + (pace.top - start.speed) * (1 - Math.exp(-fed / pace.over));

  function layOut(): void {
    // As if it had swum here: straight, or to and fro if it is long.
    const points: number[] = [];
    if (firstLength <= 12) {
      for (let s = firstLength + BEYOND; s > 0; s -= FINE) points.push(2 - start.length - s, 0);
      points.push(2 - start.length, 0);
    } else {
      const half = dishLong() / 2 - 3.2, lane = 1.7;
      let px = -half, pz = dishShort() / 2 - 1.4, way = 1, gone = 0;
      const whole = firstLength + BEYOND;
      while (gone < whole) {
        if (px * way < half) px += way * FINE, points.push(px, pz), gone += FINE;
        else {
          const steps = Math.round((Math.PI * lane) / 2 / FINE);
          for (let i = 1; i <= steps && gone < whole; i++, gone += FINE)
            points.push(px + way * Math.sin((i / steps) * Math.PI) * (lane / 2), pz - (lane / 2) * (1 - Math.cos((i / steps) * Math.PI)));
          pz -= lane;
          way = -way;
        }
      }
    }
    const turned = (i: number): [number, number] => (upright ? [points[i + 1]!, -points[i]!] : [points[i]!, points[i + 1]!]);
    trail.clear(...turned(0));
    for (let i = 2; i < points.length; i += 2) trail.go(...turned(i));
    [x, z] = turned(points.length - 2);
    const [beforeX, beforeZ] = turned(points.length - 4);
    heading = Math.atan2(z - beforeZ, x - beforeX);
  }
  const dishLong = () => 2 * Math.max(dish.halfWidth, dish.halfDepth);
  const dishShort = () => 2 * Math.min(dish.halfWidth, dish.halfDepth);

  /** Half the width of the body so far behind the head. */
  const halfAt = (behind: number) => 0.5 * Math.min(1, PRESS.tip + ((1 - PRESS.tip) * (solid - behind)) / PRESS.taper);

  /** Where the head is pressed by its own body, at most once from each side. */
  const sides = [{ deep: 0, nx: 0, nz: 0, place: 0 }, { deep: 0, nx: 0, nz: 0, place: 0 }];
  function feelSelf(): void {
    sides[0]!.deep = sides[1]!.deep = 0;
    const last = Math.min(trail.count - 2, Math.floor(solid / FINE));
    const aheadX = Math.cos(heading), aheadZ = Math.sin(heading);
    for (let place = Math.ceil(PRESS.neck / FINE); place < last; place += COARSE) {
      const dx = x - trail.x(place), dz = z - trail.z(place);
      if (dx * dx + dz * dz > 1.2) continue;
      // The nearest place on the line through this place.
      const tx = trail.x(place + 1) - trail.x(place), tz = trail.z(place + 1) - trail.z(place), size = Math.hypot(tx, tz) || 1;
      const along = Math.max(-SPACING / 2, Math.min(SPACING / 2, (dx * tx + dz * tz) / size));
      const nx = dx - (along * tx) / size, nz = dz - (along * tz) / size, near = Math.hypot(nx, nz) || 1e-6;
      const deep = 0.5 + halfAt(place * FINE + trail.since) - near;
      const side = sides[aheadX * nz - aheadZ * nx > 0 ? 0 : 1]!;
      if (deep > side.deep) side.deep = deep, side.nx = nx / near, side.nz = nz / near, side.place = place;
    }
  }

  function serve(px: number, pz: number): void {
    const nth = eaten % FRUIT.radii.length, big = nth === FRUIT.radii.length - 1;
    const before = lumps[0]?.colour ?? colours.at(-1);
    let colour: number;
    do colour = Math.floor(random() * FRUIT.colours);
    while (colour === before);
    const rare = !big && eaten >= FRUIT.rareAfter && random() * FRUIT.rare < 1;
    truth.fruit = { id: ++ids, x: px, z: pz, radius: FRUIT.radii[nth]!, colour, big, rare };
    told.push({ kind: "fruit", fruit: truth.fruit });
  }

  /** Where the body is, x and z in turn, and how far it is to everywhere. */
  function lookAround(): { body: number[]; room: Room } {
    const body: number[] = [];
    const every = Math.round(0.5 / FINE);
    for (let i = 0; i * FINE < truth.length + 1 && i < trail.count; i += every) body.push(trail.x(i), trail.z(i));
    // What lies right behind the head must not lock it in.
    return { body, room: measureRoom(dish, body.slice(6), 0.95, x, z) };
  }
  function nearest(body: readonly number[], px: number, pz: number): number {
    let near = Infinity;
    for (let i = 0; i < body.length; i += 2) near = Math.min(near, (body[i]! - px) ** 2 + (body[i + 1]! - pz) ** 2);
    return Math.sqrt(near);
  }

  function findPlace(): void {
    const radius = FRUIT.radii[eaten % FRUIT.radii.length]!;
    const { body, room: { far, x: cellX, z: cellZ } } = lookAround();
    // The first ones lie in the open and near by, later ones wherever there is room.
    const ease = Math.max(0, 1 - eaten / 12), [least, most] = eaten < 5 ? FRUIT.near : FRUIT.far;
    for (const strict of [1, 0.6, 0.25, 0]) {
      const choices: number[] = [];
      for (let cell = 0; cell < far.length; cell++) {
        const swim = far[cell]!, px = cellX(cell), pz = cellZ(cell);
        // At last it may also lie where there is no way to just now: the snake moves on and opens one.
        if (strict ? swim > most / strict || swim < least * (0.6 + 0.4 * strict) : Math.hypot(px - x, pz - z) < least) continue;
        if (Math.abs(wrap(Math.atan2(pz - z, px - x) - heading)) > Math.PI - 1.6 * ease * strict) continue;
        if (fromEdge(dish, px, pz) < radius + 0.3 + (FRUIT.inside + 0.6 * ease) * strict) continue;
        if (taken.some((part) => isUnder(part, px, pz, radius + 0.2))) continue;
        if (truth.treat && Math.hypot(treat.x - px, treat.z - pz) < radius + TREAT.radius + TREAT.apart * strict) continue;
        if (nearest(body, px, pz) >= radius + 0.5 + (0.35 + 0.6 * ease) * strict) choices.push(cell);
      }
      if (!choices.length) continue;
      const cell = choices[Math.floor(random() * choices.length)]!;
      return serve(cellX(cell), cellZ(cell));
    }
    retryIn = 0.15;
  }

  /** Drops a treat on the far side, beside the own body or near an edge, wherever one gets to and away from again. Tells whether there was such a place. */
  function dropTreat(): boolean {
    const { radius, first } = TREAT, { body, room } = lookAround(), [least, most] = isLearning ? first.far : TREAT.far, { fruit } = truth;
    const choices: { cell: number; near: number; inside: number }[] = [];
    for (let cell = 0; cell < room.far.length; cell++) {
      const swim = room.far[cell]!, px = room.x(cell), pz = room.z(cell);
      if (swim < least || swim > most) continue;
      const inside = fromEdge(dish, px, pz) - radius, near = nearest(body, px, pz) - radius - 0.5;
      if (inside < TREAT.inside || near < TREAT.clear) continue;
      if (fruit && Math.hypot(fruit.x - px, fruit.z - pz) < radius + fruit.radius + TREAT.apart) continue;
      if (taken.some((part) => isUnder(part, px, pz, radius + 0.2))) continue;
      choices.push({ cell, near, inside });
    }
    const easy = ({ cell, near, inside }: (typeof choices)[number]) => near > first.clear && inside > first.inside && Math.abs(wrap(Math.atan2(room.z(cell) - z, room.x(cell) - x) - heading)) < first.turn;
    const tempting = [({ near }: (typeof choices)[number]) => near < TREAT.beside, ({ inside }: (typeof choices)[number]) => inside < TREAT.beside, ({ cell }: (typeof choices)[number]) => room.far[cell]! > TREAT.away];
    const wanted = choices.filter(isLearning ? easy : tempting[Math.floor(random() * tempting.length)]!);
    let cell = -1;
    // Where one gets out again takes longest to find out, so only of those that chance picks.
    for (const from of [wanted, choices]) while (cell < 0 && from.length) {
      const [{ cell: one }] = from.splice(Math.floor(random() * from.length), 1) as [(typeof choices)[number]];
      if (openAround(room, room.x(one), room.z(one)) >= TREAT.open) cell = one;
    }
    if (cell < 0) return false;
    slower = isLearning ? first.slower : 1;
    isLearning = false;
    treatAge = -TREAT.drops;
    Object.assign(treat, { id: ++ids, x: room.x(cell), z: room.z(cell), colour: sweet });
    truth.treat = treat;
    Object.assign(treat, treatAt(treatAge / slower));
    told.push({ kind: "treat", fruit: asNow() });
    return true;
  }
  /** Which part of what lies around a place the snake can get to. */
  function openAround(room: Room, px: number, pz: number): number {
    const PLACES = 24;
    let open = 0;
    for (let i = 0; i < PLACES; i++) {
      const angle = (2 * Math.PI * i) / PLACES, far = i % 2 ? TREAT.around : 0.6 * TREAT.around, ax = px + far * Math.cos(angle), az = pz + far * Math.sin(angle);
      if (fromEdge(dish, ax, az) > 0.5 && room.far[room.at(ax, az)]! < Infinity) open++;
    }
    return open / PLACES;
  }

  /** It as it is now, for whoever is told of it. */
  const asNow = (): Fruit => ({ ...treat, treat: { ...treat.treat! } });

  function enjoy(): void {
    if (treatDue > 0 && !truth.treat) {
      const before = Math.ceil(treatDue / TREAT.again);
      treatDue -= TICK;
      if (treatDue <= TREAT.looks && Math.ceil(treatDue / TREAT.again) !== before && dropTreat()) treatDue = 0;
    }
    if (!truth.treat) return;
    treatAge += TICK;
    Object.assign(treat, treatAt(treatAge / slower));
    if (treatAge >= TREAT.melts * slower) {
      truth.treat = null;
      told.push({ kind: "melted", fruit: asNow() });
    } else if (treatAge >= 0 && Math.hypot(treat.x - x, treat.z - z) <= treat.radius + FRUIT.reach) {
      truth.treat = null;
      swallow(asNow(), treat.treat!.worth, 0);
    }
  }

  function isUnder({ left, top, right, bottom }: Taken, px: number, pz: number, around: number): boolean {
    const u = px + dish.halfWidth, v = pz + dish.halfDepth, wide = 2 * dish.halfWidth, deep = 2 * dish.halfDepth;
    return u > left * wide - around && u < right * wide + around && v > top * deep - around && v < bottom * deep + around;
  }

  function steer(wish: Wish, speed: number): void {
    if (thrownFor > 0) wish = { x: Math.cos(thrownTo), z: Math.sin(thrownTo) };
    if (!wish) return;
    let off = wrap(Math.atan2(wish.z, wish.x) - heading);
    if (Math.abs(off) > NUMBERS.back) off = Math.abs(off) * (roomBeside(1) >= roomBeside(-1) ? 1 : -1);
    const most = (speed / turn) * TICK;
    heading = wrap(heading + Math.max(-most, Math.min(most, off)));
  }

  /** How free it is where a U-turn to this side would end. */
  function roomBeside(side: 1 | -1): number {
    const px = x - Math.sin(heading) * side * 2 * turn, pz = z + Math.cos(heading) * side * 2 * turn;
    let room = Math.min(3, fromEdge(dish, px, pz) + 0.5);
    for (let i = Math.ceil(PRESS.neck / FINE); i * FINE < solid && i < trail.count; i += 2 * COARSE) room = Math.min(room, Math.hypot(trail.x(i) - px, trail.z(i) - pz));
    return room;
  }

  function yieldAt(place: number, byX: number, byZ: number): void {
    // The edge holds it.
    if (fromEdge(dish, trail.x(place) + byX, trail.z(place) + byZ) < 0.5) return;
    trail.shove(place, Math.round(PRESS.yieldsOver / FINE), PRESS.yieldsMost, byX, byZ);
  }

  /** Whoever does not steer is led along by what the head slides on. */
  function follow(nx: number, nz: number): void {
    const into = -(Math.cos(heading) * nx + Math.sin(heading) * nz);
    if (into <= 0 || into > PRESS.leadsTo) return;
    const side = Math.sign(Math.cos(heading) * nz - Math.sin(heading) * nx) || 1;
    heading = wrap(heading + side * Math.min(into, PRESS.leads * TICK));
  }

  /** Along the edge and away from it, to the side it was going to, or where there is more room. */
  function throwBack(): void {
    const { time, angle } = PRESS.thrown, along = Math.sin(heading) * edgeX - Math.cos(heading) * edgeZ;
    const side = Math.abs(along) > 0.2 ? Math.sign(along) : roomBeside(1) >= roomBeside(-1) ? 1 : -1;
    // The way inwards, turned towards that side.
    thrownTo = Math.atan2(edgeZ, edgeX) + side * (Math.PI / 2 - angle);
    thrownFor = time;
    deepFor = rolledFor = 0;
    isSpared = false;
    told.push({ kind: "thrown" });
  }

  function move(speed: number, isSteered: boolean): void {
    const beforeX = x, beforeZ = z;
    if (thrownFor > 0) {
      const away = PRESS.thrown.speed * (thrownFor / PRESS.thrown.time) * TICK;
      x += Math.cos(thrownTo) * away;
      z += Math.sin(thrownTo) * away;
      thrownFor -= TICK;
    }
    x += Math.cos(heading) * speed * TICK;
    z += Math.sin(heading) * speed * TICK;
    feelSelf();
    // Pushed back the harder the deeper: at a flat angle it comes to rest above `deep` and slides on.
    const back = (speed * PRESS.slides) / PRESS.deep;
    /** The deepest of all, and of what can be bitten. */
    let deepest = 0, hardest = 0, long: number = PRESS.long, isAtEdge = false;
    press.against = "none";
    const push = (deep: number, nx: number, nz: number, against: "rim" | "self", place: number) => {
      if (deep <= 0) return;
      const out = (deep > PRESS.stop ? speed : back * deep) * TICK, given = against === "self" ? PRESS.yields : 0;
      x += nx * out * (1 - given);
      z += nz * out * (1 - given);
      if (given) yieldAt(place, -nx * out * given, -nz * out * given);
      if (!isSteered) follow(nx, nz);
      if ((against === "rim" || place * FINE >= PRESS.soft) && deep - out > hardest) {
        hardest = deep - out;
        long = against === "rim" ? PRESS.longAtEdge : PRESS.long;
        isAtEdge = against === "rim";
        if (isAtEdge) (edgeX = nx), (edgeZ = nz);
      }
      if (deep - out <= deepest) return;
      deepest = deep - out;
      press.against = against;
      const half = against === "rim" ? 0.5 - deepest : 0.5 - deepest / 2;
      press.x = x - nx * half;
      press.z = z - nz * half;
    };
    for (const side of sides) push(side.deep, side.nx, side.nz, "self", side.place);
    push(0.5 - dish.halfWidth + Math.abs(x), -Math.sign(x), 0, "rim", 0);
    push(0.5 - dish.halfDepth + Math.abs(z), 0, -Math.sign(z), "rim", 0);
    movedX = (x - beforeX) / TICK;
    movedZ = (z - beforeZ) / TICK;
    trail.go(x, z);

    const isStopped = hardest > 0 && Math.hypot(movedX, movedZ) < PRESS.stuck * speed;
    if (hardest >= PRESS.deep) deepFor += TICK;
    else if (isStopped) deepFor += (TICK * long) / PRESS.stuckLong;
    else deepFor = Math.max(0, deepFor - 2 * TICK);
    // Where it has been lately, on the whole. Whoever swims on leaves that far behind.
    latelyX += ((x - latelyX) * TICK) / PRESS.lately;
    latelyZ += ((z - latelyZ) * TICK) / PRESS.lately;
    const isRolled = deepest > 0 && Math.hypot(x - latelyX, z - latelyZ) < PRESS.rolledIn;
    rolledFor = Math.max(0, rolledFor + (isRolled ? TICK : -TICK / 4));
    const isBitten = deepFor >= long || rolledFor >= PRESS.rolled;
    press.depth = Math.min(1, 0.75 * Math.min(1, deepest / PRESS.deep) * (hardest > 0 ? 1 : 0.6) + 0.25 * Math.min(1, deepFor / long));
    const { against } = press;
    if (against !== "none" && !isPressed && press.depth > PRESS.told) {
      isPressed = true;
      told.push({ kind: "press", against });
    } else if (isPressed && press.depth < PRESS.free) {
      isPressed = false;
      told.push({ kind: "escaped" });
    }
    if (isBitten && isAtEdge && isSpared) throwBack();
    else if (against !== "none" && isBitten) {
      press.depth = 1;
      truth.phase = "bitten";
      ending = Math.min(letGo.most, letGo.least + letGo.each * truth.length);
      movedX = movedZ = 0;
      told.push({ kind: "bitten", against, time: ending });
    }
  }

  function eat(): void {
    const { fruit } = truth;
    if (!fruit) {
      if ((retryIn -= TICK) <= 0) findPlace();
      return;
    }
    if (Math.hypot(fruit.x - x, fruit.z - z) > fruit.radius + FRUIT.reach) return;
    const worth = fruit.big ? FRUIT.bigWorth : FRUIT.worth;
    eaten++;
    fed += worth;
    truth.fruit = null;
    swallow(fruit, worth, worth);
    findPlace();
    if (eaten % FRUIT.radii.length === TREAT.after) treatDue = TREAT.waits + TREAT.looks;
  }

  /** Down it goes. It is worth so much, and makes longer by `gain`. */
  function swallow(fruit: Fruit, worth: number, gain: number): void {
    truth.score += worth;
    lumps.unshift({ at: 0, radius: fruit.big ? LUMP.big : LUMP.radius, colour: fruit.colour, big: fruit.big, gain });
    told.push({ kind: "gulp", fruit });
    if (sinceBite < HEAT.within) hot = Math.min(HEAT.steps, Math.round(hot) + 1);
    sinceBite = 0;
    if (!hasPassed && truth.best > 0 && truth.score > truth.best) {
      hasPassed = true;
      told.push({ kind: "best" });
    }
  }

  function cool(): void {
    sinceBite += TICK;
    if (sinceBite > HEAT.within) hot = Math.max(0, hot - HEAT.fade * TICK);
    truth.heat = hot / HEAT.steps;
  }

  /** Tells of the last place that lies between these two lengths. */
  function arrive(before: number, now: number): void {
    const step = NUMBERS.places.findLastIndex((at) => before < at && now >= at) + 1;
    if (step) told.push({ kind: "place", step: step as 1 | 2 | 3 | 4 });
  }

  function digest(speed: number): void {
    const quick = Math.max(LUMP.pace * speed, truth.length / LUMP.atMost);
    for (const lump of lumps) lump.at += quick * TICK;
    while (lumps.length && lumps.at(-1)!.at >= truth.length) {
      const { colour, big, gain } = lumps.pop()!;
      arrive(truth.length, truth.length + gain);
      truth.length += gain;
      for (let i = 0; i < gain; i++) colours.push(colour);
      told.push({ kind: "grown", gain, colour, big });
    }
    solid = Math.min(truth.length, solid + 4 * TICK);
    if (truth.length < NUMBERS.longest) return;
    told.push({ kind: "full" });
    finish();
  }

  function finish(): void {
    const { score, best } = truth, isBest = score > best;
    truth.phase = "over";
    truth.fruit = truth.treat = null;
    truth.best = Math.max(best, score);
    told.push({ kind: "over", score, isBest, missing: Math.max(0, best - score + 1) });
  }

  /** What is shown lies up to one tick ahead of what is decided, so that the head moves evenly at any number of pictures. */
  function show(): void {
    const { way } = truth;
    head.x = x + movedX * owed;
    head.z = z + movedZ * owed;
    head.heading = heading;
    head.speed = Math.hypot(movedX, movedZ);
    way[0] = head.x;
    way[1] = head.z;
    const newest = trail.since + head.speed * owed;
    let count = 1;
    for (; count * SPACING < truth.length + BEYOND; count++) {
      const at = (count * SPACING - newest) / FINE, before = Math.floor(at), part = at - before;
      if (before + 1 >= trail.count) break;
      way[count * 2] = trail.x(before) * (1 - part) + trail.x(before + 1) * part;
      way[count * 2 + 1] = trail.z(before) * (1 - part) + trail.z(before + 1) * part;
    }
    truth.count = count;
  }

  function restart(seed: number, go: boolean, colour = sweet): void {
    random = createRandom(seed);
    layOut();
    truth.phase = (go ? "running" : "waiting") satisfies GamePhase;
    truth.length = solid = firstLength;
    truth.score = fed = firstLength - start.length;
    truth.fruit = truth.treat = null;
    sweet = colour;
    treatDue = 0;
    lumps.length = colours.length = 0;
    for (let i = 0; i < firstLength; i++) colours.push(i < start.length ? FRUIT.colours : Math.floor(random() * FRUIT.colours));
    owed = deepFor = eaten = retryIn = movedX = movedZ = 0;
    isPressed = false;
    rolledFor = thrownFor = 0;
    latelyX = x;
    latelyZ = z;
    Object.assign(press, { depth: 0, against: "none" });
    hot = truth.heat = 0;
    sinceBite = Infinity;
    hasPassed = false;
    told.length = 0;
    if (go) told.push({ kind: "start" });
    arrive(0, firstLength);
    if (firstLength === start.length) serve(x + Math.cos(heading) * FRUIT.first, z + Math.sin(heading) * FRUIT.first);
    else findPlace();
    if (options.treated) dropTreat();
    show();
  }

  restart(options.seed, false);
  return {
    truth,
    lumps,
    step(dt, wish) {
      owed += dt;
      while (owed >= TICK) {
        owed -= TICK;
        if (truth.phase === "running") {
          const speed = speedNow();
          steer(wish, speed);
          move(speed, !!wish);
          if (truth.phase !== "running") continue;
          eat();
          enjoy();
          cool();
          digest(speed);
        } else if (truth.phase === "bitten" && (ending -= TICK) <= 0) finish();
      }
      show();
      [told, heard] = [heard, told];
      told.length = 0;
      return heard;
    },
    restart,
  };
}
