# How a world looks
`lookOf(family, seed)` in `src/worlds/looks` makes a `Look` (`src/worlds/world.ts`), and `picture.enter(look)` shows it from the next picture on. Before that a late family is loaded with `fetchLook(family)`, and `picture.prepare(look)` in idle time sends off its ground until `picture.isPrepared(look)`. The picture knows no families, only the numbers in that record. The juice gets its colours from whoever calls `enter`.

**Hand for the character, chance for the variety.** Each family has lists made by hand: grounds with their lamp, sets of juices that belong together, kinds of fruits, marks. The seed picks from each and moves the numbers a little. Seed 0 is the first world of a family; the first orchard is the one from before there were worlds. `title` and `rare` are part of the look ("blue moon"; one in fifty is an eclipse, chocolate, or golden hour).

| | Orchard | Midnight | Sweets |
|---|---|---|---|
| Ground | porcelain at 7 hours of the day | wet slate with mica under a round moon, 9 nights | mother of pearl, 8 pale creams, dark ones from 75 on |
| Jelly | clear | darker, with some light of its own | cloudier |
| Marks | none | stars that drift in the juice | bands of cream, or pearls |
| Fruits | 17 kinds in 6 baskets (garden, berries, citrus, tropics, stone fruit, harvest), each with juices of its own | 10 kinds that shine | 13 kinds, sugared, creamy or in paper |

**One jelly for all.** The jelly has one set of shaders, and worlds only differ in its numbers. Only the ground is a program of its own for each material, compiled in idle time. A fruit is built when it is first seen, since all seven at once would take longer than a picture may.

**Fruits** (`src/picture/kinds.ts`): each kind is a function that puts skins and leaves together (`shape.ts`). A point of a skin says its dye and how much sugar, light and cream it has. Stripes run along the lines of the mesh, which is twisted for that, so their edges are sharp.

**Juice on a night ground** is drawn like wet stained glass: only its dye takes light, a net of moonlight moves in it, and it ends without an outline.

**Where two juices meet on the ground** the cells of the pool are far larger than a point of the picture. `Juice.stain` says which two juices each cell has most of; the shader reads their shares softly over 4 x 4 cells and only then lets the larger one win. So the line is as smooth as the outer edge.

## Beautiful by rule
`seen.ts` works out what the shader will show, in plain numbers, and `mend.ts` moves the juices apart until each can be told from the ground in all five moods and from the others, both also by the colour blind. Yellow and orange may not get so dark that they are brown. What cannot be mended is thrown again. `tests/worlds.test.ts` checks a thousand seeds of each family.

That model was compared with drawn snakes in six cases: middle colours are off by 0.07 on average (OKLab, where the least distance asked for is 0.16), more where a highlight lies. So the picture itself is measured too: `WHAT=contrast node scripts/picture.mjs scripts/worlds.mjs`. `WHAT=sheet` puts 60 worlds side by side, `WHAT=fruits` shows every kind, `WHAT=still` one world.

## A new family
Everything of a family is in files of its own, so that several people can add families at the same time. **Nothing in a shared file has to change.** If something shared is really missing, say so before you build it.

1. **`src/worlds/looks/families/<id>.ts`** exports a function with the name of the family: `export function lagoon(seed: number): Look`. That is all it takes to be found by the game, the tests and the sheets. `midnight.ts` is the best one to copy from. It is loaded when somebody may soon come to it, with all that it imports.
2. **The ground, `src/picture/grounds/<name>.glsl`**, imported with `?raw` as `ground.material`. One or both of
   - `vec4 groundMap(vec2 xz)`: what does not move. It is drawn once into a map, and the jelly looks through to it, so wood, sand or paper is bent by the snake. rgb: how much more the floor (`Mood.floor`) throws back here, 0 to 2, 1 = as it is. Alpha: how much of `Mood.below`, the light that the ground has by itself, comes from here. It may be dear, but the map has only about 2000 points across.
   - `vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view)`: in every picture, for what moves or glints. `key.a` is 1 where jelly is in the way of the lamp. Keep it to two or three reads of `uNoise`.

   What `groundLight` adds, the jelly does not see through itself. On a dark ground keep the mean as it was, or pools get a dark line around them.

   Both can use `uGround.x` (`grain`), `uGround.zw` (`more`), `uGroundInk[0..1]` (`inks`), `uGroundAt` (`at`), `uClock`, `uNoise` (smooth, without a seam, four different channels), `hash12`, and what is in `light.glsl`. If the ground lights by itself, tell its mean alpha as `ground.lights`, to `inksOf` as well, and give `ground` to `mended`, or the test of contrast does not know.
3. **Marks**: at most two of `points`, `bands`, `balls`, `flakes`, `cells`, `clouds`, with numbers (see `Mark`). `node scripts/picture.mjs` with a few of them is the quickest way to find out.
4. **Jelly and light**: `jelly` (`deep`, `murk`, `cloud`, `glow`, `shell`) and `lamp` (`from`, `window`, `wall`, `round`, `other`). With `glow` above 0 pools are drawn as wet stained glass. `Mood.below` is light from below.
5. **What one eats**: the kinds in `src/picture/kinds.ts` are for everybody. Own ones go into `look.kinds`, in a file beside the family (`<id>-fruits.ts`), made of `Shape` (`src/picture/shape.ts`) and the helpers that `kinds.ts` exports. Points of a skin have `dye`, `sugar`, `glow`, `milk`, `matt` (for cut faces, which would only mirror the window). A `shy` fruit shows its own colour only when the head comes near.
6. **Juices**: sets of seven (`Tone`: how light, how strong, which hue) through `mended`, which moves them apart. Keep the strength at 0.12 or more on dark ground, or they get grey.
   A red that has to be told from a dark ground by whoever is colour blind gets lighter until it is pink, so make the ground darker rather than the cherry paler. A blue stays below the strength of a screen's. `ripe.ts` knows which hues, and how pale a red, a fruit can have, and `lookOf` throws again when the juices were moved out of that. New kinds belong in its list.
7. **A treat** (`src/worlds/looks/treats/<id>.ts`), handed on by the family's file with `export { treat } from "../treats/<id>"`. It is what one would run for: creamy, wet, one clear shape from above. `like` is the juice it wants, and it gets the nearest one of this seed; whatever runs down in it is painted with that (`own`), so that sauce, drops and puddle are one. No red ones: a red splash that covers all is blood. Fewer than 10,000 points, since it gets a new shape in each picture (`src/picture/soft.ts`). Its shapes come from `poured.ts` (a sauce over a skin) and `frozen.ts` (balls, cones, lollies, sprinkles).
8. At least six named variations and a rare one (`rare`, one in fifty). Seed 0 is what everybody sees first.

Look at it, each with its own `--port`:
```
WHAT=still WORLDS=lagoon:0 node scripts/picture.mjs scripts/worlds.mjs --port 5231 --query length=30 --out .builds/lagoon
WHAT=sheet FAMILIES=lagoon ... --size 720x450      WHAT=fruits FAMILIES=lagoon ...      WHAT=contrast FAMILIES=lagoon ... --size 720x450 --ratio 1
WHAT=treats WORLDS=lagoon:0 AGES=0.4,1.6,2.6,3.8,5.2,6.4 ...
npx vitest run --dir tests tests/worlds.test.ts
node scripts/perf-build.mjs new only=moments && node scripts/perf-picture.mjs new new world=lagoon:0 cost only=longest,feast,over port=5232
```
`MOOD=1` to `4` shows a still at 25, 50, 75 and 100.

## Ice, lava, arcade
| | Ice bar | Lava | Neon arcade |
|---|---|---|---|
| Ground | `frost.glsl`: lit glass, frost that grows from the edges, more so where it is dark; there the sky dances too | `embers.glsl`: smooth dark plates, wide warm light near the edges that breathes, and a calm middle | `neon.glsl`: black glass, a grid that takes the colour of the jelly near by (`glowAt`), a tinted lamp that lies on it (`moonlit`), and one across in the colour of `Mood.below` |
| Jelly | clear, no light of its own | with light of its own | with light of its own |
| Flavours | sorbets, pale, with one or two strong berries; each menu only on bars where all of it is seen | honey, caramel, blood orange, cherry, plum: one family, told apart by how light they are | all of them, loud |
| Marks | clouds of cream, chips of clear ice | a thread of chocolate and embers, or embers and faint threads of fire | thin lines of light that wind around the juice, sparks |
| Eaten | lollies, sorbet in its shell, cones, berries in melting ice, frosted fruit | blood orange, dipped strawberry, caramel, flan, waffle with honey, ripe fruit | the fruits of the reels, clear jellies, rings, hearts |
| Rare | northern lights | blue flame | sunrise |

- **A flavour is a juice with the kinds that it really comes in**, so there is no blue pear, and a juice stays with its fruit. Those with the fewest kinds choose first.
- **`src/picture/fresh.ts`** has what more than one of them serves. Edges of colours are lines of the mesh, never something painted across it: `citrus` runs along the skins between its segments, each of which is a small wet cushion. What is poured (`poured` in lava-fruits.ts) goes under the skin below its edge, and what lies in ice is a skin of its own that looks out of it.
- **The rainbow fruit** only turns those points that have just the fruit's own dye. So it is a kind that has them, and `mixed` in `fresh.ts` gives back the dye itself at both ends.
- A ground that lights only in lines tells the test the light of the rest, not the mean (`lights` of lava is 0.02), or the reds are mended to pink.
- **A narrow family of flavours is looked for, not mended.** `mended` pushes juices apart by hue and ends at all hues at once. Here the numbers were searched with `faults` against all grounds they are served on, within the hues of the family, so there is nothing left to mend.
- **`Stuff.lit`**: juice on a ground that shines by itself is clear like syrup on a window, with the frost seen through it and a line of light at its edge. With `glow` it is syrup by night: dark where it is thick, and where light gathers it goes over to amber, never to pink.
- **Never blood or flesh.** Red that covers all, beside pink, cream or white, is raw meat, however good each of them looks alone. So a set with a cherry red has honey, orange, purple or green beside it, its pinks lean to purple (hue below 330), and red juice lets light through (`lit`). `WHAT=ends` shows what is left on the ground at the end of a round: look at a dozen seeds of each world, that is where it happens. `isRaw` in `ripe.ts` knows the two worst cases, red beside pale pink and a pale salmon alone, and `lookOf` throws again for the families in `HELD`; tea, ink and arcade are not among them. `lit` also makes juice clear on pale ground, as in the lagoon.
- **Gold is contrast**: nearly white where it mirrors the candle, red-brown in its shade, little between, and something dark and blue beside it. All at one light it is brown.
