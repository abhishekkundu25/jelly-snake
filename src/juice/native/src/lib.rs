//! Everything that flows in the game: the juice inside the snake (`inner`), and what has got out, in the air (`loose`,
//! `skin`) and on the table (`pool`).
#![no_std]

mod colour;
mod inner;
mod lane;
mod loose;
mod outside;
mod pool;
mod shape;
mod skin;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}
