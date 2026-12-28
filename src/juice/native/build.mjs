// Usage: node src/juice/native/build.mjs
// Compiles everything that flows and embeds it in src/juice/wasm.ts, so that every bundler and plain Node can load it.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { embed } from "../../../native/embed.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
execFileSync("cargo", ["build", "--release", "--target", "wasm32-unknown-unknown"], {
  cwd: here, stdio: "inherit",
  env: { ...process.env, RUSTFLAGS: "-C target-feature=+simd128" },
});
embed(readFileSync(`${here}target/wasm32-unknown-unknown/release/juice.wasm`), `${here}../wasm.ts`, "src/juice/native/build.mjs from src/juice/native/src");
