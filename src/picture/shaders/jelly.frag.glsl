// Jelly in the light of one lamp that stands behind it.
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
uniform sampler3D uNoise;
uniform float uClock;
uniform float uHeat; // how hot the run is
uniform sampler2D uNear; // what the lamp sees first
uniform bool uFine; // whether there is time for what is small

// What every jelly takes from all light alike, which gives it depth.
const float MURK = 2.0;
const float IOR = 1.42, BEND = 1.20;

// Yellow and green have so much more light than red and blue that they would drown their own depth in it.
vec3 tamed(vec3 light) { return light / (1.0 + 0.55 * luminance(light)); }

float fresnel(float cosI, float eta) {
  float g = eta * eta - 1.0 + cosI * cosI;
  if (g <= 0.0) return 1.0;
  g = sqrt(g);
  float a = (g - cosI) / (g + cosI), b = (cosI * (g + cosI) - 1.0) / (cosI * (g - cosI) + 1.0);
  return 0.5 * a * a * (1.0 + b * b);
}

// What a line of light meets when it has left the jelly: the dish, or the room.
vec3 outside(vec3 at, vec3 dir) {
  if (dir.y < -0.03) return floorAt(at.xz - dir.xz * (max(at.y, 0.0) / dir.y), 1.0);
  return roomAt(dir, 2.0);
}

// Wet: the lamp and the window in the skin.
vec3 wetness(vec3 view, vec3 n, out float share) {
  share = fresnel(max(-dot(view, n), 0.0), IOR);
  return min(roomAt(reflect(view, n), 0.7), vec3(12.0));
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

vec4 between(sampler2D list, float x, int row) {
  int i = int(x);
  return mix(texelFetch(list, ivec2(i, row), 0), texelFetch(list, ivec2(i + 1, row), 0), x - float(i));
}

vec3 rainbow(float x) { return exp(-vec3(3.2) * smoothstep(0.55, 0.0, abs(fract(x + vec3(0.0, 0.333, 0.667)) - 0.5))); }

// The juice at a place: its dye, and how fresh it is.
vec4 juiceAt(vec3 p, float room) { return textureLod(uDye, vec2(p.x / uReach, 0.5 + clamp(p.y / room, -1.0, 1.0) * 0.46), 0.0); }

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
  if (down) reach = vWorld.y / -inward.y;
  vec3 far = vWorld + inward * reach, qFar = q + d * reach;
  vec3 farNormal = normalize(side * qFar.y / (outer.x * outer.x) + u * qFar.z / (outer.y * outer.y));
  vec3 beyond;
  if (down) beyond = floorAt(far.xz, 0.5);
  else {
    vec3 leaving = refract(inward, -farNormal, BEND);
    beyond = leaving == vec3(0.0) ? floorAt(far.xz, 2.0) : outside(far, leaving);
  }

  vec3 skin = absorbOf(textureLod(uSkin, vec2(s / uSkinWidths, 0.5), 0.0).rgb);
  vec3 lampNow = uLampColor * mix(poolAt(vWorld.xz), 1.0, 0.65), spill = glowAt(vWorld.xz);
  float facing = max(-dot(view, normal), 0.0), toLamp = dot(normal, uToLamp);

  // The channel in which the juice runs. It ends round at the head and gets thin with the tail.
  float cap = clamp((s + 0.42) / 0.62, 0.0, 1.0), end = clamp((uLength - s) / 0.9, 0.0, 1.0);
  vec2 room = vec2(0.80 * wide, 0.78 * high) * sqrt(1.0 - (1.0 - cap) * (1.0 - cap)) * sqrt(1.0 - (1.0 - end) * (1.0 - end)) + 1e-3;
  vec2 p = q.yz / room, way = d.yz / room;
  float a = dot(way, way), b = dot(p, way), nearest = sqrt(max(dot(p, p) - b * b / max(a, 1e-4), 0.0));
  float soft = max(fwidth(nearest), 0.004), cover = 1.0 - smoothstep(1.0 - soft, 1.0 + soft, nearest);
  float half2 = sqrt(max(1.0 - nearest * nearest, 0.0) / max(a, 1e-4)), enter = max(-b / max(a, 1e-4) - half2, 0.0), leave = min(-b / max(a, 1e-4) + half2, reach);

  vec4 wave = between(uWave, clamp(s / uReach, 0.0, 1.0) * (uRows - 1.01), 0);
  // The surface of the juice, which leans to the outside in a bend.
  float level = 0.50 * room.y + wave.x, above = (q.z + d.z * enter) - level - wave.y * (q.y + d.y * enter), fall = d.z - wave.y * d.y;
  bool top = above > 0.0;
  float dry = 0.0;
  if (top) {
    float meets = enter + above / max(-fall, 1e-3);
    dry = fall < 0.0 ? smoothstep(leave - 0.03, leave, meets) : 1.0;
    enter = min(meets, leave);
  }
  float thick = max(leave - enter, 0.0);
  vec3 q0 = q + d * enter, q1 = q + d * leave;
  vec3 wallIn = top ? normalize(vec3(0.0, -wave.y, 1.0)) : normalize(vec3(0.0, q0.yz / (room * room))), wallOut = normalize(vec3(0.0, q1.yz / (room * room)));

  // The skin itself: clear, with a breath of its colour.
  vec3 tint = exp(-0.42 * skin);
  float clear = reach - cover * thick;
  vec3 light = beyond * exp(-0.55 * skin * clear);
  light += tint * (0.045 * lampNow * (0.35 + 0.65 * smoothstep(-0.6, 0.9, toLamp)) + 0.030 * spill) * (1.0 - exp(-2.6 * clear));

  if (cover > 0.0) {
    vec3 left = vec3(1.0), held = vec3(0.0);
    float fresh = 0.0;
    vec3 mean = vec3(0.0);
    const int STEPS = 3;
    float slice = thick / float(STEPS);
    for (int i = 0; i < STEPS; i++) {
      vec3 at = q0 + d * slice * (float(i) + 0.5);
      // It is not the same all the way down.
      vec3 stir = texture(uNoise, vec3(0.13 * at.xy, 0.25 * at.z + 0.04 * uClock)).rgb - 0.5;
      vec4 dye = juiceAt(at + vec3(0.7, 0.22, 0.0) * stir, wide);
      vec3 takes = absorbOf(dye.rgb);
      fresh += dye.a / float(STEPS);
      mean += takes / float(STEPS);
      float deep = toWall(at.yz / room, lamp.yz / room);
      left *= exp(-0.5 * takes * slice);
      held += left * exp(-(takes + MURK) * (0.40 + 1.05 * deep)) * slice;
      left *= exp(-0.5 * takes * slice);
    }
    // It is a lens: the lamp gathers on the side away from it.
    float gathers = pow(max(-dot(wallOut, lamp), 0.0), 2.0) + 0.55 * pow(max(-dot(wallIn, lamp), 0.0), 2.0);
    vec3 hot = exp(-0.36 * mean), body2 = exp(-0.95 * mean);
    float burns = 1.0 + 0.9 * uHeat + 0.6 * fresh + 0.5 * wave.z;
    vec3 body = beyond * left + lampNow * (0.55 * held + 0.62 * gathers * (1.0 - exp(-4.0 * thick)) * mix(body2, hot, 0.30));
    body += (0.035 * spill + 0.018 * uLampColor * burns * burns) * body2 * (1.0 - exp(-3.0 * thick));
    body += hot * uGush.y * exp(-0.35 * (s - uGush.x) * (s - uGush.x));

#ifndef PLAIN
    // Foam on the surface where it has been stirred.
    if (uFine && top) {
      float froth = texture(uNoise, vec3(q0.xy * 1.9, 0.2 * uClock)).g * 0.6 + texture(uNoise, vec3(q0.xy * 4.7, 0.6)).r * 0.4;
      body = mix(body, (0.55 * hot + 0.12) * lampNow, 0.30 * smoothstep(0.62, 0.28, froth + 0.3 * (1.0 - wave.w)) * wave.w);
    }
#endif

    // Fruit that swims in it.
    for (int i = 0; i < uLumpCount; i++) {
      vec4 lump = uLumps[i];
      if (abs(lump.x - s) > 2.0) continue;
      vec3 size = lump.y * vec3(1.02, 0.90, 0.84), o = (q - vec3(lump.x, 0.0, 0.0)) / size, w = d / size;
      float aa = dot(w, w), bb = dot(o, w), off = sqrt(max(dot(o, o) - bb * bb / aa, 0.0)), blur = max(fwidth(off), 0.01);
      float seen = 1.0 - smoothstep(1.0 - blur, 1.0 + blur, off);
      if (seen <= 0.0) continue;
      float meet = (-bb - sqrt(max(aa * (1.0 - off * off), 0.0))) / aa;
      vec3 n = normalize((o + w * meet) / size), takes = absorbOf(uLumpDye[i]);
      vec3 hue = lump.w > 0.5 ? rainbow(0.35 * (n.x + n.y) + 0.15 * uClock) : exp(-0.50 * takes);
      float wrap = 0.5 + 0.5 * dot(n, lamp), under = pow(max(-dot(n, lamp), 0.0), 1.5);
      vec3 flesh = lampNow * (0.05 + 0.42 * wrap * wrap) * hue + lampNow * 0.55 * under * sqrt(hue) + 0.5 * lump.z * hue;
      vec3 out3 = n.x * t + n.y * side + n.z * u;
      flesh += 0.07 * min(roomAt(reflect(inward, out3), 1.0), vec3(8.0));
      flesh *= 1.0 - 0.6 * smoothstep(0.55, 1.0, off);
      body = mix(body, flesh * exp(-0.30 * mean * max(meet - enter, 0.0)), 0.94 * seen);
    }

#ifndef PLAIN
    // Air in it. Each bubble is a bright rim and a glint.
    if (uFine) {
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
        float glint = smoothstep(0.80, 0.96, dot(n, normalize(lamp - d)));
        vec3 shell = lampNow * (0.35 * rim * hot + 0.9 * smoothstep(0.2, 0.9, dot(n, -lamp)) * rim * hot + 2.4 * glint);
        body = mix(body, body * 0.72 + shell, edge * mix(0.5, 0.95, rim));
      }
    }
#endif

    body = tamed(body);
    // The wet edge of the juice, and the lamp in it.
    vec3 wallWorld = wallIn.y * side + wallIn.z * u;
    float across = max(-dot(inward, wallWorld), 0.0);
    body += min(roomAt(reflect(inward, wallWorld), 1.6), vec3(8.0)) * (top ? 0.06 + 0.5 * pow(1.0 - across, 4.0) : 0.05);
    float rim = smoothstep(0.80, 0.985, nearest);
    body *= 1.0 - 0.45 * rim;
    body += hot * lampNow * 0.35 * smoothstep(0.90, 0.985, nearest) * (0.4 + 0.6 * smoothstep(-0.3, 0.8, dot(wallIn, lamp)));
    light = mix(light, body * exp(-0.25 * skin * enter), cover * (1.0 - dry));
  }

  // Away from the lamp the skin glows in its colour, and where it turns away from the eye it gets dark, which keeps one coil
  // apart from the next.
  float turn = 1.0 - facing;
  light += tint * lampNow * 0.16 * pow(max(-dot(normal, uToLamp), 0.0), 1.5) * smoothstep(0.3, 0.9, turn);
  light *= 1.0 - 0.72 * smoothstep(0.62, 0.98, turn) * (1.0 - 0.5 * smoothstep(0.1, 0.8, toLamp));
  return light;
}
#else
in vec4 vDye;
uniform sampler2D uBack; // the way the far side looks, and how far it is from the eye
uniform vec2 uScreen;

vec3 jelly(vec3 view, vec3 normal, float pixel) {
  vec4 back = textureLod(uBack, gl_FragCoord.xy / uScreen, 0.0);
  float chord = clamp(back.w - distance(vWorld, uEye), 0.02, 2.5);
  vec3 inward = refract(view, normal, 1.0 / BEND), farNormal = length(back.xyz) > 0.3 ? normalize(back.xyz) : inward;
  float reach = inward.y < -0.01 ? min(chord, vWorld.y / -inward.y) : chord;
  vec3 far = vWorld + inward * reach, takes = absorbOf(vDye.rgb);
#ifndef PIECE
  takes *= 1.6;
#endif
  vec3 lampNow = uLampColor * mix(poolAt(vWorld.xz), 1.0, 0.65), spill = glowAt(vWorld.xz);
  vec3 leaving = refract(inward, -farNormal, BEND), beyond = leaving == vec3(0.0) || far.y < 0.05 ? floorAt(far.xz, 0.5) : outside(far, leaving);
  vec3 left = vec3(1.0), held = vec3(0.0);
  const int STEPS = 3;
  float slice = reach / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    vec3 at = vWorld + inward * slice * (float(i) + 0.5);
    float deep = max(textureLod(uNear, mapUv(at.xz - uToLamp.xz / uToLamp.y * at.y), 0.0).w - at.y, 0.0) / uToLamp.y;
    left *= exp(-0.5 * takes * slice);
    held += left * exp(-(takes + MURK) * (0.40 + 1.05 * deep)) * slice;
    left *= exp(-0.5 * takes * slice);
  }
  vec3 hot = exp(-0.36 * takes), deepHue = exp(-0.95 * takes);
  float gathers = pow(max(-dot(farNormal, uToLamp), 0.0), 2.0) + 0.5 * pow(max(-dot(normal, uToLamp), 0.0), 2.0);
  vec3 light = beyond * left + lampNow * (0.50 * held + 0.50 * gathers * (1.0 - exp(-4.0 * reach)) * mix(deepHue, hot, 0.35));
  light += (0.035 * spill + 0.035 * uLampColor) * deepHue * (1.0 - exp(-3.0 * reach));
  float turn = 1.0 - max(-dot(view, normal), 0.0);
  light = tamed(light) * (1.0 - 0.55 * smoothstep(0.55, 0.98, turn));
  light += hot * lampNow * 0.10 * smoothstep(0.70, 0.98, turn) * smoothstep(-0.2, 0.8, dot(normal, uToLamp));
  return light;
}
#endif

void main() {
  vec3 view = vWorld - uEye;
  float away = length(view), pixel = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
  view /= away;
  vec3 normal = normalize(vNormal);
#if defined(SNAKE) && !defined(PLAIN)
  // Nothing that was poured is quite even.
  vec3 uneven = texture(uNoise, vRest * vec3(0.16, 0.22, 0.22)).rgb - 0.5;
  normal = normalize(normal + 0.10 * uneven);
#endif
  if (dot(normal, view) > -0.05) normal = normalize(normal - (dot(normal, view) + 0.05) * view);
  vec3 light = jelly(view, normal, pixel);
  float share;
  vec3 mirrored = wetness(view, normal, share);
  outColor = developed(max(light * (1.0 - share) + mirrored * share * 1.7, 0.0));
}
