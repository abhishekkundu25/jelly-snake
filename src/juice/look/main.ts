import { createBody } from "../../body";
import { COLOURS } from "../../picture/colours";
import { createPicture } from "../../picture";
import { createJuice } from "..";
import { Actor } from "./actor";

const query = new URLSearchParams(location.search), length = Number(query.get("length") ?? 30);
const palette = COLOURS.map(({ dye }) => dye.map((byte) => byte / 255) as [number, number, number]);
const began = performance.now(), juice = createJuice(palette), ready = performance.now() - began;
const picture = createPicture(document.querySelector("canvas")!), body = createBody();
let actor = new Actor(length, innerWidth / innerHeight), last = actor.events;
picture.setDetail(0);
picture.resize(innerWidth, innerHeight, devicePixelRatio);
addEventListener("resize", () => picture.resize(innerWidth, innerHeight, devicePixelRatio));

/** Returns how long the juice took. */
function step(dt = 1 / 60): number {
  actor.step(dt);
  last = actor.events;
  actor.events = [];
  body.step(dt, actor.truth, actor.lumps, last);
  const start = performance.now();
  juice.step(dt, actor.truth, actor.lumps, body, last);
  return performance.now() - start;
}
const draw = (dt = 1 / 60) => picture.draw(dt, actor.truth, actor.lumps, body, juice, last);
const again = () => void (actor = new Actor(length, innerWidth / innerHeight));
/** What a script or a key can ask for: `lime`, `big`, `rare`, `best`, `fall`, `again`, or a number for a colour. */
function act(what: string): void {
  if (what === "fall") actor.fall();
  else if (what === "best") actor.best();
  else if (what === "again") again();
  else if (what.startsWith("heat")) actor.truth.heat = Number(what.slice(4));
  else actor.serve(Number(what.replace(/\D/g, "") || 1), what.startsWith("big"), what.startsWith("rare"));
}
Object.assign(window, { look: { get actor() { return actor; }, get events() { return last; }, juice, body, picture, ready, step, draw, act } });
if (!query.has("still")) {
  const keys: Record<string, string> = { b: "big1", r: "rare", w: "best", e: "fall", n: "again" };
  addEventListener("keydown", ({ key }) => act(keys[key] ?? String(Math.floor(Math.random() * 6))));
  let was = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - was) / 1000);
    was = now;
    if (dt > 0) step(dt), draw(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
