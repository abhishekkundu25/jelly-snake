import { COLOURS } from "../../picture/colours";
import { cut, ground, lit, shade, type Rgb } from "./light";
import type { Snake } from "./snake";

/** What of the page is drawn on, in widths around the line. */
export const SHOWN = { from: -4.7, to: 5.6, above: -1.35, below: 1.75 } as const;
/** Places across a cut through jelly. */
const ACROSS = 48;
const DROP = 0.3;
/** Half of a picture of one, with its shade. */
const SPRITE = 3.4 * DROP;
/** Shade falls so far aside for the height of the middle, and is that much wider than the jelly. */
const FALLS = 0.80, WIDER = 1.52;

/** How the line lies on the page: from left to right, or up. */
export interface Place {
  readonly isUpright: boolean;
  /** Points of the page for a width, and dots of the screen for each of them. */
  readonly width: number;
  readonly ratio: number;
}

interface Picture { readonly canvas: HTMLCanvasElement; readonly pen: CanvasRenderingContext2D }
function canvasOf(width: number, height: number): Picture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width)), canvas.height = Math.max(1, Math.round(height));
  return { canvas, pen: canvas.getContext("2d")! };
}

/** A cut through each colour for `LEVELS` widths of jelly, the last `THICK` thick on each side. Worked out when it is first needed. */
const LEVELS = 10, THICK = 0.72;
type Cuts = Uint8ClampedArray;

/** A jelly that is round about a line. For each column of dots: half the width, the middle, and the place in `worn`. */
interface Shape {
  readonly half: Float32Array; readonly middle: Float32Array; readonly place: Float32Array;
  /** How far it is to the middle of the nearest lump, 1 at its skin, and the colour of that. */
  readonly lump: Float32Array; readonly lumpColour: Uint8Array;
}
const shapeOf = (columns: number): Shape => ({ half: new Float32Array(columns), middle: new Float32Array(columns), place: new Float32Array(columns), lump: new Float32Array(columns).fill(9), lumpColour: new Uint8Array(columns) });

interface Paint {
  readonly image: ImageData; readonly isUpright: boolean;
  /** Dots for a width, and where the picture begins across. */
  readonly dots: number; readonly top: number;
  readonly shape: Shape; readonly worn: readonly number[]; readonly size: number;
  /** So much deeper is its colour than it is thick. */
  readonly deep: number;
  readonly what: "both" | "jelly" | "shade";
}

/** Two colours meet in tongues that reach into each other. */
const TONGUES = Array.from({ length: 2 * ACROSS }, (_, i) => {
  const q = (2 * (i % ACROSS)) / (ACROSS - 1) - 1;
  return i < ACROSS ? 0.20 * Math.sin(2.9 * q + 0.6) + 0.07 * Math.sin(7 * q) : 0.22 * Math.cos(3.3 * q - 0.4) - 0.07 * Math.sin(6 * q + 1);
});
const smooth = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Dots of a jelly and of its shade. */
function paint({ image, isUpright, dots, top, shape, worn, size, deep, what }: Paint, cutsOf: (colour: number) => Cuts): void {
  const { data, width, height } = image, columns = isUpright ? height : width, rows = isUpright ? width : height;
  const along = isUpright ? -4 * width : 4, across = isUpright ? 4 : 4 * width, start = isUpright ? 4 * width * (height - 1) : 0;
  // The lamp stands to the upper left: the shade falls ahead of a snake that looks to the right, and behind one that looks up.
  const shift = Math.round((isUpright ? -1 : 1) * FALLS * 0.59 * size * dots), { half, middle, place, lump, lumpColour } = shape;
  const last = worn.length - 1, slopeAt = (column: number): number => ((half[Math.min(columns - 1, column + 1)]! - half[Math.max(0, column - 1)]!) * dots) / 2;
  const cutsOfWorn = worn.map(cutsOf), light = [0, 0, 0], dark = [0, 0, 0];
  data.fill(0);
  for (let column = 0; column < columns; column++) {
    const from = start + column * along, thrower = Math.max(0, Math.min(columns - 1, column - shift)), wide = half[thrower]! * WIDER;
    if (wide > 0 && what !== "jelly") {
      const center = middle[thrower]! + FALLS * half[thrower]!, slope = slopeAt(thrower) * WIDER, at = place[thrower]!, i0 = Math.floor(at), f = smooth((at - i0 - 0.2) / 0.6);
      const one = COLOURS[worn[Math.max(0, Math.min(last, i0))]!]!.dye, two = COLOURS[worn[Math.max(0, Math.min(last, i0 + 1))]!]!.dye;
      for (let k = 0; k < 3; k++) {
        const dye = (one[k]! + (two[k]! - one[k]!) * f) / 255;
        light[k] = ground[k]! * lit(dye), dark[k] = ground[k]! * shade(dye);
      }
      for (let row = Math.max(0, Math.floor((center - wide - top) * dots)), end = Math.min(rows, (center + wide - top) * dots); row < end; row++) {
        const v = (row + 0.5) / dots + top - center, over = (wide * wide - v * v) / (2 * Math.hypot(v, wide * slope) + 1e-4) / size;
        if (over <= 0) continue;
        const pale = smooth((over - 0.52) / 0.2), i = from + row * across;
        for (let k = 0; k < 3; k++) data[i + k] = dark[k]! + (light[k]! - dark[k]!) * pale;
        data[i + 3] = 255 * smooth(over / 0.34);
      }
    }
    const own = half[column]!;
    if (own <= 0 || what === "shade") continue;
    const slope = slopeAt(column), level = Math.min(LEVELS - 1.001, Math.max(0, ((own * deep) / THICK) * LEVELS - 1)), thin = Math.floor(level), part = level - thin, base = 4 * ACROSS * thin;
    const at = place[column]!, away = lump[column]! ** 2, cutsOfLump = away < 1.1 ? cutsOf(lumpColour[column]!) : null;
    for (let row = Math.max(0, Math.floor((middle[column]! - own - top) * dots) - 1), end = Math.min(rows, (middle[column]! + own - top) * dots + 1); row < end; row++) {
      const v = (row + 0.5) / dots + top - middle[column]!, over = ((own * own - v * v) / (2 * Math.hypot(v, own * slope) + 1e-4)) * dots + 0.5;
      if (over <= 0) continue;
      const q = v / own, x = Math.max(0, Math.min(ACROSS - 1.001, (q + 1) * 0.5 * (ACROSS - 1))), cell = Math.floor(x), f = x - cell, i = from + row * across, a = base + 4 * cell, b = a + 4 * ACROSS;
      const i0 = Math.round(at) - 1, meets = smooth((at - i0 - 0.5 - 0.37 + TONGUES[cell + (i0 & 1) * ACROSS]!) / 0.26);
      const one = cutsOfWorn[Math.max(0, Math.min(last, i0))]!, two = cutsOfWorn[Math.max(0, Math.min(last, i0 + 1))]!;
      const swallowed = cutsOfLump ? 1 - smooth((away + 1.25 * q * q - 0.7) / 0.35) : 0;
      const cover = Math.min(1, over), under = (data[i + 3]! / 255) * (1 - cover), all = cover + under;
      const read = (cuts: Cuts, k: number): number => {
        const near = cuts[a + k]! + (cuts[a + 4 + k]! - cuts[a + k]!) * f, far = cuts[b + k]! + (cuts[b + 4 + k]! - cuts[b + k]!) * f;
        return near + (far - near) * part;
      };
      for (let k = 0; k < 3; k++) {
        // Light adds up, not what is shown of it: no brown where two colours meet.
        let own = meets < 0.01 ? read(one, k) : meets > 0.99 ? read(two, k) : Math.sqrt(read(one, k) ** 2 * (1 - meets) + read(two, k) ** 2 * meets);
        if (swallowed > 0) own += (read(cutsOfLump!, k) - own) * swallowed;
        data[i + k] = (own * cover + data[i + k]! * under) / all;
      }
      data[i + 3] = 255 * all;
    }
  }
}

export function createLook(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d")!, cuts: (Cuts | undefined)[] = [];
  let place: Place = { isUpright: false, width: 1, ratio: 1 }, sprites = new Map<number, { jelly: Picture; shade: Picture }>();
  let body = canvasOf(1, 1), image = body.pen.createImageData(1, 1), shape = shapeOf(1), fine = 1;
  function cutsOf(colour: number): Cuts {
    const known = cuts[colour];
    if (known) return known;
    const { isUpright } = place, own = new Uint8ClampedArray(4 * ACROSS * LEVELS), dye = COLOURS[colour]!.dye.map((byte) => byte / 255) as Rgb;
    for (let i = 0; i < LEVELS; i++) cut(own, 4 * ACROSS * i, ACROSS, dye, (THICK * (i + 1)) / LEVELS, isUpright ? -0.62 : -0.6, isUpright ? 0 : 0.34);
    return (cuts[colour] = own);
  }
  const isLong = SHOWN.to - SHOWN.from, isWide = SHOWN.below - SHOWN.above;
  /** Only so much of the line has snake on it. */
  const SNAKE = { from: -4.7, to: 1.6 } as const;
  const dotsOf = () => place.width * place.ratio * fine;

  function resize(to: Place): void {
    place = to;
    const { isUpright, width, ratio } = place, long = isLong * width, wide = isWide * width;
    canvas.width = Math.round((isUpright ? wide : long) * ratio), canvas.height = Math.round((isUpright ? long : wide) * ratio);
    canvas.style.width = `${isUpright ? wide : long}px`, canvas.style.height = `${isUpright ? long : wide}px`;
    sprites = new Map(), cuts.length = 0, sizeBody();
  }
  function sizeBody(): void {
    const long = (SNAKE.to - SNAKE.from) * dotsOf(), wide = isWide * dotsOf();
    body = place.isUpright ? canvasOf(wide, long) : canvasOf(long, wide);
    image = body.pen.createImageData(body.canvas.width, body.canvas.height);
    shape = shapeOf(place.isUpright ? body.canvas.height : body.canvas.width);
  }
  /** From a place on the line to one on the canvas, in points. */
  const toCanvas = (a: number, v: number): [number, number] => (place.isUpright ? [(v - SHOWN.above) * place.width, (SHOWN.to - a) * place.width] : [(a - SHOWN.from) * place.width, (v - SHOWN.above) * place.width]);

  function dropOf(colour: number) {
    const known = sprites.get(colour);
    if (known) return known;
    const dots = place.width * place.ratio, side = Math.ceil(2 * SPRITE * dots), shape = shapeOf(side);
    for (let i = 0; i < side; i++) shape.half[i] = Math.sqrt(Math.max(0, DROP * DROP - ((i + 0.5) / dots - SPRITE) ** 2));
    const [jelly, shade] = (["jelly", "shade"] as const).map((what) => {
      const picture = canvasOf(side, side), image = picture.pen.createImageData(side, side);
      paint({ image, isUpright: place.isUpright, dots, top: -SPRITE, shape, worn: [colour], size: DROP / 0.59, deep: 2.2, what }, cutsOf);
      picture.pen.putImageData(image, 0, 0);
      if (what === "jelly") glint(picture.pen, side / 2 - 0.36 * DROP * dots, side / 2 - 0.42 * DROP * dots, 0.24 * DROP * dots, 0.15 * DROP * dots, -0.6, 0.95);
      return picture;
    }) as [Picture, Picture];
    sprites.set(colour, { jelly, shade });
    return { jelly, shade };
  }

  function glint(on: CanvasRenderingContext2D, x: number, y: number, long: number, wide: number, turn: number, strength: number): void {
    on.save();
    on.translate(x, y), on.rotate(turn), on.scale(long, wide);
    const light = on.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, `rgba(255,255,255,${strength})`), light.addColorStop(0.55, `rgba(255,255,255,${0.8 * strength})`), light.addColorStop(1, "rgba(255,255,255,0)");
    on.fillStyle = light, on.beginPath(), on.arc(0, 0, 1, 0, 7), on.fill();
    on.restore();
  }

  function drawBody(snake: Snake): void {
    const { tip, long, size, lumps, worn } = snake, dots = dotsOf(), { half, middle, place: places, lump, lumpColour } = shape;
    for (let i = 0; i < half.length; i++) {
      const behind = tip - (SNAKE.from + (i + 0.5) / dots), part = behind / long, isIn = part > 0 && part < 1;
      half[i] = isIn ? snake.half(part) : 0;
      // Where it is low one sees it a little nearer.
      middle[i] = isIn ? snake.aside(part) + (place.isUpright ? 0 : 0.02 * size + 0.13 * (0.59 * size - half[i]!)) : 0;
      places[i] = snake.place(part);
      lump[i] = 9;
      for (const { at, colour } of lumps) {
        const away = Math.abs(behind - at) / (0.46 * size);
        if (away < lump[i]!) lump[i] = away, lumpColour[i] = colour;
      }
    }
    // Across the line it is wider where it lies aslant.
    for (let i = 1; i < half.length; i++) if (half[i]! > 0 && half[i - 1]! > 0) half[i]! *= Math.min(1.5, Math.hypot(1, (middle[i]! - middle[i - 1]!) * dots));
    paint({ image, isUpright: place.isUpright, dots, top: SHOWN.above, shape, worn, size, deep: 1 + 0.35 * (1 - size), what: "both" }, cutsOf);
    body.pen.putImageData(image, 0, 0);
    const [x, y] = toCanvas(place.isUpright ? SNAKE.to : SNAKE.from, SHOWN.above), { width, height } = body.canvas;
    pen.drawImage(body.canvas, x, y, width / (place.ratio * fine), height / (place.ratio * fine));
    // The window, where the back goes down to the tail.
    const at = 0.86 + 0.5 * (snake.aside(1) - snake.aside(0.7)), [gx, gy] = toCanvas(tip - at * long, snake.aside(at) + (place.isUpright ? 0.08 : -0.13) * size);
    glint(pen, gx, gy, 0.21 * size * place.width, 0.028 * size * place.width, place.isUpright ? Math.PI / 2 : -0.1, 0.9);
  }

  function drawEyes({ tip, size, lid, aside }: Snake): void {
    const { isUpright, width } = place;
    for (const side of [-1, 1]) {
      const [x, y] = toCanvas(tip - (isUpright ? 0.41 : 0.465) * size, aside(0.05) + (side * 0.317 - (isUpright ? 0 : 0.07)) * size), r = (isUpright ? 0.265 : 0.28) * size * width;
      pen.save();
      pen.translate(x, y), pen.scale(r, r);
      const white = pen.createRadialGradient(-0.25, -0.3, 0.1, 0, 0, 1);
      white.addColorStop(0, "#efe9df"), white.addColorStop(0.75, "#ddd3c7"), white.addColorStop(1, "#b9aa9b");
      pen.beginPath(), pen.arc(0, 0, 1, 0, 7), pen.fillStyle = white, pen.fill();
      pen.clip();
      const [ax, ay] = isUpright ? [0.05, -0.44] : [0.43, -0.02];
      pen.translate(ax, ay), pen.scale(isUpright ? 1 : 0.88, isUpright ? 0.82 : 1);
      const iris = pen.createRadialGradient(0, 0, 0.44, 0, 0, 0.62);
      iris.addColorStop(0, "#0b0908"), iris.addColorStop(0.45, "#3a1d0d"), iris.addColorStop(1, "#7a451c");
      pen.beginPath(), pen.arc(0, 0, 0.6, 0, 7), pen.fillStyle = iris, pen.fill();
      pen.fillStyle = "rgba(255,250,240,.2)", pen.fillRect(-0.16, -0.2, 0.12, 0.3);
      pen.restore();
      if (lid > 0.02) {
        pen.save();
        pen.beginPath(), pen.arc(x, y, r, 0, 7), pen.clip();
        const skin = pen.createRadialGradient(x - 0.3 * r, y - 0.5 * r, 0, x, y, r);
        skin.addColorStop(0, "#8af0c4"), skin.addColorStop(0.5, "#4fcb95"), skin.addColorStop(1, "#2f9d6e");
        pen.fillStyle = skin, pen.beginPath(), pen.ellipse(x, y - r, 1.3 * r, 2 * r * lid, 0, 0, 7), pen.fill();
        pen.restore();
      }
      if (lid < 0.35) glint(pen, x - 0.53 * r, y - 0.4 * r, 0.2 * r, 0.17 * r, -0.6, 1);
    }
  }

  return {
    resize,
    draw(snake: Snake): void {
      const { width, ratio } = place, before = performance.now();
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, canvas.width, canvas.height);
      for (const what of ["shade", "jelly"] as const) for (const drop of snake.drops) {
        const { jelly, shade } = dropOf(drop.colour), { high, squash } = drop, picture = what === "shade" ? shade : jelly;
        // Up the page is away and up in the air; the shade goes the other way.
        const [x, y] = toCanvas(drop.a, 0), side = SPRITE * width, wide = 1 - 0.5 * squash, tall = 1 + squash;
        const [dx, dy] = what === "shade" ? [high * width, 0.97 * high * width] : [0, -0.36 * high * width - (tall - 1) * DROP * width];
        pen.globalAlpha = what === "shade" ? 1 / (1 + 1.5 * high) : 1;
        pen.drawImage(picture.canvas, x + dx - side * wide, y + dy - side * tall, 2 * side * wide, 2 * side * tall);
      }
      pen.globalAlpha = 1;
      drawBody(snake), drawEyes(snake);
      // A slow machine gets fewer dots, before the snake begins to stutter.
      if (performance.now() - before > 7 && fine * ratio > 0.8) fine *= 0.75, sizeBody();
    },
  };
}
