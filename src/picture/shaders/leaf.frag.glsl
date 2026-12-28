in vec3 vWorld;
in vec3 vNormal;
in float vGreen;
out vec4 outColor;
uniform vec3 uEye;
void main() {
  vec3 n = normalize(vNormal), view = normalize(vWorld - uEye);
  if (dot(n, view) > 0.0) n = -n;
  float through = max(-dot(n, uToLamp), 0.0), front = max(dot(n, uToLamp), 0.0);
  vec3 color = mix(vec3(0.16, 0.075, 0.03), vec3(0.035, 0.17, 0.020), step(0.5, vGreen));
  float vein = vGreen > 0.5 ? 1.0 - 0.35 * smoothstep(0.10, 0.0, abs(vGreen - 1.5)) : 1.0;
  color *= vein * uLampColor * (0.10 + 0.45 * front + 0.5 * through);
  color += 0.05 * min(roomAt(reflect(view, n), 2.0), vec3(6.0));
  outColor = developed(color);
}
