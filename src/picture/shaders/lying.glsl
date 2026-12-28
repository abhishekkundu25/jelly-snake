// Juice on the ground settles to a film while one plays, so that nobody takes it for a snake. What still flies is as round as
// it is.
#if !defined(SNAKE) && !defined(PIECE)
uniform float uWet; // 1 while the juice is fresh and once the snake has let go, 0 when it has settled
float lying(float y) { return y * mix(mix(0.45, 1.0, smoothstep(0.25, 1.0, y)), 1.0, uWet); }
#else
float lying(float y) { return y; }
#endif
