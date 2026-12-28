// How an eye looks from outside, for what sticks out of the jelly as for what is sunk into it.
uniform vec4 uEyes[2]; // the middle and the radius
uniform vec3 uLook[2]; // where each looks
uniform vec3 uUp;
uniform vec3 uAhead;
uniform vec3 uLid; // how far it is shut, how wide the pupil is, and how pressed the head is
uniform vec3 uLidDye;

vec3 eyeSeen(int which, vec3 n, vec3 view, vec3 at3) {
  vec3 lampNow = uLampColor * poolAt(at3.xz);
  float at = acos(clamp(dot(n, uLook[which]), -1.0, 1.0)), edge = 0.035;
  float wrap = 0.5 + 0.5 * dot(n, uToLamp);
  vec3 white = vec3(0.95, 0.88, 0.78) * (0.34 * uRoomColor + 0.30 * lampNow * wrap + 0.6 * uBelow);
  float pupil = uLid.y, iris = pupil + 0.17;
  // Warm brown, and lighter on the side away from the lamp, since it is clear too.
  vec3 ring = mix(vec3(0.10, 0.035, 0.012), vec3(0.55, 0.24, 0.06), smoothstep(-0.5, 0.8, -dot(n, uToLamp)) * smoothstep(pupil, iris, at)) * (0.4 * lampNow + uBelow);
  vec3 color = mix(white, ring, 1.0 - smoothstep(iris - edge, iris + edge, at));
  color = mix(color, vec3(0.010, 0.006, 0.006), 1.0 - smoothstep(pupil - edge, pupil + edge, at));
  float across = max(-dot(view, n), 0.0);
  color *= 1.0 - 0.5 * smoothstep(0.55, 1.0, 1.0 - across);
  // Wet: the window, and a small light that is always there and makes it alive.
  color += min(roomAt(reflect(view, n), 1.0), vec3(6.0)) * (0.02 + 0.6 * pow(1.0 - across, 5.0));
  color += vec3(1.3, 1.2, 1.1) * smoothstep(0.970, 0.982, dot(n, normalize(uToLamp - view + vec3(-0.35, 0.0, -0.1))));
  // The lid is jelly of the head that closes from above and behind.
  float shut = dot(n, normalize(uUp - 0.55 * uAhead)) - mix(1.05, -0.75, uLid.x);
  vec3 skin = exp(-0.8 * absorbOf(uLidDye)) * (lampNow * (0.10 + 0.40 * wrap) + 0.7 * uBelow) + 0.04 * min(roomAt(reflect(view, n), 1.0), vec3(6.0));
  return mix(color, skin * (1.0 - 0.5 * smoothstep(0.10, 0.0, shut)), smoothstep(-0.02, 0.02, shut));
}
