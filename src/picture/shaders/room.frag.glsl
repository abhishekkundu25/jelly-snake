// The room, which is only ever mirrored and bent: one warm lamp behind the dish, a window at night to the left, and the dark.
in vec2 vUv;
out vec4 outColor;
uniform int uFace;
uniform vec3 uToLamp;

float pane(vec2 p, vec2 at, vec2 size, float corner, float soft) {
  vec2 q = abs(p - at) - size + corner;
  return 1.0 - smoothstep(-soft, soft, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner);
}
float glow(vec3 d, vec3 at, float narrow) { return exp(narrow * (dot(d, normalize(at)) - 1.0)); }

void main() {
  vec3 d = normalize(faceDirection(vUv, uFace));
  vec3 color = mix(vec3(0.020, 0.013, 0.011), vec3(0.030, 0.026, 0.030), smoothstep(-0.2, 0.8, d.y));
  color += vec3(0.30, 0.17, 0.08) * glow(d, uToLamp, 9.0);
  color += vec3(9.0, 6.6, 4.2) * glow(d, uToLamp, 190.0);
  color += vec3(0.05, 0.075, 0.10) * glow(d, vec3(1.0, 0.25, 0.3), 9.0);
  if (d.y > 0.05) {
    vec2 p = d.xz / d.y;
    vec2 at = vec2(-0.62, -0.18);
    float bars = 1.0 - 0.9 * max(pane(p, at, vec2(0.016, 0.5), 0.005, 0.012), pane(p, at, vec2(0.6, 0.014), 0.005, 0.012));
    color += vec3(9.0, 10.2, 11.5) * pane(p, at, vec2(0.20, 0.25), 0.04, 0.025) * bars;
    color += vec3(4.6, 3.4, 2.2) * pane(p, vec2(0.95, 0.35), vec2(0.07, 0.30), 0.06, 0.04);
  }
  outColor = vec4(color, 1.0);
}
