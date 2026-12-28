//! The juice inside the snake, on the straight snake at rest.
//!
//! Along the body its surface is shallow water, and leans sideways like a pendulum. Seen from above it carries colours. Their
//! flow is made of two shapes across the body, each with a strength that changes along it: a jet, forward in the middle and
//! back at the walls, and rolls that take turns. Both come from a stream function, so nothing is squeezed together.
//! A colour is not mixed but has a share of each place, and the largest share grows until it has the place for itself.

use crate::lane::{Four, V, sqrt};
use core::ptr::addr_of_mut;

pub const PER: usize = 12;
pub const REACH: usize = 128;
pub const COLUMNS: usize = PER * REACH;
pub const LANES: usize = 16;
pub const ROW_PER: usize = 8;
pub const ROWS: usize = ROW_PER * REACH;
pub const MOST_LUMPS: usize = 16;
pub const MOST_BUBBLES: usize = 160;
const CELLS: usize = COLUMNS * LANES;

/// How fast waves run along, in widths a second.
const WAVE: f32 = 11.0;
const WAVE_FADES: f32 = 1.5;
/// How fast it swings sideways, and what part of a swing is lost in a radian.
const SWING: f32 = 6.2831853 * 2.4;
const LOST: f32 = 0.085;
/// Neighbours along the body take each other along.
const TOGETHER: f32 = 9.0;
/// Seconds that a jet and the rolls last.
const JET_LASTS: f32 = 0.42;
const ROLL_LASTS: f32 = 1.0;
/// How quickly the largest share takes a place.
const GREED: f32 = 6.0;
/// How much more a colour is worth where it belongs, once it is calm.
const HOME: f32 = 2.2;
const SEED: f32 = 0.25;

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Lump {
    pub at: f32,
    /// Where it was before this step.
    pub was: f32,
    pub radius: f32,
    /// `RAINBOW` for all of them, and `LIGHT` for a wave without any.
    pub colour: i32,
    pub phase: f32,
    /// 1 for the big ones, and more for the wave of a new best.
    pub big: f32,
}
const RAINBOW: i32 = 8;
const LIGHT: i32 = 9;

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Bubble {
    pub at: f32,
    pub up: f32,
    pub across: f32,
    pub radius: f32,
}

#[repr(C, align(64))]
pub struct Inner {
    // What TypeScript sees.
    pub dye: [[u8; 4]; CELLS],
    pub wave: [[f32; 4]; ROWS],
    pub bubble: [Bubble; MOST_BUBBLES],
    pub lump: [Lump; MOST_LUMPS],
    /// Of each colour.
    pub palette: [[f32; 4]; 8],
    /// Colour of each width.
    pub worn: [u8; REACH],
    /// Which width a cell takes its colour from.
    pub owner: [u8; CELLS],
    /// Sideways acceleration at each row, towards across > 0, already between -1 and 1.
    pub sway: [f32; ROWS],

    height: [f32; ROWS],
    along: [f32; ROWS + 1],
    lean: [f32; ROWS],
    swing: [f32; ROWS],
    jet: [f32; ROWS],
    roll: [f32; ROWS],
    foam: [f32; ROWS],
    next: [f32; ROWS],

    share: [[V; 2]; CELLS],
    was: [[V; 2]; CELLS],
    fresh: [f32; CELLS],
    fresh_was: [f32; CELLS],
    drift: [[f32; 2]; MOST_BUBBLES],
    age: [f32; MOST_BUBBLES],
    bubbles: usize,
    seed: u32,
    kinds: usize,
    /// Seconds since anything has stirred the colours.
    quiet: f32,
    clock: f32,
}

static mut INNER: Inner = unsafe { core::mem::zeroed() };
fn inner() -> &'static mut Inner {
    unsafe { &mut *addr_of_mut!(INNER) }
}

macro_rules! addresses {
    ($($name:ident = $field:ident),*) => { $(
        #[unsafe(no_mangle)]
        pub extern "C" fn $name() -> *const u8 {
            addr_of_mut!(inner().$field) as *const u8
        }
    )* };
}
addresses!(inner_dye = dye, inner_wave = wave, inner_bubble = bubble, inner_lump = lump, inner_palette = palette, inner_worn = worn, inner_owner = owner, inner_sway = sway);

/// Good to 0.001 everywhere.
pub fn sin(x: f32) -> f32 {
    let turns = x * (1.0 / 6.2831853);
    let down = turns as i32 as f32 - if turns < 0.0 { 1.0 } else { 0.0 };
    let p = 2.0 * (turns - down) - 1.0;
    let q = 4.0 * p * (1.0 - p.abs());
    -(0.225 * (q * q.abs() - q) + q)
}

/// How much of something is left after `dt`, if it lasts for so long.
fn left(dt: f32, lasts: f32) -> f32 {
    let x = dt / lasts;
    1.0 / (1.0 + x + 0.5 * x * x)
}

/// Across from -1 to 1 in the middle of a lane.
const fn lane(l: usize) -> f32 {
    (2 * l + 1) as f32 / LANES as f32 - 1.0
}

/// Everything calm, each colour where it belongs. The first `kinds` colours are in the rainbow.
#[unsafe(no_mangle)]
pub extern "C" fn inner_reset(kinds: usize) {
    let w = inner();
    w.kinds = kinds;
    w.quiet = 0.0;
    for c in 0..CELLS {
        w.share[c] = home(w, c);
    }
    for list in [&mut w.height, &mut w.lean, &mut w.swing, &mut w.jet, &mut w.roll, &mut w.foam] {
        list.fill(0.0);
    }
    w.along.fill(0.0);
    w.fresh.fill(0.0);
    w.bubbles = 0;
    w.seed |= 1;
    show(w, COLUMNS);
}

#[inline(always)]
fn home(w: &Inner, cell: usize) -> [V; 2] {
    one(w.worn[w.owner[cell] as usize] as usize)
}

/// All of a place for one colour.
#[inline(always)]
fn one(colour: usize) -> [V; 2] {
    const ONE: [V; 5] = [
        V(core::arch::wasm32::f32x4(1.0, 0.0, 0.0, 0.0)),
        V(core::arch::wasm32::f32x4(0.0, 1.0, 0.0, 0.0)),
        V(core::arch::wasm32::f32x4(0.0, 0.0, 1.0, 0.0)),
        V(core::arch::wasm32::f32x4(0.0, 0.0, 0.0, 1.0)),
        V::ZERO,
    ];
    if colour < 4 { [ONE[colour], V::ZERO] } else { [V::ZERO, ONE[colour & 3]] }
}

/// The colours of the body have changed.
#[unsafe(no_mangle)]
pub extern "C" fn inner_wake() {
    inner().quiet = 0.0;
}

/// Moves everything on. `length` is that of the snake, and with `heat` from 0 to 1 all of it runs faster.
#[unsafe(no_mangle)]
pub extern "C" fn inner_step(dt: f32, length: f32, lumps: usize, heat: f32) -> usize {
    let w = inner();
    let rows = (((length + 1.0) * ROW_PER as f32) as usize).clamp(ROW_PER, ROWS - 1);
    let columns = (((length + 1.0) * PER as f32) as usize).clamp(PER, COLUMNS);
    w.clock += dt;
    for l in 0..lumps {
        drive(w, w.lump[l], dt, rows, 1.0 + 0.5 * heat);
    }
    let steps = (dt * 200.0) as usize + 1;
    for _ in 0..steps {
        surface(w, dt / steps as f32, rows);
    }
    flow(w, dt, rows, heat);
    if lumps > 0 || (0..rows).any(|r| w.jet[r].abs() + w.roll[r].abs() > 0.15) {
        w.quiet = 0.0;
    }
    w.quiet += dt;
    let stirred = w.quiet < 4.0;
    if stirred {
        carry(w, dt, columns);
    }
    for l in 0..lumps {
        stain(w, w.lump[l], dt, columns);
    }
    if stirred {
        settle(w, dt, columns);
        show(w, columns);
    }
    float(w, dt, length);
    tell(w, rows);
    w.bubbles
}

/// A lump pushes the juice before it, drags a jet along behind, and leaves rolls that take turns.
fn drive(w: &mut Inner, lump: Lump, dt: f32, rows: usize, hot: f32) {
    let Lump { at, was, radius, phase, big, .. } = lump;
    let speed = ((at - was) / dt).clamp(0.0, 45.0);
    let strong = (1.0 + 0.6 * big) * hot;
    for r in 0..rows {
        let s = (r as f32 + 0.5) / ROW_PER as f32;
        let behind = at - s;
        if behind > -0.5 && behind < 5.0 {
            let much = if behind < 0.0 { 1.0 + 2.0 * behind } else { 1.0 - behind / 5.0 };
            w.jet[r] = w.jet[r].max(0.75 * hot * speed * much * much);
        }
        let d = (s - at) / (0.9 * radius + 0.25);
        if d * d < 1.0 {
            let near = (1.0 - d * d) * (1.0 - d * d);
            w.height[r] += (0.16 * strong * near - w.height[r]).max(0.0) * (dt * 30.0).min(1.0);
            w.foam[r] = w.foam[r].max(0.8 * near);
        }
        if s >= was && s < at {
            w.roll[r] = (w.roll[r] + 1.1 * strong * sin(s * 4.4 + phase) + 0.5 * strong * sin(s * 9.1 + 2.0 * phase)).clamp(-2.5, 2.5);
        }
    }
}

/// Waves along the body, and its lean across.
fn surface(w: &mut Inner, dt: f32, rows: usize) {
    let (push, keep) = (dt * WAVE * WAVE * ROW_PER as f32, left(dt, WAVE_FADES));
    for r in 1..rows {
        w.along[r] = (w.along[r] - push * (w.height[r] - w.height[r - 1])) * keep;
    }
    w.along[0] = 0.0;
    w.along[rows] = 0.0;
    for r in 0..rows {
        w.height[r] = (w.height[r] - dt * ROW_PER as f32 * (w.along[r + 1] - w.along[r])) * left(dt, 3.0);
    }
    let spring = SWING * SWING;
    for r in 0..rows {
        let before = w.lean[r.max(1) - 1];
        let after = w.lean[(r + 1).min(rows - 1)];
        let pull = -spring * (w.lean[r] + w.sway[r]) - 2.0 * LOST * SWING * w.swing[r] + TOGETHER * (ROW_PER * ROW_PER) as f32 * (before + after - 2.0 * w.lean[r]);
        w.swing[r] += pull * dt;
    }
    for r in 0..rows {
        w.lean[r] = (w.lean[r] + w.swing[r] * dt).clamp(-1.3, 1.3);
    }
}

/// How the jet and the rolls run on, spread and die away. What sloshes stirs a little.
fn flow(w: &mut Inner, dt: f32, rows: usize, heat: f32) {
    let (jet, roll, foam) = (left(dt, JET_LASTS), left(dt, ROLL_LASTS), left(dt, 0.7));
    for r in 0..rows {
        let s = r as f32 / ROW_PER as f32;
        w.jet[r] *= jet;
        w.roll[r] = w.roll[r] * roll + dt * (0.05 * w.swing[r] * sin(3.1 * s + 0.9 * w.clock) + 1.5 * heat * sin(2.3 * s - 2.0 * w.clock) * sin(0.9 * s + 1.1 * w.clock));
        w.foam[r] *= foam;
    }
    for list in [&mut w.jet, &mut w.roll] {
        for r in 0..rows {
            let (a, b) = (list[r.max(1) - 1], list[(r + 1).min(rows - 1)]);
            w.next[r] = 0.5 * list[r] + 0.25 * (a + b);
        }
        list[..rows].copy_from_slice(&w.next[..rows]);
    }
}

/// A list of the rows at a place along the body, and its slope there.
#[inline(always)]
fn at(list: &[f32; ROWS], s: f32) -> (f32, f32) {
    let u = (s * ROW_PER as f32 - 0.5).clamp(0.0, ROWS as f32 - 1.001);
    let r = u as usize;
    let (a, b) = (list[r], list[r + 1]);
    (a + (b - a) * (u - r as f32), (b - a) * ROW_PER as f32)
}

/// The speed at a place, along and across, in widths a second.
#[inline(always)]
fn speed([jet, jets]: [f32; 2], [roll, rolls]: [f32; 2], z: f32) -> [f32; 2] {
    let open = 1.0 - z * z;
    [jet * (1.0 - 3.0 * z * z) - 2.0 * roll * z, -0.5 * (jets * z + rolls) * open]
}

fn carry(w: &mut Inner, dt: f32, columns: usize) {
    unsafe {
        for c in 0..columns {
            let s = (c as f32 + 0.5) / PER as f32;
            let (jet, roll) = (at(&w.jet, s), at(&w.roll, s));
            let still = jet.0.abs() + roll.0.abs() + 0.2 * roll.1.abs() < 0.03;
            for l in 0..LANES {
                let k = c + COLUMNS * l;
                if still {
                    *w.was.get_unchecked_mut(k) = *w.share.get_unchecked(k);
                    *w.fresh_was.get_unchecked_mut(k) = *w.fresh.get_unchecked(k);
                    continue;
                }
                let [u, v] = speed([jet.0, jet.1], [roll.0, roll.1], lane(l));
                let x = (c as f32 - (u * dt * PER as f32).clamp(-12.0, 12.0)).max(0.0).min(columns as f32 - 1.001);
                let y = (l as f32 - (v * dt * LANES as f32).clamp(-6.0, 6.0)).max(0.0).min(LANES as f32 - 1.001);
                let (i, j) = (x as usize, y as usize);
                let (fx, fy) = (x - i as f32, y - j as f32);
                let from = i + COLUMNS * j;
                let weights = [(1.0 - fx) * (1.0 - fy), fx * (1.0 - fy), (1.0 - fx) * fy, fx * fy];
                let mut sum = [V::ZERO; 2];
                let mut fresh = 0.0;
                for (n, m) in [from, from + 1, from + COLUMNS, from + COLUMNS + 1].into_iter().zip(weights) {
                    let [a, b] = *w.share.get_unchecked(n);
                    sum[0] += a * m;
                    sum[1] += b * m;
                    fresh += *w.fresh.get_unchecked(n) * m;
                }
                *w.was.get_unchecked_mut(k) = sum;
                *w.fresh_was.get_unchecked_mut(k) = fresh;
            }
        }
    }
    core::mem::swap(&mut w.share, &mut w.was);
    core::mem::swap(&mut w.fresh, &mut w.fresh_was);
}

/// The fruit gives its colour to where it is, and a streak of it stays behind.
fn stain(w: &mut Inner, lump: Lump, dt: f32, columns: usize) {
    let Lump { at, was, radius, colour, big, phase } = lump;
    // In the head it bursts, further on it has less and less to give.
    let wide = if colour >= RAINBOW { 0.7 } else { (if at < 1.2 { 0.62 } else { 0.40 / (1.0 + 0.03 * at) }) * (1.0 + 0.35 * big) };
    let from = (((was - radius) * PER as f32).max(0.0)) as usize;
    let to = (((at + 0.6 * radius) * PER as f32).max(0.0) as usize).min(columns);
    let mut own = one(colour as usize & 7);
    for c in from..to {
        let s = (c as f32 + 0.5) / PER as f32;
        let end = if s > at { 1.0 - (s - at) / (0.6 * radius) } else { 1.0 };
        let half = wide * (1.0 + 0.35 * sin(6.3 * s + phase)) * sqrt(end.max(0.0));
        let middle = 0.22 * sin(3.7 * s + 1.7 * phase);
        for l in 0..LANES {
            let d = (0.5 * lane(l) - 0.5 * middle).abs() / half.max(0.01);
            if d >= 1.0 {
                continue;
            }
            let k = c + COLUMNS * l;
            let much = (dt * 90.0 * (1.0 - d * d)).min(1.0);
            if colour == RAINBOW {
                own = one(((1.6 * s + 0.9 * sin(2.5 * lane(l) + 1.3 * s) + phase + 8.0) as usize) % w.kinds);
            }
            if colour != LIGHT {
                for h in 0..2 {
                    w.share[k][h] = w.share[k][h] * (1.0 - much) + own[h] * much;
                }
            }
            w.fresh[k] = w.fresh[k].max(much);
        }
    }
}

/// The largest share grows. When it has become calm, so does that of the colour which belongs here.
fn settle(w: &mut Inner, dt: f32, columns: usize) {
    let fades = left(dt, 0.8);
    for c in 0..columns {
        let s = (c as f32 + 0.5) / PER as f32;
        let stir = at(&w.jet, s).0.abs() * 0.12 + at(&w.roll, s).0.abs() * 1.6;
        let calm = (1.0 - stir).max(0.0);
        for l in 0..LANES {
            let k = c + COLUMNS * l;
            let share = w.share[k];
            w.fresh[k] *= fades;
            let home = home(w, k);
            let worth = [share[0] + home[0] * (HOME * calm), share[1] + home[1] * (HOME * calm)];
            let dot4 = |a: V, b: V| {
                let p = a.by(b);
                p.x() + p.y() + p.z() + p.w()
            };
            let mean = dot4(share[0], worth[0]) + dot4(share[1], worth[1]);
            let seed = SEED * calm * dt;
            for h in 0..2 {
                let grown = share[h] + share[h].by(worth[h] - V::all(mean)) * (GREED * dt);
                w.share[k][h] = V(Four(grown.0).above_zero().0) * (1.0 - seed) + home[h] * seed;
            }
            let sum = dot4(w.share[k][0], V::all(1.0)) + dot4(w.share[k][1], V::all(1.0));
            for h in 0..2 {
                w.share[k][h] = w.share[k][h] * (1.0 / sum.max(0.001));
            }
        }
    }
}

fn random(w: &mut Inner) -> f32 {
    w.seed = w.seed.wrapping_mul(1664525).wrapping_add(1013904223);
    (w.seed >> 8) as f32 / 16777216.0
}

/// Lets `count` bubbles out around a place.
#[unsafe(no_mangle)]
pub extern "C" fn inner_blow(count: usize, at: f32, wide: f32, size: f32) {
    let w = inner();
    for _ in 0..count {
        if w.bubbles == MOST_BUBBLES {
            return;
        }
        let i = w.bubbles;
        w.bubbles += 1;
        let small = random(w);
        w.bubble[i] = Bubble { at: (at + wide * (random(w) - 0.5)).max(0.1), up: -0.25 + 0.3 * random(w), across: 0.5 * (random(w) - 0.5), radius: size * (0.35 + 0.65 * small * small) };
        w.drift[i] = [0.0; 2];
        w.age[i] = 2.0 + 5.0 * random(w);
    }
}

/// How high the surface stands above the middle of the body at rest.
const LEVEL: f32 = 0.12;
/// The room that the juice has in the body.
const ROOM: f32 = 0.4;

fn float(w: &mut Inner, dt: f32, length: f32) {
    let mut i = 0;
    while i < w.bubbles {
        let mut b = w.bubble[i];
        w.age[i] -= dt;
        if w.age[i] < 0.0 {
            b.radius *= left(dt, 0.05);
        }
        if b.radius < 0.006 || b.at > length - 0.3 {
            w.bubbles -= 1;
            let last = w.bubbles;
            w.bubble[i] = w.bubble[last];
            w.drift[i] = w.drift[last];
            w.age[i] = w.age[last];
            continue;
        }
        let (jet, roll, lean) = (at(&w.jet, b.at), at(&w.roll, b.at), at(&w.lean, b.at).0);
        let [u, v] = speed([jet.0, jet.1], [roll.0, roll.1], (2.0 * b.across).clamp(-1.0, 1.0));
        // Along a surface that leans, air goes to the higher side.
        let climb = 1.6 * lean;
        let wander = 0.1 * sin(1.7 * w.clock + i as f32);
        let soon = 1.0 - left(dt, 0.09);
        w.drift[i][0] += (0.8 * u + wander - w.drift[i][0]) * soon;
        w.drift[i][1] += (v + climb - w.drift[i][1]) * soon;
        b.at += w.drift[i][0] * dt;
        b.across += w.drift[i][1] * dt;
        let edge = ROOM - b.radius;
        b.across = b.across.clamp(-edge, edge);
        b.at = b.at.max(0.15);
        let roof = sqrt((edge * edge - b.across * b.across).max(0.0));
        let top = (LEVEL + at(&w.height, b.at).0 + lean * b.across - 0.5 * b.radius).min(roof);
        b.up += (8.0 * b.radius + 0.25) * dt;
        b.up = b.up.min(top).max(-roof);
        w.bubble[i] = b;
        i += 1;
    }
}

fn tell(w: &mut Inner, rows: usize) {
    for r in 0..ROWS {
        let q = r.min(rows - 1);
        w.wave[r] = [w.height[q].clamp(-0.25, 0.25), w.lean[q].clamp(-1.1, 1.1), (0.05 * w.jet[q] + 0.35 * w.roll[q].abs()).min(1.0), w.foam[q].min(1.0)];
    }
}

/// Puts shares with soft edges into `was`, or one would see the cells.
fn soften(w: &mut Inner, columns: usize) {
    let mut row = [[V::ZERO; 2]; COLUMNS];
    for l in 0..LANES {
        let (up, down) = (COLUMNS * (l.max(1) - 1), COLUMNS * (l + 1).min(LANES - 1));
        for c in 0..columns {
            for h in 0..2 {
                row[c][h] = w.share[COLUMNS * l + c][h] * 0.5 + (w.share[up + c][h] + w.share[down + c][h]) * 0.25;
            }
        }
        for c in 0..columns {
            let (before, after) = (c.max(1) - 1, (c + 1).min(columns - 1));
            for h in 0..2 {
                w.was[COLUMNS * l + c][h] = row[c][h] * 0.5 + (row[before][h] + row[after][h]) * 0.25;
            }
        }
    }
}

/// The colours as the picture gets them. Between two of them there is no brown: what lies there is as colourful as both.
fn show(w: &mut Inner, columns: usize) {
    let mut rgb = [V::ZERO; 8];
    for (k, colour) in rgb.iter_mut().enumerate() {
        let [r, g, b, _] = w.palette[k];
        *colour = V(core::arch::wasm32::f32x4(r, g, b, r.max(g).max(b) - r.min(g).min(b)));
    }
    let lanes = |v: V| [v.x(), v.y(), v.z(), v.w()];
    soften(w, columns);
    for l in 0..LANES {
        for c in 0..columns {
            let k = c + COLUMNS * l;
            let share = w.was[k];
            let (a, b) = (lanes(share[0].by(share[0])), lanes(share[1].by(share[1])));
            let mut sum = V::ZERO;
            let mut all = 0.0001;
            for n in 0..4 {
                sum += rgb[n] * a[n] + rgb[n + 4] * b[n];
                all += a[n] + b[n];
            }
            let [r, g, b, vivid] = lanes(sum * (1.0 / all));
            let (high, low) = (r.max(g).max(b), r.min(g).min(b));
            let more = (vivid / (high - low).max(0.02)).clamp(1.0, 2.5);
            let byte = |v: f32| ((high + (v - high) * more).clamp(0.0, 1.0) * 255.0 + 0.5) as u8;
            w.dye[k] = [byte(r), byte(g), byte(b), (w.fresh[k].min(1.0) * 255.0) as u8];
        }
        let end = w.dye[columns - 1 + COLUMNS * l];
        w.dye[COLUMNS * l + columns..COLUMNS * (l + 1)].fill(end);
    }
}
