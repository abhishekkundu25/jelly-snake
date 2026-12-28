// Heavy cloth by the light of a candle. By itself it only shines where there is gold on it.
// more: how it lies there (0 in folds, 1 quilted, 2 woven with flowers, 3 with sprigs of gold thread far apart, 4 in folds between heaps of coins).
float noiseAt(vec2 p, float slice) { return textureLod(uNoise, vec3(p, slice), 0.0).r - 0.5; }

float foldAt(vec2 p) {
  // Long soft folds that come together towards one corner.
  vec2 q = p + 3.4 * vec2(noiseAt(0.030 * p, 0.2), noiseAt(0.030 * p, 0.6));
  float a = 0.5 + 0.5 * sin(0.62 * q.x + 1.05 * q.y + 2.2 * noiseAt(0.05 * q, 0.35)), b = 0.5 + 0.5 * sin(0.36 * q.x - 0.27 * q.y + 1.0);
  return 0.72 * pow(a, 1.7) * (0.45 + 0.55 * b) + 0.30 * b;
}
/** How a flower of the loom covers a place, and how far that is from its outline. */
float flower(vec2 p) {
  vec2 size = vec2(4.2, 5.4), cell = floor(p / size), q = p - (cell + 0.5) * size;
  if (mod(cell.x, 2.0) > 0.5) q.y += q.y > 0.0 ? -0.5 * size.y : 0.5 * size.y;
  q.x = abs(q.x);
  float angle = atan(q.x, -q.y - 0.25), r = length(q + vec2(0.0, 0.25));
  // A heart of petals, a crown around it, and two leaves that curl away.
  float petals = 0.62 + 0.26 * abs(cos(2.5 * angle)), crown = 1.42 + 0.34 * abs(cos(3.5 * angle + 0.4)) * (1.0 - 0.25 * angle);
  float d = max(-(r - petals), min(-(abs(r - crown + 0.12) - 0.13), 1.0));
  vec2 o = q - vec2(1.15, 1.55);
  float turn = atan(o.y, o.x), curl = abs(length(o) - 0.62 + 0.13 * turn) - 0.16 * (1.2 - 0.3 * abs(turn));
  d = max(d, -curl);
  d = max(d, 0.11 - abs(q.x) - 0.02 * abs(q.y) - step(0.0, -q.y - 0.4) * 9.0);
  return d;
}
/** Sprigs of gold thread, far apart, each lying its own way. */
float sprig(vec2 p) {
  vec2 cell = floor(p / 8.0), o = p - (cell + 0.25 + 0.5 * vec2(hash12(cell + 1.0), hash12(cell + 7.0))) * 8.0;
  float turn = 6.28 * hash12(cell + 3.0), size = 0.80 + 0.35 * hash12(cell + 5.0);
  o = vec2(cos(turn) * o.x + sin(turn) * o.y, cos(turn) * o.y - sin(turn) * o.x) / size;
  float bend = o.y - 0.16 * o.x * o.x, gold = smoothstep(0.035, 0.012, abs(bend)) * step(abs(o.x - 0.05), 0.85);
  for (int i = 0; i < 5; i++) {
    float at = -0.62 + 0.32 * float(i), side = mod(float(i), 2.0) * 2.0 - 1.0;
    vec2 q = vec2(o.x - at - 0.14, o.y - 0.16 * at * at - side * 0.15);
    q = vec2(0.76 * q.x + 0.65 * side * q.y, 0.76 * q.y - 0.65 * side * q.x);
    gold = max(gold, smoothstep(0.02, -0.01, length(vec2(q.x, abs(q.y) + 0.13)) - 0.235) * (0.5 + 0.5 * smoothstep(0.0, 0.025, abs(q.y))));
  }
  vec2 f = o - vec2(0.98, 0.15);
  float r = length(f), petals = 0.17 + 0.05 * abs(cos(2.5 * atan(f.y, f.x)));
  return 0.5 * max(gold, smoothstep(0.02, -0.01, r - petals) * (0.5 + 0.5 * smoothstep(0.015, 0.035, abs(r - 0.07))));
}
const float COIN = 0.80, HEAP = 1.35;
/** Where a coin lies, how high, and how it leans. There are none in the middle of the field, where they would be taken for fruit. */
bool coinAt(vec2 one, float layer, vec2 middle, out vec2 at, out float high, out vec2 tilt) {
  at = (one - 11.7 * layer + 0.2 + 0.6 * vec2(hash12(one), hash12(one + 2.0))) * HEAP;
  high = hash12(one + 8.0) + 0.7 * layer, tilt = 1.5 * (vec2(hash12(one + 4.0), hash12(one + 6.0)) - 0.5);
  vec2 far = abs(at - uGroundAt - middle) / uMapHalf;
  float heap = smoothstep(0.62, 1.0, max(far.x, far.y) + 0.55 * noiseAt(0.05 * at, 0.9));
  return hash12(one + 21.0) < 1.15 * heap;
}
/** The stamp on it: a rim, a line of pearls and a sun. */
float stamp(vec2 o) {
  float r = length(o), angle = atan(o.y, o.x), sun = 0.36 + 0.13 * abs(cos(4.0 * angle));
  float pearls = smoothstep(0.045, 0.02, length(vec2(r - 0.70, (fract(angle * 28.0 / 6.2832) - 0.5) * 6.2832 / 28.0 * 0.70)));
  return smoothstep(0.80, 0.88, r) + 0.6 * pearls + 0.9 * smoothstep(sun + 0.03, sun - 0.03, r) - 0.5 * smoothstep(0.20, 0.15, r);
}
/** How much light the cloth gets there, whether there is a coin, and how it shines. Gold is dark where it mirrors the room and nearly white where it mirrors the candle, with little between. */
vec4 coins(vec2 p) {
  float best = -1.0, high, shade = 1.0;
  vec2 at, tilt, o = vec2(0.0), lean = vec2(0.0), lamp = normalize(uToLamp.xz);
  for (int i = 0; i < 27; i++) {
    float layer = float(i / 9);
    vec2 one = floor(p / HEAP + 11.7 * layer) + vec2((i % 9) % 3, (i % 9) / 3) - 1.0;
    if (!coinAt(one, layer, uMapMiddle, at, high, tilt)) continue;
    vec2 off = p - at;
    float r = length(off) * (1.0 + 0.20 * abs(dot(normalize(off + 1e-4), tilt))) / COIN;
    if (r < 1.0 && high > best) best = high, o = off / COIN, lean = tilt;
  }
  // What lies higher throws its shade away from the candle.
  for (int i = 0; i < 27; i++) {
    float layer = float(i / 9);
    vec2 one = floor(p / HEAP + 11.7 * layer) + vec2((i % 9) % 3, (i % 9) / 3) - 1.0;
    if (coinAt(one, layer, uMapMiddle, at, high, tilt) && high > best) shade = min(shade, 0.30 + 0.70 * smoothstep(0.86, 1.22, length(p - at + 0.16 * lamp) / COIN));
  }
  if (best < 0.0) return vec4(shade, 0.0, 0.0, 0.0);
  float slope = dot(lean, lamp) + 0.45 * dot(o, lamp), relief = clamp(3.2 * (stamp(o) - stamp(o + 0.035 * lamp)), -1.0, 1.0), edge = smoothstep(0.93, 1.0, length(o));
  float face = 0.20 + 0.34 * smoothstep(-0.75, 0.30, slope) + 0.44 * exp(-14.0 * (slope - 0.42) * (slope - 0.42));
  face = clamp(face + 0.34 * relief * (0.45 + face), 0.05, 1.0) * (1.0 - 0.55 * edge) * shade;
  return vec4(0.0, 1.0, 0.0, clamp(face, 0.03, 1.0));
}

vec4 groundMap(vec2 xz) {
  vec2 on = xz + uGroundAt, e = vec2(0.06, 0.0);
  int which = int(uGround.z + 0.5);
  // The pile is brushed this way and that.
  float pile = 1.0 + 0.10 * noiseAt(vec2(1.7, 0.5) * on, 0.4) + 0.08 * (hash12(floor(on * 60.0)) - 0.5) + 0.16 * noiseAt(0.10 * on, 0.8), gold = 0.0;
  float light = 1.0;
  vec4 heap = vec4(0.0);
  // Its edges are hard, so it is looked at four times.
  if (which == 4) for (int i = 0; i < 4; i++) heap += 0.25 * coins(on + 0.011 * vec2((i & 1) * 2 - 1, (i >> 1) * 2 - 1));
  if (which == 0 || which >= 3) {
    float h = foldAt(on), slope = (h - foldAt(on + e.xx)) / 0.085;
    light += uGround.x * (0.95 * slope + 0.55 * smoothstep(0.35, 0.8, abs(slope)) - 0.35 * smoothstep(0.35, 0.0, h)) * (which == 3 ? 0.85 : 1.0);
    if (which == 3) gold = sprig(on);

  } else if (which == 1) {
    // Cushions between seams, with a gold button where seams cross.
    vec2 q = vec2(on.x + on.y, on.x - on.y) / 4.4, cell = abs(fract(q) - 0.5), in_ = fract(q) - 0.5;
    float seam = 0.5 - max(cell.x, cell.y), corner = length(0.5 - cell);
    vec2 away = in_ * pow(2.0 * max(cell.x, cell.y), 2.0);
    light += uGround.x * (-1.5 * (away.x * 0.95 + away.y * -0.10) + 0.10 - 0.55 * exp(-26.0 * seam) - 0.35 * exp(-7.0 * corner));
    float button = length(0.5 - cell) * 3.1;
    vec2 b = (0.5 - cell) * sign(in_);
    gold = 0.65 * smoothstep(0.125, 0.105, button) * clamp(0.55 + 3.4 * (b.x * 0.9 + 0.1 * b.y) + 0.5 * smoothstep(0.07, 0.0, length(b - vec2(0.03, 0.01))), 0.15, 1.0);
    light *= 1.0 - 0.5 * smoothstep(0.23, 0.14, button) * (1.0 - step(0.001, gold));
  } else {
    float d = flower(on), d2 = flower(on + e.xx);
    light += uGround.x * (0.55 * smoothstep(-0.03, 0.03, d) - 0.12 + 0.9 * clamp((d2 - d) * 3.0, -0.35, 0.35) * smoothstep(0.12, 0.0, abs(d)));
    gold = 0.16 * smoothstep(0.045, 0.015, abs(d - 0.02));
  }
  if (which == 4) return vec4(vec3(max(light * pile, 0.15) * heap.r + 0.10 * heap.g), heap.a);
  return vec4(vec3(max(light * pile, 0.15)), gold * (0.75 + 0.5 * noiseAt(4.0 * on, 0.3) + 0.25 * sin(38.0 * (on.x + on.y))));
}

vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  // The candle breathes: its warm pool lies on the side of the lamp, and the other corner is darker.
  vec2 away = ((xz - uMapMiddle) / uMapHalf - vec2(0.55 * sign(uToLamp.x), -0.70)) * vec2(1.0, 0.75);
  float breath = 1.0 + 0.05 * sin(2.3 * uClock) * sin(5.1 * uClock + 1.0) + 0.03 * sin(9.7 * uClock);
  light *= (0.72 + 0.85 * exp(-0.9 * dot(away, away))) * breath;
  // Polished gold is redder in its shade, and goes over to white where it is brightest.
  if (uGround.z > 3.5) {
    float gold = mapped(xz, 0.0).a;
    light += (gold * (1.0 - gold) * vec3(0.42, 0.13, 0.0) + gold * gold * gold * vec3(0.55, 0.52, 0.24)) * breath * (1.0 - 0.6 * key.a);
  }
  // Dust of gold that glints here and there.
  vec2 cells = (xz + uGroundAt) * 1.25, cell = floor(cells), off = cells - cell - 0.2 - 0.6 * vec2(hash12(cell), hash12(cell + 13.0));
  float own = hash12(cell + 91.0), far = dot(off, off) / (0.0005 + 0.0014 * own * own);
  return light + step(0.90, hash12(cell + 47.0)) * exp(-far) * vec3(1.0, 0.66, 0.24) * (0.10 + 0.55 * pow(0.5 + 0.5 * sin(1.3 * uClock + 40.0 * own), 6.0)) * (1.0 - 0.8 * key.a);
}
