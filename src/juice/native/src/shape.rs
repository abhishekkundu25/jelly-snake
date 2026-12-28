//! All juice outside the snake as triangles: first what is in the air, then what lies on the table.

use core::ptr::addr_of_mut;

pub const MOST_VERTICES: usize = 60000;
pub const MOST_INDICES: usize = 6 * MOST_VERTICES;

#[repr(C, align(64))]
pub struct Shape {
    // A vertex can be written one number beyond its end.
    pub position: [[f32; 3]; MOST_VERTICES + 4],
    pub normal: [[f32; 3]; MOST_VERTICES + 4],
    pub colour: [[u8; 4]; MOST_VERTICES],
    pub index: [u32; MOST_INDICES],
    pub vertices: usize,
    pub indices: usize,
}

static mut SHAPE: Shape = unsafe { core::mem::zeroed() };
pub fn shape() -> &'static mut Shape {
    unsafe { &mut *addr_of_mut!(SHAPE) }
}

impl Shape {
    #[inline(always)]
    pub fn put(&mut self, position: [f32; 3], normal: [f32; 3], colour: [u8; 4]) -> u32 {
        let v = self.vertices.min(MOST_VERTICES - 1);
        self.position[v] = position;
        self.normal[v] = normal;
        self.colour[v] = colour;
        self.vertices = v + 1;
        v as u32
    }

    #[inline(always)]
    pub fn face(&mut self, corners: [u32; 3]) {
        if self.indices + 3 <= MOST_INDICES {
            self.index[self.indices..self.indices + 3].copy_from_slice(&corners);
            self.indices += 3;
        }
    }
}

macro_rules! addresses {
    ($($name:ident = $field:ident),*) => { $(
        #[unsafe(no_mangle)]
        pub extern "C" fn $name() -> *const u8 {
            addr_of_mut!(shape().$field) as *const u8
        }
    )* };
}
addresses!(shape_position = position, shape_normal = normal, shape_colour = colour, shape_index = index);
#[unsafe(no_mangle)]
pub extern "C" fn shape_vertices() -> usize {
    shape().vertices
}
#[unsafe(no_mangle)]
pub extern "C" fn shape_indices() -> usize {
    shape().indices
}
