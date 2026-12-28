// What shines on things: the room, the lamp, and the light that jelly throws on the table.
uniform samplerCube uRoom;
uniform vec3 uToLamp;
uniform vec3 uLampColor; // of the light, as strong as it is now
uniform vec3 uRoomColor; // how the room is dyed
uniform vec3 uPoolColor; // and the pool of light on the table
uniform sampler2D uKeyMap; // how much of the lamp reaches a place on the table, and in which colour. Alpha: how dark jelly makes it
uniform sampler2D uGlowMap; // what the jelly around a place gives off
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
  return 0.16 + 0.84 * exp(-1.5 * dot(p, p));
}

const vec3 FLOOR = vec3(0.030, 0.0215, 0.0175);

// Light that comes back from the floor of the dish.
vec3 floorAt(vec2 xz, float lod) {
  return FLOOR * (uLampColor * uPoolColor * poolAt(xz) * keyAt(xz, lod).rgb + 0.10 * uRoomColor) + 0.032 * glowAt(xz);
}
