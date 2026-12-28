//! Juice that has got out: it flies as particles, comes down, and is a pool from then on.

use crate::loose::{self, walls, world, world::*};
use crate::pool::pool;
use crate::shape::shape;
use crate::skin;
use core::ptr::addr_of_mut;

/// Seconds in which a particle on the table goes into the pool, and what that takes longer the faster it slides.
const SOAK: f32 = 0.07;
const SLIDES: f32 = 0.05;
/// Less than this part of a particle goes as a whole.
const CRUMB: f32 = 0.2;

/// While something flies the pool only flows in every second step, and is drawn anew in the others.
struct Turn {
    flows: bool,
    late: f32,
    /// How much of the shape is the pool.
    vertices: usize,
    indices: usize,
}
static mut TURN: Turn = Turn { flows: false, late: 0.0, vertices: 0, indices: 0 };
fn turn() -> &'static mut Turn {
    unsafe { &mut *addr_of_mut!(TURN) }
}

#[unsafe(no_mangle)]
pub extern "C" fn prepare() {
    loose::prepare();
    skin::prepare();
    pool().clear();
}

#[unsafe(no_mangle)]
pub extern "C" fn pool_stain() -> *const u8 {
    addr_of_mut!(pool().stain) as *const u8
}

#[unsafe(no_mangle)]
pub extern "C" fn balls() -> *const u8 {
    addr_of_mut!(walls().balls) as *const u8
}

/// Half the width and depth of the dish, and the radius of its corners.
#[unsafe(no_mangle)]
pub extern "C" fn lay(wide: f32, deep: f32, corner: f32) {
    walls().dish = [wide, deep, corner];
    pool().lay(&[wide, deep, corner]);
}

/// Everything is gone.
#[unsafe(no_mangle)]
pub extern "C" fn clear() {
    world().count = 0;
    pool().clear();
    (shape().vertices, shape().indices) = (0, 0);
    *turn() = Turn { flows: false, late: 0.0, vertices: 0, indices: 0 };
}

/// Throws one particle, where 1 is the mass of a whole one.
#[unsafe(no_mangle)]
pub extern "C" fn throw(colour: usize, mass: f32, x: f32, y: f32, z: f32, vx: f32, vy: f32, vz: f32) {
    loose::add(colour as u8, mass, [x, y, z], [vx, vy, vz]);
}

/// Pours some straight onto the table.
#[unsafe(no_mangle)]
pub extern "C" fn pour(colour: usize, volume: f32, x: f32, z: f32, radius: f32) {
    pool().add(colour as u8, volume, x, z, radius, 1.0);
}

/// Whether there is any.
#[unsafe(no_mangle)]
pub extern "C" fn is_there() -> bool {
    world().count > 0 || !pool().is_dry() || pool().moves > 0.0
}

/// Moves everything on, with `count` balls as the snake. The pool loses `dries` of its depth in a second.
/// Returns 2 if the shape is another one now, 1 if it has only dried a little, and 0 if it is the same.
#[unsafe(no_mangle)]
pub extern "C" fn step(dt: f32, count: usize, dries: f32) -> u32 {
    let (w, pool, walls) = (world(), pool(), walls());
    walls.count = count;
    let flying = w.count > 0;
    if flying {
        walls.sort();
        for i in 0..w.count {
            w.floor[i] = if w.place[3 * i + 1] < 0.6 { pool.depth_at(w.place[3 * i], w.place[3 * i + 2]) } else { 0.0 };
        }
        loose::step(dt);
        settle(dt);
    }
    pool.sweep(walls);
    let moves = pool.moves > 0.0;
    let turn = turn();
    turn.late += dt;
    turn.flows = !flying || !turn.flows;
    if turn.flows {
        pool.flow(turn.late);
        if moves {
            pool.part(turn.late);
        }
        if dries > 0.0 {
            pool.dry(dries * turn.late);
        }
        turn.late = 0.0;
    }
    if flying || moves { 2 } else { (dries > 0.0) as u32 }
}

/// Makes the shape anew.
#[unsafe(no_mangle)]
pub extern "C" fn draw() {
    let (shape, turn) = (shape(), turn());
    if world().count == 0 || !turn.flows {
        (shape.vertices, shape.indices) = (0, 0);
        pool().draw(shape);
        (turn.vertices, turn.indices) = (shape.vertices, shape.indices);
    }
    // What flies comes after the pool, which may be that of the last picture.
    (shape.vertices, shape.indices) = (turn.vertices, turn.indices);
    skin::wrap();
}

/// What lies on the table, or is thin on the snake, goes over into the pool.
fn settle(dt: f32) {
    let (w, pool) = (world(), pool());
    let mut i = w.count;
    while i > 0 {
        i -= 1;
        let (x, v) = (w.x[i], w.v[i]);
        let mut gone = w.dry[i] / VOLUME;
        if x.y() < w.floor[i] + 0.9 * GAP {
            let slides = crate::lane::sqrt(v.x() * v.x() + v.z() * v.z());
            gone += w.mass[i] * dt / (dt + SOAK + SLIDES * (slides * 0.2).min(3.0));
        }
        if gone == 0.0 {
            continue;
        }
        let left = w.mass[i] - gone;
        let crumb = left < CRUMB;
        if crumb {
            gone = w.mass[i];
        }
        pool.add(w.kind[i], gone * VOLUME, x.x(), x.z(), 1.3 * GAP, (-0.06 * v.y() * gone).clamp(0.0, 1.0));
        if crumb {
            loose::drop_one(w, i);
        } else {
            w.mass[i] = left;
            w.volume[i] = left * VOLUME;
        }
    }
}
