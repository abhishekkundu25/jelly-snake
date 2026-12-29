import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { rolldown } from "rolldown";
import { defineConfig, type Plugin } from "vite";

/** Where the game lives once it is public: pictures for links need the whole address. */
const HOME = "https://abhishekkundu25.github.io/jelly-snake/";
const ROOT = import.meta.dirname;

/** What the first picture needs is part of the page: the loading screen and all styles. Nothing has to be waited for. */
const inside: Plugin = {
  name: "inside",
  transformIndexHtml: {
    order: "pre",
    async handler(html) {
      const [tag, , file] = /<script data-inline="(\/?)([^"]+)"><\/script>/.exec(html)!;
      const bundle = await rolldown({ input: join(ROOT, file!), platform: "browser" });
      const { output: [{ code }] } = await bundle.generate({ format: "iife", minify: true });
      return html.replaceAll("%HOME%", HOME).replace(tag, () => `<script>${code.replaceAll("</script", "<\\/script")}</script>`);
    },
  },
};
const styles: Plugin = {
  name: "styles",
  apply: "build",
  enforce: "post",
  transformIndexHtml: {
    order: "post",
    handler: (html, { bundle }) => html.replace(/\s*<link rel="stylesheet"[^>]*href="\.\/([^"]+)">/g, (_, name: string) => {
      const file = bundle![name]!;
      delete bundle![name];
      return `\n  <style>${file.type === "asset" ? String(file.source).trim() : ""}</style>`;
    }),
  },
};

/** Writes the worker that keeps the game for when there is no net. Every build has a name of its own. */
const offline: Plugin = {
  name: "offline",
  apply: "build",
  enforce: "post",
  writeBundle({ dir }, bundle) {
    const files = [...Object.keys(bundle).filter((name) => name.startsWith("assets/")), "index.html", "manifest.webmanifest", "icon-48.png", "icon-192.png"];
    const hash = createHash("sha256");
    for (const file of files) hash.update(file).update(readFileSync(join(dir!, file)));
    writeFileSync(join(dir!, "sw.js"), readFileSync(join(ROOT, "src/sw.js"), "utf8")
      .replace('"VERSION"', JSON.stringify(hash.digest("hex").slice(0, 16)))
      .replace('["FILES"]', JSON.stringify(files.map((file) => (file === "index.html" ? "./" : file)))));
  },
};

/** Takes notes and spaces out of shaders. Next to + and - they stay, where two of them in a row would be another sign. */
export const shaders: Plugin = {
  name: "shaders",
  apply: "build",
  transform(code, id) {
    if (!id.endsWith(".glsl?raw")) return;
    return code.replace(/"(?:[^"\\]|\\.)*"/, (text) => JSON.stringify((JSON.parse(text) as string)
      .split("\n").map((line) => line.replace(/\/\/.*/, "").replace(/\s+/g, " ").trim()).filter(Boolean)
      .map((line) => (line.startsWith("#") ? line : line.replace(/ ?([=*/<>,;(){}?:&|!]) ?/g, "$1"))).join("\n")
      .replace(/([;{}])\n(?!#)/g, "$1")));
  },
};

export default defineConfig({
  base: "./",
  plugins: [shaders, inside, styles, offline],
  build: {
    target: "es2023",
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        // Four files that arrive one after the other on a slow line. Each is a drop for the snake (src/page/loading).
        codeSplitting: {
          groups: [
            // What only a late world draws comes with that world.
            { name: "drawing", test: /src\/picture\/(?!grounds\/|fresh|frozen)/ },
            { name: "solver", test: /src\/body\/module/ },
            { name: "liquid", test: /src\/juice\/wasm/ },
          ],
        },
      },
    },
  },
});
