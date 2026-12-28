// The last pass: lets bright things shine beyond themselves and draws the dark in from the sides.
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSource;
uniform sampler2D uBloom;
uniform vec3 uFlood; // the room takes the colour of a great moment
uniform vec2 uAspect;
void main() {
  vec3 c = textureLod(uSource, vUv, 0.0).rgb, shine = textureLod(uBloom, vUv, 0.0).rgb;
  c = sqrt(c * c + shine * 0.13);
  vec2 q = (vUv * 2.0 - 1.0) * uAspect;
  c *= 1.0 - 0.45 * smoothstep(0.55, 1.65, length(q));
  c += uFlood * (0.35 + 0.65 * smoothstep(0.2, 1.4, length(q))) * (1.0 - c);
  outColor = vec4(c + grain(gl_FragCoord.xy), 1.0);
}
