// A straw mat, a wooden table or split bamboo, with the morning on it as it comes through a paper window.
// more: 0 = mat, 1 = wood, 2 = bamboo; and what stands before the window: 0 = its lattice, 1 = a branch in blossom, 2 = bamboo.
// inks: the cloth along the mat, and what the shade takes from the light. By night the window lies there by itself.
float noiseAt(vec2 p, float slice) { return textureLod(uNoise, vec3(p, slice), 0.0).r - 0.5; }

vec3 straw(vec2 p) {
  // Rushes across, each a little rounder than flat, held together by threads that press them down.
  float rush = p.y / 0.135, own = hash12(vec2(floor(rush), 1.0)), across = abs(fract(rush) - 0.5) * 2.0;
  float thread = p.x / 0.62 + 0.5 * mod(floor(rush), 2.0), press = 1.0 - abs(fract(thread) - 0.5) * 2.0;
  float along = noiseAt(vec2(0.06 * p.x + 7.0 * own, 0.31 * own), 0.3), light = 1.0 + 0.07 * (own - 0.5) + 0.12 * along - 0.12 * across * across - 0.10 * smoothstep(0.75, 1.0, press);
  vec3 dry = mix(vec3(1.0, 1.0, 0.94), vec3(1.04, 0.98, 0.86), smoothstep(-0.25, 0.25, noiseAt(0.03 * p, 0.6)));
  vec3 color = dry * light;
  // The cloth along its edge, which lies along that of the screen.
  float y = p.y - uGroundAt.y - uMapMiddle.y - uMapHalf.y + 2.1, off = abs(y) - 0.40;
  float weave = 0.93 + 0.07 * sin(46.0 * p.x) * sin(46.0 * p.y);
  vec2 knot = vec2(fract(p.x / 0.84) - 0.5, y / 0.84);
  float pattern = smoothstep(0.03, 0.0, abs(abs(knot.x) + abs(knot.y) - 0.27) - 0.03) + smoothstep(0.02, 0.0, abs(knot.x) + abs(knot.y) - 0.08);
  vec3 cloth = uGroundInk[0] * weave * (1.0 + 0.7 * pattern);
  color = mix(cloth, color, smoothstep(-0.02, 0.02, off));
  return color * (1.0 - 0.30 * smoothstep(0.14, 0.0, off) * step(0.0, off));
}

vec3 wood(vec2 p) {
  float WIDE = 3.6, plank = floor(p.y / WIDE), y = fract(p.y / WIDE), own = hash12(vec2(plank, 3.0));
  vec2 at = vec2(p.x + 31.0 * own, p.y + 9.0 * own);
  // The lines of the years, drawn out along the tree, and round an eye here and there.
  float swell = noiseAt(vec2(0.022 * at.x, 0.085 * at.y), own), years = 3.1 * at.y + 15.0 * swell, line = fract(years), late = smoothstep(0.35, 0.94, line) * smoothstep(1.0, 0.95, line);
  float fibre = noiseAt(vec2(0.035 * at.x, 1.9 * at.y), 0.4), pores = noiseAt(vec2(0.12 * at.x, 5.3 * at.y), 0.8);
  vec3 color = vec3(1.0 + 0.14 * (own - 0.5)) * mix(vec3(1.05), uGroundInk[0], 0.62 * late + 0.25 * clamp(0.5 + 2.0 * swell, 0.0, 1.0));
  color *= 1.0 + 0.16 * fibre + 0.10 * pores;
  float gap = min(y, 1.0 - y) * WIDE;
  return color * (1.0 - 0.62 * smoothstep(0.035, 0.012, gap)) * (1.0 + 0.06 * smoothstep(0.12, 0.05, gap));
}

vec3 bamboo(vec2 p) {
  float strip = floor(p.y / 0.92), y = fract(p.y / 0.92) - 0.5, own = hash12(vec2(strip, 9.0)), node = abs(fract(p.x / 7.5 + own) - 0.5) * 7.5;
  float fibre = noiseAt(vec2(0.03 * p.x + own, 2.6 * p.y), 0.25), light = (1.0 + 0.16 * (own - 0.5) + 0.20 * fibre) * (1.04 - 0.75 * y * y);
  light *= 1.0 - 0.20 * smoothstep(0.10, 0.02, node) + 0.10 * smoothstep(0.30, 0.10, abs(node - 0.17));
  return mix(vec3(1.0), uGroundInk[0], 0.30 * own + 0.35 * smoothstep(0.1, 0.4, fibre)) * light * (1.0 - 0.60 * smoothstep(0.455, 0.495, abs(y)));
}

float segment(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0));
}
// How much of something that stands before the window is in the way of the light.
float branch(vec2 p, float soft) {
  float sum = 0.0;
  for (int k = 0; k < 2; k++) {
    float side = float(k);
    vec2 a = vec2(-15.0, -7.5 + 4.0 * side), b = vec2(1.0 + 5.0 * side, -2.5 - 3.0 * side), q = p + 0.8 * vec2(noiseAt(0.05 * p, 0.2), noiseAt(0.05 * p, 0.7));
    sum = max(sum, smoothstep(0.17 + soft, 0.17 - soft, segment(q, a, b) * 1.1));
    for (int i = 0; i < 9; i++) {
      float f = (float(i) + 0.6) / 9.0, h = hash12(vec2(float(i), 5.0 + side));
      vec2 at = mix(a, b, f) + vec2(0.4, (h - 0.5) * 3.4), o = q - at;
      sum = max(sum, 0.8 * smoothstep(0.06 + soft, 0.06 - soft, segment(q, mix(a, b, f - 0.05), at)));
      float angle = atan(o.y, o.x) + 6.28 * h, r = (0.52 + 0.22 * h) * (0.78 + 0.22 * abs(cos(2.5 * angle)));
      sum = max(sum, 0.85 * smoothstep(r + soft, r - soft, length(o)));
    }
  }
  return sum;
}
float bambooLeaves(vec2 p, float soft) {
  float sum = 0.0;
  for (int i = 0; i < 26; i++) {
    float a = hash12(vec2(float(i), 1.0)), b = hash12(vec2(float(i), 2.0)), c = hash12(vec2(float(i), 3.0)), turn = 0.5 + 1.0 * (b - 0.5);
    vec2 at = vec2(-13.0 + 20.0 * a, -8.0 + 9.0 * c - 0.2 * 20.0 * a * 0.5), o = p - at;
    o = vec2(cos(turn) * o.x + sin(turn) * o.y, cos(turn) * o.y - sin(turn) * o.x);
    float along = clamp(o.x / 2.9 + 0.5, 0.0, 1.0), wide = 0.34 * sqrt(along) * (1.0 - along) * 2.6;
    sum = max(sum, step(abs(o.x), 1.45) * smoothstep(wide + soft, wide - soft, abs(o.y)));
  }
  return sum;
}
float lattice(vec2 p, float soft) {
  // The window lies on the floor as light, drawn out to one side, with the bars of its paper in it.
  vec2 q = vec2(p.x + 0.62 * p.y, p.y) + vec2(9.5, 7.2), pane_ = vec2(3.3, 4.1), bars = abs(fract(q / pane_ + 0.5) - 0.5) * pane_;
  float middle = abs(q.x - 9.9), in_ = min(min(q.x, 19.8 - q.x), min(q.y, 12.3 - q.y));
  float dark = max(max(smoothstep(0.10 + soft, 0.10 - soft, bars.x), smoothstep(0.10 + soft, 0.10 - soft, bars.y)), smoothstep(0.36 + soft, 0.36 - soft, middle));
  return max(dark, smoothstep(2.0 * soft, -2.0 * soft, in_));
}

vec4 groundMap(vec2 xz) {
  vec2 on = xz + uGroundAt;
  vec3 own = uGround.z < 0.5 ? straw(on) : uGround.z < 1.5 ? wood(on) : bamboo(on);
  // It comes from the side of the lamp, and gets less toward the far corner.
  vec2 from = vec2(uToLamp.x > 0.0 ? -xz.x : xz.x, xz.y);
  float shade = uGround.w < 0.5 ? lattice(from, 0.12) : uGround.w < 1.5 ? branch(from, 0.13) : bambooLeaves(from, 0.13), away = smoothstep(-6.0, 13.0, dot(from, vec2(0.62, 0.55)));
  own = mix(vec3(1.0), own, uGround.x);
  return vec4(own * mix(vec3(1.10, 1.08, 1.04), uGroundInk[1], max(0.85 * shade, 0.55 * away)), (uGround.w < 0.5 ? 1.0 - shade : 0.55 - 0.30 * shade) * (1.0 - 0.8 * away) * mix(1.0, own.g, 0.6));
}
