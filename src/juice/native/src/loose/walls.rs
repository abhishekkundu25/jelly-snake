//! What liquid runs along: the snake and its pieces as rows of balls, and the rim of the dish.

use super::world::*;
use crate::lane::V;

/// The balls lie in cells this wide, by where their middles are. None is larger than a cell less `REACH`.
const CELL: f32 = 1.0;
const WIDE: usize = 48;
pub const MOST_BALLS: usize = 1024;

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Ball {
    pub place: [f32; 3],
    pub radius: f32,
    pub speed: [f32; 3],
    /// Not 0 if the next one belongs to the same body, and the room between them is filled.
    pub joined: f32,
}

pub struct Walls {
    pub balls: [Ball; MOST_BALLS],
    pub count: usize,
    /// Half the width and the depth of the dish, and the radius of its corners.
    pub dish: [f32; 3],
    start: [u16; WIDE * WIDE + 1],
    sorted: [u16; MOST_BALLS],
}

fn cell(a: f32) -> usize {
    ((a * (1.0 / CELL) + 0.5 * WIDE as f32).max(0.0) as usize).min(WIDE - 1)
}

/// Fills the fourth lane.
#[inline(always)]
pub fn with(v: V, w: f32) -> V {
    V(core::arch::wasm32::f32x4_replace_lane::<3>(v.0, w))
}

fn vector(a: &[f32; 3]) -> V {
    V::new(a[0], a[1], a[2])
}

/// How far a place is within the rim, and the way from the rim there.
pub fn within(dish: &[f32; 3], x: f32, z: f32) -> (f32, f32, f32) {
    let [wide, deep, corner] = *dish;
    let (sx, sz) = (if x < 0.0 { -1.0 } else { 1.0 }, if z < 0.0 { -1.0 } else { 1.0 });
    let (dx, dz) = (x * sx - (wide - corner), z * sz - (deep - corner));
    if dx > 0.0 && dz > 0.0 {
        let far = crate::lane::sqrt(dx * dx + dz * dz).max(1e-5);
        (corner - far, -sx * dx / far, -sz * dz / far)
    } else if dx > dz {
        (corner - dx, -sx, 0.0)
    } else {
        (corner - dz, 0.0, -sz)
    }
}

impl Walls {
    pub fn sort(&mut self) {
        self.start.fill(0);
        let of = |ball: &Ball| cell(ball.place[0]) + WIDE * cell(ball.place[2]);
        for ball in &self.balls[..self.count] {
            self.start[of(ball) + 1] += 1;
        }
        for c in 0..WIDE * WIDE {
            self.start[c + 1] += self.start[c];
        }
        let mut next = self.start;
        for i in 0..self.count {
            let to = &mut next[of(&self.balls[i])];
            self.sorted[*to as usize] = i as u16;
            *to += 1;
        }
    }

    /// The walls of the snake and of the rim next to a place, for a moment `left` seconds before the balls are where they
    /// are now.
    pub fn near(&self, x: V, left: f32) -> [Wall; 2] {
        const NONE: Wall = Wall { plane: V::ZERO, speed: V::ZERO };
        let mut walls = [NONE; 2];
        let mut nearest = REACH;
        if x.y() < 2.0 {
            let (cx, cz) = (cell(x.x()), cell(x.z()));
            for z in cz.max(1) - 1..=(cz + 1).min(WIDE - 1) {
                let from = self.start[cx.max(1) - 1 + WIDE * z] as usize;
                let to = self.start[(cx + 1).min(WIDE - 1) + 1 + WIDE * z] as usize;
                for &i in &self.sorted[from..to] {
                    let i = i as usize;
                    let ball = &self.balls[i];
                    let speed = vector(&ball.speed);
                    let here = x + speed * left;
                    let mut middle = vector(&ball.place);
                    let mut radius = ball.radius;
                    if ball.joined != 0.0 {
                        let next = &self.balls[i + 1];
                        let way = vector(&next.place) - middle;
                        let part = ((here - middle).dot(way) / way.dot(way).max(1e-6)).clamp(0.0, 1.0);
                        middle += way * part;
                        radius += (next.radius - radius) * part;
                    }
                    let out = here - middle;
                    let far = out.length().max(1e-5);
                    if far - radius < nearest {
                        nearest = far - radius;
                        let normal = out * (1.0 / far);
                        walls[SNAKE] = Wall { plane: with(normal, normal.dot(x) - nearest), speed };
                    }
                }
            }
        }
        let (room, nx, nz) = within(&self.dish, x.x(), x.z());
        if room < REACH {
            let normal = V::new(nx, 0.0, nz);
            walls[RIM] = Wall { plane: with(normal, normal.dot(x) - room), speed: V::ZERO };
        }
        walls
    }
}
