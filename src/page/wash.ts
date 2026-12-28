import { SOFT, SPRINGS, type FullPicture } from "../picture";
import { isCalm } from "./calm";

/** Where the new picture comes through, in points of the page, and how large it is there from the start. Below 0 it comes later. */
export interface Spring { readonly x: number; readonly y: number; readonly from: number }
type Triple = readonly [number, number, number];

/** Seconds until all of the old picture is gone: when a round begins, and when a world opens. */
const QUICK = 0.7, GRAND = 1.8, FADE = 0.35;
/** So many times as quickly it goes on for whoever does not wait for the end of it. */
const HURRIED = 4;
/** The rim of juice, as a part of the shorter side of the page, and how far it swings, as a part of its width. */
const RIM = 0.062, SWING = 0.3;

/** Washes the picture away that was seen until now, with juice and from several places at once. */
export function createWash(scene: HTMLCanvasElement, picture: FullPicture) {
  const list = new Float32Array(3 * SPRINGS), dyes = new Float32Array(3 * SPRINGS);
  let springs: Spring[] = [], time = 0, all = 0, rate = 1, reach = 0, rim = 0, isOn = false, isSlow = false;
  let lamp: Triple = [0, 0, 1];

  /** Quick at first when somebody plays already and wants to see where. A world opens slowly, from every blot. */
  const radiusAt = (part: number): number => reach * (isSlow ? part ** 1.3 : 1 - (1 - part) ** 1.3);
  const progress = (): number => Math.min(1, time / all);

  function show(): void {
    const part = progress(), radius = radiusAt(part);
    springs.forEach(({ x, y, from }, i) => list.set([x, y, from + radius], 3 * i));
    // It begins thin.
    const early = (3 * radius) / reach, wide = rim * Math.min(1, 0.4 + early);
    picture.wash({ springs: list, dyes, count: springs.length, rim: [wide, SWING * wide * Math.min(1, early), 2.2 * time], lamp, fade: isCalm() ? 1 - part : -1 });
  }
  function end(): void {
    if (isOn) picture.wash(null);
    isOn = false;
  }
  scene.addEventListener("webglcontextlost", end);

  return {
    get isOn() { return isOn; },
    end,
    /** Whether the old picture is still seen at this point of the page. */
    covers: (x: number, y: number): boolean => isOn && !isCalm() && springs.reduce((all, spring) => all + Math.exp((spring.from + radiusAt(progress()) - Math.hypot(x - spring.x, y - spring.y)) / (SOFT * rim)), 0) < 0.6,
    /** From the picture that was drawn just now. `juices` are what comes in with the new one, from 0 to 1, and `lamp` is where its light comes from: right, up, and towards the eye. */
    start(from: readonly Spring[], juices: readonly Triple[], [aside, up, along]: Triple, isGrand: boolean): void {
      const { innerWidth: width, innerHeight: height } = window;
      springs = from.slice(-SPRINGS), time = 0, rate = 1, rim = RIM * Math.min(width, height);
      springs.forEach((_, i) => dyes.set(juices[i % juices.length]!, 3 * i));
      all = isCalm() ? FADE : isGrand ? GRAND : QUICK;
      reach = 0, isSlow = isGrand;
      for (let u = 0; u <= 8; u++) for (let v = 0; v <= 8; v++) reach = Math.max(reach, Math.min(...springs.map(({ x, y, from }) => Math.hypot(x - (u * width) / 8, y - (v * height) / 8) - from)));
      reach += 2 * rim;
      const far = Math.hypot(aside, up, along);
      lamp = [aside / far, along / far, up / far];
      isOn = true;
      show();
    },
    /** Somebody plays already: the rest goes quickly, and first from these places. */
    hurry(from: readonly Spring[]): void {
      const radius = radiusAt(progress());
      springs = [...springs, ...from.map((spring) => ({ ...spring, from: spring.from - radius }))].slice(-SPRINGS);
      rate = HURRIED;
    },
    /** Before the picture is drawn. */
    step(dt: number): void {
      if (!isOn) return;
      time += dt * rate;
      if (time >= all) end();
      else show();
    },
  };
}
