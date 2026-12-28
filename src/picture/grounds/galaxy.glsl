// Space with depth: a far nebula in two colours with dark lanes through it, and stars near and far that drift apart.
// more: 1 with the arms of a galaxy turning about a bright middle, and 1 with a black hole. inks: the two colours.
float noiseAt(vec2 p, float slice) { return textureLod(uNoise, vec3(p, slice), 0.0).r - 0.5; }
float billows(vec2 p, float slice) {
  float sum = 0.0, much = 1.0;
  for (int i = 0; i < 6; i++) sum += much * noiseAt(p, slice + 0.17 * float(i)), p = mat2(1.62, 1.18, -1.18, 1.62) * p + 0.31, much *= 0.54;
  return sum;
}
/** Where the black hole is, away from the lamp. */
vec2 holeAt() { return uMapMiddle + uMapHalf * vec2(uToLamp.x > 0.0 ? -0.52 : 0.52, -0.42); }
const float HOLE = 1.9;

/** Stars of one depth: how large its cells are, how fast it drifts, and how large they are. */
vec3 stars(vec2 xz, float cells, vec2 drift, float size) {
  vec2 p = xz * cells + drift, cell = floor(p);
  float chance = hash12(cell + 47.0);
  if (chance > 0.42) return vec3(0.0);
  float other = fract(chance * 91.7), third = fract(chance * 37.3);
  vec2 off = p - cell - 0.25 - 0.5 * vec2(other, fract(chance * 57.1));
  float far = dot(off, off) / (size * size * (0.2 + third * third));
  if (far > 14.0) return vec3(0.0);
  // A bright point, and a breath of light around it.
  float halo = 1.0 / (1.0 + 2.5 * far) - 0.0278;
  return (0.85 + 0.15 * sin(uClock * (0.6 + other) + 40.0 * chance)) * (exp(-5.0 * far) + 0.30 * halo * mix(vec3(1.0, 0.72, 0.55), vec3(0.62, 0.80, 1.0), third));
}

vec4 groundMap(vec2 xz) {
  vec2 on = xz, toHole = xz - holeAt();
  float far = length(toHole);
  // Light goes around it.
  if (uGround.w > 0.5) on = holeAt() + toHole * (1.0 - 1.9 * HOLE * HOLE / max(far * far, HOLE * HOLE));
  on += uGroundAt;
  vec2 p = 0.021 * on, warp = vec2(billows(p, 0.10), billows(p + 0.4, 0.60));
  p += 0.075 * warp;
  float gas = billows(p, 0.35), other = billows(1.3 * p + 0.5, 0.80), lanes = billows(2.1 * p + 0.2 * warp.yx, 0.15), band = 0.0, core = 0.0;
  vec2 mid = (xz - uMapMiddle) / uMapHalf.x;
  if (uGround.z > 0.5) {
    vec2 disc = mat2(0.88, -0.47, 0.47, 0.88) * (mid - vec2(uToLamp.x > 0.0 ? -0.10 : 0.10, -0.02)) * vec2(1.0, 1.75);
    float out_ = length(disc), arm = cos(2.0 * atan(disc.y, disc.x) + 5.0 * log(out_ + 0.045) + 1.5 * gas);
    band = 1.05 * smoothstep(-0.35, 1.0, arm) * exp(-1.3 * out_) * smoothstep(0.02, 0.20, out_) - 0.16, core = exp(-pow(out_ / 0.13, 1.2));
  } else band = 0.62 * exp(-pow((dot(mid, normalize(vec2(0.55, uToLamp.x > 0.0 ? 0.83 : -0.83))) + 0.28 * warp.x) / 0.34, 2.0));
  float one = smoothstep(-0.30, 0.75, gas + band), two = smoothstep(-0.10, 0.80, other + 0.7 * band), lane = smoothstep(0.02, 0.42, lanes + 0.35 * band - 0.10) * 0.72;
  // Where it is folded it shines along the fold.
  float folds = pow(max(1.0 - 4.2 * abs(lanes - 0.05), 0.0), 2.0) * one;
  float curls = 0.55 + 1.1 * smoothstep(-0.35, 0.55, billows(4.3 * p + 0.5 * warp, 0.45));
  vec3 tone = mix(uGroundInk[0], uGroundInk[1], smoothstep(0.30, 0.62, two));
  vec3 color = vec3(0.13, 0.13, 0.20) + tone * ((0.24 * one + 1.25 * one * one) * curls + 0.60 * folds) + 0.35 * pow(one * curls, 3.0);
  color *= 1.0 - lane;
  // Dust of stars too far to be told apart, thicker where the gas is.
  float dust = hash12(floor(on * 13.0));
  color += 1.5 * smoothstep(0.45, 0.10, length(fract(on * 13.0) - 0.5)) * step(0.988 - 0.020 * one, dust) * fract(dust * 977.0) * (0.35 + one);
  color += 1.8 * stars(on, 1.15, vec2(0.0), 0.060);
  float shines = clamp(0.85 * core + (0.60 * one * two + 0.22 * one * one) * curls + 0.30 * folds, 0.0, 1.0) * (1.0 - 0.6 * lane);
  if (uGround.w > 0.5) {
    float dark = smoothstep(HOLE, HOLE * 0.94, far), rim = exp(-pow((far - 1.10 * HOLE) / (0.07 * HOLE), 2.0)), flat_ = length(toHole * vec2(1.0, 4.2) + vec2(0.0, 0.25 * toHole.x)), swirl = 0.72 + 0.6 * noiseAt(vec2(0.35 * atan(toHole.y * 4.2, toHole.x), 0.10 * flat_), 0.4);
    float disc = smoothstep(1.25 * HOLE, 1.6 * HOLE, flat_) * exp(-max(flat_ - 1.5 * HOLE, 0.0) / (0.85 * HOLE)) * swirl * (toHole.y > -0.25 * toHole.x / 4.2 ? 1.0 : 1.0 - dark);
    color = mix(color, vec3(0.0), dark), shines = max(shines * 0.05 * (1.0 - dark), max(rim, disc));
  }
  return vec4(clamp(color, 0.0, 2.0), shines);
}

vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  vec2 on = xz + uGroundAt;
  float open = 1.0 - 0.85 * key.a;
  if (uGround.w > 0.5) open *= smoothstep(1.1 * HOLE, 1.7 * HOLE, length(xz - holeAt()));
  // The gas moves, ever so slowly.
  light *= 1.0 + 0.45 * uGround.x * (textureLod(uNoise, vec3(0.05 * on + 0.006 * uClock, 0.02 * uClock), 0.0).g - 0.5);
  vec2 drift = 0.013 * uClock * vec2(0.8, 0.35);
  return light + uGround.x * open * (0.60 * stars(on + 5.0, 0.52, drift, 0.050) + stars(on + 9.0, 0.21, 0.6 * drift, 0.045));
}
