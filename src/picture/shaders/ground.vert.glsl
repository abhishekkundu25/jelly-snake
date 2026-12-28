// The ground, as far as one sees it and a little more.
out vec3 vWorld;
uniform mat4 uViewProjection;
uniform vec2 uMapHalf;
uniform vec2 uMapMiddle;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  vWorld = vec3(uMapMiddle + 1.5 * uMapHalf * corner, 0.0).xzy;
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}
