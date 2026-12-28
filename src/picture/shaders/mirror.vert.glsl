// The jelly as the glaze of the ground mirrors it: upside down, and fainter the higher it is.
in vec3 position;
in vec3 normal;
#ifdef SNAKE
in vec3 rest;
uniform sampler2D uDye;
uniform float uReach;
#else
in vec4 colour;
#endif
uniform mat4 uViewProjection;
uniform vec3 uToLamp;
out vec3 vColor;
out float vHeight;
void main() {
#ifdef SNAKE
  vec3 takes = absorbOf(textureLod(uDye, vec2(rest.x / uReach, 0.5 + 0.8 * rest.y), 0.0).rgb);
#else
  vec3 takes = absorbOf(colour.rgb);
#endif
  float under = max(-dot(normal, uToLamp), 0.0);
  vColor = exp(-0.6 * takes) * (0.20 + 1.1 * under * under);
  vHeight = position.y;
  gl_Position = uViewProjection * vec4(position.x, -position.y, position.z, 1.0);
}
