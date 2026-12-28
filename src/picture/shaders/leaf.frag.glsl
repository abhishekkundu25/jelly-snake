in vec3 vWorld;
in vec3 vNormal;
in float vGreen;
out vec4 outColor;
uniform vec3 uEye;
void main() {
  vec3 n = normalize(vNormal), view = normalize(vWorld - uEye);
  if (dot(n, view) > 0.0) n = -n;
  float through = max(-dot(n, uToLamp), 0.0), front = max(dot(n, uToLamp), 0.0);
  vec3 color = mix(vec3(0.20, 0.10, 0.045), vec3(0.07, 0.30, 0.035), step(0.5, vGreen));
  if (vGreen > 0.5) color *= 1.0 + 0.45 * smoothstep(0.06, 0.0, abs(vGreen - 1.5));
  color *= uLampColor * poolAt(vWorld.xz) * (0.45 * front + 0.6 * through) + 0.3 * uRoomColor + 0.5 * uBelow;
  color += 0.05 * min(roomAt(reflect(view, n), 2.5), vec3(5.0));
  outColor = developed(color);
}
