// The stalk and the leaf of a fruit, which follow its top as it wobbles.
in vec3 position;
in vec3 normal;
in float green;
uniform mat4 uViewProjection;
uniform mat3 uTurn;
uniform vec4 uTop; // where they grow, and how large
out vec3 vWorld;
out vec3 vNormal;
out float vGreen;
void main() {
  vWorld = uTop.xyz + uTurn * position * uTop.w;
  vNormal = uTurn * normal;
  vGreen = green;
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}
