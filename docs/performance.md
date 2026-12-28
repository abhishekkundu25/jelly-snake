# Lighter, and measured

Every idea was built by itself on 28 December 2026, measured against the version before it, and kept only if it won and nobody could see it. Old means `84edd1e` (release 0.1.0), new means `9c292a1`. Rules, steering, wobble, juice, looks and sound did not change.

## The result

| | Old | New | Aim |
|---|---|---|---|
| Graphics chip in a typical minute, phone, 390 × 844 | 6,430 ms | 3,041 ms (**−53 %**) | halved |
| The same on a desktop, 1440 × 900 at 2 | 13,573 ms | 6,308 ms (**−54 %**) | a third less |
| Loaded before one can play, packed | 275 kB | **125 kB** | clearly less than 280 |
| Playable at 1.6 Mbit/s, 150 ms delay, processor 6 times slower | 2.8 s | **1.9 s** | |
| All shaders ready on a machine that has never seen them | 857 ms | **522 ms** | |
| Longest script at a bite and a feast, processor 4 times slower | 12 to 13 ms | 13 ms | under 16 |
| Longest script at the end of a snake of 30, processor 4 times slower | 15.2 ms | 13.9 ms | under 16 |
| Longest script at the end of a snake of 84, processor 4 times slower | 25.9 ms | **24.8 ms, missed** | under 16 |

The minute has 5 seconds of waiting, 47 of a round that gets longer, and 8 of its end. It is reckoned from the times below, with the chip at full clock. At the rhythm of a screen the chip gets slower when it has less to do, so the same minute shows less by the clock: 31 % less on the phone shape and 20 % on the desktop, with other programs at work. The page itself needs 4 to 8 % less, for it never was the dear part.

| Milliseconds for one picture | Phone | Desktop |
|---|---|---|
| Before the first round | 1.85 → 0.71 (−62 %) | 3.50 → 1.44 (−59 %) |
| Length 5, right after a bite | 1.73 → 0.67 (−61 %) | 3.81 → 1.66 (−56 %) |
| Length 23 | 1.87 → 0.92 (−51 %) | 3.72 → 1.66 (−55 %) |
| Feast | 1.92 → 0.98 (−49 %) | 4.08 → 1.95 (−52 %) |
| Length 45 | 2.10 → 1.18 (−44 %) | 4.73 → 2.53 (−47 %) |
| Length 84 | 2.51 → 1.60 (−36 %) | 4.99 → 2.96 (−41 %) |
| The snake falls apart | 1.97 → 1.05 (−47 %) | 3.85 → 1.93 (−50 %) |
| The picture of the end | 2.40 → 0.70 (−71 %) | 4.46 → 1.66 (−63 %) |

### The aim that was missed

The end of a very long snake is nearly all juice: some 2,000 drops are thrown within a second, and each picture needs a new skin around them. That skin takes 3 ms of the 5 at the peak, spread over six steps of about the same size, each of which is tight already. Only fewer drops or a coarser skin would bring it under 16 ms on a processor 4 times slower, and one would see both. So the pictures are as they were: for about one second some of them come late there. A processor of full speed needs 5 to 6 ms. Feasts, bites and the ends of usual rounds stay under the limit.

## How it was measured

Headless Chromium 161 and WebKit 27.2 on an Apple M6. `scripts/perf-build.mjs <name> [commit]` builds versions side by side. Rules, hand, sound and the players of code always come from the old one, so that all versions play the same rounds.

| Script | What |
|---|---|
| `perf-picture.mjs <old> <new> [cost]` | 27 frozen moments and a long walk through a round, pixel by pixel, and the time of each on the graphics chip. A build against itself differs by nothing |
| `perf-minute.mjs <old> <new> [size=desk] [slow=4]` | The real page at the rhythm of a screen, on a clock of its own, so that both play the very same pictures |
| `perf-start.mjs <old> <new>` | Shaders with a number in them that no cache has ever seen |
| `loading.mjs <folder> time` | From opening the page to the first round, on this line and on a slow one |

**Two traps.** Several pictures in a row must be waited for one by one: otherwise the chip works on two at once and counts both, and a lighter version can look twice as dear. And other programs on the same machine only make a turn longer, so the quickest fifth of 21 turns is compared, not the middle.

## What was built

Graphics time is that of the step alone. "Same" means the same picture to within rounding (at most 3 of 255 in single pixels).

| | Idea | Gain | Picture |
|---|---|---|---|
| `64f8178` | 330 lines of our own (`gl.ts`) instead of three.js. Smooth edges are worked out once a picture and not three times, and what nobody reads again is not kept | 275 → 143 kB. Desktop −35 %, phone −17 % | same to the last bit |
| `57bbc73` | The points of light are asked only where the lamp sees jelly (`tiles.ts`), and light on the ground is only worked out where any can be | Short snake: phone −30 %, desktop −20 %. Long ones: nothing | same |
| `eff845a` | Where light can be is found with a quarter of the points. A glow that nobody read is gone | Phone −5 to −7 %, desktop −2 to −5 % | same |
| `d9cd72e` | Of the small copies of a texture only those that are read. The ground comes after what covers it | Phone −2 to −6 % | same to the last bit |
| `8f369b1` | The light on the ground is kept at half the size, since it is soft anyway | Phone −9 to −19 %, desktop −5 to −12 % | see below |
| `6fed953` | Juice that just lies there throws the same light as in the last picture | Picture of the end: phone −59 %, desktop −40 % | same to the last bit |
| `00da066` | Into the graphics goes only the part of a list that is in use, into buffers that are there. Only the changed rings of the body are made anew. No juice inside a snake that is gone | End of a long snake: script −13 % | same |
| `ab4b8f8` | Compiled modules as letters instead of base64, shaders without notes and spaces | 144 → 125 kB, 0.1 s on the slow line | same to the last bit |
| `54ad9fd` | Pieces and juice share the shaders that are the same for both | 25 programs to compile instead of 29 | same |

### What one can see

Nothing that we could find. With the light on the ground at half the size, 0.1 to 1.2 % of the pixels of a moment differ by more than 2 of 255, at night 1.5 %, and at most 0.13 % by more than 8. They lie along the edges of shadows and coloured light, shifted by less than a pixel. Enlarged four times and side by side one cannot tell which is which. Everything else is the same picture.

## What was dropped

| Idea | Why |
|---|---|
| All maps of light at 70 % of their size | 10 % less, and up to 5 % of the pixels were different |
| The gathered light at half the size as well | Nothing gained, and a fine glint got softer |
| Small copies of the maps say where there is no light | The same time, and at night a patch of light was missing |
| Light on the ground only around the tiles with jelly | The same time, and light that falls far was cut off |
| A texture of its own that searches the maps for light | A picture got nearly twice as dear |
| New buffers for each picture | Up to 160 ms for a single picture at the end of a long snake |
| Colours of the flying juice by cells with only one colour, more places to remember them | 0 to 3 %, within the scatter |
| Another optimizer for the compiled modules | 1 % more instructions |
| Energy instead of milliseconds | The counter is for the whole machine, and what others drew was more than the difference |

## Gaps in WebKit

A check with a recorded film had shown 34 to 91 gaps of more than 25 ms in a round at 1440 × 900. They are not ours: WebKit draws on the graphics chip there, and the recorder stops it for each large picture. Without the film there were 2, each at a screenshot. With neither, there are 0 to 3 in one or two whole rounds, old and new alike. The longest is about 50 ms, at the first click in the middle of a game, when the sound device opens.

## What is dearest now

On the graphics chip: the points of gathered light, about a quarter of a picture on a phone, then the light on the ground and the jelly itself. On the processor: the skin around flying juice.

## What could not be measured here

- **Real phones and energy.** Milliseconds stand in for the battery. A phone has less memory bandwidth than this machine, and most of what is gone was bandwidth, so it may gain more.
- **Windows.** `gl.ts` has not run there yet. The compiler of Direct3D works by the length of what remains once every call is written out. In shaders of the same family it needed 0.5 s for 1,350 instructions, 1 s for 1,770 and 15 s for 10,700. The jelly of the snake is the longest one here, and by its size we expect 1,000 to 2,000, so about half a second to one second. No loop in it needs to be unrolled: all of them read their textures without a slope. If the full jelly is not there after half a second, the simple one is compiled too and the game opens with that, as before. The four programs fewer and the shared parts help there most.
- **Other chips.** That the ground is drawn last gains nothing here, since this chip finds out by itself what is covered. Many desktop chips do not.
