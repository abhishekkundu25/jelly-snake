in vec3 vColor;
in float vHeight;
out vec4 outColor;
uniform vec3 uLampColor;
void main() {
  float near = exp(-1.6 * max(vHeight, 0.0));
  outColor = vec4(vColor * uLampColor * near, near);
}
