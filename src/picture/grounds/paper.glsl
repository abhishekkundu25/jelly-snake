// Thick white paper, and on it, so pale that it is hardly there, what a brush once drew. By night the drawing shines instead.
// more: which drawing (0 mountains, 1 bamboo, 2 one stroke, 3 a branch, 4 the sea, 5 the moon, 6 rain), and how much gold leaf lies on it.
float noiseAt(vec2 p, float slice) { return textureLod(uNoise, vec3(p, slice), 0.0).r - 0.5; }
float cloudAt(vec2 p, float slice) { return noiseAt(p, slice) + 0.5 * noiseAt(2.7 * p + 0.3, slice + 0.4) + 0.25 * noiseAt(6.1 * p + 0.7, slice + 0.7); }

float segment(vec2 p, vec2 a, vec2 b, out float along) {
  vec2 ab = b - a;
  along = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - a - ab * along);
}
// Hairs of the brush that ran dry.
float dry(float across, float along, float much) { return 1.0 - much * smoothstep(0.02, 0.22, noiseAt(vec2(2.4 * across, 0.07 * along), 0.15) + 0.4 * noiseAt(vec2(6.0 * across, 0.13 * along), 0.6)); }

// What of the drawing shines by night, if that is not all of it.
float shines = -1.0;

float mountains(vec2 p) {
  float ink = 0.0;
  shines = 0.0;
  for (int i = 0; i < 4; i++) {
    float k = float(i), far = 1.0 - 0.24 * k, ridge = -4.6 + 2.9 * k - (4.6 - 0.5 * k) * (0.35 + 1.9 * cloudAt(vec2(0.034 * p.x + 0.37 * k + 0.05 * uGroundAt.x, 0.21 * k), 0.13 * k)) - 0.25 * noiseAt(vec2(0.35 * p.x, 0.3 * k), 0.9);
    float below = p.y - ridge;
    ink = ink * (1.0 - 0.75 * smoothstep(-0.03, 0.03, below) * exp(-0.35 * max(below, 0.0))) + smoothstep(-0.035, 0.035, below) * exp(-below * (0.55 - 0.07 * k)) * (0.85 - 0.45 * far) * (1.0 + 0.5 * noiseAt(0.05 * p, 0.5));
    // Gold only along the ridges, and it thins out in the mist.
    float gold = below < 0.0 ? smoothstep(-0.05, 0.0, below) : 0.85 * exp(-7.0 * below) + 0.15 * exp(-0.9 * below);
    shines = shines * (1.0 - smoothstep(-0.05, 0.0, below)) + gold * (0.45 + 0.18 * k) * (0.75 + 0.9 * noiseAt(vec2(0.21 * p.x, 0.3 * k), 0.75));
  }
  return ink;
}
float leavesOf(vec2 p, vec2 root, float seed) {
  float ink = 0.0;
  for (int i = 0; i < 6; i++) {
    float a = hash12(vec2(float(i), seed)), b = hash12(vec2(seed, float(i) + 9.0)), turn = 0.55 + 2.0 * a, along;
    vec2 dir = vec2(cos(turn), sin(turn)), from = root + 0.6 * vec2(b - 0.5, a - 0.5), over = from + dir * (1.7 + 1.2 * b);
    float far = segment(p, from, over, along), wide = 0.25 * sqrt(along + 0.02) * (1.0 - along) * 1.9;
    ink = max(ink, smoothstep(wide + 0.03, wide - 0.03, far) * (0.55 + 0.45 * b));
  }
  return ink;
}
float bamboo(vec2 p) {
  float ink = 0.0;
  for (int i = 0; i < 4; i++) {
    float k = float(i), at = (k < 2.0 ? -10.6 + 2.3 * k : 7.6 + 2.1 * (k - 2.0)) * uMapHalf.x / 14.0, lean = 0.10 * (hash12(vec2(k, 4.0)) - 0.4), x = p.x - at - lean * p.y, joint = p.y / 3.4 + 0.37 * k, part = abs(fract(joint) - 0.5) * 2.0, wide = 0.36 - 0.06 * k * step(k, 1.5);
    float stem = smoothstep(wide + 0.03, wide - 0.03, abs(x) - 0.05 * smoothstep(0.90, 1.0, part)) * (1.0 - smoothstep(0.965, 0.98, part));
    ink = max(ink, stem * (0.30 + 0.40 * smoothstep(0.3, 1.0, abs(x) / wide)) * dry(x, p.y, 0.35));
    ink = max(ink, smoothstep(0.05, 0.02, abs(abs(fract(joint) - 0.5) * 3.4 - 1.66)) * smoothstep(wide + 0.10, wide, abs(x)) * 0.8);
    for (int j = 0; j < 2; j++) ink = max(ink, 0.75 * leavesOf(p, vec2(at + 0.3, -6.0 + 7.5 * float(j) + 2.0 * hash12(vec2(k, float(j)))), k * 3.0 + float(j)));
  }
  return ink;
}
float circle_(vec2 p) {
  vec2 q = p / vec2(1.0, 0.97);
  float angle = atan(q.y, q.x), part = fract(angle / 6.2832 + 0.30), r = length(q) - 5.3 - 0.35 * part, wide = 0.55 * (0.35 + 0.65 * smoothstep(0.0, 0.10, part)) * (1.0 - 0.55 * part);
  return smoothstep(0.05, -0.05, abs(r) - wide) * smoothstep(0.965, 0.93, part) * smoothstep(0.0, 0.012, part) * dry(r, 36.0 * part, 0.25 + 0.75 * part) * (0.80 - 0.30 * part);
}
float branch(vec2 p) {
  float ink = 0.0, along;
  vec2 q = p + 0.9 * vec2(noiseAt(0.06 * p, 0.2), noiseAt(0.06 * p, 0.7)), size = uMapHalf / vec2(14.0, 9.0);
  const vec2 AT[8] = vec2[8](vec2(-14.5, 6.5), vec2(-7.0, 1.0), vec2(-1.0, -3.2), vec2(6.5, -5.6), vec2(-7.0, 1.0), vec2(-6.0, -5.5), vec2(-1.0, -3.2), vec2(5.0, -0.2));
  for (int i = 0; i < 4; i++) {
    int j = i == 0 ? 0 : i == 1 ? 1 : i == 2 ? 2 : 4;
    vec2 a = AT[j] * size, b = (i == 3 ? AT[5] : AT[j + 1]) * size;
    float far = segment(q, a, b, along), wide = (i == 0 ? 0.42 : i == 1 ? 0.27 : 0.15) * (1.0 - 0.45 * along);
    ink = max(ink, smoothstep(wide + 0.05, wide - 0.05, far) * dry(far, 6.0 * along + 3.0 * float(i), 0.5) * 0.8);
  }
  for (int i = 0; i < 11; i++) {
    float h = hash12(vec2(float(i), 5.0)), g = hash12(vec2(float(i), 8.0)), f = (float(i) + 0.5) / 11.0;
    vec2 on = (f < 0.65 ? mix(AT[1], AT[3], f / 0.65) : mix(AT[1], AT[5], (f - 0.65) / 0.35)) * size + vec2(g - 0.5, h - 0.7) * 2.2, o = p - on;
    float angle = atan(o.y, o.x) + 6.28 * h, r = (0.50 + 0.18 * g) * (0.80 + 0.20 * abs(cos(2.5 * angle))), far = length(o);
    ink = mix(ink, 0.10 + 0.75 * smoothstep(0.07, 0.02, abs(far - r)) + 0.8 * smoothstep(0.09, 0.05, far), smoothstep(r + 0.06, r + 0.02, far));
  }
  return ink;
}
float sea(vec2 p) {
  // Waves like scales, each before the one behind it, and more of them towards the lower corner.
  vec2 q = p / vec2(1.5, 1.1);
  float ink = 0.0;
  for (int i = 1; i < 4; i++) {
    float row = floor(2.0 * q.y) + float(i), odd = mod(row, 2.0);
    vec2 o = vec2(q.x + odd - 2.0 * floor(0.5 * (q.x + odd)) - 1.0, q.y - 0.5 * row);
    float r = length(o);
    if (r < 1.0) ink = (smoothstep(0.09, 0.03, abs(r - 0.93)) + 0.7 * smoothstep(0.07, 0.02, abs(r - 0.70)) + 0.5 * smoothstep(0.06, 0.02, abs(r - 0.47))) * dry(r, 3.0 * atan(o.y, o.x) + row, 0.6);
  }
  return 0.8 * ink * smoothstep(-0.35, 1.0, dot(p / uMapHalf, vec2(0.42, 0.72)) + 0.8 * cloudAt(0.05 * p, 0.3));
}
float moon(vec2 p) {
  vec2 o = p - vec2(0.38, -0.30) * uMapHalf;
  float sky = 0.42 * smoothstep(0.75, -0.35, p.y / uMapHalf.y + 0.9 * cloudAt(vec2(0.022, 0.07) * p, 0.4)) * (0.75 + 0.9 * cloudAt(vec2(0.04, 0.11) * p, 0.8));
  float disc = smoothstep(3.0, 3.06, length(o));
  shines = (1.0 - disc) * (0.62 + 0.5 * cloudAt(0.09 * p, 0.2)) + disc * (0.22 * exp(-1.1 * (length(o) - 3.0)) + 0.10 * max(sky, 0.0));
  return max(sky, 0.0) * mix(0.04, 1.0, disc) + 0.30 * smoothstep(0.25, 0.0, abs(length(o) - 3.05)) * disc;
}
float rain(vec2 p) {
  vec2 q = vec2(p.x + 0.22 * p.y, p.y);
  float ink = 0.0;
  for (int i = 0; i < 2; i++) {
    float lane = floor(q.x / 0.42 + 7.0 * float(i)), own = hash12(vec2(lane, 3.0 + float(i))), at = fract(q.y / 6.5 + own * 9.0), x = abs(fract(q.x / 0.42 + 7.0 * float(i)) - 0.5) * 0.42;
    ink = max(ink, step(0.45, own) * smoothstep(0.035, 0.012, x) * smoothstep(0.0, 0.25, at) * smoothstep(0.55 + 0.3 * own, 0.3 + 0.3 * own, at));
  }
  // Rings where it falls.
  vec2 cell = floor(p / 3.4), o = p - (cell + 0.3 + 0.4 * vec2(hash12(cell), hash12(cell + 5.0))) * 3.4;
  o.y *= 1.9;
  float r = length(o);
  return 0.55 * ink + step(0.35, hash12(cell + 8.0)) * 0.6 * smoothstep(0.055, 0.015, min(abs(r - 0.85), abs(r - 0.45))) * dry(r, 3.0 * atan(o.y, o.x), 0.5);
}

vec4 groundMap(vec2 xz) {
  vec2 on = xz + uGroundAt, p = xz - uMapMiddle;
  int which = int(uGround.z + 0.5);
  float ink = which == 0 ? mountains(p) : which == 1 ? bamboo(p) : which == 2 ? circle_(p) : which == 3 ? branch(p) : which == 4 ? sea(p) : which == 5 ? moon(p) : rain(p);
  // Ink sinks into paper: its edge is never quite even.
  ink = clamp(ink * (1.0 + 0.4 * noiseAt(0.6 * on, 0.35)), 0.0, 1.0);
  // Cotton that was pressed: low soft hills, and fibres here and there.
  vec2 e = vec2(0.045, 0.0);
  mat2 aside = mat2(0.80, 0.60, -0.60, 0.80);
  float slope = noiseAt(0.83 * on, 0.1) + 0.5 * noiseAt(aside * on * 1.57, 0.5) - noiseAt(0.83 * (on + e.xx), 0.1) - 0.5 * noiseAt(aside * (on + e.xx) * 1.57, 0.5);
  float fibre = smoothstep(0.030, 0.0, abs(noiseAt(vec2(0.31, 0.29) * on + 0.4 * noiseAt(0.2 * on, 0.8), 0.65))) * smoothstep(0.10, 0.3, noiseAt(0.23 * on, 0.2));
  float light = 1.0 + 0.30 * slope - 0.035 * fibre;
  // Leaf of gold, torn, where somebody let it fall.
  vec2 cell = floor(on / 1.5), o = on / 1.5 - cell - 0.2 - 0.6 * vec2(hash12(cell), hash12(cell + 3.0));
  float turn = 6.28 * hash12(cell + 6.0), own = hash12(cell + 9.0);
  o = abs(vec2(cos(turn) * o.x + sin(turn) * o.y, cos(turn) * o.y - sin(turn) * o.x)) + 0.05 * vec2(noiseAt(1.3 * on, 0.3), noiseAt(1.3 * on, 0.8));
  float gold = step(1.0 - 0.6 * uGround.w, own) * smoothstep(0.012, 0.0, max(o.x, o.y) - 0.05 - 0.10 * fract(own * 37.0)) * (0.55 + 0.9 * hash12(cell + 2.0) + 0.8 * noiseAt(3.0 * on, 0.4));
  vec3 paper = light * mix(vec3(1.0), uGroundInk[0], uGround.x * ink);
  return vec4(mix(paper, uGroundInk[1], min(gold, 1.0) * step(0.001, uGround.w)), clamp((shines < 0.0 ? 0.7 * ink : shines) * light + gold, 0.0, 1.0));
}

// What lies on it wets the paper: its colour runs a little way into the fibres and stops at a darker edge.
vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  vec3 rough = textureLod(uNoise, vec3(0.16 * xz, 0.2), 0.0).rgb - 0.5, fine = textureLod(uNoise, vec3(0.71 * xz, 0.6), 0.0).rgb - 0.5;
  vec3 glow = glowAt(xz + 1.5 * rough.xy + 0.35 * fine.xy);
  float much = max(glow.r, max(glow.g, glow.b)), wet = smoothstep(0.055, 0.075, much), rim = smoothstep(0.045, 0.062, much) * smoothstep(0.10, 0.065, much);
  // Black paper shows nothing of it.
  float shows = smoothstep(0.02, 0.15, luminance(uFloor));
  vec3 dye = glow / max(much, 1e-4);
  return light * mix(vec3(1.0), mix(vec3(1.0), dye, 0.55), shows * (0.55 * wet + 0.35 * rim));
}
