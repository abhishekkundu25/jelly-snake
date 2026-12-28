// Porcelain from edge to edge, with the light that jelly throws on it.
in vec3 vWorld;
out vec4 outColor;
uniform vec3 uEye;
// How much of a mirror the glaze is.
const float GLOSS = 0.10;
uniform sampler2D uMirror;
uniform vec2 uScreen;
uniform float uLoose; // 1 once the snake has let go

void main() {
  vec3 view = normalize(vWorld - uEye);
  vec2 xz = vWorld.xz;
  vec4 key = keyAt(xz, 0.0);
  // While one plays, the light that lies on the ground is weaker than the jelly it comes from, and the shade beside that is
  // deeper. The jelly itself looks through to all of it (`floorAt`).
  float peak = max(key.r, max(key.g, key.b)), calm = 1.0 - uLoose;
  vec3 soft = key.rgb * min(1.0, 1.05 / max(peak, 1e-3));
  soft = mix(vec3(luminance(soft)), soft, 0.62) * (1.0 - 0.16 * key.a);
  key.rgb = mix(key.rgb, soft, calm);
  vec3 light = lit(xz, key);
  float glaze = 0.04 + 0.96 * pow(1.0 + view.y, 5.0);
  vec4 mirrored = textureLod(uMirror, gl_FragCoord.xy / uScreen, 0.0);
  light += GLOSS * min(2.5 * luminance(uFloor) + 0.12, 1.0) * (glaze * roomAt(vec3(0.0, 1.0, 0.0), 5.0) * (1.0 - mirrored.a) + 0.10 * mirrored.rgb);
  outColor = developed(light);
}
