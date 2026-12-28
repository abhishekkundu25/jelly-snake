// The far side of the jelly: where it is and which way it looks.
in vec3 vWorld;
in vec3 vNormal;
out vec4 outColor;
uniform vec3 uEye;
void main() { outColor = vec4(normalize(vNormal), distance(vWorld, uEye)); }
