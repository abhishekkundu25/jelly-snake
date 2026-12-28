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
  vec2 on = xz + uGroundAt, out_ = (xz - uMapMiddle) / uMapHalf;
  vec4 broad = textureLod(uNoise, vec3(0.026 * on, 0.4), 0.0), fine = textureLod(uNoise, vec3(0.33 * on, 0.7), 0.0);
  float size = uGround.z;
  vec4 plate = plates(on / size);
  // The light is where nobody plays, near the edge. In the middle the crust is whole, and one only feels its plates.
  float aside = smoothstep(0.45, 1.0, max(abs(out_.x), abs(out_.y))), edge = plate.x * size, open_ = aside * smoothstep(0.38, 0.72, broad.r);
  float slope = dot(plate.zw, normalize(uToLamp.xz)) * exp(-1.6 * edge), wide = 0.06 + 0.34 * open_;
  float cushion = 0.90 + 0.22 * plate.y * aside + (0.10 + 0.30 * aside) * slope + 0.30 * (fine.r - 0.5) * uGround.x + 0.5 * (broad.g - 0.5), groove = 1.0 - (0.16 + 0.34 * aside) * smoothstep(wide + 0.16, 0.2 * wide, edge);
  float deep = smoothstep(wide, 0.0, edge), hot = deep * sqrt(deep) * smoothstep(0.02, 0.45, open_), warm = open_ * (0.36 * exp(-1.6 * edge) + 0.12 * exp(-0.6 * edge));
  return vec4(vec3(cushion * groove), min(0.58 * hot + warm, 1.0));
}
// The heat in it breathes, and is the brighter the deeper one looks.
vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  vec2 on = xz + uGroundAt;
  float hot = mapped(xz, 0.0).a, breath = textureLod(uNoise, vec3(0.05 * on, 0.03 * uClock), 0.0).g;
  // The lamp lies on it as on chocolate that has just set.
  return moonlit(light, xz) + uBelow * hot * (1.4 * (breath - 0.42) + 0.5 * hot * hot * uGround.w * (0.4 + 0.6 * uBelow / max(uBelow.r, uBelow.b)));
}
