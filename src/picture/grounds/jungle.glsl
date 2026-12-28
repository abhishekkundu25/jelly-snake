// Large wet leaves, one over the other, in deep shade with spots of sun.
// more: how many of the leaves have slits, and 1 where orchids lie on them instead of fireflies. inks: the other kind of
// leaf, and its veins.
float noiseAt(vec2 p, float slice) { return textureLod(uNoise, vec3(p, slice), 0.0).r - 0.5; }

/** How far inside a leaf a place is, in lengths of the leaf. It grows along x, from 0 to 1. */
float inside(vec2 q, float slit) {
  float along = clamp(q.x, 0.0, 1.0), wide = mix(0.235, 0.36, slit) * pow(max(sin(3.1416 * pow(along, mix(0.80, 0.62, slit))), 0.0), 0.72);
  float gap = abs(fract((q.x - 0.62 * abs(q.y)) * 6.5) - 0.5) * 2.0;
  wide *= 1.0 - slit * 0.62 * smoothstep(0.70, 0.96, gap) * smoothstep(0.10, 0.26, along);
  return wide - abs(q.y) - 4.0 * max(max(-q.x, q.x - 1.0), 0.0);
}

/** Soft round spots, thrown about: as many as `much` says, 0 to 1. */
float spots(vec2 p, float much, float soft) {
  vec2 cell = floor(p);
  float all = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = cell + vec2(i, j);
    float a = hash12(c + 3.7), b = hash12(c + 19.1), size = 0.22 + 0.42 * hash12(c + 41.3);
    vec2 off = p - c - vec2(a, b);
    all = max(all, step(hash12(c + 77.7), much) * smoothstep(size, size * (1.0 - soft), length(off * vec2(1.0, 0.8 + 0.4 * a))));
  }
  return all;
}

vec4 groundMap(vec2 xz) {
  vec2 on = xz + uGroundAt;
  vec3 color = vec3(0.20);
  const float WIDE = 6.4;
  for (int layer = 0; layer < 3; layer++) {
    vec2 grid = on / WIDE + 0.37 * float(layer), cell = floor(grid);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = cell + vec2(i, j), key = c + 31.0 * float(layer);
      if (layer == 2 && hash12(key + 5.5) > 0.62) continue;
      float turn = 6.2832 * hash12(key + 1.3), size = 8.6 + 2.6 * hash12(key + 2.9), slit = step(hash12(key + 8.1), uGround.z), other = step(hash12(key + 6.7), 0.36);
      vec2 way = vec2(cos(turn), sin(turn)), off = (grid - c - 0.25 - 0.5 * vec2(hash12(key + 3.3), hash12(key + 4.4))) * WIDE;
      vec2 q = vec2(dot(off, way), dot(off, vec2(-way.y, way.x))) / size + vec2(0.5, 0.0);
      // It bends a little on its way.
      float bend = 0.22 * (hash12(key + 9.2) - 0.5);
      q.y += bend * (q.x - 0.5) * (q.x - 0.5) * 4.0 - 0.5 * bend;
      vec2 fall = vec2(0.55, 0.75) * vec2(uToLamp.x > 0.0 ? -1.0 : 1.0, 1.0), low = q - vec2(dot(fall, way), dot(fall, vec2(-way.y, way.x))) / size;
      color *= 1.0 - 0.62 * smoothstep(-0.075, 0.05, inside(low, slit));
      float in_ = inside(q, slit);
      if (in_ < -0.01) continue;
      // Each half leans its own way, and between two veins it is puffed up.
      float side = sign(q.y), towards = dot(vec2(-way.y, way.x) * side, normalize(uToLamp.xz)), vein = (q.x - 0.62 * abs(q.y)) * mix(17.0, 6.5, slit) + 0.5 * slit, puffed = fract(vein) - 0.5;
      float shade = 0.92 - 0.24 * towards + 0.16 * cos(6.2832 * puffed) - 0.22 * puffed * dot(way, normalize(uToLamp.xz)) + 0.30 * noiseAt(0.12 * on, 0.3);
      float rib = exp(-pow(q.y / 0.0065, 2.0)) * smoothstep(1.0, 0.75, q.x), ribs = 0.45 * exp(-pow(puffed / mix(0.09, 0.05, slit), 2.0)) * smoothstep(0.0, 0.05, in_);
      vec3 leaf = shade * mix(vec3(1.0), uGroundInk[0], other) * (0.62 + 0.19 * float(layer));
      // The light that glides over what is wet.
      leaf += 0.20 * smoothstep(0.60, 0.95, noiseAt(0.21 * on + 0.1 * float(layer), 0.8) + 0.5 + 0.30 * cos(6.2832 * puffed) - 0.2 * towards) * vec3(0.9, 1.0, 1.0);
      leaf = mix(leaf, uGroundInk[1] * (0.75 + 0.13 * float(layer)), max(0.75 * rib, 0.42 * ribs));
      leaf *= 0.80 + 0.20 * smoothstep(0.0, 0.03, in_);
      color = mix(color, leaf, smoothstep(-0.0025, 0.0045, in_));
    }
  }
  float open = smoothstep(-0.12, 0.14, noiseAt(0.032 * on, 0.55)), sun = open * max(spots(0.42 * on, 0.55, 0.45), 0.7 * spots(0.75 * on + 7.0, 0.40, 0.6)), shines = pow(spots(0.40 * on + 3.0, 0.30, 1.0), 2.5);
  if (uGround.w > 0.5) {
    shines = 0.0;
    vec2 cell = floor(0.27 * on);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = cell + vec2(i, j), off = (0.27 * on - c - 0.2 - 0.6 * vec2(hash12(c + 1.7), hash12(c + 2.3))) / 0.27;
      if (hash12(c + 12.3) > 0.42) continue;
      float turn = atan(off.y, off.x) + 6.2832 * hash12(c + 4.1), petal = abs(cos(2.5 * turn)), far = length(off) / (0.72 + 0.35 * hash12(c + 8.8)), edge = 0.34 + 0.66 * pow(petal, 0.55);
      float veins = 0.85 + 0.15 * cos(40.0 * acos(petal));
      shines = max(shines, smoothstep(edge, edge - 0.05, far) * (0.22 + 0.78 * smoothstep(0.10, 0.85, far / edge)) * veins * smoothstep(0.04, 0.30, petal + 0.25 * far));
    }
    color *= 1.0 - 0.7 * smoothstep(0.0, 0.3, shines);
  } else color *= 1.18 + 2.6 * sun * vec3(1.05, 1.0, 0.62);
  // Some drops of the last rain lie there, each with the sky in it.
  vec2 wet = 0.9 * on, cell = floor(wet);
  float chance = hash12(cell + 60.6);
  if (chance < 0.13) {
    vec2 off = wet - cell - 0.3 - 0.4 * vec2(hash12(cell + 70.1), hash12(cell + 80.2));
    float big = 0.07 + 1.0 * chance, far = length(off) / big, up = dot(off / big, normalize(uToLamp.xz));
    color *= mix(1.0, 1.05 - 0.40 * up, smoothstep(1.0, 0.86, far));
    color += 0.9 * smoothstep(0.24, 0.12, length(off / big - 0.45 * normalize(uToLamp.xz)));
  }
  return vec4(min(color, 2.0), shines);
}

// High above, the wind moves the leaves, and the spots of light come and go.
vec3 groundLight(vec3 light, vec2 xz, vec4 key, vec3 view) {
  float sway = textureLod(uNoise, vec3(0.045 * (xz + uGroundAt) + 0.012 * uClock, 0.035 * uClock), 0.0).g - 0.5;
  return light * (1.0 + uGround.x * (1.0 - 0.6 * key.a) * 0.9 * sway);
}
