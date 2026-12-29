import type { Fruit } from "../contract.ts";
import { NUMBERS } from "./numbers.ts";

const { firm, fresh, melts, radius, last, worth, feast } = NUMBERS.treat;

/** What a treat is so many seconds after it has landed, or before that. */
export function treatAt(age: number): Required<Pick<Fruit, "radius" | "big" | "treat">> {
  const part = Math.max(0, Math.min(1, (age - firm) / (melts - firm))), now = age > fresh ? Math.max(1, Math.ceil(((worth - 1) * (melts - age)) / (melts - fresh))) : worth;
  return { radius: radius + (last - radius) * part, big: now >= feast, treat: { lands: Math.max(0, -age), left: 1 - part, worth: now } };
}
