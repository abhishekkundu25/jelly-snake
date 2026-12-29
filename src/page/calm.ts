import type { GameEvent } from "../contract";

/** What whoever asks for less motion is spared: the picture does not shake, no wave of light runs through, and a big fruit does not gush. */
const wishes = matchMedia("(prefers-reduced-motion: reduce)");
const quiet = (event: GameEvent): GameEvent => (event.kind === "gulp" && (event.fruit.big || event.fruit.treat) ? { ...event, fruit: { ...event.fruit, big: false, treat: undefined } } : event);

export const isCalm = (): boolean => wishes.matches;
/** The events as the juice and the picture are to hear them. Rules, body and sound hear them all. */
export const forJuice = (events: readonly GameEvent[]): readonly GameEvent[] => (isCalm() && events.length ? events.filter(({ kind }) => kind !== "best").map(quiet) : events);
export const forPicture = (events: readonly GameEvent[]): readonly GameEvent[] => (isCalm() && events.length ? events.filter(({ kind }) => kind !== "best" && kind !== "bitten").map(quiet) : events);
