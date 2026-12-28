import type { SnakeBody, Truth } from "../contract";

const AROUND = 12, STEP = 0.25, RINGS = 700;

/** A stiff tube along the way, until src/body is there. */
export function createBody(): SnakeBody {
  const position = new Float32Array(RINGS * AROUND * 3), normal = new Float32Array(RINGS * AROUND * 3), rest = new Float32Array(RINGS * AROUND * 3);
  const index = new Uint32Array(RINGS * AROUND * 6);
  for (let ring = 0, at = 0; ring < RINGS - 1; ring++)
    for (let i = 0; i < AROUND; i++) {
      const a = ring * AROUND + i, b = ring * AROUND + ((i + 1) % AROUND);
      for (const corner of [a, b, a + AROUND, b, b + AROUND, a + AROUND]) index[at++] = corner;
    }
  const skin = { position, normal, rest, index, vertices: 0, indices: 0, version: 0 };
  const face = { left: new Float32Array(3), right: new Float32Array(3), ahead: new Float32Array(3), up: new Float32Array([0, 1, 0]) };
  const body = { skin, spine: new Float32Array(RINGS * 4), spineCount: 0, face, pieces: [], touches: [] };
  return {
    ...body,
    get spineCount() { return body.spineCount; },
    step(_dt: number, { way, count, spacing, length, head }: Truth, lumps) {
      const rings = Math.min(RINGS, Math.ceil(length / STEP) + 3), every = STEP / spacing;
      for (let ring = 0; ring < rings; ring++) {
        const behind = Math.max(0, (ring - 1) * STEP), place = Math.min(count - 2, Math.round(behind / STEP) * every);
        const tx = way[place * 2]! - way[place * 2 + 2]!, tz = way[place * 2 + 1]! - way[place * 2 + 3]!, size = Math.hypot(tx, tz) || 1;
        let half = 0.5 * Math.sqrt(Math.min(1, (behind + 0.25) / 0.6)) * Math.min(1, 0.3 + Math.max(0, length - behind) / 2);
        for (const lump of lumps) half += lump.radius * 0.45 * Math.exp(-((behind - lump.at) ** 2) * 3);
        if (!ring || ring === rings - 1) half = 0.01;
        const x = way[place * 2]! + (ring ? 0 : (tx / size) * 0.3), z = way[place * 2 + 1]! + (ring ? 0 : (tz / size) * 0.3);
        body.spine.set([x, 0.45, z, half], ring * 4);
        for (let i = 0; i < AROUND; i++) {
          const angle = (i / AROUND) * 2 * Math.PI, across = Math.cos(angle), up = Math.sin(angle), at = (ring * AROUND + i) * 3;
          normal.set([(-tz / size) * across, up, (tx / size) * across], at);
          position.set([x + normal[at]! * half, 0.45 + up * half, z + normal[at + 2]! * half], at);
          rest.set([behind, across * half, up * half], at);
        }
      }
      body.spineCount = rings;
      skin.vertices = rings * AROUND;
      skin.indices = (rings - 1) * AROUND * 6;
      skin.version++;
      const ax = Math.cos(head.heading), az = Math.sin(head.heading);
      face.ahead.set([ax, 0, az]);
      face.left.set([head.x + az * 0.25, 0.8, head.z - ax * 0.25]);
      face.right.set([head.x - az * 0.25, 0.8, head.z + ax * 0.25]);
    },
  };
}
