// Jelly as the lamp sees it. A place is found by going along the light down to the ground.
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
uniform vec2 uMapMiddle;
out vec3 vNormal;
out vec3 vAbsorb;
out float vHeight;
void main() {
  vNormal = normal;
  // What flies high throws its light no farther than this, or it would lie about where nobody knows whose it is.
  float y = lying(position.y);
  vHeight = y < 1.2 ? y : 1.2 + 0.5 * (1.0 - exp(1.2 - y));
#ifdef SNAKE
  vAbsorb = absorbOf(textureLod(uDye, vec2(rest.x / uReach, 0.5 + 0.8 * rest.y), 0.0).rgb);
#else
  vAbsorb = absorbOf(colour.rgb);
#endif
  vec2 ground = position.xz - uToLamp.xz / uToLamp.y * vHeight;
  gl_Position = vec4((ground - uMapMiddle) / uMapHalf, 1.0 - vHeight, 1.0);
}
