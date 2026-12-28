import type { SnakeBody, Truth } from "../../contract";

const SIDES = 24, PER = 5, RINGS = 170 * PER, HIGH = 0.47;

/** A round tube along the way, without any physics. It is only there to look at the picture before the real body, and for poses. */
export function createStiffBody(): SnakeBody {
  const size = RINGS * SIDES * 3;
  const skin = { position: new Float32Array(size), normal: new Float32Array(size), rest: new Float32Array(size), index: new Uint32Array(RINGS * SIDES * 6), vertices: 0, indices: 0, version: 0 };
  for (let ring = 0, at = 0; ring < RINGS - 1; ring++) for (let i = 0; i < SIDES; i++) {
    const a = ring * SIDES + i, b = ring * SIDES + ((i + 1) % SIDES);
    skin.index.set([a, a + SIDES, b, b, a + SIDES, b + SIDES], at), at += 6;
  }
  const face = { left: new Float32Array(3), right: new Float32Array(3), ahead: new Float32Array(3), up: new Float32Array([0, 1, 0]) };
  const spine = new Float32Array(4 * 170 * 4), ball = sphere();
  let pieces: SnakeBody["pieces"] = [], spineCount = 0, clock = 0;
  return {
    skin, spine, face, touches: [], spineSway: new Float32Array(4 * 170), spineStretch: new Float32Array(4 * 170).fill(1),
    get spineCount() { return spineCount; },
    get pieces() { return pieces; },
    step(dt, { way, count, spacing, length, fruit }: Truth, lumps) {
      clock += dt;
      const at = (s: number): [number, number] => {
        const i = Math.max(0, Math.min(count - 1.01, s / spacing)), k = Math.floor(i), f = i - k;
        return [way[2 * k]! * (1 - f) + way[2 * k + 2]! * f, way[2 * k + 1]! * (1 - f) + way[2 * k + 3]! * f];
      };
      const half = (s: number): number => {
        const tail = Math.sqrt(Math.max(0, Math.min(1, (length - s) / 2.4)));
        let wide = 0.5 * tail * (1 + 0.10 * Math.exp(-(((s - 0.35) / 0.5) ** 2)) - 0.05 * Math.exp(-(((s - 1.4) / 0.5) ** 2)));
        for (const lump of lumps) wide += 0.36 * lump.radius * Math.exp(-(((s - lump.at) / (1.25 * lump.radius)) ** 2));
        return wide;
      };
      const NOSE = 0.5, rings = Math.min(RINGS, Math.ceil((length + NOSE) * PER) + 1), middle = new Float32Array(4 * rings);
      for (let ring = 0; ring < rings; ring++) {
        const s = Math.min(length, ring / PER - NOSE), [x, z] = at(s), [ax, az] = at(Math.max(0, s) + 0.05), [bx, bz] = at(Math.max(0, s - 0.05));
        const long = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / long, tz = (bz - az) / long, round = s < 0.1 ? Math.sqrt(Math.max(0, 1 - ((0.1 - s) / (NOSE + 0.1)) ** 2)) : 1;
        const wide = Math.max(0.004, half(Math.max(s, 0)) * round), out = Math.max(0, -s);
        middle.set([x + tx * out, HIGH * Math.min(1.35, 2 * half(Math.max(s, 0))) , z + tz * out, wide], 4 * ring);
        for (let i = 0; i < SIDES; i++) {
          const angle = (2 * Math.PI * i) / SIDES, across = Math.cos(angle), up = Math.sin(angle), k = 3 * (ring * SIDES + i), high = middle[4 * ring + 1]!;
          skin.position[k] = middle[4 * ring]! + tz * across * wide, skin.position[k + 1] = Math.max(0.005, high + up * 0.96 * wide), skin.position[k + 2] = middle[4 * ring + 2]! - tx * across * wide;
          skin.rest[k] = s, skin.rest[k + 1] = 0.5 * across, skin.rest[k + 2] = 0.5 * up;
        }
      }
      skin.vertices = rings * SIDES, skin.indices = (rings - 1) * SIDES * 6, skin.version++;
      normals(skin.position, skin.normal, skin.index, skin.vertices, skin.indices);
      spineCount = Math.min(4 * 170, Math.floor(length * 4) + 1);
      for (let i = 0; i < spineCount; i++) {
        const [x, z] = at(i / 4), wide = half(i / 4);
        spine.set([x, HIGH * Math.min(1.35, 2 * wide), z, wide], 4 * i);
      }
      const [hx, hz] = at(0), [bx, bz] = at(0.2), long = Math.hypot(hx - bx, hz - bz) || 1, tx = (hx - bx) / long, tz = (hz - bz) / long;
      face.ahead.set([tx, 0, tz]);
      face.left.set([hx + 0.12 * tx + 0.27 * tz, 0.80, hz + 0.12 * tz - 0.27 * tx]);
      face.right.set([hx + 0.12 * tx - 0.27 * tz, 0.80, hz + 0.12 * tz + 0.27 * tx]);
      pieces = fruit ? [{ ...ball, id: fruit.id, colour: fruit.colour, position: ball.normal.map((n, i) => (i % 3 === 1 ? 0.94 * fruit.radius * (1 + n * (1 + 0.04 * Math.sin(9 * clock))) : (i % 3 ? fruit.z : fruit.x) + n * fruit.radius * (1 - 0.04 * Math.sin(9 * clock)))) }] : [];
    },
  };
}

function normals(position: Float32Array, normal: Float32Array, index: Uint32Array, vertices: number, indices: number): void {
  normal.fill(0, 0, 3 * vertices);
  for (let i = 0; i < indices; i += 3) {
    const a = 3 * index[i]!, b = 3 * index[i + 1]!, c = 3 * index[i + 2]!;
    const ux = position[b]! - position[a]!, uy = position[b + 1]! - position[a + 1]!, uz = position[b + 2]! - position[a + 2]!;
    const vx = position[c]! - position[a]!, vy = position[c + 1]! - position[a + 1]!, vz = position[c + 2]! - position[a + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) normal[k]! += nx, normal[k + 1]! += ny, normal[k + 2]! += nz;
  }
  for (let i = 0; i < 3 * vertices; i += 3) {
    const long = Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!) || 1;
    normal[i]! /= long, normal[i + 1]! /= long, normal[i + 2]! /= long;
  }
}

function sphere(): { normal: Float32Array; index: Uint32Array } {
  const ROWS = 14, ROUND = 24, normal: number[] = [], index: number[] = [];
  for (let r = 0; r <= ROWS; r++) for (let i = 0; i < ROUND; i++) {
    const a = (Math.PI * r) / ROWS, b = (2 * Math.PI * i) / ROUND;
    normal.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
    if (r < ROWS) index.push(r * ROUND + i, r * ROUND + ((i + 1) % ROUND), (r + 1) * ROUND + i, r * ROUND + ((i + 1) % ROUND), (r + 1) * ROUND + ((i + 1) % ROUND), (r + 1) * ROUND + i);
  }
  return { normal: Float32Array.from(normal), index: Uint32Array.from(index) };
}
