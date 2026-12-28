in vec3 position;
in vec3 normal;
out vec3 vWorld;
out vec3 vNormal;
uniform mat4 uViewProjection;
void main() {
  vWorld = position;
  vNormal = normal;
  gl_Position = uViewProjection * vec4(position, 1.0);
}
