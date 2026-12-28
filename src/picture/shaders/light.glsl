// What shines on things: the room, the lamp, and the light that comes back from the floor of the dish.
uniform samplerCube uRoom;
uniform vec3 uToLamp;
uniform vec3 uLampColor; // of the light, as strong as it is now
uniform vec3 uRoomColor; // how the room is dyed
uniform vec3 uFloor; // how much of each colour the floor throws back
uniform vec3 uCatch; // and how much of the light that jelly has coloured
uniform vec3 uBelow; // light that comes through the floor from below
uniform sampler2D uKeyMap; // how much of the lamp reaches a place on the floor, and in which colour. Alpha: whether there is jelly in its way
uniform sampler2D uGlowMap; // the colour of the light around a place, from all the jelly there
uniform vec2 uMapHalf; // half of what the maps show, around the middle of the dish

vec3 roomAt(vec3 dir, float lod) { return textureLod(uRoom, dir, lod).rgb * uRoomColor; }

vec2 mapUv(vec2 xz) { return xz / (2.0 * uMapHalf) + 0.5; }
float insideMap(vec2 uv) {
  vec2 edge = smoothstep(0.5, 0.47, abs(uv - 0.5));
  return edge.x * edge.y;
}
vec4 keyAt(vec2 xz, float lod) {
  vec2 uv = mapUv(xz);
  return mix(vec4(1.0, 1.0, 1.0, 0.0), textureLod(uKeyMap, uv, lod), insideMap(uv));
}
vec3 glowAt(vec2 xz) {
  vec2 uv = mapUv(xz);
  return textureLod(uGlowMap, uv, 0.0).rgb * insideMap(uv);
}

// The lamp makes a pool of light in the middle of the dish.
float poolAt(vec2 xz) {
  vec2 p = xz / uMapHalf;
  return 0.35 + 0.65 * exp(-1.1 * dot(p, p));
}

// Light that comes back from a floor on which the lamp falls as `slope` says.
vec3 lit(vec2 xz, vec4 key, float slope) {
  vec3 dyed = key.rgb - min(key.r, min(key.g, key.b));
  return uLampColor * poolAt(xz) * slope * (uFloor * key.rgb + (uCatch - uFloor) * dyed) + uFloor * 0.25 * uRoomColor * (1.0 - 0.5 * key.a) + uCatch * 0.05 * glowAt(xz);
}

// Light that comes back from the floor.
vec3 floorAt(vec2 xz, float lod) {
  vec4 key = keyAt(xz, lod);
  return lit(xz, key, 1.0) + uBelow * poolAt(xz) * (1.0 - 0.18 * key.a);
}
