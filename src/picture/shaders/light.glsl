// What shines on things: the room, the lamp, and the light that comes back from the ground.
uniform samplerCube uRoom;
uniform vec3 uToLamp;
uniform vec3 uLampColor; // of the light, as strong as it is now
uniform vec3 uRoomColor; // how the room is dyed
uniform vec3 uFloor; // how much of each colour the floor throws back
uniform vec3 uCaught; // and how much of the light that jelly has coloured
uniform sampler2D uKeyMap; // how much of the lamp reaches a place on the floor, and in which colour. Alpha: whether there is jelly in its way
uniform sampler2D uGlowMap; // the colour of the light around a place, from all the jelly there
uniform vec2 uMapHalf; // half of what the maps show
uniform vec2 uMapMiddle; // and the middle of it
uniform sampler3D uNoise;
uniform float uSpill; // how much of the light around the jelly lies on the ground
uniform sampler2D uFloorMap; // what does not move of it: half of how much more the floor throws back, and where it lights by itself
uniform float uMapped; // whether there is such a map
uniform vec3 uBelow; // the light it has by itself

vec3 roomAt(vec3 dir, float lod) { return textureLod(uRoom, dir, lod).rgb * uRoomColor; }

vec2 mapUv(vec2 xz) { return (xz - uMapMiddle) / (2.0 * uMapHalf) + 0.5; }
float insideMap(vec2 uv) {
  vec2 edge = smoothstep(0.5, 0.47, abs(uv - 0.5));
  return edge.x * edge.y;
}
vec4 keyAt(vec2 xz, float lod) {
  vec2 uv = mapUv(xz);
  return mix(vec4(1.0, 1.0, 1.0, 0.0), textureLod(uKeyMap, uv, lod - 1.0), insideMap(uv));
}
vec3 glowAt(vec2 xz) {
  vec2 uv = mapUv(xz);
  return textureLod(uGlowMap, uv, 0.0).rgb * insideMap(uv);
}

// The light of a window falls over the ground from the upper left: a little less of it the farther away, and broad soft bands
// that have no edge anywhere.
float poolAt(vec2 xz) {
  vec2 p = (xz - uMapMiddle) / uMapHalf;
  float away = dot(p, vec2(uToLamp.x > 0.0 ? -0.45 : 0.45, 0.55)), band = textureLod(uNoise, vec3(0.020 * (xz.x + 0.7 * xz.y), 0.005 * (xz.x - xz.y), 0.35), 0.0).r;
  return 0.86 - 0.24 * away + 0.34 * (band - 0.5);
}

// Light that comes back from the ground where so much of the lamp's gets to.
vec3 lit(vec2 xz, vec4 key, vec3 floor_) {
  vec3 dyed = key.rgb - min(key.r, min(key.g, key.b));
  return uLampColor * poolAt(xz) * (floor_ * key.rgb + (uCaught - floor_) * dyed) + floor_ * 0.40 * uRoomColor * (1.0 - 0.5 * key.a) + uCaught * uSpill * glowAt(xz);
}

// Wet stone by night: the moon lies on it on one side, and on the other it is darker.
vec3 moonlit(vec3 light, vec2 xz) {
  vec2 away = ((xz - uMapMiddle) / uMapHalf - vec2(0.80 * sign(uToLamp.x), -1.0)) * vec2(1.35, 0.80);
  return light * (1.0 - 0.25 * smoothstep(0.6, 2.4, length(away))) + (uFloor + 0.003) * uLampColor * 1.5 * exp(-2.2 * dot(away, away));
}

vec4 mapped(vec2 xz, float lod) { return textureLod(uFloorMap, mapUv(xz), lod) * vec4(vec3(2.0), 1.0); }

vec3 floorAt(vec2 xz, float lod) {
  vec4 key = keyAt(xz, lod);
  if (uMapped == 0.0) return lit(xz, key, uFloor) + uBelow;
  // The map is finer than the one of the light.
  vec4 own = mapped(xz, lod + 1.0);
  return lit(xz, key, uFloor * own.rgb) + uBelow * own.a;
}
