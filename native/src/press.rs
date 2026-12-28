//! Contact. Everything is a cross-section of a chain that is pressed flat against a plane: the table, the rim,
//! or the plane between two coils. The points on the skin of a cross-section are fixed blends of its nine nodes.

use crate::lane::{V, transpose};

/// Points of the skin around one cross-section, in four fours.
const AROUND: usize = 16;

/// `BLEND[kind][node]`: how much each point takes from that node.
pub type Blend = [[V; 4]; 9];

#[derive(Clone, Copy)]
pub struct Section {
    /// First nodes of the slices before and behind, and how far it is from the one to the other.
    pub a: usize,
    pub b: usize,
    pub t: f32,
    pub kind: usize,
}

/// Radius of each kind of section: the round body, half way to an end, the end.
const RADIUS: [f32; 3] = [0.5, 0.433, 0.2];

pub fn blends(sin: fn(f32) -> f32) -> [Blend; 3] {
    let mut out = [[[V::ZERO; 4]; 9]; 3];
    for (kind, radius) in RADIUS.iter().enumerate() {
        let mut each = [[0f32; AROUND]; 9];
        for p in 0..AROUND {
            let angle = p as f32 * (core::f32::consts::TAU / AROUND as f32);
            let (z, y) = (2.0 * radius * sin(angle + core::f32::consts::FRAC_PI_2), 2.0 * radius * sin(angle));
            let along = |c: f32| [0.5 * c * (c - 1.0), 1.0 - c * c, 0.5 * c * (c + 1.0)];
            let (bz, by) = (along(z), along(y));
            for k in 0..9 {
                each[k][p] = bz[k % 3] * by[k / 3];
            }
        }
        for k in 0..9 {
            for f in 0..4 {
                out[kind][k][f] = V::new(each[k][4 * f], each[k][4 * f + 1], each[k][4 * f + 2], each[k][4 * f + 3]);
            }
        }
    }
    out
}

/// How a section answers to being pressed: the share of each node, and the size of the whole push.
pub struct Answer {
    share: [f32; 9],
    size: f32,
    pub push: f32,
}

impl Section {
    /// Height of the nine nodes along `n`.
    #[inline(always)]
    unsafe fn along(&self, x: *const V, n: V) -> [f32; 9] {
        unsafe {
            let (near, far) = (V::splat(1.0 - self.t), V::splat(self.t));
            let at = |k: usize| *x.add(self.a + k) * near + *x.add(self.b + k) * far;
            let mut out = [0.0; 9];
            for four in 0..2 {
                let [px, py, pz, _] = transpose([at(4 * four), at(4 * four + 1), at(4 * four + 2), at(4 * four + 3)]);
                let q = px * n.x() + py * n.y() + pz * n.z();
                out[4 * four] = q.x();
                out[4 * four + 1] = q.y();
                out[4 * four + 2] = q.z();
                out[4 * four + 3] = q.w();
            }
            out[8] = at(8).dot(n);
            out
        }
    }

    #[inline(always)]
    pub unsafe fn heights(&self, x: *const V, n: V, blend: &[Blend; 3]) -> [V; 4] {
        unsafe {
            let q = self.along(x, n);
            let of = &blend[self.kind];
            core::array::from_fn(|f| {
                let mut sum = V::ZERO;
                for k in 0..9 {
                    sum += of[k][f] * q[k];
                }
                sum
            })
        }
    }

    /// What has to happen so that nothing stands higher than `plane`. None when nothing does.
    #[inline(always)]
    pub unsafe fn answer(&self, x: *const V, heights: &[V; 4], plane: f32, blend: &[Blend; 3]) -> Option<Answer> {
        unsafe {
            let of = &blend[self.kind];
            let mut any = V::ZERO;
            let over: [V; 4] = core::array::from_fn(|f| {
                let e = (heights[f] - V::splat(plane)).max(V::ZERO);
                any = any.max(e);
                e
            });
            if any.sum() <= 0.0 {
                return None;
            }
            let mut share = [0.0; 9];
            let mut moved = [V::ZERO; 4];
            let mut total = 0.0;
            let (near, far) = ((1.0 - self.t) * (1.0 - self.t), self.t * self.t);
            for k in 0..9 {
                let g = (of[k][0] * over[0] + of[k][1] * over[1] + of[k][2] * over[2] + of[k][3] * over[3]).sum();
                share[k] = g;
                total += g;
                let gives = g * ((*x.add(self.a + k)).w() * near + (*x.add(self.b + k)).w() * far);
                for f in 0..4 {
                    moved[f] += of[k][f] * gives;
                }
            }
            let (mut square, mut across) = (0.0, 0.0);
            for f in 0..4 {
                square += (over[f] * over[f]).sum();
                across += (over[f] * moved[f]).sum();
            }
            if across <= 1e-12 {
                return None;
            }
            let size = square / across;
            Some(Answer { share, size, push: size * total })
        }
    }

    /// Moves the nodes back along `n`.
    #[inline(always)]
    pub unsafe fn give(&self, x: *mut V, n: V, answer: &Answer, by: f32) {
        unsafe {
            let n = n * V::new(1.0, 1.0, 1.0, 0.0);
            let size = answer.size * by;
            for k in 0..9 {
                let g = size * answer.share[k];
                let (p, q) = (x.add(self.a + k), x.add(self.b + k));
                *p -= n * (g * (1.0 - self.t) * (*p).w());
                *q -= n * (g * self.t * (*q).w());
            }
        }
    }

    /// Mean of a list of vectors over the pressed place.
    #[inline(always)]
    pub unsafe fn mean(&self, of: impl Fn(usize) -> V, answer: &Answer) -> V {
        let mut sum = V::ZERO;
        let mut total = 1e-20;
        for k in 0..9 {
            sum += (of(self.a + k) * (1.0 - self.t) + of(self.b + k) * self.t) * answer.share[k];
            total += answer.share[k];
        }
        sum * (1.0 / total)
    }

    /// Holds the pressed place back sideways, at most by `grip` times the push.
    #[inline(always)]
    pub unsafe fn rub(&self, x: *mut V, prev: *const V, n: V, answer: &Answer, grip: f32) {
        unsafe {
            let slid = self.mean(|i| *x.add(i) - *prev.add(i), answer);
            let slid = (slid - n * slid.dot(n)) * V::new(1.0, 1.0, 1.0, 0.0);
            let far = slid.dot(slid);
            if far < 1e-18 {
                return;
            }
            let far = V::splat(far).sqrt().x();
            let total = answer.push / answer.size;
            let mut gives = 0.0;
            for k in 0..9 {
                let g = answer.share[k] / total;
                gives += g * g * ((*x.add(self.a + k)).w() * (1.0 - self.t) * (1.0 - self.t) + (*x.add(self.b + k)).w() * self.t * self.t);
            }
            let push = (far / gives).min(grip * answer.push);
            for k in 0..9 {
                let g = push / far * answer.share[k] / total;
                let (p, q) = (x.add(self.a + k), x.add(self.b + k));
                *p -= slid * (g * (1.0 - self.t) * (*p).w());
                *q -= slid * (g * self.t * (*q).w());
            }
        }
    }

    #[inline(always)]
    pub unsafe fn middle(&self, x: *const V) -> V {
        unsafe { *x.add(self.a + 4) * (1.0 - self.t) + *x.add(self.b + 4) * self.t }
    }
}

pub fn highest(h: &[V; 4]) -> f32 {
    let m = h[0].max(h[1]).max(h[2].max(h[3]));
    m.x().max(m.y()).max(m.z()).max(m.w())
}
