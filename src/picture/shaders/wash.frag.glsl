// The old picture, and a rim of juice at which the new one washes it away. All places are in points of the page.
uniform sampler2D uOld;
uniform vec2 uPage;
/** Middle and radius of each place where the new picture comes through, and the juice there. */
uniform vec3 uSprings[SPRINGS];
uniform vec3 uDyes[SPRINGS];
uniform int uCount;
/** How wide the rim is, how far it swings, and seconds. */
uniform vec3 uRim;
/** To the lamp of the new picture: right, down, and up from the page. */
uniform vec3 uLamp;
/** Instead of all that: how much of the old picture is left everywhere. */
uniform float uFade;
in vec2 vUv;
out vec4 outColor;

float swell(vec2 p) {
  return sin(p.x * 1.7 + 1.3 * sin(p.y * 1.1 + uRim.z)) + sin(p.y * 2.1 + 1.1 * sin(p.x * 1.3 - 0.8 * uRim.z)) + 0.45 * sin(p.x * 3.9 - p.y * 3.1 + uRim.z);
}

/** How far it is to where the new picture ends: one shore for all places, which run into each other as liquid does. */
float shore(vec2 p, out vec3 dye) {
  float soft = SOFT * uRim.x, all = 0.0;
  dye = vec3(0.0);
  for (int i = 0; i < uCount; i++) {
    float near = exp(-(distance(p, uSprings[i].xy) - uSprings[i].z) / soft);
    all += near, dye += near * uDyes[i];
  }
  dye /= max(all, 1e-30);
  return -soft * log(max(all, 1e-30)) + uRim.y * swell(p / (4.2 * uRim.x));
}

void main() {
  if (uFade >= 0.0) { outColor = vec4(texture(uOld, vUv).rgb, 1.0) * uFade; return; }
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uPage;
  vec3 dye, other;
  float rim = uRim.x, d = shore(p, dye) / rim;
  if (d < -0.02) { outColor = vec4(0.0); return; }
  vec3 old = texture(uOld, vUv).rgb;
  // Its shadow falls away from the lamp.
  float shade = shore(p + 0.67 * normalize(uLamp.xy) * rim, other) / rim;
  old *= 1.0 - 0.34 * smoothstep(1.7, 0.7, shade);
  if (d > 1.06) { outColor = vec4(old, 1.0); return; }
  vec2 e = vec2(1.0, 0.0);
  vec2 out2 = normalize(vec2(shore(p + e, other) - shore(p - e, other), shore(p + e.yx, other) - shore(p - e.yx, other)) + 1e-5);
  // A round lip: steep before, and flat where it runs out over the new ground.
  float at = clamp(d, 0.0, 1.0), high = sqrt(max(0.0, 1.0 - pow(abs(at - 0.42) / 0.6, 2.4)));
  float steep = (at - 0.42) * 2.6;
  vec3 n = normalize(vec3(out2 * steep, 0.62));
  vec2 bent = vUv - vec2(out2.x, -out2.y) * steep * 0.55 * rim / uPage;
  vec3 seen = texture(uOld, bent).rgb;
  vec3 clear = pow(dye, vec3(0.7 + 1.9 * high));
  // Light that comes through gathers at the side away from the lamp.
  float through = 0.55 + 0.55 * clamp(-dot(n.xy, uLamp.xy) * 1.5, 0.0, 1.0);
  vec3 jelly = mix(seen * clear, clear * through, 0.52);
  float wet = pow(max(0.0, dot(reflect(vec3(0.0, 0.0, -1.0), n), uLamp)), 26.0);
  float edge = pow(1.0 - n.z, 3.0);
  jelly += vec3(1.0, 0.97, 0.92) * (0.95 * wet + 0.22 * edge);
  // Clear at its inner side, where one sees the new ground through it already.
  float cover = smoothstep(-0.02, 0.5, d), front = smoothstep(1.06, 0.98, d);
  vec3 lip = jelly * cover;
  outColor = vec4(mix(old, lip, front), mix(1.0, cover, front));
}
