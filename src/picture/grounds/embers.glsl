// Dark rock, smooth like the crust of a cake, with warm light deep in a few cracks.
vec4 plates(vec2 p) {
  p += 0.55 * (textureLod(uNoise, vec3(0.13 * p, 0.2), 0.0).rg - 0.5) + 0.16 * (textureLod(uNoise, vec3(0.55 * p, 0.6), 0.0).rg - 0.5);
  vec2 cell = floor(p), nearest = vec2(0.0), side = vec2(0.0);
  float near = 9.0, own = 0.0, edge = 9.0;
  for (int i = 0; i < 9; i++) {
    vec2 one = vec2(i % 3, i / 3) - 1.0, off = one + 0.12 + 0.76 * vec2(hash12(cell + one), hash12(cell + one + 17.0)) - fract(p);
    float far = dot(off, off);
    if (far < near) near = far, nearest = off, own = hash12(cell + one + 41.0);
  }
  // How far it is to the line in the middle between two plates.
  for (int i = 0; i < 25; i++) {
    vec2 one = vec2(i % 5, i / 5) - 2.0, off = one + 0.12 + 0.76 * vec2(hash12(cell + one), hash12(cell + one + 17.0)) - fract(p), way = off - nearest;
    if (dot(way, way) < 1e-4) continue;
    way = normalize(way);
    float far = dot(0.5 * (off + nearest), way);
    if (far < edge) edge = far, side = way;
  }
  return vec4(edge, own, side);
}
vec4 groundMap(vec2 xz) {
  vec2 on = xz + uGroundAt;
  vec4 broad = textureLod(uNoise, vec3(0.030 * on, 0.4), 0.0), fine = textureLod(uNoise, vec3(0.33 * on, 0.7), 0.0);
  float size = uGround.z;
  vec4 plate = plates(on / size);
  // Only here and there one looks down to the light.
  float edge = plate.x * size, open_ = mix(0.10, 1.0, smoothstep(0.53, 0.90, broad.r));
  // Each plate is a cushion of its own that turns to the lamp on one side, and at the cracks one sees that it is thick.
  float slope = dot(plate.zw, normalize(uToLamp.xz)) * exp(-4.0 * edge), wide = 0.012 + 0.15 * open_;
  float cushion = 0.86 + 0.30 * plate.y + 0.45 * slope + 0.34 * (fine.r - 0.5) * uGround.x, groove = 1.0 - 0.70 * smoothstep(wide + 0.07, wide, edge);
  float hot = pow(smoothstep(wide, 0.0, edge), 1.4) * smoothstep(0.0, 0.30, open_), warm = open_ * open_ * (0.36 * exp(-3.0 * edge) + 0.14 * exp(-1.0 * edge));
  return vec4(vec3(cushion * groove), min(hot + warm, 1.0));
}
// The heat in it breathes, and is the brighter the deeper one looks.
vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  vec2 on = xz + uGroundAt;
  float hot = mapped(xz, 0.0).a, breath = textureLod(uNoise, vec3(0.05 * on, 0.03 * uClock), 0.0).g;
  // The lamp lies on it as on chocolate that has just set.
  return moonlit(light, xz) + uBelow * hot * (1.4 * (breath - 0.42) + 0.5 * hot * hot * uGround.w * (0.4 + 0.6 * uBelow / max(uBelow.r, uBelow.b)));
}
