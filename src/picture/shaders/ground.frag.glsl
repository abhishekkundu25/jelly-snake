// One material from edge to edge, with the light that jelly throws on it.
in vec3 vWorld;
out vec4 outColor;
uniform vec3 uEye;
// How much of a mirror the glaze is.
const float GLOSS = 0.10;
uniform vec3 uGround; // which: 0 porcelain, 1 slate, 2 pearl, how much of its grain one sees, and how clearly it mirrors besides
uniform vec2 uGroundAt; // which piece of it lies here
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
  vec2 at = gl_FragCoord.xy / uScreen, t = 1.0 / vec2(textureSize(uMirror, 0));
  vec4 mirrored = textureLod(uMirror, at, 0.0);
  // It is a small picture, and on a dark ground one would see its points.
  if (uGround.z > 0.0) {
    for (int i = 0; i < 4; i++) mirrored += textureLod(uMirror, at + 1.3 * t * vec2((i & 1) * 2 - 1, (i >> 1) * 2 - 1), 0.0);
    mirrored /= 5.0;
    light += uGround.z * mirrored.rgb;
  }
  light += GLOSS * min(2.5 * luminance(uFloor) + 0.12, 1.0) * (glaze * roomAt(vec3(0.0, 1.0, 0.0), 5.0) * (1.0 - mirrored.a) + 0.10 * mirrored.rgb);
  if (uGround.x == 1.0) {
    // Wet stone: broad clouds in it, a breath of moonlight on it, and mica that glints here and there.
    vec2 on = xz + uGroundAt;
    vec3 cloud = textureLod(uNoise, vec3(0.045 * on, 0.7), 0.0).rgb - 0.5;
    light *= 1.0 + uGround.y * 0.8 * cloud.r;
    vec2 away = (xz - uMapMiddle) / uMapHalf - vec2(0.85 * sign(uToLamp.x), -0.95);
    light += uFloor * uLampColor * 1.3 * exp(-1.3 * dot(away, away)) * (1.0 + 1.2 * uGround.y * cloud.g) * (1.0 - 0.8 * key.a);
    vec2 cells = on * 1.7 + 0.8 * cloud.gb, cell = floor(cells), off = cells - cell - 0.2 - 0.6 * vec2(hash12(cell), hash12(cell + 13.0));
    float big = hash12(cell + 91.0), is_ = step(0.55, hash12(cell + 47.0) + 0.9 * cloud.b), far = dot(off, off) / (0.0004 + 0.0014 * big * big * big);
    light += uGround.y * is_ * exp(-far) * uLampColor * (0.015 + 0.16 * big * big * big * big) * (1.0 - 0.8 * key.a);
  } else if (uGround.x == 2.0) {
    // Mother of pearl: colours that only just differ, in broad folds.
    vec2 on = xz + uGroundAt;
    vec3 fold = textureLod(uNoise, vec3(0.024 * on + vec2(0.010, -0.014) * on.yx, 0.3), 0.0).rgb - 0.5;
    float layer = 1.2 * fold.r + 0.7 * fold.g + 0.035 * (on.x + on.y);
    vec3 shine = 0.5 + 0.5 * cos(6.2832 * (layer + vec3(0.0, 0.33, 0.67)));
    light *= 1.0 + uGround.y * (shine - 0.5) * (1.0 - 0.7 * key.a);
  }
  outColor = developed(light);
}
