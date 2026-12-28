// Jelly as the lamp sees it. A place is found by going along the light down to the table.
in vec3 position;
in vec3 normal;
#ifdef SNAKE
in vec3 rest;
uniform sampler2D uDye;
uniform float uReach;
#else
in vec4 colour;
#endif
uniform vec3 uToLamp;
uniform vec2 uMapHalf;
out vec3 vNormal;
out vec3 vAbsorb;
out float vHeight;
void main() {
  vNormal = normal;
  vHeight = position.y;
#ifdef SNAKE
  vAbsorb = absorbOf(textureLod(uDye, vec2(rest.x / uReach, 0.5 + 0.8 * rest.y), 0.0).rgb);
#else
  vAbsorb = absorbOf(colour.rgb);
#endif
  vec2 ground = position.xz - uToLamp.xz / uToLamp.y * position.y;
  gl_Position = vec4(ground / uMapHalf, 1.0 - position.y / 4.0, 1.0);
}
