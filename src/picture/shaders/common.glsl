precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp samplerCube;

float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float luminance(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// What a width of jelly takes from light, from how the dye is written in bytes (colours.ts).
vec3 absorbOf(vec3 dye) { return -2.0 / 0.55 * log(max(dye, 0.02)); }
