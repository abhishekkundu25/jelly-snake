// Juice on the dish lies flat while one plays, so that nobody takes it for a snake. What still flies is as round as it is.
#if !defined(SNAKE) && !defined(PIECE)
uniform float uLoose; // 1 once the snake has let go, when the juice may be as thick as it is
float lying(float y) { return y * mix(mix(0.40, 1.0, smoothstep(0.25, 1.0, y)), 1.0, uLoose); }
#else
float lying(float y) { return y; }
#endif
