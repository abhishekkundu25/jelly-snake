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
  x(place: number): number;
  z(place: number): number;
}

export function createTrail(): Trail {
  const places = new Float64Array(ROOM * 2);
  let newest = 0, count = 0, since = 0, headX = 0, headZ = 0;
  const put = (x: number, z: number) => {
    newest = (newest + ROOM - 1) % ROOM;
    places[newest * 2] = x;
    places[newest * 2 + 1] = z;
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
    x: (place) => places[((newest + place) % ROOM) * 2]!,
    z: (place) => places[((newest + place) % ROOM) * 2 + 1]!,
  };
}
