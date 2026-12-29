# Jelly Snake

Eat. Grow. Don't bite yourself or the edge.

**[Play it in your browser](https://abhishekkundu25.github.io/jelly-snake/)**, on a computer or a phone.

![A long, colourful snake of clear jelly bursts a big fruit, and its juice sprays over a pale table](public/preview.jpg)

The snake game everybody knows, and the snake is real jelly. It swings in every bend, squashes against itself and bulges where a fruit slides through it. Every bite bursts inside, and the juice runs down the clear body and swirls into the colours of everything eaten before. The whole screen is the field, and its edges are the walls.

Now and then something special drops in and melts, such as a giant ice lolly: 5 points while it is fresh, down to 1, and you don't get longer from it.

There are twelve worlds, each with its own light, fruits, snake and music. They open one after the other by all the fruits you have ever eaten. One number makes everything in a round, so no visit to a world is like the last one.

## Play

| | |
|---|---|
| Mouse | The snake swims to the pointer. No button needed |
| Keys | Arrows, or W A S D |
| Finger | Drag anywhere, the way it should swim |
| Again | Click, tap or press a key |
| Sound | M |
| Keep the picture at the end | The small arrow in the corner |

Brushing past yourself is free. Driving into yourself, or into the edge, is not.

It works offline after the first visit. Nothing is tracked and nothing is sent anywhere.

## Work on it

It needs Node 26 and a browser with WebGL 2.

```sh
npm ci
npm run dev
npm test
npm run build
```

`src/contract.ts` says how the parts talk to each other. The body is a soft body of small cells, moved by a solver that comes from [Jelly Lab](https://github.com/abhishekkundu25/jelly-lab). More about [the picture](docs/picture.md), [the juice](docs/juice.md), [the sound](docs/sound.md), [the page](docs/page.md) and [how light it is](docs/performance.md).
