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

Call `enter` before `hear` in that frame. The first start stays quiet. Entering while the end picture stays on screen plays four rising notes on the new instrument. When the round starts in another family, a sweep of water crosses the field with the restart bloop. Starting in the world just revealed gives the bloop alone.

Read `sound.muted` for the button at load and after each toggle. The setter remembers it in `jelly-snake.muted`. The page owns M and the button. Keep both out of start, steering and restart. The browser may keep a mouse-only round silent until a click or key.

The sound handles visibility changes and idle sleep itself. Call `sound.rest()` to silence it immediately for a page pause. The next audible event in `hear` wakes it again. Keep calling `hear` through the count and the `over` event.

## What plays

The browser makes the wet pull and all three instruments when it opens the audio device. Changing worlds only selects notes and buffers. The speed of the pull varies independently of pitch.

| World | Instrument | Scale in semitones | Time to the answer |
| --- | --- | --- | --- |
| Orchard | The original spring | 0, 2, 4, 7, 9 | 148–296 ms |
| Midnight | Low glass bell with a centred body and two slightly detuned rims in stereo | 0, 3, 5, 7, 10 | 182–364 ms |
| Sweets | Plucked string whose bright harmonics fade first | 0, 2, 5, 7, 9 | 106–212 ms |

Each seed chooses a key and two nine-fruit phrases. The first two notes of a phrase return on bites five and six. A leap brings the answer forward and a repeated note waits a little longer. Only ordinary bites play the answer. A rainbow runs up all eight steps. A big fruit silences the whole mix for the 80 ms hold. Its pop, low strike and two fans of spray arrive with the crown.

Heat still raises the main note by eight steps. Cooling moves the next bite back down without a signal. At full heat the fruit colour chooses the tail note from the tune. Each world has five roots for the five moods. For instance, Orchard seed 0 gives the original D major pentatonic, then B minor, G major, A major and E major. Each change has a slow chord. A feast sends a shimmer down the spine at 34 widths a second. Passing the best sends a rising phrase at the same speed. Both follow the moving spine and end at the current tail, even if the snake grows on the way. A feast that breaks the record gets one rising wave. There is no continuous backing.

Only one lump gurgles at a time. The sound takes its position from the spine under the leading lump. The strongest self-contact can make a rub every 136 ms. A press raises a squeak. The rim releases with a slip. A coil rings at its pressed position when depth falls to 0.12, even after a graze that never triggered the squeak. The deepest point sets the level of that 2.3 Hz wobble.

At `bitten` the sound saves the pan positions before the spine comes apart. The pops and the number use the duration in `bitten.time`, with at least four for a short snake and at most one per picture. A new best gets a higher closing chord. Starting again fades the previous round and adds a small upward bloop. The first start stays quiet.

## Mix and silent checks

The bite has a longer low pulse with two quiet harmonics to carry its weight on small speakers. The pull and the second bubble are louder and the first, sharpest bubble is softer. A fixed soft saturation curve rounds off peaks without changing the gain of the next sound.

Run `npm test -- tests/sound.test.ts` for 1,000 seeds per family. All 3,000 scores were distinct and repeated exactly for the same family and seed.

Run `node tests/sound.mjs` and `node tests/sound.mjs --webkit`. Add `--spectrum` for spectrograms under `tests/sound-*.png`. The guarded headless browser steps rules, body and juice together at 60 Hz, steering straight at the fruit with a previous best of 6. It replays events, touches and spine positions offline in stereo at 48 kHz and pipes samples directly to the meter.

Seed 20 gave 11 bites in 15.42 seconds. We replayed it in all four keys of each family with melody seeds 247, 0, 1 and 20. A second round with seed 2 for both play and melody gave 23 bites in 36.02 seconds, including two feasts, a rainbow and a change of mood.

| World | Seed 20 replay, LUFS integrated | Longer round, LUFS integrated | Highest true peak |
| --- | --- | --- | --- |
| Orchard | −16.9 to −16.5 | −17.5 | −3.8 dBTP |
| Midnight | −16.9 to −16.6 | −17.2 to −17.1 | −3.8 dBTP |
| Sweets | −17.2 to −16.9 | −17.5 | −3.8 dBTP |

The tests check that two Orchard seeds in D have the same initial bite and different answer times. They also check the unlock, the wash, a restart without a wash and the stereo width of the bell.

The moments test starts a feast with a tail note still ringing. All 3,840 samples of the hold were zero in each channel. The best wave travelled left to right on a snake that grew from 33 to 37 widths and finished sooner on a snake of nine. A release from 0.90 depth was 11 dB louder than a graze at 0.25. The tests also check the upward restart, including when the restart is the first gesture to unlock sound.

The sound packed to 5,581 bytes with gzip. Scheduling the recorded rounds in Chromium took up to 0.030 ms at p99 and 0.265 ms worst in the last run. WebKit reported whole milliseconds. These timings exclude opening the device and processing on the audio thread.

Two 300 Hz high-pass filters took Midnight down to −22.9 LUFS in the lowest key. Its low notes may be quieter on a small speaker. Both browsers passed the idle, hidden page and mute checks. Output stayed at zero. The measurements cannot judge how the wet detail feels, fatigue over many rounds or the balance on a real phone.
