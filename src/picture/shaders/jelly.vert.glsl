in vec3 position;
in vec3 normal;
#ifdef SNAKE
in vec3 rest;
out vec3 vRest;
#else
in vec4 colour; // the dye, and whether it is a fruit
out vec4 vDye;
#endif
#ifdef PIECE
in vec3 place; // from the middle of the piece
out vec3 vPlace;
#endif
out vec3 vWorld;
out float vHeight; // before it was laid flat
out vec3 vNormal;
uniform mat4 uViewProjection;
void main() {
  vWorld = vec3(position.x, lying(position.y), position.z);
  vHeight = position.y;
  vNormal = normal;
#ifdef SNAKE
  vRest = rest;
#else
  vDye = colour;
#endif
#ifdef PIECE
  vPlace = place;
#endif
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}
