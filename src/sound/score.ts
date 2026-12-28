import type { GameEvent, Lump, SnakeBody, Truth } from "../contract";
import { FEEL } from "../body/feel";
import { HOLD, seenAt } from "../body/gulp";
import { voices } from "./voices";

const major = [0, 2, 4, 7, 9], minor = [0, 3, 5, 7, 10];
const shimmer = [5, 7, 8, 6];
const places = [
  { root: 293.665, scale: major },
  { root: 246.942, scale: minor },
  { root: 195.998, scale: major },
  { root: 220, scale: major },
  { root: 329.628, scale: major },
];

function pitch(place: number, degree: number) {
  const { root, scale } = places[place];
  const octave = Math.floor(degree / 5);
  return root * 2 ** (octave + scale[degree - octave * 5] / 12);
}

export function score(ctx: BaseAudioContext) {
  const band = voices(ctx);
  let place = -1, time = 0, nextRub = 0, nextBubble = 0, deepest = 0;
  let coil = false, pressedX = 0;
  let wave: { start: number; next: number; best: boolean; place: number } | undefined;
  let release: ((at: number) => void) | undefined;
  let ending: { elapsed: number; duration: number; next: number; positions: Float32Array } | undefined;
  const tune: { time: number; x: number; f: number; gain: number; attack: number; decay: number }[] = [];

  function clear(at: number, immediate = false) {
    band.stop(at, immediate);
    wave = release = ending = undefined;
    coil = false;
    place = -1;
    nextBubble = nextRub = deepest = tune.length = 0;
  }

  function chord(degrees: number[], delay: number, spacing: number, level: number, attack: number, decay: number) {
    degrees.forEach((d, i) => tune.push({
      time: time + delay + i * spacing, x: (i % 2 ? 1 : -1) * (.23 + i * .07),
      f: pitch(place, d), gain: level, attack, decay,
    }));
  }

  function hear(at: number, dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, events: readonly GameEvent[], previous: Truth["phase"]) {
    time += dt;
    const width = truth.dish.halfWidth;
    if (place < 0) place = Math.min(4, Math.floor(truth.length / 25));
    const head = .58 * truth.head.x / width;
    function along(distance: number) {
      const i = Math.min(body.spineCount - 1, Math.round(distance * 4));
      return i < 0 ? head : .72 * body.spine[4 * i] / width;
    }

    for (const event of events) {
      switch (event.kind) {
        case "start":
          clear(at);
          place = Math.min(4, Math.floor(truth.length / 25));
          if (previous === "bitten" || previous === "over") band.again(at, head);
          break;
        case "gulp": {
          const degree = Math.round(truth.heat * 8);
          band.bite(at, head, pitch(place, degree), event.fruit.big);
          if (event.fruit.big) wave = { start: time + HOLD, next: 0, best: false, place };
          if (event.fruit.rare) chord([0, 1, 2, 3, 4, 5, 6, 7, 8], .084, .066, .095, .009, .094);
          nextBubble = time + .087;
          break;
        }
        case "grown": {
          // When the head reaches the top note, let the colour answer at the tail.
          const answer = truth.heat < .95 ? 0 : [0, 3, -2, 2, 0, 3][event.colour] ?? 0;
          band.tail(at, along(truth.length), pitch(place, answer), event.big);
          break;
        }
        case "best":
          if (wave && wave.start > time) wave.best = true;
          else wave = { start: time, next: 0, best: true, place };
          break;
        case "place":
          place = event.step;
          chord([-5, -2, 0, place === 1 ? 1 : 2, 3], .012, .076, .108, .165, .37);
          break;
        case "press":
          release?.(at);
          release = band.press(at, head, event.against === "rim");
          break;
        case "escaped":
          release?.(at);
          release = undefined;
          if (!coil) band.slip(at, head, deepest);
          break;
        case "bitten": {
          release?.(at);
          release = undefined;
          wave = undefined;
          tune.length = 0;
          // The spine disappears as the jellies break away. Keep the whole path for the count.
          const count = Math.max(4, truth.score + 1);
          const positions = Float32Array.from({ length: count }, (_, i) => along(truth.length * (1 - i / (count - 1))));
          ending = { elapsed: 0, duration: event.time, next: 0, positions };
          break;
        }
        case "over":
          ending = undefined;
          if (event.isBest) chord([0, 2, 3, 5], .015, .087, .148, .017, .22);
          else chord([-5, -2, 0], .012, .062, .123, .053, .2);
          break;
      }
    }

    if (truth.phase === "running") {
      const { press } = truth;
      if (press.against !== "none") {
        const self = press.against === "self";
        if (coil !== self) deepest = 0;
        coil = self;
        if (press.depth > deepest) {
          pressedX = .72 * press.x / width;
          deepest = press.depth;
        }
      }
      // A coil can spring free without crossing the rules' threshold for a press event.
      if (press.depth <= .12) {
        if (coil && deepest > .12) band.recoil(at, pressedX, deepest);
        deepest = 0;
        coil = false;
      }

      if (wave) {
        const distance = (time - wave.start) * FEEL.best.speed - 1;
        const landed = distance >= truth.length;
        const spacing = wave.best ? Math.max(3.5, truth.length / 7) : 3.5;
        if (landed) {
          band.glint(at, along(truth.length), pitch(wave.place, wave.best ? 8 : 5), wave.best ? .123 : .078);
          wave = undefined;
        } else if (distance >= spacing * wave.next && distance < truth.length - 1.8) {
          const degree = wave.best ? 1 + Math.floor(7 * distance / truth.length) : shimmer[wave.next % shimmer.length];
          band.glint(at, along(distance), pitch(wave.place, degree), wave.best ? .099 : .063);
          wave.next++;
        }
      }
      if (time >= nextRub && !release) {
        let speed = .3, x = 0;
        for (const touch of body.touches) {
          if (touch.against === "self" && touch.speed > speed) {
            speed = touch.speed;
            x = touch.x;
          }
        }
        if (speed > .3) {
          band.rub(at, .62 * x / width, Math.min(1, speed * .35));
          nextRub = time + .136;
        }
      }
      if (time >= nextBubble && lumps.length) {
        // One moving pocket of air leaves room for the next bite, even in a crowded coil.
        let front = lumps[0];
        for (const lump of lumps) if (lump.at > front.at) front = lump;
        const distance = seenAt(front), p = distance / truth.length;
        if (p > .12 && p < .91) {
          const size = .72 + Math.random() * .61;
          const f = ((front.big ? 114 : 152) + 55 * p) / size;
          band.travel(at, along(distance), f, (front.big ? .061 : .042) * size);
          nextBubble = time + .067 + .134 * Math.random() ** 2;
        }
      }
    }

    if (ending) {
      const { positions, next } = ending, count = positions.length;
      ending.elapsed += dt;
      const i = Math.min(count - 1, Math.floor(count * (ending.elapsed / ending.duration)));
      if (i >= next) {
        const progress = i / (count - 1);
        band.pop(at, positions[i], pitch(place, 8 - Math.round(progress * 10)), .226 * Math.min(1, Math.sqrt(18 / count)));
        ending.next = i + 1;
      }
    }

    for (let i = tune.length - 1; i >= 0; i--) {
      const note = tune[i];
      if (note.time > time + .033) continue;
      band.note(at + Math.max(0, note.time - time), note.x, note.f, note.gain, note.attack, note.decay);
      tune.splice(i, 1);
    }
    return band.until;
  }

  return { hear, clear };
}
