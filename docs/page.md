# Around the game

## Loading (src/page/loading)
A small jelly snake eats one drop for each part that has arrived. It is part of the page itself, so it is in the first picture: `vite.config.ts` packs `src/page/loading/index.ts` and all styles into `index.html` (9 kB packed). It needs no file, no WebGL and nothing of the game.

- **Eight drops, all real.** Four files (`drawing`, `solver`, `liquid`, `index`; the groups are in `vite.config.ts`), three thirds of the compiled shaders, and the rehearsal. Whoever adds or takes away a file changes `FILES` and `ROW`.
- **The look** is that of the picture: `light.ts` works out the light of `jelly.frag.glsl` for one cut through jelly, once for each colour and ten widths. `look.ts` lays these cuts along the snake for every dot. When a picture takes more than 7 ms it uses fewer dots.
- **The motion** is springs (`snake.ts`): a tail that is pulled after the head, a chain that swings aside, and a swelling that runs along. A pointer that crosses it pushes it.
- **The handover.** Place and size come from `createDish` and `NUMBERS`, as in the game, so the last pose is that of the first screen. The shape at the end is `REAL` in `snake.ts`; if the body or the view changes, compare `.shots/loading-chromium-wide-ready.png` with the picture before.
- **Nobody waits for it.** The game can be played from `loading.done()` on. Whoever steers, clicks or presses a key then sees the real snake at once.
- **When something fails** there is one line and "Try again": a file that is missing, no connection, no WebGL 2, any other error, and nothing new for 25 s.

## Rehearsal (src/page/warm.ts)
While the shaders compile, a round that nobody sees is played on the real body, juice and picture: a bite, a big fruit, the best, and an end. Its field is a hair wider, which makes the juice wipe the ground when the real round is laid out. At most 7 ms of it are done in each picture of the screen.

`main.ts` waits for it at the top level, so `window.jellysnake` is there only when the game can be played.

## Offline and installed
`src/sw.js` keeps all files of a build. The page itself is asked for anew each time, but for no longer than 2.5 s. Installed, it fills the screen. Nothing is counted and nothing is sent.

`scripts/art.mjs` prints the icons and the picture for links from the game's own picture; how to call it stands at its top. The address for links is `HOME` in `vite.config.ts`.

## Fingers, letters, less motion
- A finger never moves, zooms or marks the page. Another tab, a call or another window pauses (`leave` in `main.ts`).
- The number jumps like jelly at each bite, and higher at a big one. The bars of a phone take the colour of the ground.
- With "reduce motion" the picture does not shake, there is no wave of light, a big fruit does not gush, and the number stands still (`calm.ts`). The jelly itself wobbles as always, since that is the game.

## Start, end and edge
- A round starts by a click, a key, a tap or a slide, never by a mouse that only moves. The second line says it in the words of what was used last (`hand.used`), and it is there only once a click counts (`data-ready`). The sentence stays for the first 2.5 s of the first round (`data-first`).
- A press is never lost (`hand.take`), and one within the 0.4 s after a bite counts when they are over. A slide starts the next round only if it began 1.5 s after the end; one that still runs from the last round does not.
- The newest finger steers, and the one before it goes on when that is lifted. A short tap turns the snake towards it.
- `pane.ts`: the edge glints where the head is about to hit it, 0.8 s before. If the page has another shape than the field of this round, all outside is dimmed. A phone turned in the middle of a round waits for a touch.

## The picture of the end (src/page/souvenir.ts)
A small arrow in the lower right corner, there 1 s after `over`. It keeps what the canvas shows, with the number and beside it, small, "Jelly Snake" in the lower left corner, as `jelly-snake-28.jpg`: through the window for sharing on phones, otherwise as a file. A press on it never reaches the game, a press anywhere else starts the next round as before. The copy is made right after a picture was drawn (`signs.show` comes after `picture.draw`), because the browser forgets the canvas then.

## Checks
```sh
npx vite build --outDir .builds/page/site --emptyOutDir
node scripts/loading.mjs .builds/page/site check   # touch, failures, less motion, no net, Chromium and WebKit
node scripts/loading.mjs .builds/page/site time
node scripts/loading.mjs .builds/page/site film    # .shots/loading-*.mp4
```

Measured on an M-series Mac at a load of 5, middle of 7 visits (3 on the slow line), nothing kept from before, 125 kB packed in all. Slow is 1.6 Mbit/s, 150 ms, and a processor 6 times slower. Milliseconds from opening:

| | loading snake seen | playable | snake has handed over | longest stop of the page |
|---|---|---|---|---|
| 1440 x 900 | 44 | 290 | 935 | 72 |
| 390 x 844 | 44 | 280 | 920 | 70 |
| 1440 x 900, slow | 220 | 1910 | 2450 | 335 |
| 390 x 844, slow | 230 | 1930 | 2460 | 345 |

Script of the first bite: 1.6 to 2.1 ms, before the rehearsal 5.4 to 6.2 (a later bite 1.4 to 3.2).

**Weak.** The stops are the browser opening the graphics and the sound device, which cannot be split: the snake stands still for them. Not seen on Windows, on a real phone, or installed.
