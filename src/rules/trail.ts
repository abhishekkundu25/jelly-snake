/** Where the head has been: places at even distances, the newest first. */
export const FINE = 1 / 32;
const ROOM = 8192;

export interface Trail {
  /** Way from the head back to the newest place. */
  readonly since: number;
  readonly count: number;
  clear(x: number, z: number): void;
  /** The head has gone on to x, z in a straight line. */
  go(x: number, z: number): void;
  /** Pushes what lies `reach` places to each side of a place aside, the most in the middle, and no place further than `most` in all. */
  shove(place: number, reach: number, most: number, byX: number, byZ: number): void;
  x(place: number): number;
  z(place: number): number;
}

export function createTrail(): Trail {
  const places = new Float64Array(ROOM * 2), shoved = new Float32Array(ROOM);
  let newest = 0, count = 0, since = 0, headX = 0, headZ = 0;
  const put = (x: number, z: number) => {
    newest = (newest + ROOM - 1) % ROOM;
    places[newest * 2] = x;
    places[newest * 2 + 1] = z;
    shoved[newest] = 0;
    count = Math.min(ROOM, count + 1);
  };
  return {
    get since() { return since; },
    get count() { return count; },
    clear(x, z) {
      count = since = 0;
      headX = x;
      headZ = z;
      put(x, z);
    },
    go(x, z) {
      const far = Math.hypot(x - headX, z - headZ);
      let done = 0;
      while (since + far - done >= FINE) {
        done += FINE - since;
        since = 0;
        put(headX + ((x - headX) * done) / far, headZ + ((z - headZ) * done) / far);
      }
      since += far - done;
      headX = x;
      headZ = z;
    },
    shove(place, reach, most, byX, byZ) {
      const far = Math.hypot(byX, byZ), left = Math.max(0, 1 - shoved[(newest + place) % ROOM]! / most);
      for (let i = Math.max(0, place - reach); i <= Math.min(count - 1, place + reach); i++) {
        const part = left * (1 - ((i - place) / reach) ** 2) ** 2, at = (newest + i) % ROOM;
        places[at * 2]! += byX * part;
        places[at * 2 + 1]! += byZ * part;
        shoved[at]! += far * part;
      }
    },
    x: (place) => places[((newest + place) % ROOM) * 2]!,
    z: (place) => places[((newest + place) % ROOM) * 2 + 1]!,
  };
}
