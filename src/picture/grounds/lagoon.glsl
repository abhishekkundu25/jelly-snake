// Pale sand under a hand of clear water, and nets of sunlight that wander over it.
// more: how strong the ripples in the sand are, and 1 with the shade of palms on it. inks: the water where it is deep, and
// what glows in it by night.
float noiseAt(vec2 p, float slice) { return textureLod(uNoise, vec3(p, slice), 0.0).r - 0.5; }

float frond(vec2 p, vec2 from, float turn, float soft) {
  // The shade of one leaf of a palm: a bent rib with long narrow leaflets to both sides.
  vec2 o = p - from;
  o = vec2(cos(turn) * o.x + sin(turn) * o.y, cos(turn) * o.y - sin(turn) * o.x);
  o.y += 0.035 * o.x * o.x;
  float along = o.x / 11.0;
  if (along < 0.0 || along > 1.0) return 0.0;
  float wide = 3.3 * pow(max(sin(3.1416 * pow(along, 0.75)), 0.0), 0.7), comb = abs(fract((o.x - 0.75 * abs(o.y)) / 0.62) - 0.5) * 2.0, thin = 1.0 - abs(o.y) / max(wide, 0.01);
  float leaflet = smoothstep(0.30 + 0.45 * thin + soft, 0.30 + 0.45 * thin - soft, comb) * smoothstep(0.0, 0.12, thin);
  return max(leaflet, smoothstep(0.09 + 0.5 * soft, 0.09 - 0.05 * soft, abs(o.y)));
}

vec4 groundMap(vec2 xz) {
  vec2 on = xz + uGroundAt;
  // Ripples as small waves leave them: steep on one side, forking here and there.
  vec2 bent = on + 1.5 * vec2(noiseAt(0.045 * on, 0.1), noiseAt(0.045 * on, 0.6)) + 0.35 * vec2(noiseAt(0.17 * on, 0.3), noiseAt(0.17 * on, 0.8));
  float phase = 0.95 * (0.42 * bent.x + 0.91 * bent.y), wave = fract(phase), ripple = smoothstep(0.0, 0.70, wave) * smoothstep(1.0, 0.72, wave), here = smoothstep(-0.20, 0.25, noiseAt(0.03 * on, 0.45));
  float sand = 1.0 + uGround.z * mix(0.35, 1.0, here) * 0.20 * (ripple - 0.55) + 0.10 * noiseAt(0.10 * on, 0.2) + 0.06 * (hash12(floor(on * 38.0)) - 0.5);
  // The water is deeper on one side, and there it takes the red.
  float deep = smoothstep(-0.55, 1.15, dot(xz / uMapHalf, vec2(uToLamp.x > 0.0 ? -0.55 : 0.55, 0.62)) + 0.9 * noiseAt(0.022 * on, 0.7));
  vec3 color = vec3(sand) * mix(vec3(1.06), uGroundInk[0], 0.80 * deep);
  if (uGround.w > 0.5) {
    vec2 from = vec2(uToLamp.x > 0.0 ? -xz.x : xz.x, xz.y);
    float shade = max(max(frond(from, vec2(-17.0, -6.0), 0.35, 0.16), frond(from, vec2(-15.0, -10.0), 0.95, 0.20)), max(frond(from, vec2(-17.0, 0.5), -0.05, 0.18), frond(from, vec2(-6.0, -13.0), 1.30, 0.22)));
    color *= mix(vec3(1.0), vec3(0.66, 0.74, 0.76), 0.85 * shade);
  }
  // By night the water has a light of its own, in clouds.
  float glows = smoothstep(0.02, 0.42, noiseAt(0.05 * on, 0.9) + 0.35 * noiseAt(0.16 * on, 0.15));
  return vec4(color, 0.15 + 0.85 * glows);
}

// Where the waves gather the sun: a net whose meshes open and close.
float net(vec2 p, float time) {
  vec2 i = p;
  float sum = 1.0;
  for (int n = 1; n < 5; n++) {
    float t = time * (1.0 - 1.9 / float(n + 1));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    sum += 1.0 / length(vec2(p.x / (sin(i.x + t) / 0.0055), p.y / (cos(i.y + t) / 0.0055)));
  }
  return pow(abs(1.17 - pow(sum / 4.0, 1.4)), 7.0);
}

vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  vec2 on = xz + uGroundAt, drift = vec2(0.10, 0.06) * uClock;
  vec2 bent = on + 0.6 * (textureLod(uNoise, vec3(0.045 * on + 0.10 * drift, 0.02 * uClock), 0.0).rg - 0.5);
  float sun = min(net(mod(0.42 * bent, 6.2832) - 250.0, 0.55 * uClock + 23.0), 1.6), open = 1.0 - 0.85 * key.a;
  // Calmer in the middle, where the snake is.
  float edge = 0.40 + 0.60 * smoothstep(0.25, 1.0, length((xz - uMapMiddle) / uMapHalf));
  // By night it is the water that shines, and the net is all there is to see of the waves.
  float day = smoothstep(0.05, 0.30, uFloor.g);
  light *= 1.0 + uGround.x * open * mix(4.0 * sun - 0.45, 1.15 * edge * sun - 0.13 * edge, day);
  // The sky lies on the water in a few long glints.
  float glint = smoothstep(0.52, 0.95, textureLod(uNoise, vec3(0.05 * on.x + 0.02 * uClock, 0.16 * on.y - 0.03 * uClock, 0.4), 0.0).b);
  return light + 0.05 * uGround.x * glint * day * uLampColor;
}
