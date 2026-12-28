# Sound

## Wiring for the page

```ts
import { createSound } from "./sound";

const sound = createSound();

// On a real keydown, pointerdown, touchend or click, including on restart
sound.unlock();

// Once per picture, after body.step, with the same events
sound.hear(dt, rules.truth, rules.lumps, body, events);

// In the mute button click handler and on M (ignore repeats and modifiers)
sound.muted = !sound.muted;
sound.unlock();
```

Read `sound.muted` for the button at load and after each toggle. The setter remembers it in `jelly-snake.muted`. The page owns M and the button. Keep both out of start, steering and restart. The browser may keep a mouse-only round silent until a click or key.

The sound handles visibility changes and idle sleep itself. Call `sound.rest()` to silence it immediately for a page pause. The next audible event in `hear` wakes it again. Keep calling `hear` through the count and the `over` event.

## What plays

The browser makes the pull, bubbles, and spring tones at load if sound is enabled. The bite varies the speed of the wet part independently of the pitch. The base note and eight increases in heat give D4, E4, F♯4, A4, B4, D5, E5, F♯5 and A5. Cooling moves the next bite back down without a signal. At full heat the fruit colour chooses the answering tail note. A rainbow runs up all eight steps. Ordinary bites have no extra breath before the short pull. A big fruit silences the whole mix for the 80 ms hold. Its pop, low strike and two fans of spray arrive with the crown.

The opening D major pentatonic scale changes to B minor, G major, A major and E major pentatonic at the four places. Each change has a slow chord. A feast sends a shimmer down the spine at 34 widths a second. Passing the best sends a rising phrase at the same speed. Both follow the moving spine and end at the current tail, even if the snake grows on the way. A feast that breaks the record gets one rising wave. There is no continuous backing.

Only one lump gurgles at a time. The sound takes its position from the spine under the leading lump. The strongest self-contact can make a rub every 136 ms. A press raises a squeak. The rim releases with a slip. A coil rings at its pressed position when depth falls to 0.12, even after a graze that never triggered the squeak. The deepest point sets the level of that 2.3 Hz wobble.

At `bitten` the sound saves the pan positions before the spine comes apart. The pops and the number use the duration in `bitten.time`, with at least four for a short snake and at most one per picture. A new best gets a higher closing chord. Starting again fades the previous round and adds a small upward bloop. The first start stays quiet.

## Mix and silent checks

The bite has a longer low pulse with two quiet harmonics to carry its weight on small speakers. The pull and the second bubble are louder and the first, sharpest bubble is softer. A fixed soft saturation curve rounds off peaks without changing the gain of the next sound.

Run `node tests/sound.mjs` and `node tests/sound.mjs --webkit`. Add `--spectrum` for spectrograms under `tests/sound-*.png`. The script records a round in the guarded headless browser, stepping rules, body and juice together at 60 Hz. It steers straight at the fruit with seed 20 and a previous best of 6. It replays the recorded events, touches and spine positions offline in stereo at 48 kHz and pipes samples directly to the meter.

With the game at `84edd1e`, Chromium and WebKit both recorded 20 bites in 34.77 seconds, including two feasts and two rainbow fruits. Both measured **−16.4 LUFS integrated and −3.2 dBTP**. Two 300 Hz high-pass filters gave −19.7 LUFS and −2.7 dBTP. The filtered bite measured −16.9 dBFS RMS over 120 ms and the tail bloop −25.5 over 75 ms.

The moments test starts a feast with a tail note still ringing. All 3,840 samples of the hold were zero in each channel. The best wave travelled left to right on a snake that grew from 33 to 37 widths and finished sooner on a snake of nine. A release from 0.90 depth was 11 dB louder than a graze at 0.25. The tests also check the upward restart, including when the restart is the first gesture to unlock sound.

The sound packed to 4,610 bytes with gzip. Scheduling the recorded round in Chromium took 0.040 ms at p99 and 0.36 ms worst. Individual frames can exceed 0.3 ms. WebKit reported whole milliseconds. These timings exclude opening the device and processing on the audio thread.

Both browsers passed the idle, hidden page and mute checks. Output stayed at zero. The measurements cannot judge how the wet detail feels, fatigue over many rounds or the balance on a real phone.
