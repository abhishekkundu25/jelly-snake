in vec3 vBall;
in vec3 vWorld;
flat in int vWhich;
out vec4 outColor;
uniform vec3 uEye;
uniform vec3 uLook[2]; // where each looks
uniform vec3 uUp;
uniform vec3 uAhead;
uniform vec3 uLid; // how far it is shut, how wide the pupil is, and how pressed the head is
uniform vec3 uLidDye;
void main() {
  vec3 n = normalize(vBall), view = normalize(vWorld - uEye), look = uLook[vWhich];
  vec3 lampNow = uLampColor * mix(poolAt(vWorld.xz), 1.0, 0.65);
  float at = acos(clamp(dot(n, look), -1.0, 1.0)), edge = max(fwidth(at), 0.01);
  float wrap = 0.5 + 0.5 * dot(n, uToLamp);
  vec3 white = vec3(0.92, 0.88, 0.82) * (0.10 + 0.34 * lampNow * wrap + 0.03 * glowAt(vWorld.xz) + 0.05);
  // The pupil lies a little below the wet front, so it slides against the rim when the eye turns.
  float pupil = uLid.y, iris = pupil + 0.16;
  vec3 ring = exp(-1.1 * absorbOf(uLidDye)) * lampNow * (0.10 + 0.55 * smoothstep(pupil, iris, at) * (0.5 - 0.5 * dot(n, uToLamp)));
  vec3 color = mix(white, ring, 1.0 - smoothstep(iris - edge, iris + edge, at));
  color = mix(color, vec3(0.006, 0.005, 0.008), 1.0 - smoothstep(pupil - edge, pupil + edge, at));
  color *= 1.0 - 0.45 * smoothstep(iris + 0.10, iris, at) * step(iris, at);
  // Wet: the window, and a small light that is always there and makes it alive.
  float across = max(-dot(view, n), 0.0);
  color += min(roomAt(reflect(view, n), 0.5), vec3(9.0)) * (0.022 + 0.6 * pow(1.0 - across, 5.0));
  vec3 spark = normalize(uUp * 0.9 - view * 0.9 + 0.35 * uToLamp);
  color += vec3(1.5) * smoothstep(0.965, 0.985, dot(n, spark));
  // The lid is jelly of the head that closes from above and behind.
  float shut = dot(n, normalize(uUp - 0.55 * uAhead)) - mix(1.05, -0.75, uLid.x);
  float lid = smoothstep(-0.02, 0.02, shut);
  vec3 skin = exp(-0.55 * absorbOf(uLidDye)) * lampNow * (0.20 + 0.55 * wrap) + 0.04 * min(roomAt(reflect(view, n), 1.0), vec3(9.0));
  color = mix(color, skin * (1.0 - 0.5 * smoothstep(0.10, 0.0, shut)), lid);
  color *= 1.0 - 0.6 * smoothstep(0.55, 1.0, 1.0 - across);
  outColor = developed(color);
}
