# Sound

## Wiring for the page

```ts
import { createSound } from "./sound";

const sound = createSound();

// At load and whenever the picture enters a new world, including an unlock
sound.enter(world.melody);

// On a real keydown, pointerdown, touchend or click, including on restart
sound.unlock();

// Once per picture, after body.step, with the same events
sound.hear(dt, rules.truth, rules.lumps, body, events);

// In the mute button click handler and on M (ignore repeats and modifiers)
sound.muted = !sound.muted;
sound.unlock();
```

Call `enter` before `hear` in that frame. The first start stays quiet. Entering while the end picture stays on screen plays four rising notes on the new instrument. Galaxy gets a longer opening, with two lines turning in from the sides. Every wash on restart gets a sweep of water, even between two orchards. Starting in the world just revealed gives the bloop alone.

Read `sound.muted` for the button at load and after each toggle. The setter remembers it in `jelly-snake.muted`. The page owns M and the button. Keep both out of start, steering and restart. The browser may keep a mouse-only round silent until a click or key.

The sound handles visibility changes and idle sleep itself. Call `sound.rest()` to silence it immediately for a page pause. The next audible event in `hear` wakes it again. Keep calling `hear` through the count and the `over` event.

## What plays

Opening the device makes two shared buffers for the pull and the spray. Entering a world makes a low and a high register of its instrument. The next round reuses them if the instrument stays the same. Otherwise it replaces them. No sound files travel over the network.

| World | Instrument and phrase | Scale in semitones |
| --- | --- | --- |
| Orchard | Spring with a four-bite call and answer | 0, 2, 4, 7, 9 |
| Midnight | Low glass bowl with two slightly detuned rims in stereo | 0, 3, 5, 7, 10 |
| Sweets | Quick pluck whose bright harmonics fade first | 0, 2, 5, 7, 9 |
| Lagoon | Marimba with a soft reflection after 52 ms and a three-beat sway | 0, 2, 4, 7, 10 |
| Tea house | Long plucked string bending down to pitch, with space after each phrase | 0, 1, 5, 7, 8 |
| Jungle | Hollow wooden gourd with a second knock on alternate bites | 0, 3, 5, 7, 9 |
| Ice bar | High glass chime, falling in three quickening steps | 0, 2, 4, 7, 11 |
| Lava | Low drum that leaves a hum and returns to the root | 0, 2, 3, 7, 10 |
| Ink and paper | A single quiet felt piano note, then a growing answer and bass from bite five | 0, 2, 3, 7, 9 |
| Neon arcade | Rounded synth sliding up an octave with a short answering pair | 0, 3, 4, 7, 10 |
| Treasure | Harp with little bells entering just behind the strings | 0, 2, 4, 7, 8 |
| Galaxy | Glass tones spread across the field, a mirrored tune and a second answer far to either side | 0, 2, 5, 7, 10 |

Each seed chooses a key and two nine-fruit phrases. The steps between notes and the beat of the instrument set the delay before each reply. The last nine worlds also vary the tempo by up to 8%. Only ordinary bites play the answer. A rainbow runs up all eight steps. A big fruit silences the whole mix for the 80 ms hold. Its pop, low strike and two fans of spray arrive with the crown.

Heat still raises the main note by eight steps. Cooling moves the next bite back down without a signal. At full heat the fruit colour chooses the tail note from the tune. Each world has five roots for the five moods. For instance, Orchard seed 0 gives the original D major pentatonic, then B minor, G major, A major and E major. Each change has a slow chord. A feast sends a shimmer down the spine at 34 widths a second. Passing the best sends a rising phrase at the same speed. Both follow the moving spine and end at the current tail, even if the snake grows on the way. A feast that breaks the record gets one rising wave. There is no continuous backing.

Only one lump gurgles at a time. The sound takes its position from the spine under the leading lump. The strongest self-contact can make a rub every 136 ms. A press raises a squeak. The rim releases with a slip. A coil rings at its pressed position when depth falls to 0.12, even after a graze that never triggered the squeak. The deepest point sets the level of that 2.3 Hz wobble.

At `bitten` the sound saves the pan positions before the spine comes apart. The pops and the number use the duration in `bitten.time`, with at least four for a short snake and at most one per picture. A new best gets a higher closing chord. Starting again fades the previous round and adds a small upward bloop. The first start stays quiet.

## Mix and silent checks

The bite has a longer low pulse with two quiet harmonics to carry its weight on small speakers. The pull and the second bubble are louder and the first, sharpest bubble is softer. A fixed soft saturation curve rounds off peaks without changing the gain of the next sound.

Run `npm test -- tests/sound.test.ts` for 1,000 seeds per family. All 12,000 scores were distinct and repeated exactly for the same family and seed.

Run `node tests/sound.mjs` and `node tests/sound.mjs --webkit`. Add `--spectrum` for spectrograms under `tests/sound-*.png`. The guarded headless browser steps rules, body and juice together at 60 Hz, steering straight at the fruit with a previous best of 6. It replays events, touches and spine positions offline in stereo at 48 kHz and pipes samples directly to the meter.

Seed 20 gave 11 bites in 15.42 seconds. We replayed it in all four keys of each family with melody seeds 247, 0, 1 and 20. A second round with seed 2 for both play and melody gave 23 bites in 36.02 seconds, including two feasts, a rainbow and a change of mood. All 60 round renders in each browser measured between −17.5 and −16.3 LUFS integrated. The highest true peak was −3.8 dBTP.

The tests count buffer allocations on entry, compare two Orchard rhythms in the same key, and check the unlock, the wash and a restart without a wash. With heat held at zero, Ink gained 7.5 dB from the first to the ninth bite in the 450 ms starting 180 ms after the bite. For centred bites, the difference between channels in Galaxy was 13.1 dB stronger than in Midnight. The test checks that the Galaxy opening still rings after two seconds and comes to silence on its own.

The moments test starts a feast with a tail note still ringing. All 3,840 samples of the hold were zero in each channel. The best wave travelled left to right on a snake that grew from 33 to 37 widths and finished sooner on a snake of nine. A release from 0.90 depth was 11 dB louder than a graze at 0.25. The tests also check the upward restart, including when the restart is the first gesture to unlock sound.

The sound packed to 7,183 bytes with gzip. In Chromium the slowest entry took 2.385 ms including instrument preparation. Scheduling the recorded rounds took up to 0.060 ms at p99 and 0.500 ms worst. WebKit reported whole milliseconds. These timings exclude opening the device and processing on the audio thread.

Two 300 Hz high-pass filters took Midnight down to −23.0 LUFS in the lowest key. Its low notes may be quieter on a small speaker. Both browsers passed the idle, hidden page and mute checks. Output stayed at zero. The measurements cannot judge how the wet detail feels, fatigue over many rounds or the balance on a real phone.
