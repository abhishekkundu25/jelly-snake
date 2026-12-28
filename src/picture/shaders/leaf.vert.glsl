// The stalk and the leaf of a fruit, which are squashed and stretched as it is.
in vec3 position;
in vec3 normal;
in vec4 green; // the colour, and for a leaf how far across, from 1 to 2
uniform mat4 uViewProjection;
uniform mat3 uTurn;
uniform vec4 uMiddle;
out vec3 vWorld;
out vec3 vNormal;
out vec4 vGreen;
void main() {
  vWorld = uMiddle.xyz + uTurn * position;
  vNormal = uTurn * normal;
  vGreen = green;
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}
