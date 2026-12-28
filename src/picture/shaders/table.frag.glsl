// The dish and its thin rim, and the little one sees of the table around it.
in vec3 vWorld;
in vec3 vNormal;
out vec4 outColor;
uniform vec3 uEye;
uniform vec3 uTable;
// How much of a mirror the glaze is.
const float GLOSS = 0.10;
uniform sampler3D uNoise;
uniform sampler2D uMirror;
uniform vec2 uMirrorSize;
uniform float uLoose; // 1 once the snake has let go

void main() {
  vec3 view = normalize(vWorld - uEye), n = normalize(vNormal);
  vec2 xz = vWorld.xz;
  bool isTable = vWorld.y < -0.05;
  float cloud = texture(uNoise, vec3(mat2(0.8, 0.6, -0.6, 0.8) * xz * 0.021, 0.3)).r, fine = texture(uNoise, vec3(mat2(0.6, 0.8, -0.8, 0.6) * xz * 0.43, 0.7)).g;
  float slope = max(dot(n, uToLamp), 0.0) / uToLamp.y;
  vec3 off = reflect(view, normalize(n + 0.012 * (vec3(cloud, 0.0, fine) - vec3(0.5, 0.0, 0.5))));
  float across = max(-dot(view, n), 0.0), glaze = 0.04 + 0.96 * pow(1.0 - across, 5.0);
  vec4 key = keyAt(xz, 0.0);
  // While one plays, the light that lies on the dish is weaker than the jelly it comes from, and the shade beside that is
  // deeper. The jelly itself looks through to all of it (`floorAt`).
  float peak = max(key.r, max(key.g, key.b)), calm = 1.0 - uLoose;
  vec3 soft = key.rgb * min(1.0, 1.05 / max(peak, 1e-3));
  soft = mix(vec3(luminance(soft)), soft, 0.62) * (1.0 - 0.16 * key.a);
  key.rgb = mix(key.rgb, soft, calm);
  vec3 light;
  if (isTable) light = uTable * (uLampColor * poolAt(xz) * mix(vec3(1.0), key.rgb, 0.8) + 0.25 * uRoomColor) * (0.9 + 0.2 * cloud);
  else {
    light = lit(xz, key, slope) * (0.96 + 0.08 * cloud);
    vec4 mirrored = n.y > 0.9 ? textureLod(uMirror, gl_FragCoord.xy / uMirrorSize, 0.0) : vec4(0.0);
    light += GLOSS * min(2.5 * luminance(uFloor) + 0.12, 1.0) * (glaze * roomAt(off, 3.0) * (1.0 - mirrored.a) + 0.10 * mirrored.rgb);
  }
  outColor = developed(light);
}
