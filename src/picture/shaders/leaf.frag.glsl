in vec3 vWorld;
in vec3 vNormal;
in vec4 vGreen;
in vec3 vPlace;
out vec4 outColor;
uniform vec3 uEye;
void main() {
  vec3 n = normalize(vNormal), view = normalize(vWorld - uEye);
  if (dot(n, view) > 0.0) n = -n;
  float through = max(-dot(n, uToLamp), 0.0), front = max(dot(n, uToLamp), 0.0);
  vec3 color = vGreen.rgb;
  if (vPlace.z > 0.5) {
    // Fresh: lighter veins, a lighter rim, and yellower where the light comes through.
    float aside = abs(vPlace.y), side = abs(fract(vPlace.x * 7.0 - 1.5 * aside) - 0.5) * 2.0;
    color *= 1.0 + 0.55 * smoothstep(0.10, 0.02, aside) + 0.28 * smoothstep(0.86, 0.98, side) * (1.0 - aside) + 0.35 * smoothstep(0.88, 1.0, aside) + 0.25 * (vPlace.x - 0.5);
    color = mix(color, color * vec3(1.9, 1.25, 0.7), 0.5 * through);
  } else if (vGreen.a > 0.5) color *= 1.0 + 0.45 * smoothstep(0.06, 0.0, abs(vGreen.a - 1.5));
  color *= uLampColor * poolAt(vWorld.xz) * (0.45 * front + 0.6 * through) + 0.3 * uRoomColor;
  color += 0.05 * min(roomAt(reflect(view, n), 2.5), vec3(5.0));
  outColor = developed(color);
}
