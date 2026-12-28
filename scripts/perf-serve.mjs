// Serves .builds/perf to the measuring scripts, on this machine only.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { gzipSync } from "node:zlib";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/json" };

export async function serve(port = 5231) {
  const server = createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(request.url.split("?")[0]));
    if (path === "/") return response.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><link rel=icon href=data:,><title>perf</title><body>");
    try {
      const file = path.endsWith("/") ? `${path}index.html` : path, body = await readFile(join(".builds/perf", file)), type = TYPES[extname(file)] ?? "text/html";
      // Packed as on the real host.
      const packed = !type.startsWith("image/");
      response.writeHead(200, { "content-type": type, "cache-control": "max-age=600", ...(packed && { "content-encoding": "gzip" }) }).end(packed ? gzipSync(body) : body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(port, "127.0.0.1", done));
  return { url: `http://127.0.0.1:${port}/`, close: () => server.close() };
}

/** `name=value` among the arguments. */
export const option = (name, usual) => process.argv.find((one) => one.startsWith(`${name}=`))?.slice(name.length + 1) ?? usual;
export const middle = (list) => list.toSorted((a, b) => a - b)[list.length >> 1];
