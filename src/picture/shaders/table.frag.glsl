// The dish, dark and glazed, and the table around it.
in vec3 vWorld;
in vec3 vNormal;
out vec4 outColor;
uniform vec3 uEye;
uniform sampler3D uNoise;
uniform sampler2D uMirror;
uniform vec2 uMirrorSize;

void main() {
  vec3 view = normalize(vWorld - uEye), n = normalize(vNormal);
  vec2 xz = vWorld.xz;
  bool isTable = vWorld.y < -0.05;
  float cloud = texture(uNoise, vec3(mat2(0.8, 0.6, -0.6, 0.8) * xz * 0.021, 0.3)).r, fine = texture(uNoise, vec3(mat2(0.6, 0.8, -0.8, 0.6) * xz * 0.43, 0.7)).g;
  vec4 key = keyAt(xz, 0.0);
  float lit = max(dot(n, uToLamp), 0.0) / uToLamp.y, pool = poolAt(xz);
  vec3 albedo = FLOOR * (0.92 + 0.10 * cloud + 0.10 * fine);
  if (isTable) {
    float board = texture(uNoise, vec3(xz.x * 0.03, xz.y * 0.5, 0.1)).g;
    albedo = vec3(0.022, 0.0115, 0.0070) * (0.7 + 0.6 * board);
    pool *= 0.75;
  }
  vec3 glow = glowAt(xz);
  vec3 light = albedo * (uLampColor * uPoolColor * pool * lit * key.rgb + 0.10 * uRoomColor * (1.0 - 0.6 * key.a)) + 0.032 * glow * (0.85 + 0.3 * fine);
  // The glaze mirrors the room, softly, and the jelly that stands on it.
  vec3 bumped = normalize(n + (isTable ? 0.05 : 0.018) * (vec3(cloud, 0.0, fine) - vec3(0.5, 0.0, 0.5)));
  vec3 off = reflect(view, bumped);
  float across = max(-dot(view, bumped), 0.0), glaze = 0.035 + 0.965 * pow(1.0 - across, 5.0);
  vec4 mirrored = n.y > 0.9 && !isTable ? textureLod(uMirror, gl_FragCoord.xy / uMirrorSize + 0.010 * (vec2(cloud, fine) - 0.5), 0.0) : vec4(0.0);
  vec3 room = roomAt(off, isTable ? 5.5 : 4.0) * mix(1.0, 0.55, key.a);
  light += glaze * (isTable ? 0.5 : 1.0) * room * (1.0 - mirrored.a) + 0.07 * mirrored.rgb;
  // The lip of the rim catches the lamp in a hair of light, and what glows beside it.
  float lip = smoothstep(0.02, 0.5, 1.0 - n.y) * step(0.02, vWorld.y);
  light += lip * (0.05 * uLampColor * pow(max(dot(off, uToLamp), 0.0), 14.0) + 0.03 * glow);
  outColor = developed(light);
}
