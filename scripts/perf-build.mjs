// Versions side by side: node scripts/perf-build.mjs <name> [commit] [base=84edd1e] [only=moments]. Without a commit it takes the working tree.
// Rules, hand, sound and the players always come from the base, so that all versions play the same rounds and only what is
// drawn differs. Each gets the game and the frozen moments of today's perf.html, in .builds/perf/<name>/.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, globSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";
import { option } from "./perf-serve.mjs";

const [name, commit] = process.argv.slice(2).filter((one) => !one.includes("="));
if (!name) throw new Error("Which name?");
process.chdir(new URL("..", import.meta.url).pathname);
const from = resolve(".builds/perf/source", name), out = resolve(".builds/perf", name);
/** Of the rules only what a treat is, for the moments with one. Nothing else in there has changed. */
const ALONG = ["src/rules/numbers.ts", "src/rules/treat.ts"];
const OWN = ["src/body", "src/juice", "src/picture", "src/worlds", "src/page", "src/sw.js", "index.html", "vite.config.ts", ...ALONG];
for (const folder of [from, out]) rmSync(folder, { recursive: true, force: true });
mkdirSync(from, { recursive: true });
const take = (what, paths = []) => execFileSync("sh", ["-c", 'commit=$1; to=$2; shift 2; git archive "$commit" "$@" | tar -x -C "$to"', "sh", what, from, ...paths]);
take(option("base", "84edd1e"));
for (const path of OWN) {
  rmSync(`${from}/${path}`, { recursive: true, force: true });
  if (!commit && existsSync(path)) cpSync(path, `${from}/${path}`, { recursive: true });
}
// Not all of them were there from the start.
if (commit) take(commit, OWN.filter((path) => execFileSync("git", ["ls-tree", commit, "--", path]).length));
if (!existsSync(`${from}/src/worlds/looks/index.ts`)) mkdirSync(`${from}/src/worlds/looks`, { recursive: true }), writeFileSync(`${from}/src/worlds/looks/index.ts`, "export {};\n");
// Or `npm test` would find them there.
for (const test of globSync("tests/*.test.ts", { cwd: from })) rmSync(`${from}/${test}`);
cpSync("scripts/perf.html", `${from}/scripts/perf.html`);
symlinkSync(resolve("node_modules"), `${from}/node_modules`);
if (option("only") !== "moments") execFileSync("node_modules/.bin/vite", ["build", "--logLevel", "warn", "--outDir", `${out}/game`, "--emptyOutDir"], { cwd: from, stdio: "inherit" });
const { shaders } = await import(`${from}/vite.config.ts`);
await build({
  root: from, base: "./", configFile: false, logLevel: "warn", plugins: [shaders],
  build: { target: "es2023", outDir: `${out}/moments`, emptyOutDir: true, chunkSizeWarningLimit: 1500, rolldownOptions: { input: `${from}/scripts/perf.html` } },
});
console.log("Built", name, commit ?? "from the working tree");
