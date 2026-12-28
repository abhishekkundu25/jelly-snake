in vec3 vColor;
in float vHeight;
out vec4 outColor;
uniform vec3 uLampColor;
void main() {
  float near = exp(-1.6 * max(vHeight, 0.0));
  // What lies on the ground hides its own mirror image: one would only see a seam around it.
  outColor = vec4(vColor * uLampColor * near * smoothstep(0.10, 0.45, vHeight), near);
}
