import type { GameEvent, Lump, SnakeBody, Truth } from "../contract";
import { voices } from "./voices";

const major = [0, 2, 4, 7, 9], minor = [0, 3, 5, 7, 10];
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
  let release: ((at: number) => void) | undefined;
  let ending: { elapsed: number; next: number; count: number } | undefined;
  const tune: { time: number; x: number; f: number; gain: number; attack: number; decay: number }[] = [];

  function clear(at: number) {
    band.stop(at);
    release = ending = undefined;
    place = -1;
    nextBubble = nextRub = deepest = tune.length = 0;
  }

  function chord(degrees: number[], delay: number, spacing: number, level: number, attack: number, decay: number) {
    degrees.forEach((d, i) => tune.push({
      time: time + delay + i * spacing, x: (i % 2 ? 1 : -1) * (.23 + i * .07),
      f: pitch(place, d), gain: level, attack, decay,
    }));
  }

  function hear(at: number, dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, events: readonly GameEvent[]) {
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
          break;
        case "gulp": {
          const degree = Math.round((truth.heat ?? 0) * 7);
          band.bite(at, head, pitch(place, degree), event.fruit.big);
          if (event.fruit.rare) chord([0, 1, 2, 3, 4, 5, 6, 7], .084, .066, .095, .009, .094);
          nextBubble = time + .087;
          break;
        }
        case "grown":
          band.tail(at, along(truth.length), pitch(place, 0), event.big);
          break;
        case "best":
          chord([2, 3, 5, 7], .085, .068, .108, .043, .19);
          break;
        case "place":
          place = event.step;
          chord([-5, -2, 0, place === 1 ? 1 : 2, 3], .012, .076, .108, .165, .37);
          break;
        case "press":
          release?.(at);
          release = band.press(at, head, event.against === "rim");
          deepest = 0;
          break;
        case "escaped":
          release?.(at);
          release = undefined;
          band.slip(at, head, deepest);
          break;
        case "bitten":
        case "full":
          release?.(at);
          release = undefined;
          tune.length = 0;
          ending = { elapsed: 0, next: 0, count: Math.max(1, Math.round(truth.length)) };
          break;
        case "over":
          ending = undefined;
          if (event.isBest) chord([0, 2, 3, 5], .015, .087, .148, .017, .22);
          else chord([-5, -2, 0], .012, .062, .123, .053, .2);
          break;
      }
    }

    if (truth.phase === "running") {
      deepest = Math.max(deepest, truth.press.depth);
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
        const p = front.at / truth.length;
        if (p > .12 && p < .91) {
          band.travel(at, along(front.at), (front.big ? 112 : 151) + 44 * p + Math.random() * 31, front.big ? .098 : .068);
          nextBubble = time + .086 + .051 * Math.random();
        }
      }
    }

    if (ending) {
      const { count, next } = ending;
      const progress = Math.min(1, ending.elapsed / (Math.min(1.4, .7 + .02 * count) - .09));
      const i = Math.floor(progress * (count - 1));
      if (i >= next) {
        band.pop(at, along(count - 1 - i), pitch(place, 7 - Math.round(progress * 9)), .17 * Math.min(1, Math.sqrt(18 / count)));
        ending.next = i + 1;
      }
      ending.elapsed += dt;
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
