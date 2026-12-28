//! The surface of juice in the air, from particles to triangles, as in Jelly Slice.
//!
//! Every particle spreads its volume over a smooth kernel, and the surface is where the sum is one half (`field.rs`).
//! That alone would lose drops, threads and sheets thinner than the kernel, so each particle first finds out how
//! its neighbours lie and makes itself as much heavier as keeps the volume there (`weigh.rs`). Surface nets turn the
//! sum into triangles (`net.rs`).

mod balls;
mod field;
mod grid;
mod lane;
mod net;
mod weigh;

use crate::loose::world;
use crate::loose::world::{GAP, MOST};
use crate::shape::{MOST_VERTICES, shape};
use core::arch::wasm32::{memory_grow, memory_size};
use core::ptr::{addr_of, null_mut};

const MOST_BLOCKS: usize = 5000;
/// Edge of the cells in which the surface is looked for. The kernel of a particle grows with it.
const CELL: f32 = 0.6 * GAP;
/// With more particles than this it is larger.
const MANY: usize = 600;
const COARSE: f32 = 0.75 * GAP;
/// The surface ends this far off the snake.
const OFF: f32 = 0.008;

/// What the surface is made of, and what it is. All lengths are in cells of the grid, except in here.
pub struct Lists {
    pub place: *mut [f32; 3],
    pub volume: *mut f32,
    pub kind: *mut u8,
    /// Normal and place along it of the wall next to each particle, or zeros.
    pub wall: *mut [f32; 4],
    pub position: *mut [f32; 3],
    pub normal: *mut [i16; 4],
    pub colour: *mut [u8; 4],
    pub index: *mut u32,
    pub vertices: usize,
    pub indices: usize,
}

pub struct Skin {
    lists: Lists,
    most_vertices: usize,
    work: net::Work,
    /// Edge of a cell.
    cell: f32,
    count: usize,
    near: weigh::Near,
    groups: field::Groups,
    field: field::Field,
    balls: balls::Balls,
}

static mut SKIN: Skin = unsafe { core::mem::zeroed() };

unsafe extern "C" {
    static __heap_base: u8;
}

/// Hands out memory that is never given back.
pub struct Room(usize);

impl Room {
    unsafe fn take<T>(&mut self, count: usize) -> *mut T {
        let start = (self.0 + 63) & !63;
        self.0 = start + count * size_of::<T>();
        let have = memory_size(0) << 16;
        if self.0 > have && memory_grow(0, (self.0 - have).div_ceil(1 << 16)) == usize::MAX {
            return null_mut();
        }
        start as *mut T
    }
}

/// Call it once.
pub fn prepare() {
    unsafe {
        let skin = &mut *(&raw mut SKIN);
        let mut room = Room(addr_of!(__heap_base) as usize);
        let (w, to) = (world(), shape());
        let vertices = MOST_VERTICES;
        skin.lists = Lists {
            place: w.place.as_mut_ptr() as *mut _,
            volume: w.volume.as_mut_ptr(),
            kind: w.kind.as_mut_ptr(),
            wall: w.wall.as_mut_ptr() as *mut _,
            position: to.position.as_mut_ptr(),
            normal: room.take(vertices + 4),
            colour: to.colour.as_mut_ptr(),
            index: to.index.as_mut_ptr(),
            vertices: 0,
            indices: 0,
        };
        skin.work = net::Work { ways: [room.take(vertices), room.take(vertices)], kept: room.take(vertices), quads: room.take(3 * vertices) };
        skin.most_vertices = vertices;
        skin.near = weigh::Near::new(&mut room, MOST);
        skin.groups = field::Groups::new(&mut room, MOST);
        skin.field = field::Field::new(&mut room, MOST_BLOCKS);
        skin.balls = balls::Balls::new(&mut room);
    }
}

/// Adds the surface to the shape.
pub fn wrap() {
    unsafe {
        let skin = &mut *(&raw mut SKIN);
        let to = shape();
        let (first, begin) = (to.vertices, to.indices);
        skin.count = world().count;
        if skin.count == 0 {
            return;
        }
        let cell = if skin.count > MANY { COARSE } else { CELL };
        skin.cell = cell;
        let lists = &mut skin.lists;
        (lists.vertices, lists.indices) = (0, 0);
        (lists.position, lists.colour, lists.index) = (to.position.as_mut_ptr().add(first), to.colour.as_mut_ptr().add(first), to.index.as_mut_ptr().add(begin));
        skin.most_vertices = MOST_VERTICES - first;
        skin.near.sort(&skin.lists, skin.count, cell);
        field::spread(skin, OFF / cell);
        net::net(skin);
        net::paint(skin);
        balls::draw(skin, OFF);
        (to.vertices, to.indices) = (first + skin.lists.vertices, begin + skin.lists.indices);
        for v in 0..skin.lists.vertices {
            let [x, y, z, _] = *skin.lists.normal.add(v);
            // Where a sheet is folded it has no side.
            to.normal[first + v] = if x == 0 && y == 0 && z == 0 { [0.0, 1.0, 0.0] } else { [x, y, z].map(|a| a as f32 * (1.0 / 32767.0)) };
        }
        for index in &mut to.index[begin..to.indices] {
            *index += first as u32;
        }
    }
}
