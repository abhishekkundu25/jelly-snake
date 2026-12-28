// The start of the wide glow: only light that has a colour.
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uKeyMap;
uniform sampler2D uDepth;
uniform vec3 uLampColor;
void main() {
  vec2 t = 1.0 / vec2(textureSize(uKeyMap, 0));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 uv = vUv + t * vec2((i & 1) * 4 - 2, (i >> 1) * 4 - 2);
    vec4 key = textureLod(uKeyMap, uv, 0.0), depth = textureLod(uDepth, uv, 0.0);
    vec3 dye = exp(-0.9 * max(depth.rgb, 0.0) / max(depth.w, 0.2));
    sum += dye * smoothstep(0.0, 0.3, depth.w) + 0.35 * max(key.rgb - min(key.r, min(key.g, key.b)), 0.0);
  }
  outColor = vec4(0.25 * sum * uLampColor, 1.0);
}
