//! All state of the solver, in one block of static memory, so that views on it stay good for ever.

use crate::lane::V;

/// How far two particles in liquid at rest are apart.
pub const GAP: f32 = 0.1;
/// Particles that are nearer than this act on each other.
pub const REACH: f32 = 2.1 * GAP;
pub const VOLUME: f32 = GAP * GAP * GAP;
pub const MOST: usize = 2048;
pub const MOST_PAIRS: usize = 30 * MOST;
/// Walls that one particle can feel: the snake, the rim, and the table.
pub const WALLS: usize = 3;
pub const SNAKE: usize = 0;
pub const RIM: usize = 1;
pub const TABLE: usize = 2;

/// How the liquid moves.
#[derive(Clone, Copy)]
pub struct Kind {
    /// Kinematic viscosity.
    pub thick: f32,
    /// Surface tension by density.
    pub tension: f32,
}

/// The plane of a wall next to a particle: `normal`, with the place along it in the fourth lane, and how it moves.
#[derive(Clone, Copy)]
pub struct Wall {
    pub plane: V,
    pub speed: V,
}

#[repr(C, align(64))]
pub struct World {
    /// The same as `x`, packed, for the search and the skin.
    pub place: [f32; 3 * MOST],
    pub volume: [f32; MOST],
    /// Its colour.
    pub kind: [u8; MOST],
    /// The snake or the rim, if one is near: its normal and place along that, or zeros.
    pub wall: [f32; 4 * MOST],
    /// How deep the pool is below.
    pub floor: [f32; MOST],
    pub pair: [u32; MOST_PAIRS],
    pub close: [f32; MOST_PAIRS],
    /// How much of each particle should go to the pool now, as it is only a coat on the snake.
    pub dry: [f32; MOST],
    pub liquid: Kind,

    pub count: usize,
    pub pairs: usize,
    pub weight: f32,

    pub x: [V; MOST],
    pub v: [V; MOST],
    /// Mass, where 1 is that of a whole particle.
    pub mass: [f32; MOST],
    pub walls: [[Wall; WALLS]; MOST],
    pub press: [f32; MOST],

    // For one step.
    pub run: [Run; MOST],
    pub runs: usize,
    /// Of each pair: the way from the second to the first, as long as the kernel is steep.
    pub push: [V; MOST_PAIRS],
    /// What couples their speeds, by the square of that.
    pub drag: [f32; MOST_PAIRS],
    /// Slope of the density at a particle, and the density itself.
    pub grad: [V; MOST],
    /// Force on it, and how much its pressure moves the others.
    pub force: [V; MOST],
    pub dense: [f32; MOST],
    /// How much a change of its density changes its pressure.
    pub stiff: [f32; MOST],
    /// Of each wall: slope of the density, drag along it and across it.
    pub meets: [[V; WALLS]; MOST],
    /// Of use to more than one loop, for different things.
    pub a: [V; MOST],
    pub b: [V; MOST],
    pub c: [V; MOST],
    pub change: [f32; MOST],

    // For the search.
    pub start: [u32; super::pairs::BUCKETS + 1],
    pub bucket: [u16; MOST],
    /// Numbers of particles, in the upper half as in a pair.
    pub sorted: [u32; MOST + 4],
    pub sx: [f32; MOST + 4],
    pub sy: [f32; MOST + 4],
    pub sz: [f32; MOST + 4],

    // For the thickness.
    /// How much its neighbours drag it along x, y and z, and then the speed that a force gives it if they stand still.
    pub alone: [V; MOST],
}

/// The pairs of one particle, which lie next to each other.
#[derive(Clone, Copy)]
pub struct Run {
    pub i: u32,
    pub end: u32,
}
