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
- `pane.ts`: the edge glints where the head is about to hit it, 0.8 s before. If the page has another shape than the field of this round, all outside is dimmed: shade on pale ground, mist on dark ground. A phone turned in the middle of a round waits for a touch.

## Worlds, one after the other (src/worlds/index.ts, src/worlds/journey.ts, src/page/wash.ts, src/page/row.ts)
`worldOf(family, seed)` joins look and melody. One seed makes the world and its round. World 0 is the first of its family, and its round has a seed of its own: each visit begins in orchard 0, as it was before there were worlds, since the loading snake lies in just that picture, and a family opens with its world 0.

- **The way** (`ALL` in `journey.ts`): twelve worlds, each after a number of all fruits ever eaten, 40 for the second and 3800 for the last. A big one is one fruit, though it is worth three. What was eaten counts at the end, and also for whoever leaves in the middle. One world opens at each end at most, so whoever has eaten more already gets one after the other. A world that has no look in this build (`isThere`) is not in `WAY`; it opens at the next end once it has one, also between two that are open.
- **Kept** as `jelly-snake.fruits` and `jelly-snake.worlds`, beside `jelly-snake.best`: the names of the open worlds, the one that was played last at the end. Nothing is ever taken away, two tabs add up, names that this build does not know stay, and nonsense counts as nothing.
- **What comes next** is never the world of the last round, if one can go to another one. The newest comes twice as often as the others on the whole, and what one has not seen for longest up to four times as often as what one has just seen. With eight open, none stays away for more than 26 rounds in 99 of 100 cases. A picked world stays, each round with another seed, until one picks another, a new one opens, or the page is loaded again.
- **Ready before one comes** (`means.ts`): a visit that begins in a world by `?world=` waits for its look with the loading snake, and begins in the orchard if it does not arrive. looks of the open worlds and of the next one are fetched from 0.7 s after the start, their grounds are compiled while nobody plays. A world only opens once its look is there, and waits up to 4 s for its ground. Among open ones only those that are ready are gone to, unless one was picked. The worker keeps all looks for when there is no net. The world of the next round is made 0.35 s after the end (1 ms, a few 15): the click only has to enter.
- **The end.** The world small above the number, and the row of drops at the bottom, both only once a second world is open. An open world is a drop of its own: the ground, the head of the snake, and the two juices that differ most. The next one is dark and fills up; pressed, it tells how many fruits are missing. The others are dots, and a press on them is one for the game, like any other outside the drops. A mouse has pressed a drop once it is down, a finger once it is up again, even if it slipped up to 40 points. The row and the arrow for the picture catch nothing until they are seen. A ring marks the picked one. On 390 points it is two rows of six, each 44 high. The one line is "New best", or "3 more for your best" from five below it, or "12 fruits to a new world" from fifteen on, or how much is missing for the best. Everything outside the row starts a round in the world that comes next.
- **A world opens** 1.3 s after the end: its ground and juices wash in from every place where the snake has burst, the blots stay in the new colours, "New world: Midnight", "Click to go there". Whoever clicks before is in it at once.
- **The last one**, the Galaxy, takes 3.8 s: all letters go, it turns in from the middle as two arms, the letters come back ("The last world: Galaxy"), all twelve drops jump one after the other, and its own bursts open. A press before it, also one while the snake still bursts, only makes it begin sooner, and so does the second half of a double click (`lastAt`). From 0.4 s after its beginning a press goes there. There is no row before it opens, or somebody could go past it.
- **The wash** (`src/page/wash.ts` moves it, `wash.frag.glsl` draws it as the last pass of the picture). `picture.keep()` copies the old picture on the graphics chip, the picture enters the new world in the same frame, and a shore from smooth distances to all springs lets it through, with a lip of clear juice that bends the old picture. 0.7 s for a round, and the new snake and its fruit are seen from the first picture on. `sound.enter` is called in the frame of the first picture. The letters change when the shore has come to the number. With "reduce motion" it only fades.
- **To look at**: `?world=midnight` stays in one family, `?seed=` makes the same world and round each time, `?fruits=38` begins as if so many had been eaten and all worlds up to there were open, and then nothing is written down.

```sh
node scripts/journey.mjs chromium http://localhost:5222/   # the whole journey by mouse, keys and touch on three screens
node scripts/families.mjs .builds/page/site               # every world there is: begun in, opened, without a net, on a slow line, not loading
node scripts/meets.mjs chromium http://localhost:5222/     # 200 clicks each as worlds open, on drops and dots, in a wash, and as the last one opens
node scripts/readable.mjs http://localhost:5222/           # letters, glint and the ground outside in all worlds and moods, with sheets in .shots
node scripts/change.mjs chromium http://localhost:5222/    # what a change of the world costs
```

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
