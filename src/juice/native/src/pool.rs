//! Juice on the table, as its depth in the cells of a grid, and the share of each colour in that.
//!
//! What goes from cell to cell grows with the depth, so a deep pool runs and a thin one stands. The snake sweeps it aside.
//! Small waves run over it. Its surface starts steeply at the edge, as that of a drop does.

use crate::colour::{Mixer, NONE, Shares, one};
use crate::inner::sin;
use crate::lane::sqrt;
use crate::loose::walls::{Ball, Walls, within};
use crate::shape::{MOST_VERTICES, Shape};
use core::ptr::addr_of_mut;

pub const WIDE: usize = 312;
pub const CELL: f32 = 0.1;
const ALL: usize = WIDE * WIDE;
const TILE: usize = 8;
const TILES: usize = WIDE / TILE;

/// How readily it runs, and the depth at which it stands.
const RUNS: f32 = 30.0;
const STANDS: f32 = 0.034;
/// The edge of what one sees.
const EDGE: f32 = 0.013;
/// It starts steeply there, though as a slope and not as a wall, or one would see the steps of the grid.
const ROUND: f32 = 0.06;
const FOOT: f32 = 0.04;
/// How much higher it is drawn than it is deep, since a thin layer has no colour.
const DRAWN: f32 = 1.7;
/// What stays under the snake.
const FILM: f32 = 0.004;
const NO_ROOF: f32 = 9.0;
/// Of small waves: how fast they are, and how long they last.
const RIPPLE: f32 = 5.0;
const RIPPLE_LASTS: f32 = 0.35;
/// How fast the colours are stirred at first, and for how long.
const STIRS: f32 = 2.6;
const STIR_LASTS: f32 = 0.5;
/// How fast colours part again, and how much of one goes to its neighbours in a second.
const PARTS: f32 = 0.36;
const ROUNDS: f32 = 1.2;
const NOBODY: u32 = u32::MAX;

pub struct Pool {
    pub depth: [f32; ALL],
    share: [Shares; ALL],
    was: [Shares; ALL],
    /// What goes to the next cell along x and along z in a step, as a depth.
    flux: [[f32; 2]; ALL],
    /// How high the snake lets it stand, and the ball that says so.
    roof: [f32; ALL],
    under: [u16; ALL],
    /// Whether a cell is in the dish.
    inside: [bool; ALL],
    grip: [f32; ALL],
    ripple: [f32; ALL],
    ripples: [f32; ALL],
    /// Tiles with juice, and those and the ones around them.
    wet: [bool; TILES * TILES],
    lively: [bool; TILES * TILES],
    live: [u16; TILES * TILES],
    lives: usize,
    roofed: [u32; ALL],
    roofs: usize,
    /// The depth made smooth once.
    soft: [f32; ALL],
    /// Made smooth twice, less `EDGE`, as one sees it, and the height of the surface.
    seen: [f32; ALL],
    high: [f32; ALL],
    vertex: [[u32; 3]; ALL],
    /// For the picture: the two colours of which there is most in a cell, the second in the upper four bits, how much of both
    /// is the first, whether all around is only that one, and how much juice there is.
    pub stain: [[u8; 4]; ALL],
    /// Which juices are in a cell, one bit for each, and in the five in a row around it.
    kinds: [u8; ALL],
    row: [u8; ALL],
    seed: u32,
    /// Seconds until it has come to rest.
    pub moves: f32,
    /// How much what came down last still stirs the colours, 0 to 1, and where the eddies are.
    stirs: f32,
    eddies: [f32; 2],
}

static mut POOL: Pool = unsafe { core::mem::zeroed() };
pub fn pool() -> &'static mut Pool {
    unsafe { &mut *addr_of_mut!(POOL) }
}

#[inline(always)]
fn cell(a: f32) -> usize {
    ((a * (1.0 / CELL) + 0.5 * WIDE as f32).max(1.0) as usize).min(WIDE - 2)
}
#[inline(always)]
fn middle(i: usize) -> f32 {
    (i as f32 + 0.5 - 0.5 * WIDE as f32) * CELL
}
#[inline(always)]
fn tile(c: usize) -> usize {
    (c % WIDE) / TILE + TILES * (c / WIDE / TILE)
}

/// The first cell of a tile.
#[inline(always)]
fn corner(t: usize) -> usize {
    (t % TILES) * TILE + WIDE * TILE * (t / TILES)
}

/// What the picture is told of a cell.
#[inline(always)]
fn stain(depth: f32, share: Shares) -> [u8; 4] {
    if depth <= 0.0 {
        return [0; 4];
    }
    let (mut first, mut second) = ((0, 0.0), (0, 0.0));
    for (half, four) in share.into_iter().enumerate() {
        for (k, much) in [four.x(), four.y(), four.z(), four.w()].into_iter().enumerate() {
            let one = (k + 4 * half, much);
            if much > first.1 {
                (first, second) = (one, first);
            } else if much > second.1 {
                second = one;
            }
        }
    }
    let part = first.1 / (first.1 + second.1).max(1e-6);
    // Thin juice counts less, but never nothing.
    [(first.0 | second.0 << 4) as u8, (part * 255.0) as u8, 0, (depth * 2550.0).clamp(16.0, 255.0) as u8]
}

/// How the eddies move a cell.
fn eddy([a, b]: [f32; 2], c: usize) -> [f32; 2] {
    let (x, z) = (middle(c % WIDE), middle(c / WIDE));
    // The slopes of a sum of waves, turned: nothing is squeezed together by that.
    let (p, q) = (2.3 * x + 1.1 * sin(1.1 * z + b) + a, 2.0 * z + 1.1 * sin(1.3 * x + a) + b);
    let (r, t) = (3.7 * x + 1.5 * z + b, 3.4 * z - 1.7 * x + a);
    [sin(p) * sin(q + 1.57) + 0.5 * sin(t), 0.5 * sin(r) - sin(p + 1.57) * sin(q)]
}

impl Pool {
    pub fn clear(&mut self) {
        self.depth.fill(0.0);
        self.share.fill(NONE);
        self.ripple.fill(0.0);
        self.ripples.fill(0.0);
        self.roof.fill(NO_ROOF);
        self.wet.fill(false);
        self.lively.fill(false);
        self.lives = 0;
        for t in 0..TILES * TILES {
            self.forget(t);
        }
        self.roofs = 0;
        self.moves = 0.0;
        self.stirs = 0.0;
    }

    pub fn is_dry(&self) -> bool {
        self.lives == 0
    }

    /// Lets it lie in a dish, and makes each place of that hold it a little differently.
    pub fn lay(&mut self, dish: &[f32; 3]) {
        for c in 0..ALL {
            let (x, z) = (middle(c % WIDE), middle(c / WIDE));
            self.inside[c] = within(dish, x, z).0 > 0.0 && (1..WIDE - 1).contains(&(c % WIDE)) && (1..WIDE - 1).contains(&(c / WIDE));
            self.grip[c] = STANDS * (1.0 + 0.22 * sin(2.3 * x + 1.7 * sin(1.1 * z)) + 0.22 * sin(2.9 * z + 1.9 * sin(1.3 * x) + 2.0));
        }
    }

    fn random(&mut self) -> f32 {
        self.seed = self.seed.wrapping_mul(1664525).wrapping_add(1013904223);
        (self.seed >> 8) as f32 / 16777216.0
    }

    #[inline(always)]
    fn pour(&mut self, c: usize, depth: f32, share: Shares) {
        let all = self.depth[c] + depth;
        if all <= 0.0 {
            return;
        }
        let part = depth / all;
        for h in 0..2 {
            self.share[c][h] = self.share[c][h] * (1.0 - part) + share[h] * part;
        }
        self.depth[c] = all;
        self.wet[tile(c)] = true;
    }

    /// Adds juice around a place, with a dent where it came down.
    pub fn add(&mut self, colour: u8, volume: f32, x: f32, z: f32, radius: f32, blow: f32) {
        let (from_x, to_x, from_z, to_z) = (cell(x - radius), cell(x + radius), cell(z - radius), cell(z + radius));
        let much = |c: usize| {
            let (dx, dz) = (middle(c % WIDE) - x, middle(c / WIDE) - z);
            (1.1 - (dx * dx + dz * dz) / (radius * radius)).max(0.0)
        };
        let mut sum = 0.0;
        for j in from_z..=to_z {
            for i in from_x..=to_x {
                if self.inside[i + WIDE * j] {
                    sum += much(i + WIDE * j);
                }
            }
        }
        if sum == 0.0 {
            return;
        }
        for j in from_z..=to_z {
            for i in from_x..=to_x {
                let c = i + WIDE * j;
                if self.inside[c] {
                    self.pour(c, volume / (CELL * CELL) * much(c) / sum, one(colour as usize & 7));
                    self.ripples[c] = (self.ripples[c] - blow * much(c)).max(-2.0);
                }
            }
        }
        self.moves = 1.0;
        if self.stirs < 0.02 {
            self.eddies = [40.0 * self.random(), 40.0 * self.random()];
        }
        self.stirs = (self.stirs + 0.03).min(1.0);
    }

    pub fn depth_at(&self, x: f32, z: f32) -> f32 {
        let depth = self.depth[cell(x) + WIDE * cell(z)];
        if depth > EDGE { depth } else { 0.0 }
    }

    /// Finds the tiles to work on.
    fn look(&mut self) {
        self.lives = 0;
        for t in 0..TILES * TILES {
            let was = self.lively[t];
            let (x, z) = (t % TILES, t / TILES);
            let mut any = false;
            for j in z.max(1) - 1..=(z + 1).min(TILES - 1) {
                for i in x.max(1) - 1..=(x + 1).min(TILES - 1) {
                    any |= self.wet[i + TILES * j];
                }
            }
            self.lively[t] = any;
            if any {
                self.live[self.lives] = t as u16;
                self.lives += 1;
            } else if was {
                self.forget(t);
            }
        }
    }

    /// Nobody works on this tile any more, but its neighbours look at it.
    fn forget(&mut self, t: usize) {
        for c in (0..TILE).flat_map(|j| (0..TILE).map(move |i| corner(t) + i + WIDE * j)) {
            (self.flux[c], self.soft[c], self.seen[c], self.high[c], self.vertex[c], self.stain[c]) = ([0.0; 2], 0.0, -EDGE, 0.0, [NOBODY; 3], [0; 4]);
            (self.kinds[c], self.row[c]) = (0, 0);
        }
    }

    #[inline(always)]
    fn cells(&self, mut each: impl FnMut(usize)) {
        for &t in &self.live[..self.lives] {
            let corner = corner(t as usize);
            for j in 0..TILE {
                for i in 0..TILE {
                    each(corner + i + WIDE * j);
                }
            }
        }
    }

    /// The snake puts it aside.
    #[inline(never)]
    pub fn sweep(&mut self, walls: &Walls) {
        for k in 0..self.roofs {
            self.roof[self.roofed[k] as usize] = NO_ROOF;
        }
        self.roofs = 0;
        for (i, &Ball { place: [x, y, z], radius, .. }) in walls.balls[..walls.count].iter().enumerate() {
            // Nothing lies here, as nearly always.
            let tiles = [cell(x - radius) / TILE, cell(x + radius) / TILE, cell(z - radius) / TILE, cell(z + radius) / TILE];
            let mut wet = false;
            for tz in tiles[2]..=tiles[3] {
                for tx in tiles[0]..=tiles[1] {
                    wet |= self.wet[tx + TILES * tz];
                }
            }
            if !wet || y - radius > 0.15 {
                continue;
            }
            for j in cell(z - radius)..=cell(z + radius) {
                let dz = middle(j) - z;
                for i_x in cell(x - radius)..=cell(x + radius) {
                    let dx = middle(i_x) - x;
                    let open = radius * radius - dx * dx - dz * dz;
                    let c = i_x + WIDE * j;
                    if open <= 0.0 {
                        continue;
                    }
                    let roof = (y - sqrt(open)).max(FILM);
                    if roof < self.roof[c] {
                        if self.roof[c] == NO_ROOF {
                            self.roofed[self.roofs] = c as u32;
                            self.roofs += 1;
                        }
                        self.roof[c] = roof;
                        self.under[c] = i as u16;
                    }
                }
            }
        }
        for k in 0..self.roofs {
            let c = self.roofed[k] as usize;
            let over = self.depth[c] - self.roof[c];
            if over < 0.002 {
                continue;
            }
            let ball = walls.balls[self.under[c] as usize];
            let (x, z) = (middle(c % WIDE), middle(c / WIDE));
            let (mut dx, mut dz) = (x - ball.place[0] + 0.03 * ball.speed[0] + 0.02 * (self.random() - 0.5), z - ball.place[2] + 0.03 * ball.speed[2] + 0.02 * (self.random() - 0.5));
            let far = sqrt(dx * dx + dz * dz).max(1e-4);
            (dx, dz) = (dx / far, dz / far);
            let low = (ball.place[1] - 0.13).clamp(0.0, ball.radius);
            let out = sqrt(ball.radius * ball.radius - low * low) + CELL * (0.3 + 1.6 * self.random());
            let to = cell(ball.place[0] + dx * out) + WIDE * cell(ball.place[2] + dz * out);
            if !self.inside[to] {
                continue;
            }
            self.depth[c] -= over;
            self.pour(to, over, self.share[c]);
            self.ripples[to] = (self.ripples[to] + 0.25).min(1.0);
            self.moves = 1.0;
        }
    }

    pub fn flow(&mut self, dt: f32) {
        self.look();
        if self.moves <= 0.0 || self.lives == 0 {
            return;
        }
        self.moves -= dt;
        if self.run() {
            self.moves = self.moves.max(0.3);
        }
        self.wave(dt);
        if self.stirs > 0.02 {
            self.stir(dt);
            self.stirs *= 1.0 - dt / STIR_LASTS;
        }
        self.look();
    }

    /// Eddies carry the colours around, so that they reach into each other.
    #[inline(never)]
    fn stir(&mut self, dt: f32) {
        const HALF: usize = TILE / 2;
        let me = addr_of_mut!(*self);
        // They are wide, so it is enough to know them at some places of a tile.
        let (mut of, mut nodes) = (usize::MAX, [[0.0; 2]; 9]);
        let much = STIRS * self.stirs * dt / CELL;
        unsafe {
            (*me).cells(|c| (*me).was[c] = (*me).share[c]);
            (*me).cells(|c| {
                if (*me).depth[c] == 0.0 || c < 3 * WIDE || c > ALL - 3 * WIDE {
                    return;
                }
                let (t, x, z) = (tile(c), c % TILE, c / WIDE % TILE);
                if t != of {
                    of = t;
                    for (k, node) in nodes.iter_mut().enumerate() {
                        *node = eddy((*me).eddies, corner(t) + HALF * (k % 3) + WIDE * HALF * (k / 3));
                    }
                }
                let (k, fx, fz) = (x / HALF + 3 * (z / HALF), (x % HALF) as f32 / HALF as f32, (z % HALF) as f32 / HALF as f32);
                let mix = |a: [f32; 2], b: [f32; 2], f: f32| [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
                let [u, v] = mix(mix(nodes[k], nodes[k + 1], fx), mix(nodes[k + 3], nodes[k + 4], fx), fz);
                let (dx, dz) = ((-u * much).clamp(-1.9, 1.9), (-v * much).clamp(-1.9, 1.9));
                let (i, j) = ((dx + 2.0) as usize, (dz + 2.0) as usize);
                let (fx, fz) = (dx + 2.0 - i as f32, dz + 2.0 - j as f32);
                let from = c + i + WIDE * j - 2 - 2 * WIDE;
                let mut sum = NONE;
                let mut all = 0.0;
                for (n, m) in [(from, (1.0 - fx) * (1.0 - fz)), (from + 1, fx * (1.0 - fz)), (from + WIDE, (1.0 - fx) * fz), (from + WIDE + 1, fx * fz)] {
                    if (*me).depth[n] > 0.0 {
                        sum = [sum[0] + (*me).was[n][0] * m, sum[1] + (*me).was[n][1] * m];
                        all += m;
                    }
                }
                if all > 0.01 {
                    (*me).share[c] = [sum[0] * (1.0 / all), sum[1] * (1.0 / all)];
                }
            });
        }
    }

    /// One step from cell to cell. Returns whether anything went anywhere.
    #[inline(never)]
    fn run(&mut self) -> bool {
        let me = addr_of_mut!(*self);
        let mut most = 0f32;
        // The lists are all of the same size, and no cell of a live tile next to the rim of the grid has juice.
        unsafe {
            (*me).cells(|c| {
                let here = (*me).depth[c];
                for (k, step) in [1, WIDE].into_iter().enumerate() {
                    let mut q = 0.0;
                    let n = c + step;
                    if n < ALL && (*me).inside[c] && (*me).inside[n] {
                        let there = (*me).depth[n];
                        let (up, to) = if here > there { (c, n) } else { (n, c) };
                        let (high, low) = ((*me).depth[up], (*me).depth[to]);
                        let loose = high - (*me).grip[up];
                        if loose > 0.0 && low < (*me).roof[to] {
                            q = (RUNS * loose * (high - low)).min(0.23 * (high - low)).min((*me).roof[to] - low);
                            most = most.max(q);
                            if up == n {
                                q = -q;
                            }
                        }
                    }
                    (*me).flux[c][k] = q;
                }
                (*me).was[c] = (*me).share[c];
            });
            if most < 2e-5 {
                return false;
            }
            (*me).cells(|c| {
                if !(*me).inside[c] {
                    return;
                }
                let ins = [(c - 1, (*me).flux[c - 1][0]), (c - WIDE, (*me).flux[c - WIDE][1]), (c + 1, -(*me).flux[c][0]), (c + WIDE, -(*me).flux[c][1])];
                let (mut all, mut gone) = (0.0, 0.0);
                let mut mix = NONE;
                for (from, q) in ins {
                    if q > 0.0 {
                        all += q;
                        mix[0] += (*me).was[from][0] * q;
                        mix[1] += (*me).was[from][1] * q;
                    } else {
                        gone -= q;
                    }
                }
                let kept = ((*me).depth[c] - gone).max(0.0);
                if all > 0.0 {
                    let sum = 1.0 / (kept + all);
                    (*me).share[c] = [((*me).was[c][0] * kept + mix[0]) * sum, ((*me).was[c][1] * kept + mix[1]) * sum];
                    if kept + all > 0.001 {
                        (*me).wet[tile(c)] = true;
                    }
                }
                (*me).high[c] = kept + all;
            });
            (*me).cells(|c| {
                if (*me).inside[c] {
                    (*me).depth[c] = (*me).high[c];
                }
            });
        }
        most > 1e-4
    }

    /// Small waves, on what is deep enough for them.
    #[inline(never)]
    fn wave(&mut self, dt: f32) {
        let me = addr_of_mut!(*self);
        let h = 0.5 * dt.min(1.0 / 50.0);
        let push = h * RIPPLE * RIPPLE / (CELL * CELL);
        let keep = 1.0 - h / RIPPLE_LASTS;
        unsafe {
            for _ in 0..2 {
                (*me).cells(|c| {
                    if (*me).depth[c] < EDGE || !(*me).inside[c] {
                        ((*me).ripples[c], (*me).ripple[c]) = (0.0, 0.0);
                        return;
                    }
                    let here = (*me).ripple[c];
                    let at = |n: usize| if (*me).depth[n] < EDGE { here } else { (*me).ripple[n] };
                    let bend = at(c - 1) + at(c + 1) + at(c - WIDE) + at(c + WIDE) - 4.0 * here;
                    (*me).ripples[c] = ((*me).ripples[c] + push * bend - 160.0 * h * here) * keep;
                });
                (*me).cells(|c| (*me).ripple[c] = ((*me).ripple[c] + h * (*me).ripples[c]).clamp(-0.03, 0.03));
            }
        }
    }

    /// Takes this much of its depth away.
    #[inline(never)]
    pub fn dry(&mut self, depth: f32) {
        let me = addr_of_mut!(*self);
        unsafe {
            for k in 0..self.lives {
                let t = self.live[k] as usize;
                let corner = corner(t);
                let mut any = false;
                for c in (0..TILE).flat_map(|j| (0..TILE).map(move |i| corner + i + WIDE * j)) {
                    let left = (*me).depth[c] - depth;
                    (*me).depth[c] = if left < 0.001 { 0.0 } else { left };
                    any |= left > 0.001;
                }
                self.wet[t] = any;
            }
        }
        self.look();
    }

    /// Adds its surface to the shape.
    #[inline(never)]
    pub fn draw(&mut self, shape: &mut Shape) {
        let me = addr_of_mut!(*self);
        let mixer = Mixer::new();
        const AROUND: [(usize, f32); 9] = [(0, 1.0), (1, 2.0), (2, 1.0), (WIDE, 2.0), (WIDE + 1, 4.0), (WIDE + 2, 2.0), (2 * WIDE, 1.0), (2 * WIDE + 1, 2.0), (2 * WIDE + 2, 1.0)];
        unsafe {
            let smooth = |list: &[f32; ALL], c: usize| {
                let mut sum = 0.0;
                if c > WIDE && c < ALL - WIDE - 1 {
                    for (k, m) in AROUND {
                        sum += list[c - WIDE - 1 + k] * m;
                    }
                }
                sum * (1.0 / 16.0)
            };
            (*me).cells(|c| {
                (*me).soft[c] = smooth(&(*me).depth, c);
                let [who, part, _, much] = stain((*me).depth[c], (*me).share[c]);
                (*me).stain[c] = [who, part, 0, much];
                // One that hardly has any of a second counts as one.
                (*me).kinds[c] = if much == 0 { 0 } else if part > 205 { 1 << (who & 7) } else { 255 };
            });
            // Where the picture would only find one juice it need not look for others.
            (*me).cells(|c| {
                if c > 2 && c < ALL - 2 {
                    (*me).row[c] = (c - 2..=c + 2).fold(0, |all, n| all | (*me).kinds[n]);
                }
            });
            (*me).cells(|c| {
                if c > 2 * WIDE && c < ALL - 2 * WIDE {
                    let all = [c - 2 * WIDE, c - WIDE, c, c + WIDE, c + 2 * WIDE].into_iter().fold(0, |all, n| all | (*me).row[n]);
                    (*me).stain[c][2] = if all == 1 << ((*me).stain[c][0] & 7) { 255 } else { 0 };
                }
            });
            (*me).cells(|c| {
                (*me).vertex[c] = [NOBODY; 3];
                let over = smooth(&(*me).soft, c) - EDGE;
                (*me).seen[c] = over;
                (*me).high[c] = if over > 0.0 { DRAWN * over * (over + ROUND) / (over + FOOT) + (*me).ripple[c] * (over * 40.0).min(1.0) } else { 0.0 };
            });
            let colour = |c: usize| {
                let mut mix = NONE;
                // Over two cells, since the edge can be so far from the next juice, and colours would meet in steps.
                for (wide, share) in [(1, 1.0), (2, 0.8)] {
                    for (k, m) in AROUND {
                        let n = (c + wide * (k % WIDE) + wide * (k / WIDE) * WIDE).wrapping_sub(wide * (WIDE + 1));
                        if n >= ALL {
                            continue;
                        }
                        let much = m * share * (*me).depth[n];
                        mix[0] += (*me).share[n][0] * much;
                        mix[1] += (*me).share[n][1] * much;
                    }
                }
                // No 255: here the picture reads the colours from `stain`.
                mixer.bytes(mix, 0)
            };
            let slope = |list: &[f32; ALL], c: usize| ((list[c + 1] - list[c - 1]) * (0.5 / CELL), (list[c + WIDE] - list[c - WIDE]) * (0.5 / CELL));
            (*me).cells(|c| {
                // Ten for the place itself and its edges, above and below.
                if (*me).seen[c] <= 0.0 || shape.vertices + 10 > MOST_VERTICES {
                    return;
                }
                // From the depth, which goes on smoothly past the edge, as the height does not.
                let over = (*me).seen[c];
                let rises = DRAWN * ((2.0 * over + ROUND) * (over + FOOT) - over * (over + ROUND)) / ((over + FOOT) * (over + FOOT));
                let ((sx, sz), (rx, rz)) = (slope(&(*me).seen, c), slope(&(*me).ripple, c));
                let calm = (over * 40.0).min(1.0);
                let (gx, gz) = (rises * sx + calm * rx, rises * sz + calm * rz);
                let long = 1.0 / sqrt(gx * gx + gz * gz + 1.0);
                let (x, y, z) = (middle(c % WIDE), (*me).high[c].max(0.004), middle(c / WIDE));
                let paint = colour(c);
                (*me).vertex[c][0] = shape.put([x, y, z], [-gx * long, long, -gz * long], paint);
                shape.put([x, 0.002, z], [0.0, -1.0, 0.0], paint);
                // Where the edge goes between this one and one of the four next to it.
                for (n, k, own) in [(c + 1, 1, c), (c - 1, 1, c - 1), (c + WIDE, 2, c), (c - WIDE, 2, c - WIDE)] {
                    if (*me).seen[n] > 0.0 {
                        continue;
                    }
                    let part = (*me).seen[c] / ((*me).seen[c] - (*me).seen[n]);
                    let (ox, oz) = (middle(n % WIDE) - x, middle(n / WIDE) - z);
                    let (here, there) = (slope(&(*me).seen, c), slope(&(*me).seen, n));
                    let (gx, gz) = (here.0 + (there.0 - here.0) * part, here.1 + (there.1 - here.1) * part);
                    let steep = 1.0 / sqrt(gx * gx + gz * gz).max(1e-5);
                    let at = [x + ox * part, 0.002, z + oz * part];
                    (*me).vertex[own][k] = shape.put(at, [-gx * steep * 0.93, 0.36, -gz * steep * 0.93], paint);
                    shape.put(at, [0.0, -1.0, 0.0], paint);
                }
            });
            (*me).cells(|c| {
                if c + WIDE + 1 >= ALL {
                    return;
                }
                let v = &(*me).vertex;
                let round = [v[c][0], v[c][2], v[c + WIDE][0], v[c + WIDE][1], v[c + WIDE + 1][0], v[c + 1][2], v[c + 1][0], v[c][1]];
                let mut ring = [0; 8];
                let mut count = 0;
                let corner = |k: usize| round[k] != NOBODY;
                for k in 0..8 {
                    // An edge has a vertex only where one of its ends is dry.
                    if round[k] != NOBODY && (k % 2 == 0 || corner(k - 1) != corner((k + 1) % 8)) {
                        ring[count] = round[k];
                        count += 1;
                    }
                }
                for k in 2..count {
                    shape.face([ring[0], ring[k - 1], ring[k]]);
                    shape.face([ring[0] + 1, ring[k] + 1, ring[k - 1] + 1]);
                }
            });
        }
    }

    /// Lets colours that lie beside each other keep to themselves. A little of each goes to its neighbours first, or the line
    /// between them would in time lie along the grid: like this its corners get round.
    #[inline(never)]
    pub fn part(&mut self, dt: f32) {
        let me = addr_of_mut!(*self);
        let gives = (ROUNDS * dt).min(0.5);
        unsafe {
            (*me).cells(|c| (*me).was[c] = (*me).share[c]);
            (*me).cells(|c| {
                if (*me).depth[c] == 0.0 || c < WIDE + 1 || c > ALL - WIDE - 2 {
                    return;
                }
                let mut near = NONE;
                let mut all = 0.0;
                for (n, m) in [(c - 1, 2.0), (c + 1, 2.0), (c - WIDE, 2.0), (c + WIDE, 2.0), (c - WIDE - 1, 1.0), (c - WIDE + 1, 1.0), (c + WIDE - 1, 1.0), (c + WIDE + 1, 1.0)] {
                    if (*me).depth[n] > 0.0 {
                        near = [near[0] + (*me).was[n][0] * m, near[1] + (*me).was[n][1] * m];
                        all += m;
                    }
                }
                let kept = (*me).was[c];
                let share = if all > 0.0 { [kept[0] * (1.0 - gives) + near[0] * (gives / all), kept[1] * (1.0 - gives) + near[1] * (gives / all)] } else { kept };
                let square = [share[0].by(share[0]), share[1].by(share[1])];
                let whole = |s: Shares| {
                    let a = s[0] + s[1];
                    a.x() + a.y() + a.z() + a.w()
                };
                let mean = whole(square);
                let next = [share[0] + (square[0] - share[0] * mean) * (PARTS * dt), share[1] + (square[1] - share[1] * mean) * (PARTS * dt)];
                let sum = 1.0 / whole(next).max(1e-6);
                (*me).share[c] = [next[0] * sum, next[1] * sum];
            });
        }
    }
}
