export type Triple = [number, number, number];

export const dot = (a: Readonly<Triple>, b: Readonly<Triple>): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = ([ax, ay, az]: Readonly<Triple>, [bx, by, bz]: Readonly<Triple>): Triple => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
export const from = (a: Readonly<Triple>, b: Readonly<Triple>): Triple => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];

/** Makes it 1 long. */
export function normalize(v: Triple): Triple {
  const by = 1 / (Math.sqrt(dot(v, v)) || 1);
  v[0] *= by, v[1] *= by, v[2] *= by;
  return v;
}

/** Moves it a part of the way to another one. */
export function lean(v: Triple, to: Readonly<Triple>, part: number): Triple {
  for (let k = 0; k < 3; k++) v[k]! += (to[k]! - v[k]!) * part;
  return v;
}
