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

The browser makes the pull, bubbles, and spring tones at load if sound is enabled. The bite varies the speed of the wet part independently of the pitch. The base note and eight increases in heat give D4, E4, F♯4, A4, B4, D5, E5, F♯5 and A5. Cooling moves the next bite back down without a signal. At full heat the fruit colour chooses the answering tail note. A rainbow runs up all eight steps. A big fruit adds a low strike and two fans of spray that start at the head and move apart.

The opening D major pentatonic scale changes to B minor, G major, A major and E major pentatonic at the four places. Each change has a slow chord. Passing the best gets a short rising wave. There is no continuous backing.

Only one lump gurgles at a time. The sound takes its position from the spine under the leading lump. The strongest self-contact can make a rub every 136 ms. The press rises into a squeak and the deepest point reached sets the strength of the release.

At `bitten` the sound saves the pan positions before the spine comes apart. The pops follow the same count and duration as the number, with at least four for a short snake and at most one per picture. A new best gets a higher closing chord. Starting again fades the previous round.

## Silent checks

Run `node tests/sound.mjs` and `node tests/sound.mjs --webkit`. Add `--spectrum` to write the two spectrograms under `tests/sound-*.png`. The script uses the guarded headless browsers, renders stereo at 48 kHz offline and pipes samples directly to the meter. It records the rules and body again on each run, steering straight at the fruit with seed 20 and a previous best of 6. Changes to the rules can change the take.

In one 25.08 s round the snake ate 24 fruits including two big and two rainbow fruits, touched itself in 115 frames and finished at 28. Both browsers measured −22.4 LUFS integrated. True peaks were −6.0 dBTP in Chromium and −6.1 dBTP in WebKit. Two 300 Hz high-pass filters gave −25.3 LUFS. Two 4 kHz high-pass filters left 31.2 dB less energy than the full mix. The reference in Room for One More measured −15.8 LUFS and −3.8 dBTP.

The separate cue test includes stacked effects, a press and escape and a change of harmony. It measured −21.2 LUFS and −6.4 dBTP. The first 25 ms of the pull measured −29.2 dBFS RMS and the following pop −17.6 dBFS RMS over 65 ms. The peak pitch rose from 294 to 880 Hz, then reached 740 Hz at the same heat in the next place.

The sound alone packed to 3,481 bytes with gzip. Scheduling in the recorded round took 0.030 ms at p99 and 0.245 ms worst in Chromium. The separate cue test hit 0.345 ms on the first gurgle. WebKit rounded individual frames to 0 or 1 ms. These timings exclude opening the device and processing on the audio thread. They cannot guarantee every frame stays under 0.3 ms.

Both browsers passed the idle, hidden page and mute checks. A separate check of the game page covered M, a reload while muted, the button, the first bite and M during play. Output stayed at zero. No one listened to these renders. The measurements cannot judge how the wet detail feels, whether the top note wears thin, or the balance on a real phone.
