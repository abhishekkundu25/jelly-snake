// Jelly does not shine, light goes through it. It is as deep as the way through it is long, pale where that is short, bright on
// the side away from the lamp, and a little cloudy, so that the lamp is caught in it.
//
// The snake is a clear skin with juice in it. No mesh stands for the juice, the fruit in it or the air: a line of sight is
// carried over to the straight snake at rest, where all of them are formulas. Pieces, fruits and drops are one stuff through
// and through, as thick as their far side is behind the near one.
//
// Direct3D takes long to compile all of it. The first pictures may be drawn with PLAIN, which leaves out what is small.
in vec3 vWorld;
in vec3 vNormal;
out vec4 outColor;
uniform vec3 uEye;
uniform float uClock;
uniform float uHeat; // how hot the run is
uniform sampler2D uNear; // what the lamp sees first
uniform vec2 uField; // where the walls are
uniform bool uFine; // whether there is time for what is small

// Light of its own that has come through so much dye. Pale and warm juice needs more of it, or it is grey, olive and brown at
// night.
vec3 glowing(vec3 dyed) {
  float pale = dot(dyed, vec3(0.2126, 0.7152, 0.0722));
  return dyed * (1.0 + 1.3 * pale * pale + 1.5 * clamp(dyed.r - dyed.b, 0.0, 1.0) * smoothstep(0.0, 0.35, dyed.g));
}

// How near to the mirror image of the lamp it glints. Pools do so in a broader line along their edge.
#if defined(SNAKE) || defined(PIECE)
const float GLINT = 0.9965;
#else
const float GLINT = 0.965;
#endif
const float IOR = 1.40, BEND = 1.22;
// How deep the colours are: this many times what the dye says. What it takes from all colours alike, which makes it stand off
// a bright floor. How cloudy it is: what a width of it catches from the lamp. And how much light it has of its own.
uniform vec4 uStuff;
#define DEEP uStuff.x
#define MURK uStuff.y
#define CLOUD uStuff.z
#define GLOW uStuff.w

float fresnel(float cosI, float eta) {
  float g = eta * eta - 1.0 + cosI * cosI;
  if (g <= 0.0) return 1.0;
  g = sqrt(g);
  float a = (g - cosI) / (g + cosI), b = (cosI * (g + cosI) - 1.0) / (cosI * (g - cosI) + 1.0);
  return 0.5 * a * a * (1.0 + b * b);
}

// What a line of light meets when it has left the jelly: the ground, or the room.
vec3 outside(vec3 at, vec3 dir) {
  if (dir.y < -0.03) return floorAt(at.xz - dir.xz * (max(at.y, 0.0) / dir.y), 1.0);
  return roomAt(dir, 3.0);
}

// The light that gets to a place inside, after so much jelly on the way from the lamp and from the floor.
vec3 lightIn(vec3 takes, float fromLamp, float fromFloor, vec3 lampNow, vec3 under) {
  return lampNow * exp(-takes * (0.30 + fromLamp)) + 0.8 * under * exp(-takes * (0.30 + fromFloor));
}

#ifdef SNAKE
in vec3 vRest;
uniform sampler2D uSpine; // the middle and half the width there, and below it the way to the tail
uniform float uSpineCount;
uniform sampler2D uSkin; // the dye of the skin, one place for each width
uniform float uSkinWidths;
uniform sampler2D uDye; // the juice from above
uniform float uReach;
uniform sampler2D uWave; // how its surface stands: height, lean, speed, foam
uniform float uRows;
uniform sampler2D uAir; // bubbles, sorted into places of half a width
uniform vec4 uLumps[LUMPS]; // where, how large, how much it still shines from the bite, and whether it is a rainbow
uniform vec3 uLumpDye[LUMPS];
uniform int uLumpCount;
uniform vec2 uGush; // a wave of light: where it is, and how strong
uniform float uLength;
// Marks of the world: at most two, each a few numbers (Mark in src/worlds/world.ts).
uniform vec4 uMarks[2]; // which one, from one to the next, how strong, and how often a band goes round
uniform vec4 uMarkForms[2]; // form, shine and speed
uniform vec3 uMarkInks[4]; // two colours for each
uniform vec3 uShell; // what the skin takes from light besides

// A swarm of small lights that drifts along in the juice, in three depths, or chains of them.
vec3 pointsAt(int m, vec3 q, vec3 d, float enter, float thick, float pixel) {
  float sum = 0.0, form = uMarkForms[m].x, time = uClock * uMarkForms[m].z;
  for (int i = 0; i < 3; i++) {
    float k = float(i), size = uMarks[m].y * (1.0 + 0.45 * k);
    vec3 at = q + d * (enter + thick * (0.10 + 0.30 * k));
    // Where the skin bends the view most, they would be drawn out to lines.
    float stretched = smoothstep(3.0, 1.6, length(fwidth(at.xy)) / pixel);
    vec3 drift = textureLod(uNoise, vec3(0.10 * at.x - 0.03 * time, 0.25 * at.y, 0.3 * k + 0.02 * time), 0.0).rgb - 0.5;
    vec2 p = (at.xy + 0.5 * drift.xy - vec2((0.16 + 0.07 * k) * time, 0.0)) / size + 17.3 * k, cell = floor(p);
    float a = hash12(cell), b = mix(hash12(cell + 31.7), 0.5, form), c = hash12(cell + 77.1), line = mix(1.0, step(0.62, hash12(cell.yy + 5.3)), form);
    vec2 in_ = p - cell, border = smoothstep(0.0, 0.22, 0.5 - abs(in_ - 0.5)), off = (in_ - 0.18 - 0.64 * vec2(a, b)) * size;
    float own = mix(0.008, 0.034, c * c * c * c), r = max(own, 0.55 * pixel), far = dot(off, off) / (r * r);
    sum += line * (0.6 + 0.4 * sin((1.0 + 2.0 * a) * time + 40.0 * b)) * (own * own) / (r * r) * mix(smoothstep(0.45, 0.95, 0.5 + 1.8 * drift.z + 0.25 * c), 1.0, form) * border.x * border.y * stretched * (exp(-far) + 0.12 * exp(-0.10 * far)) * (1.0 - 0.22 * k);
  }
  return uMarks[m].z * sum * uMarkInks[2 * m];
}

// Balls of nacre in the juice.
vec4 ballsAt(int m, vec3 q, vec3 d, vec3 t, vec3 side, vec3 u, vec2 room, vec3 lamp, vec3 lampNow, vec3 under, vec3 takes, float enter, float pixel) {
  vec4 seen = vec4(0.0);
  if (d.z > -0.15) return seen;
  for (int i = 0; i < 2; i++) {
    float high = (i == 0 ? -0.30 : 0.36) * room.y, size = uMarks[m].y * (i == 0 ? 1.0 : 1.18);
    vec2 p = (q.xy + d.xy * (high - q.z) / d.z) / size + 9.7 * float(i), cell = floor(p);
    float a = hash12(cell), b = hash12(cell + 31.7), c = hash12(cell + 77.1), r = size * mix(0.17, 0.30, c);
    vec3 middle = vec3((cell + 0.32 + 0.36 * vec2(a, b) - 9.7 * float(i)) * size, high);
    if (c < 0.25 || length(vec2(middle.y, high) / room) > 0.86 - r / room.x * 0.6) continue;
    vec3 o = q - middle;
    float along = -dot(o, d), off = sqrt(max(dot(o, o) - along * along, 0.0)) / r, blur = clamp(pixel / r, 0.02, 0.5), is_ = 1.0 - smoothstep(1.0 - blur, 1.0 + blur, off);
    if (is_ <= 0.0) continue;
    float meet = along - r * sqrt(max(1.0 - off * off, 0.0));
    vec3 n = normalize(o + d * meet), out3 = n.x * t + n.y * side + n.z * u;
    vec3 nacre = uMarkInks[2 * m] * (0.90 + 0.10 * cos(6.2832 * (0.55 * n.z + 0.4 * n.x + c + vec3(0.0, 0.33, 0.67))));
    vec3 light = nacre * (lampNow * (0.10 + 0.42 * smoothstep(-0.5, 1.0, dot(n, lamp))) + 0.35 * under) + 0.06 * min(roomAt(reflect(d.x * t + d.y * side + d.z * u, out3), 1.0), vec3(9.0));
    light *= 1.0 - 0.45 * smoothstep(0.6, 1.0, off);
    seen = mix(seen, vec4(light * exp(-0.55 * takes * max(meet - enter, 0.0)), 1.0), is_);
  }
  return seen;
}

// Thin leaves in two depths, each turning about an axis of its own.
vec4 flakesAt(int m, vec3 q, vec3 d, vec3 lamp, vec3 lampNow, vec3 under, vec3 takes, float enter, float thick, float pixel) {
  vec4 seen = vec4(0.0);
  vec3 form = uMarkForms[m].xyz;
  for (int i = 0; i < 2; i++) {
    float k = float(1 - i), size = uMarks[m].y * (1.0 + 0.3 * k), deep = thick * (0.22 + 0.42 * k);
    vec2 p = ((q + d * (enter + deep)).xy - vec2((0.10 + 0.05 * k) * form.z * uClock, 0.0)) / size + 23.1 * k + vec2(0.0, 0.5 - 0.1 * k), cell = floor(p);
    float a = hash12(cell), b = hash12(cell + 31.7), c = hash12(cell + 77.1), way = 6.2832 * b, tilt = 6.2832 * c + (0.5 + a) * form.z * uClock;
    vec2 axis = vec2(cos(way), sin(way)), off = p - cell - 0.32 - 0.36 * vec2(a, b);
    // Seen from the edge it is a line.
    vec2 on = vec2(dot(off, axis), dot(off, vec2(-axis.y, axis.x)) / max(abs(cos(tilt)), 0.12));
    // Metal is torn, and a petal is slim where it grew and has a notch at its other end.
    float r = mix(0.16, 0.32, c);
    on.x += 0.35 * r * (1.0 - form.y);
    float around = atan(on.y, on.x), petal = 0.62 + 0.38 * cos(around) - 0.22 * exp(-30.0 * around * around);
    float far = length(on) / (r * mix(1.10 * petal, 0.86 + 0.14 * cos(3.0 * around + way) + 0.14 * cos(around), form.y)), blur = clamp(1.5 * pixel / (r * size), 0.04, 0.6), is_ = step(mix(0.52, 0.30, form.y), a) * (1.0 - smoothstep(1.0 - blur, 1.0 + blur, far));
    vec3 n = vec3(axis.yx * vec2(-1.0, 1.0) * sin(tilt), abs(cos(tilt)));
    float flash = pow(max(dot(n, normalize(lamp - d)), 0.0), 24.0);
    vec3 light = uMarkInks[2 * m] * (lampNow * (0.12 + 0.34 * abs(dot(n, lamp)) + form.y * 5.0 * flash) + 0.35 * under);
    seen = mix(seen, vec4(light * exp(-0.35 * takes * deep), 1.0), is_ * mix(1.0, 0.22 + 0.7 * smoothstep(0.55, 0.95, far) + flash, form.x));
  }
  return seen;
}

// Spots on the skin, or the lines between them: how much of the first colour and of the second.
vec2 cellsAt(int m, float s, vec2 on, float wide, float pixel) {
  vec2 p = vec2(s, atan(on.x, on.y) * wide) / uMarks[m].y;
  p += 0.7 * (textureLod(uNoise, vec3(0.16 * p, 0.7), 0.0).rg - 0.5);
  vec2 cell = floor(p);
  float near = 9.0, next = 9.0, own = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 one = cell + vec2(i % 3, i / 3) - 1.0, off = one + 0.15 + 0.7 * vec2(hash12(one), hash12(one + 17.0)) - p;
    float far = length(off);
    if (far < near) next = near, near = far, own = hash12(one + 41.0);
    else next = min(next, far);
  }
  float edge = next - near, soft = 0.03 + 2.0 * pixel / uMarks[m].y, spot = 1.0 - smoothstep(0.0, soft, near - 0.20 - 0.18 * fract(7.0 * own));
  return mix(spot * vec2(step(own, 0.55), step(0.72, own)), vec2(1.0 - smoothstep(0.02, 0.05 + soft, edge), 0.35 * exp(-7.0 * edge)), uMarkForms[m].x);
}

// Clouds in the juice, or fine threads, that turn slowly as they drift.
vec3 cloudsAt(int m, vec3 q, vec3 d, vec2 room, float enter, float thick) {
  vec4 form = uMarkForms[m];
  float turn = 0.12 * form.z * uClock, co = cos(turn), si = sin(turn);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    vec3 at = q + d * (enter + thick * (0.25 + 0.45 * float(i)));
    at = vec3(at.x - 0.10 * form.z * uClock, co * at.y - si * at.z, si * at.y + co * at.z) * 0.12 / uMarks[m].y;
    vec4 a = textureLod(uNoise, at, 0.0);
    vec4 b = textureLod(uNoise, 2.3 * at.yzx + 0.35 * a.xyz, 0.0);
    float cloud = smoothstep(0.38, 0.85, 0.6 * a.r + 0.4 * b.g), thread = pow(max(1.0 - 3.2 * abs(0.6 * a.r + 0.4 * b.g - 0.5), 0.0), 5.0);
    sum += mix(cloud, thread, form.x) * mix(uMarkInks[2 * m], uMarkInks[2 * m + 1], smoothstep(0.35, 0.65, 0.5 * (a.b + b.b)));
  }
  return uMarks[m].z * sum;
}

vec4 between(sampler2D list, float x, int row) {
  int i = int(x);
  return mix(texelFetch(list, ivec2(i, row), 0), texelFetch(list, ivec2(i + 1, row), 0), x - float(i));
}

vec3 rainbow(float x) { return 0.12 + 0.88 * smoothstep(0.0, 1.0, 0.5 + 0.75 * cos(6.2832 * (x - vec3(0.0, 0.333, 0.667)))); }

// The juice at a place: its dye, and how fresh it is.
vec4 juiceAt(vec3 p, float room) {
  vec4 dye = textureLod(uDye, vec2(p.x / uReach, 0.5 + clamp(p.y / room, -1.0, 1.0) * 0.46), 1.2);
  // Where two colours meet each has taken away what the other lets through. Lighter instead of brown.
  dye.rgb *= max(0.94 / max(dye.r, max(dye.g, dye.b)), 1.0);
  return dye;
}

// How far it is from a place in the channel to its wall.
float toWall(vec2 p, vec2 dir) {
  float a = dot(dir, dir), b = dot(p, dir), c = dot(p, p) - 1.0;
  return (sqrt(max(b * b - a * c, 0.0)) - b) / max(a, 1e-4);
}

vec3 jelly(vec3 view, vec3 normal, float pixel) {
  float s = vRest.x, x = clamp(s * 4.0, 0.0, uSpineCount - 1.01);
  vec4 middle = between(uSpine, x, 0);
  vec3 t = normalize(between(uSpine, x, 1).xyz), u = normalize(vec3(0.0, 1.0, 0.0) - t * t.y), side = cross(t, u);
  float wide = max(middle.w, 0.05), high = clamp(middle.y, 0.6 * wide, 1.15 * wide);
  vec3 from = vWorld - middle.xyz, inward = refract(view, normal, 1.0 / BEND);
  vec3 q = vec3(s, dot(from, side), dot(from, u)), d = vec3(dot(inward, t), dot(inward, side), dot(inward, u));
  vec3 lamp = vec3(dot(uToLamp, t), dot(uToLamp, side), dot(uToLamp, u));

  // Through the skin to the other side.
  vec2 outer = vec2(wide, high) * 1.02;
  float reach = max(toWall(q.yz / outer, d.yz / outer), 0.02);
  bool down = inward.y < -0.01 && vWorld.y / -inward.y < reach + 0.05;
  if (down) reach = max(vWorld.y, 0.0) / -inward.y;
  vec3 far = vWorld + inward * reach, qFar = q + d * reach;
  vec3 farNormal = normalize(side * qFar.y / (outer.x * outer.x) + u * qFar.z / (outer.y * outer.y));
  vec3 beyond;
  if (down) beyond = floorAt(far.xz, 0.5);
  else {
    vec3 leaving = refract(inward, -farNormal, BEND);
    beyond = leaving == vec3(0.0) ? floorAt(far.xz, 2.0) : outside(far, leaving);
  }
  vec3 skin = 0.50 * absorbOf(textureLod(uSkin, vec2(s / uSkinWidths, 0.5), 0.0).rgb) + uShell;
  vec3 lampNow = uLampColor * poolAt(vWorld.xz), under = floorAt(vWorld.xz, 3.0);

  // The channel in which the juice runs. It ends round at both ends.
  float cap = clamp((s + 0.44) / 0.62, 0.0, 1.0), end = clamp((uLength - s - 0.06) / 0.8, 0.0, 1.0);
  vec2 room = vec2(0.80 * wide, 0.79 * high) * sqrt(1.0 - (1.0 - cap) * (1.0 - cap)) * sqrt(1.0 - (1.0 - end) * (1.0 - end)) + 1e-3;
  vec2 p = q.yz / room, way = d.yz / room;
  float a = max(dot(way, way), 1e-4), b = dot(p, way), nearest = sqrt(max(dot(p, p) - b * b / a, 0.0));
  float soft = max(fwidth(nearest), 0.004), cover = 1.0 - smoothstep(1.0 - soft, 1.0 + soft, nearest);
  float half2 = sqrt(max(1.0 - nearest * nearest, 0.0) / a), enter = max(-b / a - half2, 0.0), leave = min(-b / a + half2, reach);

  vec4 wave = between(uWave, clamp(s / uReach, 0.0, 1.0) * (uRows - 1.01), 0);
  // The surface of the juice, which leans to the outside in a bend.
  float level = 0.62 * room.y + wave.x, above = (q.z + d.z * enter) - level - wave.y * (q.y + d.y * enter), fall = d.z - wave.y * d.y;
  bool top = above > 0.0;
  if (top) enter = fall < 0.0 ? min(enter + above / max(-fall, 1e-3), leave) : leave;
  float thick = max(leave - enter, 0.0) * cover;
  vec3 q0 = q + d * enter, q1 = q + d * leave;

  // All that the light loses, and all that the cloud catches, along the way.
  vec3 left = exp(-skin * min(enter, reach)), caught = CLOUD * 0.2 * (1.0 - exp(-2.0 * enter)) * lightIn(skin, 0.3, 0.6, lampNow, under), mean = vec3(0.0), through = vec3(0.0);
  float fresh = 0.0;
#ifdef PLAIN
  const int STEPS = 2;
#else
  const int STEPS = 4;
#endif
  float slice = thick / float(STEPS);
  vec3 lumpSeen = vec3(0.0);
  float hasLump = 0.0, lumpAt = 1e3;
  for (int i = 0; i < uLumpCount; i++) {
    vec4 lump = uLumps[i];
    if (abs(lump.x - s) > 2.0) continue;
    vec3 size = lump.y * vec3(1.02, 0.90, 0.84), o = (q - vec3(lump.x, 0.0, 0.0)) / size, w = d / size;
    float aa = dot(w, w), bb = dot(o, w), off = sqrt(max(dot(o, o) - bb * bb / aa, 0.0)), blur = clamp(1.2 * pixel / lump.y, 0.01, 0.5), seen = 1.0 - smoothstep(1.0 - blur, 1.0 + blur, off);
    if (seen <= 0.0) continue;
    float half3 = sqrt(max(1.0 - off * off, 0.0) / aa), meet = -bb / aa - half3;
    vec3 n = normalize((o + w * meet) / size), n1 = normalize((o + w * (meet + 2.0 * half3)) / size), takes = lump.w > 0.5 ? -2.0 * log(rainbow(0.35 * (n.x + n.y) + 0.15 * uClock)) : absorbOf(uLumpDye[i]);
    vec3 passed = exp(-1.5 * takes * half3);
    float focus = pow(max(-dot(n1, lamp), 0.0), 2.0);
    // A fruit is firmer than the juice: cloudier, and with a skin of its own.
    lumpSeen = beyond * passed + lampNow * (0.42 * exp(-0.7 * takes) * (0.35 + 0.65 * smoothstep(-0.7, 0.9, dot(n, lamp))) + 0.65 * focus * exp(-1.0 * takes)) + 0.35 * lump.z * lampNow * exp(-0.8 * takes);
    lumpSeen *= 1.0 - 0.65 * smoothstep(0.62, 1.0, off);
    vec3 out3 = n.x * t + n.y * side + n.z * u;
    lumpSeen += 0.05 * min(roomAt(reflect(inward, out3), 1.5), vec3(6.0));
    hasLump = seen, lumpAt = meet;
  }
  for (int i = 0; i < STEPS; i++) {
    float far2 = enter + slice * (float(i) + 0.5);
    vec3 at = q + d * far2;
    // It is not the same all the way down.
    vec3 stir = textureLod(uNoise, vec3(0.13 * at.xy, 0.25 * at.z + 0.04 * uClock), 0.0).rgb - 0.5;
    vec4 dye = juiceAt(at + vec3(0.45, 0.16, 0.0) * stir + vec3(0.52 / float(STEPS) * (float(i) + 0.5 - 0.5 * float(STEPS)), 0.0, 0.0), wide);
    vec3 takes = absorbOf(dye.rgb) * (DEEP + 0.5 * stir.z) + MURK;
    float isBefore = mix(1.0, smoothstep(0.0, 0.05, lumpAt - far2), hasLump);
    fresh += dye.a / float(STEPS), mean += takes / float(STEPS);
    // Each colour by itself, as if all of the juice were like this. One through the other would only make brown.
    vec3 clear = exp(-takes * (far2 - enter));
    through += exp(-takes * min(thick, max(lumpAt - enter, 0.0) + 1e3 * (1.0 - hasLump))) / float(STEPS);
    caught += left * isBefore * clear * CLOUD * slice * lightIn(takes, toWall(at.yz / room, lamp.yz / room), max(at.z + high, 0.0), lampNow, under);
  }
#ifndef PLAIN
  for (int m = 0; m < 2; m++) {
    vec4 own = vec4(0.0);
    if (uMarks[m].x == 3.0) own = ballsAt(m, q, d, t, side, u, room, lamp, lampNow, under, mean, enter, pixel);
    else if (uMarks[m].x == 4.0) own = flakesAt(m, q, d, lamp, lampNow, under, mean, enter, thick, pixel);
    else continue;
    own *= cover * (1.0 - hasLump);
    caught = mix(caught, own.rgb / max(own.a, 1e-3) * uMarks[m].z, own.a * uMarks[m].z), left *= 1.0 - own.a * uMarks[m].z;
  }
#endif
  left *= through;
  // It is a lens: what comes through from the lamp gathers on the side away from it.
  vec3 wallOut = normalize(vec3(0.0, q1.yz / (room * room)));
  float gathers = pow(max(-dot(wallOut, lamp), 0.0), 2.5) * (1.0 - exp(-5.0 * thick)) * (1.0 - hasLump);
  vec3 light = mix(beyond, lumpSeen, hasLump) * left + caught;
  light += 0.45 * lampNow * gathers * exp(-mean * (0.35 + 0.55 * thick)) * (1.0 + 0.5 * fresh);
  light += (0.30 * uHeat * uHeat + 0.05 * fresh * uHeat + uGush.y * exp(-0.35 * (s - uGush.x) * (s - uGush.x))) * lampNow * exp(-0.8 * mean) * (1.0 - exp(-3.0 * thick));

  // Light of its own, most of it in the middle.
  light += GLOW * glowing(exp(-0.55 * mean)) * (1.0 - exp(-2.2 * thick)) * (0.35 + 0.65 * (1.0 - nearest * nearest)) * (1.0 - 0.6 * hasLump) * (1.0 + 0.8 * fresh);
#ifndef PLAIN
  for (int m = 0; m < 2; m++) {
    vec4 mark = uMarks[m];
    if (mark.x == 0.0) break;
    float shine = uMarkForms[m].y;
    vec3 matt = lampNow * (0.10 + 0.40 * smoothstep(-0.6, 1.0, dot(normal, uToLamp))) + 0.40 * under, dyed = mix(vec3(1.0), exp(-0.25 * mean), 0.5);
    if (mark.x == 1.0) light += cover * pointsAt(m, q, d, enter, thick, pixel) * (1.0 - 0.8 * hasLump) * (1.0 + 1.5 * uHeat + 1.2 * fresh);
    else if (mark.x == 2.0) {
      // Cream that was pulled round the juice: near one sees it, and what is on the far side only shimmers. Or light that runs in it.
      vec2 on = q0.yz / room;
      float bend = textureLod(uNoise, vec3(0.09 * s, 0.5, 0.2), 0.0).r - 0.5, phase = s / mark.y + mark.w * atan(on.x, on.y) / 6.2832 + 0.5 * bend - uMarkForms[m].z * uClock, far3 = abs(fract(phase) - 0.5) * 2.0, soft3 = clamp(3.0 * pixel / mark.y, 0.02, 0.4), edge3 = uMarkForms[m].x;
      float is_ = cover * smoothstep(edge3 + soft3, edge3 - soft3, far3) * mark.z;
      light = mix(light, uMarkInks[2 * m] * matt * dyed, is_ * (1.0 - 0.35 * hasLump) * (1.0 - shine)) + shine * is_ * uMarkInks[2 * m] * (1.0 + uHeat + fresh);
    } else if (mark.x == 5.0) {
      vec2 much = cellsAt(m, s, q0.yz / room, room.x, pixel) * cover * mark.z;
      light = mix(light, (uMarkInks[2 * m] * much.x + uMarkInks[2 * m + 1] * much.y) / max(much.x + much.y, 1e-3) * matt, min(much.x + much.y, 1.0) * (1.0 - 0.35 * hasLump) * (1.0 - shine));
      light += shine * (uMarkInks[2 * m] * much.x + uMarkInks[2 * m + 1] * much.y) * (0.6 + 1.6 * uHeat + fresh);
    } else if (mark.x == 6.0) light += cover * cloudsAt(m, q, d, room, enter, thick) * mix(0.5 * lampNow * exp(-0.8 * mean), vec3(1.0 + uHeat + 0.6 * fresh), shine) * (1.0 - exp(-3.0 * thick)) * (1.0 - 0.7 * hasLump);
  }
#endif
#ifndef PLAIN
  // Air in it. Each bubble is a dark rim with a bright one inside, and a glint.
  if (uFine && cover > 0.0) {
    int bin = int(q0.x * 2.0);
    for (int i = 0; i < 9; i++) {
      ivec2 where = ivec2(bin + i / 3 - 1, i % 3);
      if (where.x < 0) continue;
      vec4 air = texelFetch(uAir, where, 0);
      if (air.w <= 0.0) continue;
      vec3 o = air.xzy - q;
      float along = dot(o, d);
      vec3 closest = d * along - o;
      float r = length(closest) / air.w, blur = clamp(pixel / air.w, 0.05, 0.6);
      if (r > 1.0 + blur) continue;
      vec3 n = normalize(closest / air.w - d * sqrt(max(1.0 - r * r, 0.0)));
      float edge = 1.0 - smoothstep(1.0 - blur, 1.0 + blur, r), rim = smoothstep(0.45, 0.95, r);
      vec3 shell = lampNow * exp(-0.35 * mean) * (0.55 * smoothstep(0.2, 0.9, dot(n, -lamp)) * rim + 1.3 * smoothstep(0.80, 0.96, dot(n, normalize(lamp - d))));
      light = mix(light, light * (1.15 - 0.55 * rim) + shell, edge);
    }
  }
#endif

  // The wall between the juice and the skin: a fine dark line, and a bright one inside it.
  float rim = smoothstep(0.86, 0.985, nearest) * cover;
  light *= 1.0 - 0.30 * rim;

  // The part of the eyes that is sunk in.
  if (s < 1.4) for (int i = 0; i < 2; i++) {
    vec3 o = vWorld - uEyes[i].xyz;
    float along = -dot(o, inward), off = length(o + inward * along) / uEyes[i].w, blur = clamp(pixel / uEyes[i].w, 0.01, 0.5), meet = along - sqrt(max(1.0 - off * off, 0.0)) * uEyes[i].w;
    if (off > 1.0 + blur || along < 0.0) continue;
    vec3 n = normalize(o + inward * meet);
    light = mix(light, eyeSeen(i, n, inward, vWorld) * exp(-1.6 * skin * max(meet, 0.0)), 1.0 - smoothstep(1.0 - blur, 1.0 + blur, off));
  }

  // At the edge light goes astray: darker, but in the colour, which keeps one coil apart from the next.
  float turn = 1.0 - max(-dot(view, normal), 0.0), edge = smoothstep(0.55, 1.0, turn);
  return light * exp(-(0.45 * mean * step(0.001, thick) + 1.6 * skin + 0.75) * edge);
}
#else
in vec4 vDye;
in float vHeight;
#ifdef PIECE
in vec3 vPlace;
in vec4 vFinish; // sugar, light and cream, and how matt it is
uniform float uDew; // how much dew lies on whole fruits
#endif
uniform sampler2D uBack; // the way the far side looks, and how far it is from the eye
uniform vec2 uScreen;
#ifndef PIECE
uniform float uWet; // 1 while juice is fresh and once the snake has let go, 0 when it has settled to a film
uniform sampler2D uStain; // which juices lie in the cells of the ground, how much of the first there is, and how much of both
uniform float uCell;
uniform float uSheen; // whether the moon lies on the ground
uniform float uLit; // whether juice on the ground is clear, with the light of the ground coming through it
uniform vec3 uPalette[PALETTE];

// The dye of what lies here. The cells are far larger than a point of the picture, so the share of each juice is read softly
// over 4 x 4 of them, which gives a line without steps between two juices, and only then the larger share wins.
vec3 stainAt(vec2 xz, float pixel, vec3 usual) {
  vec2 at = xz / uCell + 0.5 * vec2(textureSize(uStain, 0)) - 0.5, f = fract(at), g = 1.0 - f;
  vec4 here = texelFetch(uStain, ivec2(floor(at + 0.5)), 0);
  if (here.b > 0.5 && here.a > 0.0) return uPalette[int(here.r * 255.0 + 0.5) & 7];
  ivec2 from = ivec2(floor(at)) - 1;
  vec4 wx = vec4(g.x * g.x * g.x, 4.0 + 3.0 * f.x * f.x * (f.x - 2.0), 4.0 + 3.0 * g.x * g.x * (g.x - 2.0), f.x * f.x * f.x) / 6.0;
  vec4 wz = vec4(g.y * g.y * g.y, 4.0 + 3.0 * f.y * f.y * (f.y - 2.0), 4.0 + 3.0 * g.y * g.y * (g.y - 2.0), f.y * f.y * f.y) / 6.0;
  vec4 low = vec4(0.0), high = vec4(0.0);
  const vec4 LOW = vec4(0.0, 1.0, 2.0, 3.0), HIGH = vec4(4.0, 5.0, 6.0, 7.0);
  for (int i = 0; i < 16; i++) {
    vec4 cell = texelFetch(uStain, from + ivec2(i & 3, i >> 2), 0);
    float both = floor(cell.r * 255.0 + 0.5), second = floor(both / 16.0), first = both - 16.0 * second, much = cell.a * wx[i & 3] * wz[i >> 2], one = much * cell.g, two = much - one;
    low += one * step(abs(LOW - first), vec4(0.5)) + two * step(abs(LOW - second), vec4(0.5));
    high += one * step(abs(HIGH - first), vec4(0.5)) + two * step(abs(HIGH - second), vec4(0.5));
  }
  float all = dot(low + high, vec4(1.0));
  if (all < 1e-3) return usual;
  low /= all, high /= all;
  float most = max(max(max(low.x, low.y), max(low.z, low.w)), max(max(high.x, high.y), max(high.z, high.w)));
  // They run into each other over a hair's breadth, and never over less than two points of the picture.
  float soft = clamp(1.6 * pixel / uCell, 0.10, 0.8);
  vec4 a = max(low - most + soft, 0.0), b = max(high - most + soft, 0.0);
  a *= a, b *= b;
  vec3 dye = a.x * uPalette[0] + a.y * uPalette[1] + a.z * uPalette[2] + a.w * uPalette[3] + b.x * uPalette[4] + b.y * uPalette[5] + b.z * uPalette[6] + b.w * uPalette[7];
  return dye / dot(a + b, vec4(1.0));
}
#endif

vec3 jelly(vec3 view, vec3 normal, float pixel) {
  vec4 back = textureLod(uBack, gl_FragCoord.xy / uScreen, 0.0);
  float chord = clamp(back.w - distance(vWorld, uEye), 0.02, 2.5);
  vec3 inward = refract(view, normal, 1.0 / BEND), farNormal = length(back.xyz) > 0.3 ? normalize(back.xyz) : inward;
  float reach = inward.y < -0.01 ? min(chord, max(vWorld.y, 0.0) / -inward.y) : chord;
#ifndef PIECE
  // A pool is thinner than what is known of its far side, but that is the ground. And thin juice has as much colour as thick.
  if (vHeight < 0.2) reach = max(vWorld.y, 0.0) / max(-inward.y, 0.3), farNormal = vec3(0.0, -1.0, 0.0);
  // As a film it keeps two thirds of its colour, counted from how thick it was, and ends without a step.
  float settled = (1.0 - uWet) * smoothstep(0.55, 0.20, vHeight);
  float shown = mix(0.85 * (1.0 - exp(-9.0 * reach)), 0.60 * (1.0 - exp(-14.0 * max(vHeight - 0.01, 0.0))), settled);
#else
  float shown = reach;
#endif
  vec3 dye = vDye.rgb;
#ifndef PIECE
  // As in the snake: lighter where two colours meet, instead of a dark line.
  if (vDye.a < 0.5) dye = stainAt(vWorld.xz, pixel, dye);
  dye *= mix(1.0, max(0.93 / max(dye.r, max(dye.g, dye.b)), 1.0), 0.6);
#endif
  vec3 far = vWorld + inward * reach, takes = DEEP * absorbOf(dye) + MURK;
  vec3 lampNow = uLampColor * poolAt(vWorld.xz), under = floorAt(vWorld.xz, 3.0);
  vec3 leaving = refract(inward, -farNormal, BEND), beyond = leaving == vec3(0.0) || far.y < 0.05 ? floorAt(far.xz, 0.5) : outside(far, leaving);
#ifndef PIECE
  // Low on the ground there is only that behind it, never the dark of the room.
  beyond = mix(floorAt(far.xz, 0.5), beyond, smoothstep(0.4, 0.9, vHeight));
#endif
  vec3 left = vec3(1.0), caught = vec3(0.0);
  const int STEPS = 3;
  float slice = shown / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    vec3 at = vWorld + inward * reach * (float(i) + 0.5) / float(STEPS);
    float deep = max(textureLod(uNear, mapUv(at.xz - uToLamp.xz / uToLamp.y * at.y), 0.0).w - at.y, 0.0) / uToLamp.y;
    left *= exp(-0.5 * takes * slice);
    caught += left * CLOUD * slice * lightIn(takes, deep, max(at.y, 0.0), lampNow, under);
    left *= exp(-0.5 * takes * slice);
  }
  float gathers = pow(max(-dot(farNormal, uToLamp), 0.0), 2.5) * (1.0 - exp(-5.0 * reach));
  vec3 light = beyond * left + caught + 0.55 * lampNow * gathers * exp(-takes * (0.35 + 0.55 * shown));
#ifndef PIECE
  // Light runs along inside a pool and comes out at the edge away from the lamp. In a dark room that is most of what one sees of it.
  float low = smoothstep(0.55, 0.20, vHeight), sidewards = dot(normal.xz, -normalize(uToLamp.xz));
  light += low * (0.35 + 0.65 * uWet) * lampNow * (0.10 + 0.55 * pow(max(sidewards, 0.0), 1.4)) * exp(-takes * (0.10 + 0.55 * shown)) * smoothstep(0.0, 0.16, vHeight);
  // Not where it ends, or each cell of the grid would leave a notch there.
  light *= 1.0 - 0.35 * low * smoothstep(0.25, 0.9, -sidewards) * smoothstep(0.02, 0.09, vHeight);
#endif
  light += GLOW * glowing(exp(-0.55 * takes)) * (1.0 - exp(-2.2 * shown)) * (0.30 + 0.70 * max(-dot(view, normal), 0.0));
#ifndef PIECE
  // By night it lies there like wet stained glass: the moon runs about in it as a net of light, and comes out all along the
  // rim. The thinner it is, the less of it there is to see, and it ends without a line.
  if (GLOW > 0.0 && low > 0.0) {
    float there = 1.0 - exp(-9.0 * max(vHeight - 0.012, 0.0)), rim = smoothstep(0.985, 0.60, normal.y);
    vec3 a = textureLod(uNoise, vec3(0.10 * vWorld.xz, 0.15 + 0.012 * uClock), 0.0).rgb, b = textureLod(uNoise, vec3(0.13 * vWorld.zx + 0.3, 0.55 - 0.009 * uClock), 0.0).rgb;
    float net = pow(max(1.0 - 2.6 * abs(a.r - b.g), 0.0), 3.0), broad = smoothstep(0.30, 0.75, a.b);
    // Only its dye takes light here, no murk: clear glass.
    vec3 stain = takes - MURK;
    vec3 ground_ = floorAt(far.xz, 0.5), glass = (uSheen > 0.0 ? moonlit(ground_, far.xz) : ground_) * exp(-stain * 0.30 * there) + lampNow * there * glowing(exp(-stain * (0.30 + 0.50 * there))) * (0.12 + 0.22 * broad + 0.50 * net + 0.55 * rim * (0.9 + 0.5 * dot(normal, -uToLamp)));
    if (uLit > 0.0) {
      // Syrup, not paint: red that covers all would be blood. It is dark where it is thick, and where light gathers it glows, but
      // never pales, or cherry would be salmon there: what is thin only lets more green through, towards amber.
      float deep = 1.0 - exp(-4.0 * max(vHeight - 0.012, 0.0)), gleam = clamp(net + 0.7 * rim * (0.6 + 0.4 * dot(normal, -uToLamp)), 0.0, 1.0);
      vec3 thin = stain * vec3(1.0, 0.86 - 0.36 * gleam, 1.0 + 0.25 * gleam);
      vec3 syrup = (uSheen > 0.0 ? moonlit(ground_, far.xz) : ground_) * exp(-stain * 0.30 * there) + lampNow * there * glowing(exp(-thin * (0.62 + 0.70 * deep * (1.0 - gleam)))) * (0.20 + 0.18 * broad + 1.0 * gleam);
      glass = mix(glass, syrup, uLit);
    }
    light = mix(light, glass, low);
  }
  // On lit ice it is as clear as syrup on a window: deep in its colour where it is thick, pale where it is thin, and what lies
  // below is seen through it, bent, with light that gathers in it.
  if (uLit > 0.0 && GLOW == 0.0 && low > 0.0) {
    vec3 a = textureLod(uNoise, vec3(0.12 * vWorld.xz, 0.15 + 0.014 * uClock), 0.0).rgb;
    float thick = 1.0 - exp(-4.0 * max(vHeight - 0.012, 0.0)), net = pow(max(1.0 - 3.0 * abs(a.r - a.g), 0.0), 3.0);
    vec3 stain = takes - MURK, ground_ = floorAt(far.xz + 0.5 * normal.xz, 0.0);
    // The lamps below are whiter than the ice, or pale juice would be grey over it.
    // And on dark ice it shines by itself, or it would be coffee.
    float lamps = max(ground_.r, max(ground_.g, ground_.b));
    ground_ = 1.95 * mix(ground_, vec3(max(lamps, 0.60 * smoothstep(0.0, 0.25, thick))), mix(0.75, 0.97, smoothstep(0.25, 0.08, lamps)));
    // It is thick to its very edge, where it curves down: there runs a line of light, white towards the lamp.
    float curve = smoothstep(0.015, 0.05, vHeight) * smoothstep(0.13, 0.06, vHeight), towards = 0.5 - 0.5 * sidewards / max(length(normal.xz), 1e-3);
    vec3 syrup = ground_ * exp(-stain * (0.30 + 1.0 * thick)) * (0.88 + 1.6 * net * thick) * (1.0 + 0.55 * curve * (1.0 - towards) - 0.22 * curve * towards);
    // Not where it is only thin and nearly flat, or red would be salmon there.
    syrup += 0.48 * lampNow * curve * pow(towards, 6.0) * smoothstep(0.12, 0.30, length(normal.xz));
    light = mix(light, syrup, low * uLit * smoothstep(0.0, 0.10, thick));
  }
#endif
#ifdef PIECE
  // Cream throws the light back before it gets deep.
  float facing = 0.5 + 0.5 * dot(normal, uToLamp);
  vec3 around = uFloor * (0.7 * uLampColor + 0.4 * uRoomColor);
  light = mix(light, exp(-0.62 * absorbOf(vDye.rgb)) * (lampNow * (0.06 + 0.46 * facing) + 0.40 * around), vFinish.z);
  float own = vFinish.y;
  // Where it is thin at the edge away from the lamp, light comes through the skin.
  if (GLOW > 0.0) light += 0.55 * lampNow * exp(-0.45 * absorbOf(dye)) * pow(1.0 - max(-dot(view, normal), 0.0), 2.0) * smoothstep(-0.3, 0.9, -dot(normal, uToLamp)) * (1.0 - vFinish.x);
  light = light * (1.0 - 0.3 * own) + own * (0.25 + 0.95 * pow(max(-dot(view, normal), 0.0), 1.5)) * exp(-0.5 * absorbOf(vDye.rgb));
  // Sugar: a breath of it all over, in a pale shade of what is below, and thicker where it is steep. The grains come in `main`.
  if (vFinish.x > 0.0) {
    float crust = vFinish.x * (0.30 + 0.34 * smoothstep(0.80, 0.25, -dot(view, normal)));
    light = mix(light, mix(exp(-0.30 * absorbOf(dye)), vec3(0.96), 0.45) * (lampNow * (0.10 + 0.40 * facing) + 0.45 * around), crust);
  }
#endif
  float turn = 1.0 - max(-dot(view, normal), 0.0);
  float edge = smoothstep(0.55, 1.0, turn) * (1.0 - exp(-6.0 * reach));
#ifndef PIECE
  edge *= (1.0 - settled) * (GLOW + uLit > 0.0 ? 1.0 - low : 1.0);
#endif
#ifdef PIECE
  edge *= (1.0 - 0.7 * max(vFinish.z, vFinish.x)) * (GLOW > 0.0 ? 0.7 : 1.0);
#endif
  return light * exp(-(0.45 * takes + 0.4) * edge);
}
#endif

void main() {
  vec3 view = vWorld - uEye;
  float pixel = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
  view = normalize(view);
  vec3 normal = normalize(vNormal);
  if (dot(normal, view) > -0.05) normal = normalize(normal - (dot(normal, view) + 0.05) * view);
  vec3 light = jelly(view, normal, pixel);
  vec3 skinNormal = normal;
  float wet = 1.0, glint = 1.0;
#ifdef SNAKE
  // Nothing that was poured is quite even: the window in it swells, breaks and fades along the way.
  vec3 uneven = texture(uNoise, vRest * vec3(0.10, 0.16, 0.16)).rgb - 0.5;
  skinNormal = normalize(normal + vec3(0.55, 0.10, 0.55) * uneven);
  if (dot(skinNormal, view) > -0.05) skinNormal = normal;
  wet = 1.15 * smoothstep(0.47, 0.66, texture(uNoise, vec3(vRest.x * 0.115, 0.4 + 0.22 * vRest.y, 0.6 + 0.22 * vRest.z)).a);
  glint = min(wet, 1.0);
#elif defined(PIECE)
  // Cut fruit lies flat under the window, and would only mirror that.
  wet = 1.0 - vFinish.w, glint = wet;
  if (uDew > 0.0 && vFinish.x + vFinish.w + step(0.5, vFinish.z) < 0.1) {
    // Drops of dew: wherever a ball in space cuts through the skin. Each is a small lens, dark towards the lamp and bright on
    // the other side, with a glint of its own.
    vec3 cells = vPlace * 3.1 + 7.7, cell = floor(cells), off = cells - cell - 0.3 - 0.4 * vec3(hash12(cell.xy + 3.1 * cell.z), hash12(cell.yz + 5.7 * cell.x), hash12(cell.zx + 9.1 * cell.y));
    float chance = hash12(cell.xz + 11.3 * cell.y), big = 0.30 * fract(chance * 17.0) + 0.06, far = length(off) / big, blur = clamp(3.0 * pixel / big, 0.03, 0.5), is_ = step(chance, uDew) * (1.0 - smoothstep(1.0 - blur, 1.0, far));
    if (is_ > 0.0) {
      vec3 aside = off / big - dot(off / big, normal) * normal, dome = normalize(normal * sqrt(max(1.0 - far * far, 0.04)) + 0.9 * aside);
      float side = dot(dome, uToLamp) - dot(normal, uToLamp);
      light = mix(light, light * (1.0 - 0.45 * smoothstep(-0.05, 0.55, side) + 1.1 * smoothstep(0.05, 0.6, -side)) + 0.10 * uLampColor * smoothstep(0.1, 0.6, -side), is_);
      light += is_ * uLampColor * 1.5 * smoothstep(0.90, 0.985, dot(reflect(view, dome), uToLamp));
      skinNormal = normalize(mix(normal, dome, is_));
      if (dot(skinNormal, view) > -0.05) skinNormal = normal;
    }
  }
  if (vFinish.x > 0.0) {
    // Each grain is a small mirror that looks its own way.
    vec3 cells = vPlace * 17.0 + 1.5 * textureLod(uNoise, vPlace * 0.35, 0.0).rgb, cell = floor(cells), way = vec3(hash12(cell.xy + 7.1 * cell.z), hash12(cell.yz + 3.7 * cell.x), hash12(cell.zx + 5.3 * cell.y)) - 0.5;
    float far = length(cells - cell - 0.5 - 0.7 * way), is_ = smoothstep(0.55, 0.30, far) * vFinish.x;
    skinNormal = normalize(normal + 1.1 * is_ * way);
    if (dot(skinNormal, view) > -0.05) skinNormal = normal;
    light += uLampColor * is_ * (0.05 + 0.10 * way.x + 1.3 * smoothstep(0.88, 0.99, dot(reflect(view, normalize(normal + 1.6 * way)), uToLamp)));
    wet = 1.0 - 0.75 * vFinish.x, glint = 1.0 - vFinish.x;
  }
#else
  float settled = (1.0 - uWet) * smoothstep(0.55, 0.20, vHeight);
  // A pool that were quite even would mirror the window all over and lie there like paint. A little uneven it glints here and there.
  vec3 ripple = textureLod(uNoise, vec3(0.11 * vWorld.xz, 0.02 * uClock), 0.0).rgb - 0.5;
  skinNormal = normalize(mix(normal, vec3(0.0, 1.0, 0.0), 0.25 * settled) + vec3(0.62, 0.0, 0.62) * ripple * smoothstep(0.5, 0.1, vHeight) + vec3(0.0, 0.0, 0.10));
  // The window lies in it as a few broken shapes and not as a veil over all of it, and at the rim, where it is steep.
  float flat_ = smoothstep(0.5, 0.1, vHeight), shapes = smoothstep(0.555, 0.65, texture(uNoise, vec3(0.085 * vWorld.x + 0.03 * vWorld.z, 0.21 * vWorld.z, 0.55 + 0.01 * uClock)).a);
  wet = mix(1.0, 0.04 + 0.96 * max(shapes, smoothstep(0.75, 0.45, normal.y)), flat_) * (1.0 - 0.3 * settled);
  // A moon is brighter than a window, and its image would lie there like paper.
  if (GLOW > 0.0) wet *= 1.0 - (0.55 + 0.33 * uLit) * flat_;
  else if (uLit > 0.0) wet *= 1.0 - 0.8 * smoothstep(0.9, 0.3, vHeight);
#endif
#ifdef PIECE
  // Light that runs over what calls to be eaten.
  light += (1.0 - vDye.a) * uLampColor * (0.16 + 0.30 * smoothstep(0.2, 0.9, dot(normal, uToLamp))) * mix(vec3(1.0), exp(-0.3 * absorbOf(vDye.rgb)), 0.4);
#endif
  vec3 off = reflect(view, skinNormal);
  float share = fresnel(max(-dot(view, skinNormal), 0.0), IOR);
#if !defined(SNAKE) && !defined(PIECE)
  // The last bit before the ground is all edge: with a mirror on it one would see the grid that the pool is worked out on.
  float body = smoothstep(0.0, 0.07, vHeight);
  share *= body, glint = 1.2 * smoothstep(0.03, 0.12, vHeight);
#endif
  // A jelly beside it is mirrored as well, or its skin would shine where two of them touch.
  vec3 mirrored = off.y < 0.0 ? floorAt(vWorld.xz + off.xz * 0.5, 2.0) : wet * roomAt(off, 2.2);
  // Where it lies flat against the edge of the screen, as on a pane of glass, there is no air between: clear and bright.
  vec2 gap = uField - abs(vWorld.xz);
  float pressed = smoothstep(0.045, 0.0, min(gap.x, gap.y)) * smoothstep(0.35, 0.95, max(abs(normal.x), abs(normal.z)));
  light = mix(light, light * 1.25 + 0.05 * uLampColor, pressed);
  outColor = developed(max(light * (1.0 - share) + min(mirrored, vec3(9.0)) * share + glint * uLampColor * 0.9 * smoothstep(GLINT, 0.9990, dot(reflect(view, normal), uToLamp)), 0.0));
}
