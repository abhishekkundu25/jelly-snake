//! The elastic sweep of Jelly Lab (native/src/cells.rs there), with two changes: four cells at a time in single
//! precision, and a rest size of its own for each axis of a cell, so that a cell can want to be larger or thinner.

use crate::lane::{V, transpose};
use crate::{Slab, Stiffness};

const BENDING: f32 = 1.5;
const WARPING: f32 = 0.05;
/// How much stiffer the hourglass modes get in a cell that is folding over itself.
const UNFOLDING: f32 = 150.0;
const STEEPER: f32 = 5.0;
/// Seconds for the creep strain to catch up.
const CREEP_TIME: f32 = 0.1;

/// The seven modes of one axis: three columns of the mean gradient and four hourglass modes.
struct Modes {
    u: V,
    v: V,
    w: V,
    uv: V,
    uw: V,
    vw: V,
    wp: V,
}

#[inline(always)]
fn modes(p: &[V; 8], gu: V, gv: V, gw: V) -> Modes {
    let (s0, d0) = (p[0] + p[1], p[1] - p[0]);
    let (s1, d1) = (p[2] + p[3], p[3] - p[2]);
    let (s2, d2) = (p[4] + p[5], p[5] - p[4]);
    let (s3, d3) = (p[6] + p[7], p[7] - p[6]);
    Modes {
        u: (d0 + d1 + d2 + d3) * gu,
        v: (s1 - s0 + s3 - s2) * gv,
        w: (s2 + s3 - s0 - s1) * gw,
        uv: d1 - d0 + d3 - d2,
        uw: d2 + d3 - d0 - d1,
        vw: s3 - s2 - s1 + s0,
        wp: d3 - d2 - d1 + d0,
    }
}

/// Place of corner c of quadrant q among the nodes of a slab.
const fn corners() -> [[usize; 8]; 4] {
    let mut out = [[0; 8]; 4];
    let mut q = 0;
    while q < 4 {
        let mut c = 0;
        while c < 8 {
            out[q][c] = 9 * (c & 1) + (q & 1) + ((c >> 1) & 1) + 3 * ((q >> 1) + (c >> 2));
            c += 1;
        }
        q += 1;
    }
    out
}
const CORNERS: [[usize; 8]; 4] = corners();

/// What stays the same for four slabs during a picture.
pub struct Batch {
    pub slab: [usize; 4],
    pub base: [usize; 4],
    g: [V; 3],
    most: V,
    side: V,
    volume: V,
}

impl Batch {
    pub fn new(slab: [usize; 4], slabs: &[Slab]) -> Batch {
        let pick = |f: fn(&Slab) -> f32| V::new(f(&slabs[slab[0]]), f(&slabs[slab[1]]), f(&slabs[slab[2]]), f(&slabs[slab[3]]));
        let quarter = V::splat(0.25);
        let g = [quarter / pick(|s| s.size[0]), quarter / pick(|s| s.size[1]), quarter / pick(|s| s.size[2])];
        Batch {
            slab,
            base: slab.map(|s| slabs[s].base as usize),
            g,
            most: g[0].max(g[1]).max(g[2]),
            side: (g[0] + g[1] + g[2]) * (1.0 / 3.0),
            volume: pick(|s| s.volume),
        }
    }
}

pub unsafe fn sweep(b: &Batch, q: usize, x: *mut V, prev: *const V, creep: *mut [V; 8], s: &Stiffness, dt: f32) {
    unsafe {
        let (one, half, third) = (V::splat(1.0), V::splat(0.5), V::splat(1.0 / 3.0));
        let (shear, bulk) = (V::splat(s.shear), V::splat(s.bulk));
        let delayed = V::splat(2.0 * s.slow);
        let follow = V::splat(dt / CREEP_TIME);
        let viscous = V::splat(2.0 * s.viscosity / dt);
        let half_viscous = viscous * half;
        let shear_viscous = shear + viscous;

        let mut p = [[V::ZERO; 8]; 3];
        let mut r = [[V::ZERO; 8]; 3];
        let mut inverse = [V::ZERO; 8];
        let (mut total, mut heaviest) = (V::ZERO, V::ZERO);
        for c in 0..8 {
            let at = b.base.map(|n| n + CORNERS[q][c]);
            let [px, py, pz, w] = transpose(at.map(|n| *x.add(n)));
            let [rx, ry, rz, _] = transpose(at.map(|n| *prev.add(n)));
            (p[0][c], p[1][c], p[2][c]) = (px, py, pz);
            (r[0][c], r[1][c], r[2][c]) = (rx, ry, rz);
            inverse[c] = w;
            total += w;
            heaviest = heaviest.max(w);
        }
        // Uneven node masses couple the modes; this bound keeps the simultaneous mode update stable.
        let weight = total.max(heaviest * 4.5);
        let [gu, gv, gw] = b.g;
        let load = b.volume * (dt * dt);
        let beta = load * weight;
        let den = one + beta * b.most * b.most * (V::splat(2.0 * s.shear + 2.0 * s.slow) + viscous);
        let beta_bulk = beta * bulk;
        let (gu2, gv2, gw2) = (gu * gu, gv * gv, gw * gw);
        let q4 = b.side * b.side * load * 4.0;
        let qw = q4 * weight;

        let (fx, fy, fz) = (modes(&p[0], gu, gv, gw), modes(&p[1], gu, gv, gw), modes(&p[2], gu, gv, gw));
        let (gx, gy, gz) = (modes(&r[0], gu, gv, gw), modes(&r[1], gu, gv, gw), modes(&r[2], gu, gv, gw));

        let cux = fy.v * fz.w - fz.v * fy.w;
        let cuy = fz.v * fx.w - fx.v * fz.w;
        let cuz = fx.v * fy.w - fy.v * fx.w;
        let cvx = fy.w * fz.u - fz.w * fy.u;
        let cvy = fz.w * fx.u - fx.w * fz.u;
        let cvz = fx.w * fy.u - fy.w * fx.u;
        let cwx = fy.u * fz.v - fz.u * fy.v;
        let cwy = fz.u * fx.v - fx.u * fz.v;
        let cwz = fx.u * fy.v - fy.u * fx.v;
        let det = fx.u * cux + fy.u * cuy + fz.u * cuz;
        let cof_norm = (cux * cux + cuy * cuy + cuz * cuz) * gu2
            + (cvx * cvx + cvy * cvy + cvz * cvz) * gv2
            + (cwx * cwx + cwy * cwy + cwz * cwz) * gw2;

        let suu = fx.u * fx.u + fy.u * fy.u + fz.u * fz.u;
        let svv = fx.v * fx.v + fy.v * fy.v + fz.v * fz.v;
        let sww = fx.w * fx.w + fy.w * fy.w + fz.w * fz.w;
        let suv = fx.u * fx.v + fy.u * fy.v + fz.u * fz.v;
        let suw = fx.u * fx.w + fy.u * fy.w + fz.u * fz.w;
        let svw = fx.v * fx.w + fy.v * fy.w + fz.v * fz.w;
        let soften = one / one.max((suu + svv + sww) * third);
        let vis = half_viscous * soften;
        let lag = delayed * soften;

        let lag_at = |lane: usize| creep.add(b.slab[lane]).cast::<V>().add(2 * q);
        let [kuu, kvv, kww, kuv] = transpose([*lag_at(0), *lag_at(1), *lag_at(2), *lag_at(3)]);
        let [kuw, kvw, _, _] = transpose([*lag_at(0).add(1), *lag_at(1).add(1), *lag_at(2).add(1), *lag_at(3).add(1)]);
        let luu = half * (suu - one) - kuu;
        let lvv = half * (svv - one) - kvv;
        let lww = half * (sww - one) - kww;
        let luv = half * suv - kuv;
        let luw = half * suw - kuw;
        let lvw = half * svw - kvw;
        let near = transpose([kuu + luu * follow, kvv + lvv * follow, kww + lww * follow, kuv + luv * follow]);
        let far = transpose([kuw + luw * follow, kvw + lvw * follow, V::ZERO, V::ZERO]);
        for lane in 0..4 {
            *lag_at(lane) = near[lane];
            *lag_at(lane).add(1) = far[lane];
        }

        let euu = (suu - gx.u * gx.u - gy.u * gy.u - gz.u * gz.u) * vis + luu * lag;
        let evv = (svv - gx.v * gx.v - gy.v * gy.v - gz.v * gz.v) * vis + lvv * lag;
        let eww = (sww - gx.w * gx.w - gy.w * gy.w - gz.w * gz.w) * vis + lww * lag;
        let euv = (suv - gx.u * gx.v - gy.u * gy.v - gz.u * gz.v) * vis + luv * lag;
        let euw = (suw - gx.u * gx.w - gy.u * gy.w - gz.u * gz.w) * vis + luw * lag;
        let evw = (svw - gx.v * gx.w - gy.v * gy.w - gz.v * gz.w) * vis + lvw * lag;

        let pressure = bulk * (det - one) - shear;
        let stress = |f: V, cof: V, u: V, a: V, v: V, b: V, w: V, d: V| shear * f + pressure * cof + u * a + v * b + w * d;
        let pux = stress(fx.u, cux, fx.u, euu, fx.v, euv, fx.w, euw);
        let puy = stress(fy.u, cuy, fy.u, euu, fy.v, euv, fy.w, euw);
        let puz = stress(fz.u, cuz, fz.u, euu, fz.v, euv, fz.w, euw);
        let pvx = stress(fx.v, cvx, fx.u, euv, fx.v, evv, fx.w, evw);
        let pvy = stress(fy.v, cvy, fy.u, euv, fy.v, evv, fy.w, evw);
        let pvz = stress(fz.v, cvz, fz.u, euv, fz.v, evv, fz.w, evw);
        let pwx = stress(fx.w, cwx, fx.u, euw, fx.v, evw, fx.w, eww);
        let pwy = stress(fy.w, cwy, fy.u, euw, fy.v, evw, fy.w, eww);
        let pwz = stress(fz.w, cwz, fz.u, euw, fz.v, evw, fz.w, eww);

        let along = (pux * cux + puy * cuy + puz * cuz) * gu2
            + (pvx * cvx + pvy * cvy + pvz * cvz) * gv2
            + (pwx * cwx + pwy * cwy + pwz * cwz) * gw2;
        let relief = (beta_bulk * along) / (den + beta_bulk * cof_norm);
        let k = -load / den;
        let (ku, kv, kw) = (k * gu, k * gv, k * gw);

        let folding = (fx.uv * fx.uv + fy.uv * fy.uv + fz.uv * fz.uv + fx.uw * fx.uw + fy.uw * fy.uw + fz.uw * fz.uw
            + fx.vw * fx.vw + fy.vw * fy.vw + fz.vw * fz.vw + fx.wp * fx.wp + fy.wp * fy.wp + fz.wp * fz.wp)
            * b.side
            * b.side;
        // Without this a crumpled scrap has a second resting shape, with inverted corners and a sound mean gradient.
        let unfold = V::splat(UNFOLDING) * folding * folding;
        let steep = unfold * STEEPER;
        let bend = -(q4 * (V::splat(BENDING) + unfold)) / (one + qw * (V::splat(BENDING) + steep) * shear_viscous);
        let warp = -(q4 * (V::splat(WARPING) + unfold)) / (one + qw * (V::splat(WARPING) + steep) * shear_viscous);

        let moved = |p: &[V; 8], f: &Modes, g: &Modes, pu: V, pv: V, pw: V| -> [V; 8] {
            let hourglass = |by: V, h: V, i: V| by * (shear * h + viscous * (h - i));
            let uv = hourglass(bend, f.uv, g.uv);
            let uw = hourglass(bend, f.uw, g.uw);
            let vw = hourglass(bend, f.vw, g.vw);
            let wp = hourglass(warp, f.wp, g.wp);
            let (lu, lv, lc) = (pu - uw, pv - vw, uv - wp);
            let (hu, hv, hc) = (pu + uw, pv + vw, uv + wp);
            let i = &inverse;
            [
                p[0] + i[0] * (lc - lu - lv - pw),
                p[1] + i[1] * (lu - lv - lc - pw),
                p[2] + i[2] * (lv - lu - lc - pw),
                p[3] + i[3] * (lu + lv + lc - pw),
                p[4] + i[4] * (hc - hu - hv + pw),
                p[5] + i[5] * (hu - hv - hc + pw),
                p[6] + i[6] * (hv - hu - hc + pw),
                p[7] + i[7] * (hu + hv + hc + pw),
            ]
        };
        let nx = moved(&p[0], &fx, &gx, (pux - relief * cux) * ku, (pvx - relief * cvx) * kv, (pwx - relief * cwx) * kw);
        let ny = moved(&p[1], &fy, &gy, (puy - relief * cuy) * ku, (pvy - relief * cvy) * kv, (pwy - relief * cwy) * kw);
        let nz = moved(&p[2], &fz, &gz, (puz - relief * cuz) * ku, (pvz - relief * cvz) * kv, (pwz - relief * cwz) * kw);
        for c in 0..8 {
            let row = transpose([nx[c], ny[c], nz[c], inverse[c]]);
            for lane in 0..4 {
                *x.add(b.base[lane] + CORNERS[q][c]) = row[lane];
            }
        }
    }
}
