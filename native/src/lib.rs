//! The solver of Jelly Lab for a snake. Everything is a chain of slices, nine nodes each in a square of three by
//! three, with four cells between one slice and the next. Chain 0 is the snake, the others are the fruit and the
//! pieces after the end. TypeScript fills the lists before each picture, and `run` takes the substeps.
#![no_std]
#![allow(static_mut_refs)]

mod cells;
mod lane;
mod press;
mod skin;

use cells::Batch;
use core::mem::MaybeUninit;
use lane::V;
use press::{Blend, Section, blends, highest};

const SLICES: usize = 760;
const NODES: usize = 9 * SLICES;
const CHAINS: usize = 144;
const PAIRS: usize = 1200;
const TOUCHES: usize = 48;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Slab {
    /// Its first node. The next slice follows nine nodes later.
    pub base: u32,
    /// Volume of the jelly in one of its four cells.
    pub volume: f32,
    /// Edges of a cell at rest: along, across, up.
    pub size: [f32; 3],
}

/// Where a slice is led to, from the last picture to this one.
#[repr(C)]
#[derive(Clone, Copy)]
struct Guide {
    from: [f32; 2],
    to: [f32; 2],
    /// Direction across the snake here.
    across: [f32; 2],
    /// Pull per distance sideways and along, and how much of the speed it takes.
    side: f32,
    along: f32,
    damp: f32,
    /// From this distance on the pull grows quickly.
    limit: f32,
    /// More of what a bend does anyway.
    push: [f32; 2],
    /// Pull that keeps the upper side up.
    upright: f32,
    up: f32,
    unused: [f32; 2],
}

#[repr(C)]
#[derive(Clone, Copy)]
struct Chain {
    first: u32,
    slices: u32,
    grip: f32,
    /// Share of the fall that it feels.
    weight: f32,
}

#[repr(C)]
pub struct Stiffness {
    pub shear: f32,
    pub bulk: f32,
    pub viscosity: f32,
    pub slow: f32,
}

#[repr(C)]
struct Settings {
    stiffness: Stiffness,
    fall: f32,
    /// Half width, half depth and radius of the corners of the dish.
    dish: [f32; 3],
    chains: u32,
    slabs: u32,
    /// Slices of the snake between two places that can touch.
    gap: u32,
    /// How far away another coil may be to be looked at.
    near: f32,
    /// Grip of coil on coil.
    rub: f32,
    head_from: [f32; 4],
    head_to: [f32; 4],
    /// 1 while the head is led.
    led: u32,
    touches: u32,
}

#[derive(Clone, Copy)]
struct Pair {
    section: u32,
    other: u32,
}

static mut X: [V; NODES] = [V::ZERO; NODES];
static mut PREV: [V; NODES] = [V::ZERO; NODES];
static mut SPEED: [V; NODES] = [V::ZERO; NODES];
static mut SLABS: [Slab; SLICES] = [Slab { base: 0, volume: 0.0, size: [1.0; 3] }; SLICES];
static mut CREEP: [[V; 8]; SLICES] = [[V::ZERO; 8]; SLICES];
static mut GUIDES: [Guide; SLICES] = unsafe { core::mem::zeroed() };
static mut LIST: [Chain; CHAINS] = [Chain { first: 0, slices: 0, grip: 0.0, weight: 1.0 }; CHAINS];
static mut SETTINGS: Settings = unsafe { core::mem::zeroed() };
static mut TOUCH: [[f32; 5]; TOUCHES] = [[0.0; 5]; TOUCHES];
static mut BATCHES: [MaybeUninit<Batch>; SLICES] = [const { MaybeUninit::uninit() }; SLICES];
static mut BLEND: [Blend; 3] = [[[V::ZERO; 4]; 9]; 3];
static mut NEAR: [Pair; PAIRS] = [Pair { section: 0, other: 0 }; PAIRS];
static mut FRUITS: [Pair; PAIRS] = [Pair { section: 0, other: 0 }; PAIRS];

/// Good to 1e-7 where it is used, a few turns around 0.
fn sin(a: f32) -> f32 {
    use core::f32::consts::{PI, TAU};
    let mut a = a;
    while a > PI {
        a -= TAU;
    }
    while a < -PI {
        a += TAU;
    }
    let (mut term, mut sum) = (a, a);
    for k in 1..10 {
        term *= -a * a / ((2 * k) * (2 * k + 1)) as f32;
        sum += term;
    }
    sum
}

/// Addresses of the lists, for src/body/kernel.ts.
#[unsafe(no_mangle)]
pub extern "C" fn address(of: u32) -> usize {
    unsafe {
        match of {
            0 => X.as_ptr() as usize,
            1 => PREV.as_ptr() as usize,
            2 => SPEED.as_ptr() as usize,
            3 => SLABS.as_ptr() as usize,
            4 => CREEP.as_ptr() as usize,
            5 => GUIDES.as_ptr() as usize,
            6 => LIST.as_ptr() as usize,
            7 => &raw const SETTINGS as usize,
            8 => TOUCH.as_ptr() as usize,
            _ => skin::address(of - 9),
        }
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn prepare() {
    unsafe { BLEND = blends(sin) }
}

fn section(chain: &Chain, index: usize) -> Section {
    let first = 9 * chain.first as usize;
    let last = chain.slices as usize - 1;
    let at = |a: usize, b: usize, t: f32, kind: usize| Section { a: first + 9 * a, b: first + 9 * b, t, kind };
    match index {
        0 => at(0, 1, 0.0, 2),
        1 => at(0, 1, 0.5, 1),
        i if i == last + 2 => at(last - 1, last, 1.0, 2),
        i if i == last + 1 => at(last - 1, last, 0.5, 1),
        i => at(i - 1, i, 0.0, 0),
    }
}

fn touch(at: V, speed: f32, against: f32) {
    unsafe {
        let n = SETTINGS.touches as usize;
        if n < TOUCHES {
            TOUCH[n] = [at.x(), at.y(), at.z(), speed, against];
            SETTINGS.touches += 1;
        }
    }
}

fn length(a: V) -> f32 {
    V::splat(a.dot(a)).sqrt().x()
}

/// Distance to the rim, negative inside, and the way out.
fn rim(at: V) -> (f32, V) {
    unsafe {
        let [w, d, c] = SETTINGS.dish;
        let (sx, sz) = (if at.x() < 0.0 { -1.0 } else { 1.0 }, if at.z() < 0.0 { -1.0 } else { 1.0 });
        let (qx, qz) = (at.x() * sx - (w - c), at.z() * sz - (d - c));
        if qx > 0.0 && qz > 0.0 {
            let far = length(V::new(qx, 0.0, qz, 0.0)).max(1e-6);
            (far - c, V::new(sx * qx / far, 0.0, sz * qz / far, 0.0))
        } else if qx > qz {
            (qx - c, V::new(sx, 0.0, 0.0, 0.0))
        } else {
            (qz - c, V::new(0.0, 0.0, sz, 0.0))
        }
    }
}

/// Which places of the snake may touch another coil, and which pieces another piece, until the next picture.
unsafe fn search() -> (usize, usize) {
    unsafe {
        let snake = LIST[0];
        let n = snake.slices as usize;
        let mut found = 0;
        let near = SETTINGS.near * SETTINGS.near;
        let gap = SETTINGS.gap as usize;
        if n > gap {
            for index in 0..n + 2 {
                let own = section(&snake, index);
                let c = own.middle(X.as_ptr());
                let i = index.saturating_sub(1).min(n - 1);
                let square = |j: usize| {
                    let d = X[9 * (snake.first as usize + j) + 4] - c;
                    d.x() * d.x() + d.z() * d.z()
                };
                for (from, to) in [(0, i.saturating_sub(gap)), ((i + gap).min(n), n)] {
                    if from >= to {
                        continue;
                    }
                    let mut before = if from == 0 { f32::MAX } else { square(from - 1) };
                    let mut here = square(from);
                    for j in from..to {
                        let next = if j + 1 < n { square(j + 1) } else { f32::MAX };
                        if here < near && here <= before && here < next && found < PAIRS {
                            NEAR[found] = Pair { section: index as u32, other: j as u32 };
                            found += 1;
                        }
                        before = here;
                        here = next;
                    }
                }
            }
        }
        let mut loose = 0;
        let count = SETTINGS.chains as usize;
        for a in 1..count {
            for b in a + 1..count {
                if LIST[a].slices == 0 || LIST[b].slices == 0 {
                    continue;
                }
                let d = X[9 * (LIST[a].first as usize + 1) + 4] - X[9 * (LIST[b].first as usize + 1) + 4];
                if d.dot(d) < 2.6 && loose < PAIRS {
                    FRUITS[loose] = Pair { section: a as u32, other: b as u32 };
                    loose += 1;
                }
            }
        }
        (found, loose)
    }
}

/// Presses two lists of sections against the plane between them, and each gives as much as the other.
unsafe fn between(ours: &[Section], theirs: &[Section], n: V, against: f32) {
    unsafe {
        let x = X.as_mut_ptr();
        let mut far = f32::MIN;
        let mut back = f32::MIN;
        let mut ours_at = [[V::ZERO; 4]; 5];
        let mut theirs_at = [[V::ZERO; 4]; 5];
        for (s, h) in ours.iter().zip(&mut ours_at) {
            *h = s.heights(x, n, &BLEND);
            far = far.max(highest(h));
        }
        for (s, h) in theirs.iter().zip(&mut theirs_at) {
            *h = s.heights(x, -n, &BLEND);
            back = back.max(highest(h));
        }
        if far + back <= 0.0 {
            return;
        }
        let plane = 0.5 * (far - back);
        let mut push = [0.0f32; 2];
        for (s, h) in ours.iter().zip(&ours_at) {
            push[0] += s.answer(x, h, plane, &BLEND).map_or(0.0, |a| a.push);
        }
        for (s, h) in theirs.iter().zip(&theirs_at) {
            push[1] += s.answer(x, h, -plane, &BLEND).map_or(0.0, |a| a.push);
        }
        if push[0] <= 0.0 || push[1] <= 0.0 {
            return;
        }
        let mean = 0.5 * (push[0] + push[1]);
        let mut speed = 0.0;
        for (list, at, n, plane, share) in [(ours, &ours_at, n, plane, mean / push[0]), (theirs, &theirs_at, -n, -plane, mean / push[1])] {
            for (s, h) in list.iter().zip(at) {
                if let Some(answer) = s.answer(x, h, plane, &BLEND) {
                    speed += s.mean(|i| SPEED[i], &answer).dot(n);
                    s.give(x, n, &answer, share.min(2.0));
                    if SETTINGS.rub > 0.0 {
                        s.rub(x, PREV.as_ptr(), n, &answer, SETTINGS.rub);
                    }
                }
            }
        }
        if speed > 0.5 {
            touch((ours[0].middle(x) + theirs[0].middle(x)) * 0.5, speed, against);
        }
    }
}

unsafe fn coils(found: usize) {
    unsafe {
        let snake = LIST[0];
        let first = 9 * snake.first as usize;
        let n = snake.slices as usize;
        for pair in &mut NEAR[..found] {
            let own = section(&snake, pair.section as usize);
            let c = own.middle(X.as_ptr());
            let centre = |j: usize| X[first + 9 * j + 4];
            // The nearest place on the two lengths that meet at the nearest slice.
            let mut best = (f32::MAX, 0, 0.0);
            let j = pair.other as usize;
            for a in [j.saturating_sub(1), j] {
                if a + 1 >= n {
                    continue;
                }
                let (p, q) = (centre(a), centre(a + 1));
                let (way, to) = (q - p, c - p);
                let t = ((way.x() * to.x() + way.z() * to.z()) / (way.x() * way.x() + way.z() * way.z()).max(1e-9)).clamp(0.0, 1.0);
                let d = to - way * t;
                let square = d.x() * d.x() + d.z() * d.z();
                if square < best.0 {
                    best = (square, a, t);
                }
            }
            let (_, a, t) = best;
            if best.0 > SETTINGS.near * SETTINGS.near {
                continue;
            }
            pair.other = if t > 0.5 { a + 1 } else { a } as u32;
            let u = (a as f32 + t).min((n - 1) as f32 - a as f32 - t);
            let kind = if u < 0.3 { 2 } else if u < 0.7 { 1 } else { 0 };
            let other = Section { a: first + 9 * a, b: first + 9 * (a + 1), t, kind };
            // What is between two coils stands upright, so that none climbs on top of the other.
            let d = (other.middle(X.as_ptr()) - c) * V::new(1.0, 0.0, 1.0, 0.0);
            let far = length(d);
            if far > 1e-4 {
                between(&[own], &[other], d * (1.0 / far), 2.0);
            }
        }
    }
}

unsafe fn pieces(loose: usize) {
    unsafe {
        for pair in &FRUITS[..loose] {
            let (a, b) = (LIST[pair.section as usize], LIST[pair.other as usize]);
            let all = |c: &Chain| -> [Section; 5] { core::array::from_fn(|i| section(c, i)) };
            let d = (X[9 * (b.first as usize + 1) + 4] - X[9 * (a.first as usize + 1) + 4]) * V::new(1.0, 1.0, 1.0, 0.0);
            let far = length(d);
            if far > 1e-4 {
                between(&all(&a), &all(&b), d * (1.0 / far), 3.0);
            }
        }
    }
}

unsafe fn ground(chain: &Chain) {
    unsafe {
        let x = X.as_mut_ptr();
        for index in 0..chain.slices as usize + 2 {
            let s = section(chain, index);
            let mut lowest = V::splat(f32::MAX);
            for k in 0..3 {
                lowest = lowest.min((*x.add(s.a + k)).min(*x.add(s.b + k)));
            }
            let c = s.middle(x);
            if lowest.y() < 0.02 || chain.grip > 0.0 {
                let down = V::new(0.0, -1.0, 0.0, 0.0);
                if let Some(answer) = s.answer(x, &s.heights(x, down, &BLEND), 0.0, &BLEND) {
                    let speed = s.mean(|i| SPEED[i], &answer).dot(down);
                    if speed > 1.5 {
                        touch(c, speed, 0.0);
                    }
                    s.give(x, down, &answer, 1.0);
                    if chain.grip > 0.0 {
                        s.rub(x, PREV.as_ptr(), down, &answer, chain.grip);
                    }
                }
            }
            let (far, out) = rim(c);
            if far > -1.3 || chain.grip > 0.0 {
                // What flies stays further inside the higher it is, because one looks from above.
                let lean = if chain.grip > 0.0 { 0.25 * (c.y() - 0.6).max(0.0) } else { 0.0 };
                let plane = c.dot(out) - far - lean;
                if let Some(answer) = s.answer(x, &s.heights(x, out, &BLEND), plane, &BLEND) {
                    let speed = s.mean(|i| SPEED[i], &answer).dot(out);
                    if speed > 0.7 {
                        touch(c, speed, 1.0);
                    }
                    s.give(x, out, &answer, 1.0);
                }
            }
        }
    }
}

/// The snake stays on the table: above this height it is pulled down the harder the higher.
const HIGH: f32 = 0.9;
const DOWN: f32 = 260.0;

unsafe fn lead(slice: usize, part: f32, dt: f32, fall: f32) {
    unsafe {
        let g = &GUIDES[slice];
        let first = 9 * slice;
        let (mut at, mut speed, mut mass) = (V::ZERO, V::ZERO, 0.0);
        for i in first..first + 9 {
            let m = 1.0 / X[i].w();
            at += X[i] * m;
            speed += SPEED[i] * m;
            mass += m;
        }
        let (at, speed) = (at * (1.0 / mass), speed * (1.0 / mass));
        let goal = [g.from[0] + (g.to[0] - g.from[0]) * part, g.from[1] + (g.to[1] - g.from[1]) * part];
        let off = [goal[0] - at.x(), goal[1] - at.z()];
        let far = (off[0] * off[0] + off[1] * off[1]) / (g.limit * g.limit);
        let more = 1.0 + far * far;
        let most = 0.3 / (dt * dt);
        let (side, along) = ((g.side * more).min(most), (g.along * more).min(most));
        let [ax, az] = g.across;
        let sideways = off[0] * ax + off[1] * az;
        let ahead = [off[0] - sideways * ax, off[1] - sideways * az];
        let push = V::new(
            sideways * ax * side + ahead[0] * along - speed.x() * g.damp + g.push[0],
            g.up - fall - if g.upright > 0.0 { DOWN * (at.y() - HIGH).max(0.0) } else { 0.0 },
            sideways * az * side + ahead[1] * along - speed.z() * g.damp + g.push[1],
            0.0,
        );
        // The upper row against the lower one: how far the snake has rolled to its side.
        let lean = (0..3).fold(V::ZERO, |sum, k| sum + X[first + 6 + k] - X[first + k]) * (1.0 / 3.0);
        let rolling = (0..3).fold(V::ZERO, |sum, k| sum + SPEED[first + 6 + k] - SPEED[first + k]) * (1.0 / 3.0);
        let back = (lean.x() * ax + lean.z() * az) * g.upright + (rolling.x() * ax + rolling.z() * az) * 0.2 * g.upright.min(20.0);
        let upper = V::new(-0.5 * back * ax, 0.0, -0.5 * back * az, 0.0);
        for k in 0..9 {
            let row = (k / 3) as f32 - 1.0;
            let i = first + k;
            PREV[i] = X[i];
            SPEED[i] += (push + upper * row) * dt;
            X[i] += SPEED[i] * V::new(dt, dt, dt, 0.0);
        }
    }
}

unsafe fn shift(slice: usize, x: f32, z: f32) {
    unsafe {
        for i in 9 * slice..9 * slice + 9 {
            X[i] += V::new(x, 0.0, z, 0.0);
        }
    }
}

/// The head is where the hand has it, to the last bit. It is turned with the heading, softly enough to be pushed in and to shiver.
unsafe fn hold_head(part: f32) {
    unsafe {
        let s = &SETTINGS;
        let [cx, cz, ax, az]: [f32; 4] = core::array::from_fn(|k| s.head_from[k] + (s.head_to[k] - s.head_from[k]) * part);
        let first = LIST[0].first as usize;
        // The middle of the points on the skin, which is what one sees: corners, edges and middle of the nine nodes.
        const SKIN: [f32; 3] = [0.03125, 0.1875, 0.125];
        let mean = |slice: usize| (0..9).fold(V::ZERO, |sum, k| sum + X[9 * slice + k] * SKIN[if k == 4 { 2 } else { k % 2 }]);
        for (slice, turn, slide) in [(0, 0.10, 0.03), (1, 0.16, 0.16), (2, 0.05, 0.02)] {
            let n = 9 * (first + slice);
            let half = SLABS[first + slice.max(1) - 1].size[1];
            let behind = (slice as f32 - 1.0) * 0.5;
            for k in 0..9 {
                let across = ((k % 3) as f32 - 1.0) * half;
                let (dx, dz) = (cx - ax * behind - az * across - X[n + k].x(), cz - az * behind + ax * across - X[n + k].z());
                let ahead = (dx * ax + dz * az) * slide;
                let aside = (dz * ax - dx * az) * turn;
                X[n + k] += V::new(ahead * ax - aside * az, 0.0, ahead * az + aside * ax, 0.0);
            }
        }
        // And this blend, see `smooth` in src/body/shape.ts.
        let c = (mean(first) + mean(first + 1) * 4.0 + mean(first + 2)) * (1.0 / 6.0);
        for slice in 0..3 {
            shift(first + slice, cx - c.x(), cz - c.z());
        }
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn run(steps: u32, dt: f32) {
    unsafe {
        let chains = SETTINGS.chains as usize;
        SETTINGS.touches = 0;
        let mut batches = 0;
        // Slabs that share no slice go four at a time. TypeScript lists them in that order.
        for four in 0..SETTINGS.slabs as usize / 4 {
            BATCHES[batches].write(Batch::new([0, 1, 2, 3].map(|k| ORDER[4 * four + k] as usize), &SLABS));
            batches += 1;
        }
        let (found, loose) = search();
        for step in 0..steps {
            let part = (step + 1) as f32 / steps as f32;
            for chain in &LIST[..chains] {
                for slice in chain.first..chain.first + chain.slices {
                    lead(slice as usize, part, dt, SETTINGS.fall * chain.weight);
                }
            }
            for k in 0..batches {
                // To and fro, so that neither end nor side is preferred.
                let b = BATCHES[if step & 1 == 0 { k } else { batches - 1 - k }].assume_init_ref();
                for q in 0..4 {
                    cells::sweep(b, if step & 1 == 0 { q } else { 3 - q }, X.as_mut_ptr(), PREV.as_ptr(), CREEP.as_mut_ptr(), &SETTINGS.stiffness, dt);
                }
            }
            coils(found);
            pieces(loose);
            for chain in &LIST[..chains] {
                if chain.slices > 0 {
                    ground(chain);
                }
            }
            if SETTINGS.led != 0 {
                hold_head(part);
            }
            for chain in &LIST[..chains] {
                let first = 9 * chain.first as usize;
                let most = if chain.grip > 0.0 { LOOSE } else { MOST };
                for i in first..first + 9 * chain.slices as usize {
                    let v = (X[i] - PREV[i]) * V::new(1.0 / dt, 1.0 / dt, 1.0 / dt, 0.0);
                    let fast = v.dot(v);
                    SPEED[i] = if fast < most * most { v } else if fast.is_finite() { v * (most / length(v)) } else { V::ZERO };
                }
            }
        }
    }
}

/// Nothing is ever faster than this, in widths a second.
const MOST: f32 = 60.0;
/// And no fruit or piece faster than this.
const LOOSE: f32 = 22.0;

pub static mut ORDER: [u32; 2 * SLICES] = [0; 2 * SLICES];
