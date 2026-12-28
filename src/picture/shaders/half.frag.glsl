in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSource;
vec3 tap(vec2 o) { return textureLod(uSource, vUv + o / vec2(textureSize(uSource, 0)), 0.0).rgb; }
void main() { outColor = vec4(0.25 * (tap(vec2(-1, -1)) + tap(vec2(1, -1)) + tap(vec2(-1, 1)) + tap(vec2(1, 1))), 1.0); }
