import screen from "../picture/shaders/fullscreen.vert.glsl?raw";
import { isCalm } from "./calm";
import shades from "./wash.frag.glsl?raw";

/** Where the new picture comes through, in points of the page, and how large it is there from the start. */
export interface Spring { readonly x: number; readonly y: number; readonly from: number }
type Triple = readonly [number, number, number];

/** Seconds until all of the old picture is gone: when a round begins, and when a world opens. */
const QUICK = 0.7, GRAND = 1.8, FADE = 0.35;
/** So many times as quickly it goes on for whoever does not wait for the end of it. */
const HURRIED = 4;
/** The rim of juice, as a part of the shorter side of the page, and how far it swings, as a part of its width. */
const RIM = 0.062, SWING = 0.3;
/** So softly places run into each other, as a part of that. The same is in the shader. */
const SOFT = 1.3;
const MOST = 24;
/** Nobody sees more points than these in something that is gone so soon. */
const MOST_PIXELS = 2.1e6;
const NAMES = ["uOld", "uPage", "uSprings", "uDyes", "uCount", "uRim", "uLamp"] as const;
type Places = Record<(typeof NAMES)[number], WebGLUniformLocation | null>;

/** Keeps the old picture over the new one and washes it away with juice, from several places at once. Without it the new one is there at once. */
export function createWash(scene: HTMLCanvasElement) {
  const old = document.getElementById("old") as HTMLCanvasElement;
  const gl = old.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  const list = new Float32Array(3 * MOST), dyes = new Float32Array(3 * MOST);
  /** The way over a small copy takes half the time in browsers that carry it through the processor. */
  const copy = document.createElement("canvas"), pen = copy.getContext("2d", { alpha: false })!;
  let springs: Spring[] = [], time = 0, all = 0, rate = 1, reach = 0, rim = 0, isOn = false, isSlow = false;
  let lamp: Triple = [0, 0, 1];
  let program: WebGLProgram | null = null, places: Places | null = null;

  function make(): void {
    if (!gl) return;
    program = gl.createProgram(), places = null;
    for (const [kind, text] of [[gl.VERTEX_SHADER, screen], [gl.FRAGMENT_SHADER, `#define MOST ${MOST}\n#define SOFT ${SOFT}\n${shades}`]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, `#version 300 es\n${text}`), gl.compileShader(shader), gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }
  make();
  // A phone takes it away from a page that was in the background.
  old.addEventListener("webglcontextlost", (event) => (event.preventDefault(), end()));
  old.addEventListener("webglcontextrestored", make);

  /** Quick at first when somebody plays already and wants to see where. A world opens slowly, from every blot. */
  const radiusAt = (part: number): number => reach * (isSlow ? part ** 1.3 : 1 - (1 - part) ** 1.3);

  const progress = (): number => Math.min(1, time / all);

  function draw(radius: number): void {
    if (!gl || !places) return;
    springs.forEach(({ x, y, from }, i) => list.set([x, y, from + radius], 3 * i));
    gl.viewport(0, 0, old.width, old.height);
    gl.uniform2f(places.uPage, innerWidth, innerHeight);
    gl.uniform3fv(places.uSprings, list), gl.uniform3fv(places.uDyes, dyes);
    gl.uniform1i(places.uCount, springs.length);
    // It begins thin.
    const wide = rim * Math.min(1, 0.4 + (3 * radius) / reach);
    gl.uniform3f(places.uRim, wide, SWING * wide * Math.min(1, (3 * radius) / reach), 2.2 * time);
    gl.uniform3f(places.uLamp, ...lamp);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function end(): void {
    isOn = false;
    old.hidden = true, old.style.opacity = "";
  }

  return {
    get isOn() { return isOn; },
    end,
    /** Whether the old picture is still seen at this point of the page. */
    covers: (x: number, y: number): boolean => isOn && !isCalm() && springs.reduce((all, spring) => all + Math.exp((spring.from + radiusAt(progress()) - Math.hypot(x - spring.x, y - spring.y)) / (SOFT * rim)), 0) < 0.6,
    /** Right after a picture was drawn, since the browser forgets it then. */
    keep(): void {
      if (!gl || !program || gl.isContextLost()) return;
      if (!places) {
        gl.useProgram(program);
        places = Object.fromEntries(NAMES.map((name) => [name, gl.getUniformLocation(program!, name)])) as Places;
      }
      const less = Math.min(1, Math.sqrt(MOST_PIXELS / (scene.width * scene.height))), width = Math.round(scene.width * less), height = Math.round(scene.height * less);
      if (old.width !== width || old.height !== height) old.width = copy.width = width, old.height = copy.height = height;
      pen.drawImage(scene, 0, 0, width, height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, copy);
      old.hidden = false, isOn = true;
    },
    /** `juices` are what comes in with the new picture, from 0 to 1, and `lamp` is where its light comes from: right, up, and towards the eye. */
    start(from: readonly Spring[], juices: readonly Triple[], [aside, up, along]: Triple, isGrand: boolean): void {
      if (!isOn) return;
      const { innerWidth: width, innerHeight: height } = window;
      springs = from.slice(-MOST), time = 0, rate = 1, rim = RIM * Math.min(width, height);
      springs.forEach((_, i) => dyes.set(juices[i % juices.length]!, 3 * i));
      all = isCalm() ? FADE : isGrand ? GRAND : QUICK;
      reach = 0, isSlow = isGrand;
      for (let u = 0; u <= 8; u++) for (let v = 0; v <= 8; v++) reach = Math.max(reach, Math.min(...springs.map(({ x, y, from }) => Math.hypot(x - (u * width) / 8, y - (v * height) / 8) - from)));
      reach += 2 * rim;
      const far = Math.hypot(aside, up, along);
      lamp = [aside / far, along / far, up / far];
      draw(isCalm() ? -1e5 : 0);
    },
    /** Somebody plays already: the rest goes quickly, and first from these places. */
    hurry(from: readonly Spring[]): void {
      const radius = radiusAt(progress());
      springs = [...springs, ...from.map((spring) => ({ ...spring, from: spring.from - radius }))].slice(-MOST);
      rate = HURRIED;
    },
    step(dt: number): void {
      if (!isOn) return;
      time += dt * rate;
      const part = progress();
      if (part === 1) return end();
      if (isCalm()) old.style.opacity = String(1 - part);
      else draw(radiusAt(part));
    },
  };
}
