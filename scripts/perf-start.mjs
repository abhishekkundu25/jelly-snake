// How long the shaders take when this machine has never seen them, and how long they are in the language of the chip.
// node scripts/perf-start.mjs <old> <new> [rounds=9]
import { chromium } from "./silent.mjs";
import { middle, option, serve } from "./perf-serve.mjs";

const builds = process.argv.slice(2, 4), rounds = Number(option("rounds", 9)), times = {}, sizes = {};
const server = await serve(Number(option("port", 5237))), browser = await chromium.launch();
try {
  for (let round = 0; round <= rounds; round++) for (const build of round % 2 ? builds.toReversed() : builds) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.on("pageerror", (error) => (console.error(error.message), (process.exitCode = 1)));
    await page.addInitScript((counts) => {
      const gl = WebGL2RenderingContext.prototype, { shaderSource: source, compileShader: compile, getExtension: get, linkProgram: link } = gl;
      Object.assign(window, { letters: [], programs: 0 });
      // A number that was never compiled before, so that no cache can answer.
      const never = (1 + Math.random()).toFixed(9);
      gl.shaderSource = function (shader, text) {
        source.call(this, shader, text.replace(/void main\(\)\s*{/, (main) => `${main} if(gl_${text.includes("gl_Position") ? "VertexID==-" + Math.floor(1e9 * (never - 1)) : "FragCoord.x==-" + never}){${text.includes("gl_Position") ? "gl_Position" : "outColor"}=vec4(${never});return;}`));
      };
      gl.linkProgram = function (program) { window.programs++, link.call(this, program); };
      // To ask for the letters waits for the compiler, so that is done in a round of its own.
      if (counts) gl.compileShader = function (shader) { compile.call(this, shader), window.letters.push([this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER ? "v" : "f", get.call(this, "WEBGL_debug_shaders").getTranslatedShaderSource(shader).length]); };
    }, !round);
    await page.goto(`${server.url}${build}/moments/scripts/perf.html`);
    await page.waitForFunction(() => window.names);
    const [time, letters, programs] = await page.evaluate(async () => (size(390, 844, 2), await prepare(), [new Event("now").timeStamp, letters, programs]));
    if (round) (times[build] ??= []).push(time);
    else sizes[build] = { programs, shaders: letters.length, letters: letters.reduce((sum, [, one]) => sum + one, 0), longest: letters.map(([, one]) => one).sort((a, b) => b - a).slice(0, 4).join(" ") };
    await page.context().close();
  }
  for (const build of builds) console.log(build.padEnd(8), "ready so long after the page was opened:", middle(times[build]).toFixed(0), "ms", `(${times[build].map((time) => time.toFixed(0)).join(" ")})`, JSON.stringify(sizes[build]));
} finally {
  await browser.close();
  server.close();
}
