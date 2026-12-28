in vec3 vNormal;
in vec3 vAbsorb;
in float vHeight;
out vec4 outColor;
void main() { outColor = vec4(normalize(vNormal), vHeight); }
