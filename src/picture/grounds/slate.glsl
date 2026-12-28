// Wet stone: broad clouds in it, a breath of moonlight on it, and mica that glints here and there.
vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  vec2 on = xz + uGroundAt;
  vec3 cloud = textureLod(uNoise, vec3(0.045 * on, 0.7), 0.0).rgb - 0.5;
  light *= 1.0 + uGround.x * 0.8 * cloud.r;
  light = moonlit(light, xz) + (moonlit(vec3(0.0), xz) * 1.5 * uGround.x * cloud.g);
  vec2 cells = on * 1.7 + 0.8 * cloud.gb, cell = floor(cells), off = cells - cell - 0.2 - 0.6 * vec2(hash12(cell), hash12(cell + 13.0));
  float big = hash12(cell + 91.0), is_ = step(0.55, hash12(cell + 47.0) + 0.9 * cloud.b), far = dot(off, off) / (0.0004 + 0.0014 * big * big * big);
  return light + uGround.x * is_ * exp(-far) * uLampColor * (0.015 + 0.16 * big * big * big * big) * (1.0 - 0.8 * key.a);
}
