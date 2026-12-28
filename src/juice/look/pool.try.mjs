const f = "shaders/jelly.frag.glsl";
export default [
 [f, "  vec3 far = vWorld + inward * reach, takes = absorbOf(vDye.rgb);\n#ifndef PIECE\n  takes *= 1.6;\n#endif",
  "#ifndef PIECE\n  // Half the size is too coarse for how thin a pool is, but its floor is the table.\n  bool lies = vWorld.y < 0.2;\n  if (lies) reach = vWorld.y / max(-inward.y, 0.2);\n#endif\n  vec3 far = vWorld + inward * reach, takes = absorbOf(vDye.rgb);\n  float real = reach;\n#ifndef PIECE\n  if (lies) reach = 0.55 * (1.0 - exp(-10.0 * reach));\n#endif"],
 [f, "vec3 at = vWorld + inward * slice * (float(i) + 0.5);\n    float deep = max(texture", "vec3 at = vWorld + inward * real * (float(i) + 0.5) / float(STEPS);\n    float deep = max(texture"],
];
