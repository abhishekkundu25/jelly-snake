// Light that the jelly gathers. Each point is a small part of the lamp's light, bent where it enters and landing on the ground.
// Only parts of the maps are asked that have jelly above them (tiles.ts). With BUSY it says where the light falls and nothing else.
in vec2 tile;
uniform sampler2D uNear;
uniform sampler2D uDepth;
uniform vec3 uToLamp;
uniform vec2 uMapHalf;
uniform vec2 uMapMiddle;
uniform ivec2 uGrid;
uniform vec2 uMapSize;
out vec3 vEnergy;
void main() {
  gl_Position = vec4(3.0, 3.0, 0.0, 1.0);
  gl_PointSize = 1.0;
  vEnergy = vec3(0.0);
#ifdef BUSY
  // Every second one in both directions is enough to know that.
  ivec2 place = 16 * ivec2(tile) + 2 * ivec2(gl_VertexID & 7, gl_VertexID >> 3);
#else
  ivec2 place = 16 * ivec2(tile) + ivec2(gl_VertexID & 15, gl_VertexID >> 4);
#endif
  if (any(greaterThanEqual(place, uGrid))) return;
  vec2 cell = vec2(place);
  vec2 uv = (cell + 0.5 + 0.4 * (vec2(hash12(cell), hash12(cell + 71.0)) - 0.5)) / vec2(uGrid);
  vec4 near = textureLod(uNear, uv, 0.0);
  if (near.w <= 0.02) return;
  vec4 depth = textureLod(uDepth, uv, 0.0);
  float path = clamp(depth.w, 0.0, 3.0);
  if (path < 0.02) return;
  vec3 n = normalize(near.xyz), inside = refract(-uToLamp, n, 1.0 / 1.46);
  float facing = dot(n, uToLamp);
  if (facing < 0.03) return;
  vec3 entry = vec3(uMapMiddle + (uv - 0.5) * 2.0 * uMapHalf, 0.0).xzy;
  entry += vec3(uToLamp.x / uToLamp.y, 1.0, uToLamp.z / uToLamp.y) * near.w;
  vec3 leave = entry + inside * min(path, entry.y / max(-inside.y, 0.15));
  // The far side bends it once more, about as much as the near one did.
  vec3 out2 = normalize(inside + 0.55 * (inside + uToLamp));
  float flight = max(leave.y, 0.0) / max(-out2.y, 0.2);
  vec2 landing = leave.xz + out2.xz * flight;
  vec2 texel = 2.0 * uMapHalf / uMapSize;
  float texels = clamp((0.03 + 0.06 * flight) / texel.x, 1.3 * uMapSize.x / float(uGrid.x), 16.0);
  gl_Position = vec4((landing - uMapMiddle) / uMapHalf, 0.0, 1.0);
#ifdef BUSY
  // As far as key.frag.glsl looks for it and the ones between may be, and half a place more, since one stands for 16 x 16 of the maps.
  gl_Position.xy = ((landing - uMapMiddle) / uMapHalf * 0.5 + 0.5) * uMapSize / 16.0 / ceil(uMapSize / 16.0) * 2.0 - 1.0;
  gl_PointSize = 2.0 * (texels + 9.0) / 16.0 + 1.0;
#else
  gl_PointSize = 2.0 * texels;
  vec2 cells = uMapSize / vec2(uGrid);
  vec3 passed = exp(-1.05 * max(depth.rgb, 0.0));
  // A flat pool gathers nothing. What goes straight through is counted in key.frag.glsl.
  vEnergy = passed * mix(0.1, 1.0, smoothstep(0.10, 0.55, path)) * smoothstep(0.0, 0.25, facing) * cells.x * cells.y * 3.0 / (3.14159265 * texels * texels);
#endif
}
