import type { GameEvent, Lump, SnakeBody, Truth } from "../contract";
import { FEEL } from "../body/feel";
import { HOLD, isFeast, seenAt } from "../body/gulp";
import type { Melody } from "../worlds/world";
import { melodyOf, scaleAt } from "../worlds/melodies";
import { voices } from "./voices";

const shimmer = [5, 7, 8, 6];

function pitch(melody: Melody, place: number, degree: number) {
  const scale = scaleAt(melody, place);
  const semitones = degree < 0 ? scale[degree + 5] - 12 : scale[degree];
  return melody.roots[place] * 2 ** (semitones / 12);
}

export function score(ctx: BaseAudioContext, initial?: Melody) {
  const band = voices(ctx);
  let melody = initial ?? melodyOf("orchard", 0);
  if (initial) band.prepare(initial.instrument);
  let bite = 0;
  const replies: { time: number; x: number; degree: number; level: number }[] = [];
  let entered = false;
  let place = -1, time = 0, nextRub = 0, nextBubble = 0, deepest = 0;
  let coil = false, pressedX = 0;
  let wave: { start: number; next: number; best: boolean; place: number } | undefined;
  let release: ((at: number) => void) | undefined;
  let ending: { elapsed: number; duration: number; next: number; positions: Float32Array } | undefined;
  let splash: { time: number; x: number } | undefined, nextDrip = 0;
  const chords: { time: number; x: number; f: number; gain: number; attack: number; decay: number }[] = [];

  function enter(next: Melody, audible = true) {
    band.prepare(next.instrument);
    entered = audible;
    melody = next;
    bite = 0;
  }

  function clear(at: number, immediate = false) {
    band.stop(at, immediate);
    entered = false;
    replies.length = 0;
    wave = release = ending = splash = undefined;
    coil = false;
    place = -1;
    nextBubble = nextRub = deepest = chords.length = 0;
  }

  function chord(degrees: number[], delay: number, spacing: number, level: number, attack: number, decay: number) {
    degrees.forEach((d, i) => chords.push({
      time: time + delay + i * spacing, x: (i % 2 ? 1 : -1) * (.23 + i * .07),
      f: pitch(melody, place, d), gain: level, attack, decay,
    }));
  }

  function hear(at: number, dt: number, truth: Truth, lumps: readonly Lump[], body: SnakeBody, events: readonly GameEvent[], previous: Truth["phase"]) {
    // An entry over the end picture reveals an unlock. An entry with start washes into play.
    const changed = entered;
    entered = false;
    if (changed && previous === "over" && truth.phase === "over") {
      clear(at);
      if (melody.instrument === "halo") {
        // Two arms turn in from the sides and settle on the octave.
        [0, 8, 2, 7, 3, 5, 7, 3, 8, 0, 5].forEach((d, i) => {
          const x = Math.cos(i * 2.63) * (1 - i / 10);
          band.answer(melody, at + i * .211, x, pitch(melody, 0, d), .196, true);
        });
      } else {
        [0, 3, 5, 8].forEach((d, i) => {
          band.answer(melody, at + [0, .066, .122, .23][i], -.48 + i * .32, pitch(melody, 0, d), .16);
        });
      }
    }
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
          bite = 0;
          if (previous === "bitten" || previous === "over") {
            band.again(at, head, melody.roots[place], changed);
          }
          break;
        case "gulp": {
          const degree = Math.round(truth.heat * 8);
          const { instrument, tune, delays } = melody;
          const i = bite++ % tune.length;
          const colour = instrument === "felt" ? 1 - Math.exp((1 - bite) / 6) : 1;
          band.bite(melody, at, head, pitch(melody, place, degree), event.fruit.big, .35 + .65 * colour);
          replies.length = 0;
          if (!event.fruit.big && !event.fruit.rare) {
            const delay = delays[i], step = tune[i];
            if (colour) replies.push({ time: time + delay, x: -.65 * head, degree: step, level: (instrument === "spring" ? .086 : .122) * colour });
            if (instrument === "gourd" && i % 2 === 0)
              replies.push({ time: time + delay + .084, x: .48, degree: 0, level: .11 });
            if (instrument === "synth")
              replies.push({ time: time + delay + .072, x: head, degree: step < 4 ? step + 5 : step - 3, level: .097 });
            if (instrument === "felt" && bite > 4)
              replies.push({ time: time + delay + .041, x: .36, degree: -5, level: .133 * colour });
            if (instrument === "harp" || instrument === "halo") {
              const wide = instrument === "halo";
              replies.push({ time: time + delay * (wide ? 1.67 : 1.46), x: (i % 2 ? 1 : -1) * (wide ? .91 : .42),
                degree: step === 5 ? 8 : 5, level: wide ? .157 : .113 });
            }
          }
          if (event.fruit.big) wave = { start: time + HOLD, next: 0, best: false, place };
          if (event.fruit.rare) chord([0, 1, 2, 3, 4, 5, 6, 7, 8], .084, .066, .095, .009, .094);
          // Something fresh is the greatest bite there is, and the whole scale runs up after it.
          if (event.fruit.treat && isFeast(event.fruit)) chord([0, 2, 3, 5, 6, 8], .13, .052, .1, .007, .16);
          nextBubble = time + .087;
          break;
        }
        case "treat": {
          // It falls through the scale and lands with a splash.
          const { x } = event.fruit, { lands } = event.fruit.treat!, side = .72 * x / width;
          [8, 6, 5, 3].forEach((d, i) => chords.push({ time: time + lands * i / 4, x: side, f: pitch(melody, place, d), gain: .1, attack: .006, decay: .05 }));
          splash = { time: time + lands, x: side };
          break;
        }
        case "grown": {
          // When the head reaches the top note, let the colour answer at the tail.
          const answer = truth.heat < .95 ? 0 : melody.tune[event.colour] ?? 0;
          band.tail(melody, at, along(truth.length), pitch(melody, place, answer), event.big);
          break;
        }
        case "best":
          if (wave && wave.start > time) wave.best = true;
          else wave = { start: time, next: 0, best: true, place };
          break;
        case "place":
          place = event.step;
          chord([-5, -2, 0, scaleAt(melody, place)[1] === 3 ? 1 : 2, 3], .012, .076, .108, .165, .37);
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
          replies.length = 0;
          chords.length = 0;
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

      if (splash && time >= splash.time) {
        band.land(at, splash.x, pitch(melody, place, 0));
        nextDrip = time + 1.2;
        splash = undefined;
      }
      // It drips quicker the less there is left of it.
      const { treat } = truth;
      if (treat && treat.treat!.left < 1 && time >= nextDrip) {
        const { left } = treat.treat!;
        band.drip(at, .72 * treat.x / width, 620 + 420 * left + 90 * Math.random());
        nextDrip = time + .2 + .36 * left + .08 * Math.random();
      }
      while (replies.length && replies[0].time <= time + .033) {
        const reply = replies.shift()!;
        band.answer(melody, at + Math.max(0, reply.time - time), reply.x, pitch(melody, place, reply.degree), reply.level);
      }
      if (wave) {
        const distance = (time - wave.start) * FEEL.best.speed - 1;
        const landed = distance >= truth.length;
        const spacing = wave.best ? Math.max(3.5, truth.length / 7) : 3.5;
        if (landed) {
          band.glint(at, along(truth.length), pitch(melody, wave.place, wave.best ? 8 : 5), wave.best ? .123 : .078);
          wave = undefined;
        } else if (distance >= spacing * wave.next && distance < truth.length - 1.8) {
          const degree = wave.best ? 1 + Math.floor(7 * distance / truth.length) : shimmer[wave.next % shimmer.length];
          band.glint(at, along(distance), pitch(melody, wave.place, degree), wave.best ? .099 : .063);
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
        band.pop(at, positions[i], pitch(melody, place, 8 - Math.round(progress * 10)), .226 * Math.min(1, Math.sqrt(18 / count)));
        ending.next = i + 1;
      }
    }

    for (let i = chords.length - 1; i >= 0; i--) {
      const note = chords[i];
      if (note.time > time + .033) continue;
      band.note(at + Math.max(0, note.time - time), note.x, note.f, note.gain, note.attack, note.decay);
      chords.splice(i, 1);
    }
    return band.until;
  }

  return { hear, clear, enter };
}
