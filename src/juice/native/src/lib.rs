//! Everything that flows in the game: the juice inside the snake (`inner`).
#![no_std]

mod inner;
mod lane;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}
