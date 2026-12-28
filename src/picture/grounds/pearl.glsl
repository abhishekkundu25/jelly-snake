// Mother of pearl: colours that only just differ, in broad folds.
vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  vec2 on = xz + uGroundAt;
  vec3 fold = textureLod(uNoise, vec3(0.024 * on + vec2(0.010, -0.014) * on.yx, 0.3), 0.0).rgb - 0.5;
  float layer = 1.2 * fold.r + 0.7 * fold.g + 0.035 * (on.x + on.y);
  vec3 shine = 0.5 + 0.5 * cos(6.2832 * (layer + vec3(0.0, 0.33, 0.67)));
  return light * (1.0 + uGround.x * (shine - 0.5) * (1.0 - 0.7 * key.a));
}
