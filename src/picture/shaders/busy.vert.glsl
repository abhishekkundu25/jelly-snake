// All of the maps that has jelly above it, with as much around it as key.frag.glsl looks at.
in vec2 tile;
uniform ivec2 uGrid;
uniform vec2 uMapSize;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1), at = 16.0 * (tile + corner) / vec2(uGrid) * uMapSize / 16.0;
  // One place stands for 16 x 16 of the maps, and only those are drawn whose middle is inside.
  gl_Position = vec4((at + 1.3 * (2.0 * corner - 1.0)) / ceil(uMapSize / 16.0) * 2.0 - 1.0, 0.0, 1.0);
}
