//! Four singles at once.

use core::arch::wasm32::*;
use core::ops::{Add, AddAssign, Div, Mul, Neg, Sub, SubAssign};

#[derive(Clone, Copy)]
#[repr(transparent)]
pub struct V(pub v128);

impl V {
    pub const ZERO: V = V(f32x4(0.0, 0.0, 0.0, 0.0));
    #[inline(always)]
    pub fn splat(a: f32) -> V {
        V(f32x4_splat(a))
    }
    #[inline(always)]
    pub fn new(a: f32, b: f32, c: f32, d: f32) -> V {
        V(f32x4(a, b, c, d))
    }
    #[inline(always)]
    pub fn max(self, o: V) -> V {
        V(f32x4_pmax(self.0, o.0))
    }
    #[inline(always)]
    pub fn min(self, o: V) -> V {
        V(f32x4_pmin(self.0, o.0))
    }
    #[inline(always)]
    pub fn sqrt(self) -> V {
        V(f32x4_sqrt(self.0))
    }
    #[inline(always)]
    pub fn x(self) -> f32 {
        f32x4_extract_lane::<0>(self.0)
    }
    #[inline(always)]
    pub fn y(self) -> f32 {
        f32x4_extract_lane::<1>(self.0)
    }
    #[inline(always)]
    pub fn z(self) -> f32 {
        f32x4_extract_lane::<2>(self.0)
    }
    #[inline(always)]
    pub fn w(self) -> f32 {
        f32x4_extract_lane::<3>(self.0)
    }
    #[inline(always)]
    pub fn sum(self) -> f32 {
        self.x() + self.y() + self.z() + self.w()
    }
    /// Of the first three.
    #[inline(always)]
    pub fn dot(self, o: V) -> f32 {
        let p = self * o;
        p.x() + p.y() + p.z()
    }
}

/// Turns four rows into four columns.
#[inline(always)]
pub fn transpose(r: [V; 4]) -> [V; 4] {
    let (a, b) = (i32x4_shuffle::<0, 4, 1, 5>(r[0].0, r[1].0), i32x4_shuffle::<2, 6, 3, 7>(r[0].0, r[1].0));
    let (c, d) = (i32x4_shuffle::<0, 4, 1, 5>(r[2].0, r[3].0), i32x4_shuffle::<2, 6, 3, 7>(r[2].0, r[3].0));
    [
        V(i64x2_shuffle::<0, 2>(a, c)),
        V(i64x2_shuffle::<1, 3>(a, c)),
        V(i64x2_shuffle::<0, 2>(b, d)),
        V(i64x2_shuffle::<1, 3>(b, d)),
    ]
}

macro_rules! operator {
    ($trait:ident, $name:ident, $does:ident) => {
        impl $trait for V {
            type Output = V;
            #[inline(always)]
            fn $name(self, o: V) -> V {
                V($does(self.0, o.0))
            }
        }
    };
}
operator!(Add, add, f32x4_add);
operator!(Sub, sub, f32x4_sub);
operator!(Mul, mul, f32x4_mul);
operator!(Div, div, f32x4_div);

impl Mul<f32> for V {
    type Output = V;
    #[inline(always)]
    fn mul(self, o: f32) -> V {
        self * V::splat(o)
    }
}
impl Neg for V {
    type Output = V;
    #[inline(always)]
    fn neg(self) -> V {
        V(f32x4_neg(self.0))
    }
}
impl AddAssign for V {
    #[inline(always)]
    fn add_assign(&mut self, o: V) {
        *self = *self + o;
    }
}
impl SubAssign for V {
    #[inline(always)]
    fn sub_assign(&mut self, o: V) {
        *self = *self - o;
    }
}
