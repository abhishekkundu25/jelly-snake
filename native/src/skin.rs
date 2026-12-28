//! The visible skin from the nodes: rings of points, each a smooth blend of up to four slices.

use crate::lane::V;
use crate::{ORDER, X};
use core::arch::wasm32::{i32x4_shuffle, v128_store32_lane, v128_store64_lane};

/// Points of the finest ring.
const AROUND: usize = 24;
const TABLES: usize = 48;
const RINGS: usize = 1500;
const POINTS: usize = 66000;

#[repr(C)]
#[derive(Clone, Copy)]
struct Ring {
    slice: [u32; 4],
    weight: [f32; 4],
    /// How the weights change along the snake.
    change: [f32; 4],
    table: u32,
    points: u32,
    unused: [u32; 2],
}

/// One point on a ring: how much it takes from each of the nine nodes, how that changes across and up, and its normal at rest.
#[repr(C)]
#[derive(Clone, Copy)]
struct Spot {
    /// weight, change across, change up
    node: [[f32; 3]; 9],
    /// along, across, up
    normal: [f32; 3],
}

static mut RING: [Ring; RINGS] = unsafe { core::mem::zeroed() };
static mut TABLE: [[Spot; AROUND]; TABLES] = unsafe { core::mem::zeroed() };
static mut POSITION: [f32; 3 * POINTS] = [0.0; 3 * POINTS];
static mut NORMAL: [f32; 3 * POINTS] = [0.0; 3 * POINTS];

pub fn address(of: u32) -> usize {
    unsafe {
        match of {
            0 => ORDER.as_ptr() as usize,
            1 => RING.as_ptr() as usize,
            2 => TABLE.as_ptr() as usize,
            3 => POSITION.as_ptr() as usize,
            _ => NORMAL.as_ptr() as usize,
        }
    }
}

#[inline(always)]
fn cross(a: V, b: V) -> V {
    let turn = |v: V| V(i32x4_shuffle::<1, 2, 0, 3>(v.0, v.0));
    turn(a * turn(b) - turn(a) * b)
}

/// Works out `count` rings from `ring` on, whose slices count from `slice`, into the points from `point` on.
#[unsafe(no_mangle)]
pub extern "C" fn skin(ring: u32, count: u32, slice: u32, point: u32) {
    unsafe {
        let mut at = 3 * point as usize;
        for r in &RING[ring as usize..(ring + count) as usize] {
            let mut node = [V::ZERO; 9];
            let mut change = [V::ZERO; 9];
            for part in 0..4 {
                let from = 9 * (slice + r.slice[part]) as usize;
                for k in 0..9 {
                    let x = X[from + k];
                    node[k] += x * r.weight[part];
                    change[k] += x * r.change[part];
                }
            }
            for spot in &TABLE[r.table as usize][..r.points as usize] {
                let (mut p, mut fz, mut fy, mut fs) = (V::ZERO, V::ZERO, V::ZERO, V::ZERO);
                for k in 0..9 {
                    let [w, z, y] = spot.node[k];
                    p += node[k] * w;
                    fz += node[k] * z;
                    fy += node[k] * y;
                    fs += change[k] * w;
                }
                let [ns, nz, ny] = spot.normal;
                let n = cross(fz, fy) * ns + cross(fy, fs) * nz + cross(fs, fz) * ny;
                let n = n * (V::splat(1.0) / V::splat(n.dot(n).max(1e-18)).sqrt());
                for (to, v) in [(&mut POSITION, p), (&mut NORMAL, n)] {
                    let to = to.as_mut_ptr().add(at);
                    v128_store64_lane::<0>(v.0, to.cast());
                    v128_store32_lane::<2>(v.0, to.add(2).cast());
                }
                at += 3;
            }
        }
    }
}
