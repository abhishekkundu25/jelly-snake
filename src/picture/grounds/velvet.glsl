// Heavy cloth by the light of a candle. By itself it only shines where there is gold on it.
// more: how it lies there (0 in folds, 1 quilted, 2 woven with flowers, 3 with a border of gold thread, 4 under a heap of coins).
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
/** Gold thread along the edges of the screen: a stem that swings, with leaves in turn on each side. */
float vine(vec2 p) {
  vec2 half_ = uMapHalf - 1.6, off = half_ - abs(p);
  bool isLow = off.y < off.x;
  float along = isLow ? p.x : p.y, out_ = isLow ? off.y : off.x, swing = out_ - 0.95 - 0.34 * sin(1.7 * along);
  float gold = smoothstep(0.055, 0.025, abs(swing) / sqrt(1.0 + 0.33 * pow(cos(1.7 * along), 2.0)));
  float k = floor(along / 0.924 + 0.5), at = k * 0.924, side = mod(k, 2.0) * 2.0 - 1.0;
  vec2 o = vec2(along - at, out_ - 0.95 - 0.34 * sin(1.7 * at) - side * 0.30);
  o = vec2(0.80 * o.x + 0.60 * side * o.y, 0.80 * o.y - 0.60 * side * o.x);
  float leaf = length(vec2(o.x, abs(o.y) + 0.17)) - 0.33;
  gold = max(gold, smoothstep(0.02, -0.02, leaf) * (0.55 + 0.45 * smoothstep(0.0, 0.03, abs(o.y))));
  gold = max(gold, smoothstep(0.035, 0.015, abs(out_ - 0.28)));
  // A rose where two sides meet.
  vec2 c = off - 1.05;
  float r = length(c), angle = atan(c.y, c.x), petals = 0.50 + 0.13 * abs(cos(2.5 * angle));
  gold *= smoothstep(1.05, 1.15, r) + step(min(off.x, off.y), 0.32) * step(r, 1.15);
  gold = max(gold, smoothstep(0.02, -0.02, r - petals) * (0.45 + 0.55 * smoothstep(0.02, 0.06, abs(r - 0.24)) * smoothstep(0.0, 0.05, petals - r - 0.02)));
  gold = max(gold, smoothstep(0.03, 0.01, abs(r - 0.80)));
  return gold * step(0.0, min(off.x, off.y));
}
vec4 coins(vec2 p) {
  // Whatever lies higher hides what is below.
  float best = -1.0;
  vec4 seen = vec4(0.25, 0.25, 0.25, 0.03);
  for (int layer = 0; layer < 3; layer++) {
    vec2 q = p / 1.35 + 11.7 * float(layer), cell = floor(q);
    for (int i = 0; i < 9; i++) {
      vec2 one = cell + vec2(i % 3, i / 3) - 1.0, tilt = 1.6 * (vec2(hash12(one + 4.0), hash12(one + 6.0)) - 0.5);
      vec2 o = (q - one - 0.2 - 0.6 * vec2(hash12(one), hash12(one + 2.0))) * 1.35;
      float high = hash12(one + 8.0) + 0.7 * float(layer), r = length(o) * (1.0 + 0.22 * dot(normalize(o + 1e-4), tilt)) / 0.78;
      if (r > 1.0 || high < best) continue;
      best = high;
      float face = 0.42 + 0.55 * dot(tilt, vec2(-0.7, -0.6)) + 0.30 * dot(o, vec2(-0.6, -0.7)), angle = atan(o.y, o.x), star = 0.40 + 0.16 * cos(5.0 * angle + 6.0 * high);
      face += 0.30 * smoothstep(0.07, 0.02, abs(r - 0.87)) - 0.18 * smoothstep(0.05, 0.0, abs(r - 0.78)) + 0.16 * smoothstep(0.04, 0.0, r - star) - 0.10 * smoothstep(0.05, 0.0, abs(r - star));
      face += 0.10 * step(0.93, r) * sin(60.0 * angle);
      seen = vec4(vec3(0.6 + 0.6 * face), clamp(face * (0.55 + 0.35 * float(layer) / 2.0) * (1.0 - 0.7 * smoothstep(0.94, 1.0, r)), 0.03, 1.0));
    }
  }
  return seen;
}

vec4 groundMap(vec2 xz) {
  vec2 on = xz + uGroundAt, p = xz - uMapMiddle, e = vec2(0.06, 0.0);
  int which = int(uGround.z + 0.5);
  if (which == 4) return coins(on);
  // The pile is brushed this way and that.
  float pile = 1.0 + 0.10 * noiseAt(vec2(1.7, 0.5) * on, 0.4) + 0.08 * (hash12(floor(on * 60.0)) - 0.5) + 0.16 * noiseAt(0.10 * on, 0.8), gold = 0.0;
  float light = 1.0;
  if (which == 0 || which == 3) {
    float h = foldAt(on), slope = (h - foldAt(on + e.xx)) / 0.085;
    light += uGround.x * (0.95 * slope + 0.55 * smoothstep(0.35, 0.8, abs(slope)) - 0.35 * smoothstep(0.35, 0.0, h)) * (which == 3 ? 0.6 : 1.0);
    if (which == 3) gold = vine(p);
  } else if (which == 1) {
    // Cushions between seams, with a gold button where seams cross.
    vec2 q = vec2(on.x / 3.3 + on.y / 3.3, on.x / 3.3 - on.y / 3.3), cell = abs(fract(q) - 0.5), in_ = fract(q) - 0.5;
    float seam = 0.5 - max(cell.x, cell.y), corner = length(0.5 - cell);
    vec2 away = in_ * pow(2.0 * max(cell.x, cell.y), 2.0);
    light += uGround.x * (-1.5 * (away.x * 0.95 + away.y * -0.10) + 0.10 - 0.55 * exp(-26.0 * seam) - 0.35 * exp(-7.0 * corner));
    float button = length(0.5 - cell) * 2.33;
    vec2 b = (0.5 - cell) * sign(in_);
    gold = smoothstep(0.145, 0.125, button) * clamp(0.55 + 3.4 * (b.x * 0.9 + 0.1 * b.y) + 0.5 * smoothstep(0.07, 0.0, length(b - vec2(0.03, 0.01))), 0.15, 1.0);
    light *= 1.0 - 0.5 * smoothstep(0.23, 0.14, button) * (1.0 - step(0.001, gold));
  } else {
    float d = flower(on), d2 = flower(on + e.xx);
    light += uGround.x * (0.55 * smoothstep(-0.03, 0.03, d) - 0.12 + 0.9 * clamp((d2 - d) * 3.0, -0.35, 0.35) * smoothstep(0.12, 0.0, abs(d)));
    gold = 0.16 * smoothstep(0.045, 0.015, abs(d - 0.02));
  }
  return vec4(vec3(max(light * pile, 0.15)), gold * (0.75 + 0.5 * noiseAt(4.0 * on, 0.3) + 0.25 * sin(38.0 * (on.x + on.y))));
}

vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  // The candle breathes: its warm pool lies on the side of the lamp, and the other corner is darker.
  vec2 away = ((xz - uMapMiddle) / uMapHalf - vec2(0.55 * sign(uToLamp.x), -0.70)) * vec2(1.0, 0.75);
  float breath = 1.0 + 0.05 * sin(2.3 * uClock) * sin(5.1 * uClock + 1.0) + 0.03 * sin(9.7 * uClock);
  light *= (0.72 + 0.85 * exp(-0.9 * dot(away, away))) * breath;
  // Dust of gold that glints here and there.
  vec2 cells = (xz + uGroundAt) * 1.25, cell = floor(cells), off = cells - cell - 0.2 - 0.6 * vec2(hash12(cell), hash12(cell + 13.0));
  float own = hash12(cell + 91.0), far = dot(off, off) / (0.0005 + 0.0014 * own * own);
  return light + step(0.90, hash12(cell + 47.0)) * exp(-far) * vec3(1.0, 0.66, 0.24) * (0.10 + 0.55 * pow(0.5 + 0.5 * sin(1.3 * uClock + 40.0 * own), 6.0)) * (1.0 - 0.8 * key.a);
}
