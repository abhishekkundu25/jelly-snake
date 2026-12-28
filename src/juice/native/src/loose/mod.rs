//! Juice in the air, as particles, from the liquid of Jelly Slice.
//!
//! Smoothed particles (SPH), with a thickness by the forces between pairs that is solved for the end of the step
//! (Weiler and others, 2018), a pressure that keeps the density from growing (Ihmsen and others, 2014; Bender and
//! Koschier, 2015), and a surface tension by the pull of pairs on each other (Tartakovsky and Meakin, 2005). Walls act
//! as if there were liquid behind them that moves with them.

mod kernel;
mod lumps;
mod motion;
mod pairs;
mod thread;
mod turn;
pub mod walls;
pub mod world;

use crate::lane::V;
use core::ptr::addr_of_mut;
use walls::{Walls, with};
use world::*;

static mut WORLD: World = unsafe { core::mem::zeroed() };
static mut WALLS_NOW: Walls = unsafe { core::mem::zeroed() };

pub fn world() -> &'static mut World {
    unsafe { &mut *addr_of_mut!(WORLD) }
}
pub fn walls() -> &'static mut Walls {
    unsafe { &mut *addr_of_mut!(WALLS_NOW) }
}

/// Its kinematic viscosity, and its surface tension by its density.
const JUICE: Kind = Kind { thick: 0.09, tension: 1.6 };
pub const WEIGHT: f32 = 52.0;

/// A substep is never longer than this, and is so short that the fastest particle goes no farther than `FARTHEST` in it,
/// unless there are too many particles for more substeps.
const LONGEST: f32 = 1.0 / 55.0;
const FARTHEST: f32 = 1.2 * GAP;
const MOST_STEPS: usize = 3;
const BUSY: usize = 1400;
/// Juice on the snake that hardly moves along it dries, this part of it in a second, below this speed.
const DRY: f32 = 1.2;
const STANDS: f32 = 0.8;

pub fn prepare() {
    kernel::prepare();
    let w = world();
    w.liquid = JUICE;
    w.weight = WEIGHT;
    w.count = 0;
}

/// Adds one particle, where 1 is the mass of a whole one. Returns whether there was room.
pub fn add(kind: u8, mass: f32, at: [f32; 3], speed: [f32; 3]) -> bool {
    let w = world();
    let i = w.count;
    if i == MOST {
        return false;
    }
    w.count += 1;
    w.x[i] = V::new(at[0], at[1], at[2]);
    w.v[i] = V::new(speed[0], speed[1], speed[2]);
    w.place[3 * i..3 * i + 3].copy_from_slice(&at);
    w.mass[i] = mass;
    w.volume[i] = mass * VOLUME;
    w.kind[i] = kind;
    w.press[i] = 0.0;
    w.dense[i] = 1.0;
    true
}

/// Moves everything on by `dt`.
pub fn step(dt: f32) {
    let w = world();
    w.dry[..w.count].fill(0.0);
    let mut fastest = 0f32;
    for i in 0..w.count {
        fastest = fastest.max(w.v[i].length());
        let [snake, rim] = walls().near(w.x[i], dt);
        w.walls[i] = [snake, rim, Wall { plane: with(V::new(0.0, 1.0, 0.0), w.floor[i]), speed: V::ZERO }];
    }
    let least = (dt / LONGEST) as usize + 1;
    let steps = ((fastest * dt / FARTHEST) as usize + 1).min(MOST_STEPS).min(BUSY / w.count.max(1) + 1).max(least);
    let h = dt / steps as f32;
    for s in 0..steps {
        pairs::find(w);
        if s == 0 && thread::change(w) {
            write_places(w);
            pairs::find(w);
        }
        motion::step(w, h, true);
        write_places(w);
    }
    let mut i = w.count;
    while i > 0 {
        i -= 1;
        let (x, v) = (w.x[i], w.v[i]);
        if !(x.dot(x) + v.dot(v)).is_finite() {
            drop_one(w, i);
            continue;
        }
        let on_snake = w.walls[i][SNAKE].plane;
        let near = if on_snake.dot(on_snake) > 0.0 { on_snake } else { w.walls[i][RIM].plane };
        w.wall[4 * i..4 * i + 4].copy_from_slice(&[near.x(), near.y(), near.z(), near.w()]);
        let slow = 1.0 - (v - w.walls[i][SNAKE].speed).length() / STANDS;
        if on_snake.dot(on_snake) > 0.0 && slow > 0.0 {
            w.dry[i] = w.volume[i] * DRY * slow * dt;
        }
    }
}

fn write_places(w: &mut World) {
    for i in 0..w.count {
        let x = w.x[i];
        w.place[3 * i] = x.x();
        w.place[3 * i + 1] = x.y();
        w.place[3 * i + 2] = x.z();
    }
}

/// The last one takes its place.
pub fn drop_one(w: &mut World, i: usize) {
    w.count -= 1;
    let last = w.count;
    w.x[i] = w.x[last];
    w.v[i] = w.v[last];
    w.mass[i] = w.mass[last];
    w.volume[i] = w.volume[last];
    w.kind[i] = w.kind[last];
    w.walls[i] = w.walls[last];
    w.press[i] = w.press[last];
    w.dense[i] = w.dense[last];
    w.dry[i] = w.dry[last];
    w.place.copy_within(3 * last..3 * last + 3, 3 * i);
    w.wall.copy_within(4 * last..4 * last + 4, 4 * i);
}
