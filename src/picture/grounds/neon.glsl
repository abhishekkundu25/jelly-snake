// Black glass with a fine grid in it, between two coloured lamps: one shines from where the light comes, and the other from across, in that of `uBelow`.
float gridAt(vec2 xz) {
  vec2 cell = abs(fract((xz + uGroundAt) / uGround.z) - 0.5) * uGround.z, thin = smoothstep(0.036, 0.008, uGround.z * 0.5 - cell);
  return max(thin.x, thin.y);
}
vec2 lampsAt(vec2 xz) {
  vec2 p = (xz - uMapMiddle) / uMapHalf, s = vec2(sign(uToLamp.x), 1.0), a = (p - s * vec2(0.95, -1.05)) * vec2(0.95, 0.85), b = (p + s * vec2(0.95, -1.00)) * vec2(0.95, 0.80);
  return exp(-2.0 * vec2(dot(a, a), dot(b, b)));
}
vec2 sunAt(vec2 xz) { return (xz - uMapMiddle + vec2(0.0, 0.24 * uMapHalf.y)) / (0.52 * min(uMapHalf.x, uMapHalf.y)); }
vec4 groundMap(vec2 xz) {
  vec2 lamp = lampsAt(xz);
  vec4 cloud = textureLod(uNoise, vec3(0.035 * (xz + uGroundAt), 0.3), 0.0);
  float shines = 0.26 * lamp.y * (0.75 + 0.5 * cloud.g);
  if (uGround.w > 0.0) {
    // A sun that comes up, in slices.
    vec2 p = sunAt(xz);
    float slices = mix(1.0, smoothstep(0.02, 0.09, abs(fract(4.6 * p.y) - 0.5) - 0.38 * clamp(p.y, 0.0, 0.9)), step(0.0, p.y));
    shines = 0.80 * smoothstep(1.015, 0.985, length(p)) * slices + 0.22 * exp(-2.4 * max(length(p) - 1.0, 0.0));
  }
  return vec4(vec3(1.0 + 0.5 * uGround.x * (cloud.r - 0.5)), min(shines, 1.0));
}
vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  vec2 lamp = lampsAt(xz);
  float line = gridAt(xz), far = dot(xz - uMapMiddle, vec2(0.45, 0.89)) / uMapHalf.y, wave = fract(0.5 * far - 0.07 * uClock);
  // As the pools see it too, or they would have a dark seam.
  light = moonlit(light, xz);
  // From gold above to rose below.
  if (uGround.w > 0.0) light += mapped(xz, 0.0).a * (mix(vec3(0.82, 0.42, 0.06), vec3(0.66, 0.07, 0.26), smoothstep(-0.8, 0.7, sunAt(xz).y)) - uBelow) * (1.0 - 0.35 * key.a);
  // The lines take their light from the lamps, from a wave that goes over them, and from the jelly near by.
  vec3 lit_ = uRoomColor * (0.035 + 0.30 * lamp.x) + uBelow * (0.05 + 0.50 * lamp.y);
  lit_ *= 1.0 + 1.6 * exp(-60.0 * (wave - 0.5) * (wave - 0.5));
  return light + uGround.x * line * (0.50 * lit_ + 0.9 * glowAt(xz)) * (1.0 - 0.6 * key.a);
}
