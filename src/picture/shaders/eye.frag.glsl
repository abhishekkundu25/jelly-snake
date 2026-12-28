in vec3 vBall;
in vec3 vWorld;
flat in int vWhich;
out vec4 outColor;
uniform vec3 uEye;
void main() { outColor = developed(eyeSeen(vWhich, normalize(vBall), normalize(vWorld - uEye), vWorld)); }
