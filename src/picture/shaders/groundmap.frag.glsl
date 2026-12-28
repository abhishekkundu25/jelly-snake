// What does not move of a ground, drawn once for each world, so that the jelly can look through to it as well.
in vec2 vUv;
out vec4 outColor;
void main() {
  vec4 own = groundMap(uMapMiddle + (vUv - 0.5) * 2.0 * uMapHalf);
  outColor = vec4(0.5 * own.rgb, own.a) + (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
}
