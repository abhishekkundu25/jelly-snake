//! Colours, which are never averaged to brown. A place has a share of each, and what lies between two of them is as
//! colourful as both.

use crate::lane::V;
use core::ptr::addr_of_mut;

/// A share for each of eight colours.
pub type Shares = [V; 2];
pub const NONE: Shares = [V::ZERO; 2];

static mut PALETTE: [[f32; 4]; 8] = [[0.0; 4]; 8];

#[unsafe(no_mangle)]
pub extern "C" fn palette() -> *const u8 {
    addr_of_mut!(PALETTE) as *const u8
}

/// All of a place for one colour.
#[inline(always)]
pub fn one(colour: usize) -> Shares {
    const ONE: [V; 4] = [
        V(core::arch::wasm32::f32x4(1.0, 0.0, 0.0, 0.0)),
        V(core::arch::wasm32::f32x4(0.0, 1.0, 0.0, 0.0)),
        V(core::arch::wasm32::f32x4(0.0, 0.0, 1.0, 0.0)),
        V(core::arch::wasm32::f32x4(0.0, 0.0, 0.0, 1.0)),
    ];
    if colour < 4 { [ONE[colour], V::ZERO] } else { [V::ZERO, ONE[colour & 3]] }
}

fn lanes(v: V) -> [f32; 4] {
    [v.x(), v.y(), v.z(), v.w()]
}

/// Turns shares into bytes, for as many places as one likes.
pub struct Mixer([V; 8]);

impl Mixer {
    pub fn new() -> Mixer {
        let palette = unsafe { &*addr_of_mut!(PALETTE) };
        Mixer(palette.map(|[r, g, b, _]| V(core::arch::wasm32::f32x4(r, g, b, r.max(g).max(b) - r.min(g).min(b)))))
    }

    #[inline(always)]
    pub fn bytes(&self, share: Shares, last: u8) -> [u8; 4] {
        let (a, b) = (lanes(share[0].by(share[0])), lanes(share[1].by(share[1])));
        let mut sum = V::ZERO;
        let mut all = 1e-30;
        for n in 0..4 {
            sum += self.0[n] * a[n] + self.0[n + 4] * b[n];
            all += a[n] + b[n];
        }
        let [r, g, b, vivid] = lanes(sum * (1.0 / all));
        let (high, low) = (r.max(g).max(b), r.min(g).min(b));
        let more = (vivid / (high - low).max(0.02)).clamp(1.0, 5.0);
        let byte = |v: f32| ((high + (v - high) * more).clamp(0.0, 1.0) * 255.0 + 0.5) as u8;
        [byte(r), byte(g), byte(b), last]
    }
}
