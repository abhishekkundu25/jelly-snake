// What reaches the ground: open light, light dyed by the jelly it went through, and light the jelly has gathered.
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uDepth;
uniform sampler2D uPhotons;
void main() {
  vec2 t = 1.0 / vec2(textureSize(uDepth, 0));
  vec4 sum = vec4(0.0);
  vec3 gathered = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.399963;
    vec2 aside = vec2(cos(a), sin(a)) * sqrt(float(i) + 0.4) * t;
    vec4 d = textureLod(uDepth, vUv + 2.6 * aside, 0.0);
    gathered += textureLod(uPhotons, vUv + 0.9 * aside, 0.0).rgb;
    float cover = smoothstep(0.0, 0.10, d.w);
    sum += vec4(mix(vec3(1.0), 0.72 * exp(-0.62 * max(d.rgb, 0.0)), cover), cover);
  }
  sum /= 12.0;
  outColor = vec4(sum.rgb + 1.2 / 12.0 * gathered, sum.a);
}
