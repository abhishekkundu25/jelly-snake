// One material from edge to edge, with the light that jelly throws on it. What the material is stands in src/picture/grounds.
in vec3 vWorld;
out vec4 outColor;
uniform vec3 uEye;
// How much of a mirror the glaze is.
const float GLOSS = 0.10;
uniform sampler2D uMirror;
uniform vec2 uScreen;
uniform float uLoose; // 1 once the snake has let go
uniform vec4 uCall; // where a treat lies, how large it is, and how strongly it calls
uniform vec3 uCallDye;
uniform vec3 uCallRing; // of the ring of light that goes out from it: how far it is, how wide and how strong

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
  vec3 light;
  if (uMapped > 0.0) {
    vec4 own = mapped(xz, 0.0);
    light = lit(xz, key, uFloor * own.rgb) + uBelow * own.a;
  } else light = lit(xz, key, uFloor) + uBelow;
  float glaze = 0.04 + 0.96 * pow(1.0 + view.y, 5.0);
  vec2 at = gl_FragCoord.xy / uScreen, t = 1.0 / vec2(textureSize(uMirror, 0));
  vec4 mirrored = textureLod(uMirror, at, 0.0);
  // It is a small picture, and on a dark ground one would see its points.
  if (uGround.y > 0.0) {
    for (int i = 0; i < 4; i++) mirrored += textureLod(uMirror, at + 1.3 * t * vec2((i & 1) * 2 - 1, (i >> 1) * 2 - 1), 0.0);
    mirrored /= 5.0;
    light += uGround.y * mirrored.rgb;
  }
  light += GLOSS * min(2.5 * luminance(uFloor) + 0.12, 1.0) * (glaze * roomAt(vec3(0.0, 1.0, 0.0), 5.0) * (1.0 - mirrored.a) + 0.10 * mirrored.rgb);
#ifdef LIGHT
  light = groundLight(light, xz, key, view);
#endif
  if (uCall.w > 0.0) {
    float far = distance(xz, uCall.xy) - uCall.z, ring = (far - uCallRing.x) / uCallRing.y;
    float much = 0.55 * uCall.w * exp(-max(far, 0.0) * 1.1) + uCallRing.z * exp(-ring * ring);
    // Pale ground turns to the colour, as bright as it is, and dark ground shines in it.
    float bright = luminance(light);
    light = mix(light, (0.30 + 1.05 * uCallDye) * bright, min(0.75 * much, 0.85)) + 0.16 * much * uCallDye * uLampColor * smoothstep(1.0, 0.1, bright);
  }
  outColor = developed(light);
}
