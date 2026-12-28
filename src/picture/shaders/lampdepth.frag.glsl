// How much jelly the light goes through, and what that takes from it. Faces turned to the lamp count for and the others against.
in vec3 vNormal;
in vec3 vAbsorb;
in float vHeight;
out vec4 outColor;
uniform vec3 uToLamp;
void main() {
  float path = (gl_FrontFacing ? -1.0 : 1.0) * vHeight / uToLamp.y;
  outColor = vec4(vAbsorb * path, path);
}
