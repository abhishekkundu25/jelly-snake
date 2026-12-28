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

At `bitten` the sound saves the pan positions before the spine comes apart. The pops and the number use the duration in `bitten.time`, with at least four for a short snake and at most one per picture. A new best gets a higher closing chord. Starting again fades the previous round.

## Mix and silent checks

The bite has a longer low pulse with two quiet harmonics to carry its weight on small speakers. The pull and the second bubble are louder and the first, sharpest bubble is softer. A fixed soft saturation curve rounds off peaks without changing the gain of the next sound.

Run `node tests/sound.mjs` and `node tests/sound.mjs --webkit`. Add `--spectrum` for spectrograms under `tests/sound-*.png`. The script records a round in the guarded headless browser, stepping rules, body and juice together at 60 Hz. It steers straight at the fruit with seed 20 and a previous best of 6. It replays the recorded events, touches and spine positions offline in stereo at 48 kHz and pipes samples directly to the meter.

With the game at `51d7751`, the previous mix measured −24.1 LUFS in Chromium. In the new mix both browsers measured **−17.1 LUFS integrated and −3.2 dBTP**. The two runs took different paths. Chromium ate 23 fruits in 48.62 s and WebKit ate 19 in 40.70 s. Both ate two big and two rainbow fruits. Two 300 Hz high-pass filters gave −20.1 LUFS in Chromium and −20.5 in WebKit.

In the separate cue test the ordinary bite gained 7.5 dB, the big fruit gained 5.9 dB and the rub gained 1.5 dB. The phone filter left the bite at −16.9 dBFS RMS over 120 ms and the tail bloop at −25.6 over 75 ms. The travelling bubble and contact measured −38.3 and −38.0. The test also checks stacked effects, the rise in pitch, the first change of harmony and five pop onsets at each of two ending durations, 0.75 and 1.4 s.

The sound packed to 3,509 bytes with gzip. The recorded round took 0.035 ms at p99 and 0.295 ms worst to schedule in Chromium. The separate cue test had a cold first gurgle at 3.085 ms. WebKit rounded individual frames to 0 or 1 ms. These timings exclude opening the device and processing on the audio thread.

Both browsers passed the idle, hidden page and mute checks. Output stayed at zero. The measurements cannot judge the feel of the wet detail, fatigue over many rounds or the balance on a real phone.
