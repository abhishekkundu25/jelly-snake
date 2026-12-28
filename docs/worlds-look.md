# How a world looks
`lookOf(family, seed)` in `src/worlds/looks` makes a `Look` (`src/worlds/world.ts`), and `picture.enter(look)` shows it from the next picture on. The picture knows no families, only the numbers in that record. The juice gets its colours from whoever calls `enter`.

**Hand for the character, chance for the variety.** Each family has lists made by hand: grounds with their lamp, sets of juices that belong together, kinds of fruits, marks. The seed picks from each and moves the numbers a little. Seed 0 is the first world of a family; the first orchard is the one from before there were worlds. `title` and `rare` are part of the look ("blue moon"; one in fifty is an eclipse, chocolate, or golden hour).

| | Orchard | Midnight | Sweets |
|---|---|---|---|
| Ground | porcelain at 7 hours of the day | wet slate with mica under a round moon, 9 nights | mother of pearl, 8 pale creams, dark ones from 75 on |
| Jelly | clear | darker, with some light of its own | cloudier |
| Marks | none | stars that drift in the juice | bands of cream, or pearls |
| Fruits | 17 kinds in 6 baskets (garden, berries, citrus, tropics, stone fruit, harvest), each with juices of its own | 10 kinds that shine | 13 kinds, sugared, creamy or in paper |

**Everything is a uniform.** There is one set of shaders for all worlds, so nothing is compiled when a world opens. A fruit is built when it is first seen, since all seven at once would take longer than a picture may.

**Fruits** (`src/picture/kinds.ts`): each kind is a function that puts skins and leaves together (`shape.ts`). A point of a skin says its dye and how much sugar, light and cream it has. Stripes run along the lines of the mesh, which is twisted for that, so their edges are sharp.

**Juice on a night ground** is drawn like wet stained glass: only its dye takes light, a net of moonlight moves in it, and it ends without an outline.

**Where two juices meet on the ground** the cells of the pool are far larger than a point of the picture. `Juice.stain` says which two juices each cell has most of; the shader reads their shares softly over 4 x 4 cells and only then lets the larger one win. So the line is as smooth as the outer edge.

## Beautiful by rule
`seen.ts` works out what the shader will show, in plain numbers, and `mend.ts` moves the juices apart until each can be told from the ground in all five moods and from the others, both also by the colour blind. Yellow and orange may not get so dark that they are brown. What cannot be mended is thrown again. `tests/worlds.test.ts` checks a thousand seeds of each family.

That model was compared with drawn snakes in six cases: middle colours are off by 0.07 on average (OKLab, where the least distance asked for is 0.16), more where a highlight lies. So the picture itself is measured too: `WHAT=contrast node scripts/picture.mjs scripts/worlds.mjs`. `WHAT=sheet` puts 60 worlds side by side, `WHAT=fruits` shows every kind, `WHAT=still` one world.

## A new family
Write `src/worlds/looks/<name>.ts`, add it to `FAMILIES` in `index.ts` and to `FamilyId`, and look at the sheet. New kinds of fruits go into `kinds.ts`, a new material into `ground.frag.glsl`, and a new mark into `jelly.frag.glsl`.
