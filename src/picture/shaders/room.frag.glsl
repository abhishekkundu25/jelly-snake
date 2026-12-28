// The room, which is only ever mirrored and bent: a large soft window over the left shoulder, a lamp, and walls.
in vec2 vUv;
out vec4 outColor;
uniform int uFace;
uniform vec3 uToLamp;
uniform vec3 uWall;
uniform vec3 uWindow;
uniform vec3 uOther; // the light on the other side
uniform float uRound; // 0 = a window with corners, 1 = a moon

float pane(vec2 p, vec2 at, vec2 size, float corner, float soft) {
  vec2 q = abs(p - at) - size + corner;
  return 1.0 - smoothstep(-soft, soft, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner);
}
float glow(vec3 d, vec3 at, float narrow) { return exp(narrow * (dot(d, normalize(at)) - 1.0)); }

void main() {
  vec3 d = normalize(faceDirection(vUv, uFace));
  vec3 color = uWall * mix(0.45, 1.0, smoothstep(-0.2, 0.9, d.y));
  color += 2.2 * uWall * glow(d, uToLamp, 5.0);
  if (d.y > 0.05) {
    vec2 p = d.xz / d.y;
    if (uToLamp.x > 0.0) p.x = -p.x;
    // Brighter at its upper end, as a window with sky in it.
    color += uWindow * pane(p, vec2(-0.34, -0.66), mix(vec2(0.52, 0.36), vec2(0.40), uRound), mix(0.20, 0.40, uRound), mix(0.17, 0.10, uRound)) * (0.75 + 0.5 * smoothstep(0.0, -0.8, p.y));
    color += uOther * pane(p, vec2(0.85, 0.30), vec2(0.16, 0.40), 0.14, 0.12);
  }
  // A few small wet points come from the lamp itself.
  color += vec3(26.0, 22.0, 17.0) * glow(d, uToLamp, 1500.0);
  outColor = vec4(color, 1.0);
}
