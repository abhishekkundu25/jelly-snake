// Two eyes, each a ball that sits in the head.
in vec3 position;
in float which;
uniform mat4 uViewProjection;
uniform vec4 uEyes[2]; // the middle and the radius
out vec3 vBall;
out vec3 vWorld;
flat out int vWhich;
void main() {
  vWhich = int(which);
  vBall = position;
  vWorld = uEyes[vWhich].xyz + position * uEyes[vWhich].w;
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}
