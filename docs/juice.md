# The juice (src/juice)
All of it is one compiled module, `src/juice/native`, built with `node src/juice/native/build.mjs` into `src/juice/wasm.ts` (one letter for each byte, see `native/embed.mjs`). TypeScript only says what happens.

| File | What |
|---|---|
| `inner.rs`, `inner.ts` | Inside the snake. A level that runs along as a wave and swings sideways, a jet and rolls that carry the colours, bubbles |
| `loose/` | What flies: particles, from Jelly Slice. The walls are the spine, the pieces, the rim and the table |
| `skin/` | The surface of what flies, from Jelly Slice |
| `pool.rs` | What lies on the table: depth and colours on a grid, which the picture reads itself (`stain`). It runs, is swept aside, is stirred and dries |
| `colour.rs` | A place has a share of each colour and shows the largest, so nothing gets brown |
| `outside.ts` | What breaks out when: a few drops at a bite, a crown and two fans at the big fruit, and a splash for every piece that vanishes from `body.pieces` after `bitten` |

- Inside, a colour that has been carried off comes back by itself once it is calm (`HOME` in `inner.rs`), so that it always ends as `truth.colours`.
- Before the first round one hidden step of a splash runs in each picture. That gets everything compiled, and finds out how fast the device is: slow ones get down to 40 % of the particles.
- A big fruit gushes `HOLD` (0.08 s, `src/body/gulp.ts`) after `gulp`. Inside, a lump is where `seenAt` has it: it stays in the throat for a moment and then catches up with the rules.
- While something flies, the pool flows in one step and is drawn in the next.
- When the snake is gone (`spineCount` 0) the juice inside rests.
- `start` wipes the table within two seconds.

## Cost
Milliseconds of script a picture on this Mac, everything of the juice together (Chromium, 1/60 s steps, other programs at work):

| | Middle | 95% | Worst |
|---|---|---|---|
| Length 80, nothing outside | 0.4 | 0.5 | 0.6 |
| Big fruit | 0.3 | 2.6 | 3.5 |
| End at length 30 | 1.3 | 3.1 | 3.4 |
| End at length 80, when the solver of the body has little left to do | 2.1 | 5.8 | 7.3 |

## Look at it
`node src/juice/look/film.mjs <name> --length 30 --from 119 --frames 300 --do "119:fall"` plays body, juice and picture headless on port 5214 and writes a film and a sheet to `.builds/juice`. `--do` takes a frame and what happens then: a number serves a fruit of that colour, `big1`, `rare`, `best`, `heat0.5`, `fall`.
