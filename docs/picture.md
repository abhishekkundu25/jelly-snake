# The picture
`src/picture` draws jelly on a ground that fills the screen from edge to edge, under one low lamp. What follows is the first orchard; how the other worlds differ is in docs/worlds-look.md.

```ts
const picture = createPicture(canvas);            // sends its shaders off with the first `draw`
picture.enter(look);                              // another world, at once and without compiling anything
picture.resize(innerWidth, innerHeight, devicePixelRatio);
picture.draw(dt, truth, lumps, body, juice, events); // nothing is drawn until `picture.isReady`
```

**Jelly does not shine by itself, light goes through it.** `jelly.frag.glsl` works out how long the way through it is, and takes away what the dye takes (`COLOURS`, `absorb`). A little cloud in it catches the lamp, and the lamp gathers on the side away from it. Only `heat`, `best` and a bite add light, and little.

- **The snake** is a clear skin with juice in it. A line of sight is carried over to the straight snake at rest, by `body.spine`. There the juice (`InnerJuice.dye` and `wave`), its bubbles, the lumps and the sunk half of the eyes are formulas, no meshes. The lines of sight in a colour that meets another are not mixed as dyes, or it would turn brown.
- **Pieces, fruits and drops** are as thick as their far side is behind the near one (`uBack`, half the size). Pools lie on the ground, so that is their far side.
- **Fruits** (`fruit.ts`) have shapes of their own. The ball that the body moves says how they are squashed and stretched. They are drawn 1.22 times as large as the rules count.
- **Light on the ground**: the jelly as the lamp sees it (`near`, `depth`), points of light that are bent where they enter it (`photon`), both together (`key`), and that far out of focus (`glow`). What flies higher than 1.2 throws its light no farther than from there.
- **Moods** (`moods.ts`): white, then at 25 rose, 50 sea, 75 night, 100 wine and gold, in 4 seconds, and back to white within 0.6 with a new round. The jelly keeps its colours, the ground changes.
- **What is snake and what is not**: while one plays, juice lands rich and round, and from 0.6 to 2.1 seconds after the big fruit it settles (`uWet`) to a flat wet film with two thirds of its colour and without the dark edge (`lying.glsl`). And light on the ground is weaker than the jelly (`ground.frag.glsl`). `uLoose` brings all of it back within 0.8 seconds of the bite, for the picture at the end.
- **Pools** shine by the light that runs along inside them and comes out at the edge away from the lamp, which is most of what one sees of them in a dark room. The window lies in them as a few broken shapes, not as a veil. The last 0.07 widths before the ground mirror nothing, or one would see the grid of the pool there.
- **The eyes** (`face.ts`) move apart for the open mouth, are half shut and turned to the viewer for 2.4 s after a big fruit, and grow and do not blink when it is tight (`body.face`).
- **The view** (`camera.ts`) is shifted and not tilted: the eye stands 60 high and a third of that in front, and looks straight down. So the field is a rectangle on the screen, and jelly is still seen from the front. At the height of the middle of the snake (0.47) the edge of the picture is just the edge of the field, 0.05 of spare aside, so nothing that presses against it is cut off. `toTable` counts at that height, straight and even. What `free` leaves out (notch, home bar) shows ground.

## Detail
`pace.ts` takes away a quarter of the pixels in each direction when pictures come late, and gives them back once. The step also decides about `DETAILS`: maps, points of light, smooth edges, bubbles. `setDetail(0..4)` holds one. It counts only while a round runs.

The full jelly is waited for half a second. If it is not compiled by then, a simple one is sent too (`PLAIN`), and the full one takes over when nobody plays. That way has not been seen on Windows yet.

## How it is drawn
`gl.ts` is all of WebGL 2 that is needed here: textures that keep their place, targets, passes that are compiled without anybody waiting, and shapes. It makes everything again when a phone has taken the graphics away. `tiles.ts` finds out where the lamp sees jelly, and only there points of light are asked for. When nothing is left but juice that lies still, the light on the ground is that of the last picture (`litFor`).

A new part that the lamp sees has to be told to `Tiles` too, or its light is missing.

## What it costs
Phone shape 0.7 to 1.6 ms of the graphics chip for a picture, 1440 x 900 double 1.4 to 3.0, both at full clock on an M6. Script 0.1. How that was measured, and what was tried without gain: [performance.md](performance.md).

## Look at it
`node scripts/picture.mjs play.mjs --query "length=30&seed=4"` (port 5212) hands `window.look` to a script: `step`, `draw`, `pose(frames, fruit, rare, mood)` for a snake that lies still, `blind` for one that bites itself.
