// A bar of frosted glass with lamps below it. Feathers of frost grow over it, most of them where nobody sat for long: at the edge.
float feather(vec2 q, float size, float own) {
  q.y += 0.55 * (own - 0.5) * q.x * q.x / size;
  float u = q.x / size, s = abs(q.y);
  if (u <= 0.0 || u >= 1.0) return 0.0;
  // Barbs leave the stem at sixty degrees, and carry smaller ones.
  float k = (q.x - 0.62 * s - 0.35 * s * s) * 6.5, one = floor(k), wide = size * 0.30 * sin(3.1416 * pow(u, 0.55)) * (0.45 + 0.55 * hash12(vec2(one, sign(q.y) + 20.0 * own)));
  float out_ = s / max(wide, 1e-3), barb = smoothstep(0.42, 0.05, abs(fract(k) - 0.5)), fine = smoothstep(0.40, 0.10, abs(fract((q.x + 0.75 * s) * 13.0) - 0.5));
  float stem = smoothstep(0.030, 0.006, s / (1.2 - u));
  return (1.0 - u * u) * max(stem, (0.80 * barb + 0.20 * fine * smoothstep(0.55, 0.20, abs(fract(k) - 0.5))) * smoothstep(1.0, 0.55, out_));
}
vec4 groundMap(vec2 xz) {
  vec2 on = xz + uGroundAt, far = (xz - uMapMiddle) / uMapHalf;
  vec4 broad = textureLod(uNoise, vec3(0.030 * on, 0.4), 0.0), fine = textureLod(uNoise, vec3(0.21 * on, 0.8), 0.0);
  float grown = smoothstep(0.45, 1.05, 0.85 * max(abs(far.x), abs(far.y)) + 0.9 * (broad.r - 0.42)), frost = 0.0;
  for (int layer = 0; layer < 2; layer++) {
    float size = layer == 0 ? 2.6 : 1.6;
    vec2 p = on / size + 7.3 * float(layer), cell = floor(p);
    for (int i = 0; i < 25; i++) {
      vec2 one = cell + vec2(i % 5, i / 5) - 2.0, root = one + vec2(hash12(one), hash12(one + 19.0));
      float own = hash12(one + 43.0), a = 6.2832 * hash12(one + 71.0);
      vec2 off = (p - root) * size, q = vec2(cos(a) * off.x + sin(a) * off.y, cos(a) * off.y - sin(a) * off.x);
      frost = max(frost, feather(q, size * (0.9 + 0.8 * own), own) * (layer == 0 ? 1.0 : 0.7));
    }
  }
  frost = uGround.x * grown * (0.72 * frost + 0.30 * smoothstep(0.3, 0.8, fine.r));
  // The lamps stand in rows, and one sees them only as places that are brighter.
  vec2 row = (on * mat2(0.94, 0.34, -0.34, 0.94)) / 6.4, near = fract(row) - 0.5;
  float lamps = exp(-9.0 * dot(near, near)), middle = exp(-0.9 * dot(far - uGround.zw, far - uGround.zw));
  float light = 0.24 + 0.40 * lamps * (0.35 + 0.65 * middle) + 0.30 * middle;
  return vec4(vec3(mix(0.72 + 0.36 * middle, 2.0, min(1.25 * frost, 1.0))), min(light + 0.35 * frost, 1.0));
}
// Frost is white whatever the ice below it, and its grains glint as if one moved one's head. In the dark the sky dances in it.
vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  vec2 on = xz + uGroundAt;
  float white = clamp(1.1 * mapped(xz, 0.0).g - 1.2, 0.0, 1.0), night = smoothstep(0.060, 0.018, luminance(uFloor));
  light = mix(light, vec3(0.96, 1.0, 1.04) * max(light.r, max(light.g, light.b)), 0.62 * white) * (1.0 + 1.4 * night * white);
  if (night > 0.0) {
    // Curtains of light: a fold that wanders, sharp below and fading upwards, with rays in it.
    float fold = 6.0 * (textureLod(uNoise, vec3(0.022 * xz.x + 0.004 * uClock, 0.31, 0.006 * uClock), 0.0).r - 0.5) - 0.16 * xz.x, rays = textureLod(uNoise, vec3(0.16 * xz.x + 0.012 * uClock, 0.02 * xz.y, 0.6), 0.0).g;
    vec2 up = vec2(fold + 2.0 - xz.y, fold - 5.5 - xz.y) / vec2(5.0, 4.0), curtain = smoothstep(vec2(-0.10), vec2(0.06), up) * exp(-2.4 * max(up, 0.0)) * (0.25 + 1.1 * rays);
    light += night * (1.0 - 0.5 * key.a) * (curtain.x * mix(vec3(0.02, 0.34, 0.20), vec3(0.20, 0.06, 0.34), clamp(1.3 * up.x, 0.0, 1.0)) + 0.7 * curtain.y * mix(vec3(0.02, 0.30, 0.28), vec3(0.24, 0.05, 0.26), clamp(1.3 * up.y, 0.0, 1.0)));
  }
  vec2 cells = on * 2.6, cell = floor(cells), off = cells - cell - 0.2 - 0.6 * vec2(hash12(cell), hash12(cell + 13.0));
  float big = hash12(cell + 91.0), is_ = step(0.72, hash12(cell + 47.0)), turn = 0.5 + 0.5 * sin(0.5 * uClock + 40.0 * big);
  return light + uGround.x * is_ * exp(-dot(off, off) / (0.0004 + 0.0022 * big * big * big)) * uLampColor * (0.04 + 0.35 * big * big * big * turn * turn) * (1.0 - 0.7 * key.a);
}
