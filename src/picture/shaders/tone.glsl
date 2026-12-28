// From light to what the screen shows. Everything is developed where it is shaded, so that no large picture of light is
// needed and edges are smooth between what the eye sees.
float interleaved(vec2 pixel) { return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715)))); }
float grain(vec2 pixel) { return (interleaved(pixel) + interleaved(pixel.yx + 47.0) - 1.0) / 255.0; }

float film(float x) {
  x = max(x, 0.0);
  float toe = x * x / (x + 0.03);
  return toe < 0.60 ? toe : 0.60 + 0.40 * (1.0 - exp(-(toe - 0.60) / 0.40));
}

// Rolls off the brightest channel and keeps the ratios, then lets only true highlights go white.
vec3 toneMap(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  if (peak <= 0.0) return vec3(0.0);
  vec3 kept = c * (film(peak) / peak), each = vec3(film(c.r), film(c.g), film(c.b));
  float white = 1.0 - 1.0 / (1.0 + 0.10 * max(peak - 1.2, 0.0));
  return mix(mix(kept, each, 0.30), vec3(film(peak)), white);
}

vec3 encode(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }

vec4 developed(vec3 light) { return vec4(encode(clamp(toneMap(light), 0.0, 1.0)) + grain(gl_FragCoord.xy), 1.0); }
