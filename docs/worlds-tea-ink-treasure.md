# Tea house, ink and paper, treasure
How to build a world is in docs/worlds-look.md. Here is what these three do in their own way.

| | Tea house | Ink and paper | Treasure |
|---|---|---|---|
| Ground (`src/picture/grounds`) | `tea.glsl`: straw mat, wood or bamboo; before the window its lattice, a branch in blossom or bamboo | `paper.glsl`: pressed cotton with one pale drawing out of seven | `velvet.glsl`: folds, cushions, brocade, sprigs of gold thread far apart, a heap of coins |
| At 75 and 100 | the window lies on the dark floor as lantern light and as moonlight | the same drawing in silver on indigo, then in gold on black | other cloths, at last black with twice the gold |
| Snake | petals that turn, or silk of milk; the head is honey or amber | clear grey ink with silk in it and a dark rim; only the fruits bring colour | leaves of gold that flash |
| What one eats | 14 kinds, all in `tea-fruits.ts` or shared | 17 kinds with a line of ink around them, pale until the head comes near (`shy`) | 17 kinds, deep towards the candle and light on the other side, leaves edged with gold |
| Rare | snow on blossom | gold leaf on black | dragon's hoard |

- **A line of ink** (`outlined` in `ink-fruits.ts`) is the skin of the fruit once more, a little larger and pushed down where it looks up. It is drawn with the leaves, so it costs no shader and turns, squashes and stretches with the fruit.
- **Wet paper**: `groundLight` reads the light around the jelly (`glowAt`) at a place that noise has moved, and cuts it off at a value. So a wash with a darker edge runs along with the snake. On dark paper there is none.
- **What shines by night** is the alpha of the ground map times `Mood.below`. By day `below` is nothing, and the same map serves both.
- **Clear as a gem** (`clear` in `treasure-fruits.ts`): the dye of each point goes deeper on the side of the lamp and paler on the other. The rainbow fruit is left out, since it is dyed anew in each picture.
- **Juices** were moved by hand and then by search until next to nothing has to be mended: a mended juice drifts towards neon, or away from the fruit it came from.
- **A flavour each**: honey, amber, peach and plum with matcha as an accent; muted pigments, thinned with water in the fruit (`deeper` below 0); ruby, amber, emerald and amethyst, deep and with gold in them. No frame in any of them, since the screen is the field.
- **Left out** because one did not want to eat it at once, or hardly saw it: lychee, scraps of gold on the fruit, dark threads of ink in the snake (they looked like hairs).
