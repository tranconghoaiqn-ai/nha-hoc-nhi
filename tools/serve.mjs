// Local server that lays the apps out the way GitHub Pages does, one folder each on the same site:
//   /nha-hoc-nhi/  this app          /kana-nhi/  and  /vuong-quoc-co-nhi/  the games, if their folders are given
// Run: node tools/serve.mjs [port]   then open http://localhost:8080/nha-hoc-nhi/
// Game folders: set KANA_DIR and CONHI_DIR to each game's app/ folder, or keep the repos next to this one
// (../kana-nhi/app and ../repo-co-nhi/app or ../vuong-quoc-co-nhi/app are found by themselves).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, extname, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav", ".webm": "audio/webm", ".wasm": "application/wasm", ".mjs": "text/javascript; charset=utf-8" };
const first = list => list.find(p => p && existsSync(p)) || null;
export function mounts(extra = {}) {
  const m = {
    "/nha-hoc-nhi/": join(HERE, "app"),
    "/kana-nhi/": first([process.env.KANA_DIR, resolve(HERE, "../kana-nhi/app")]),
    "/vuong-quoc-co-nhi/": first([process.env.CONHI_DIR, resolve(HERE, "../repo-co-nhi/app"), resolve(HERE, "../vuong-quoc-co-nhi/app")])
  };
  Object.assign(m, extra);
  for (const k of Object.keys(m)) if (!m[k]) delete m[k];
  return m;
}
export function serve(port = 8080, extra = {}) {
  const M = mounts(extra);
  const srv = createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p === "/") { res.writeHead(302, { location: "/nha-hoc-nhi/" }).end(); return; }
      const base = Object.keys(M).find(k => p.startsWith(k) || p + "/" === k);
      if (!base) throw new Error("no app here");
      if (p + "/" === base) { res.writeHead(302, { location: base }).end(); return; }
      let rest = p.slice(base.length); if (rest === "" || rest.endsWith("/")) rest += "index.html";
      const root = normalize(M[base]), file = normalize(join(root, rest));
      if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
      const st = await stat(file); if (!st.isFile()) throw new Error("not a file");
      res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
      res.end(await readFile(file));
    } catch (e) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("not found"); }
  });
  return new Promise(r => srv.listen(port, () => r(srv)));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const port = Number(process.argv[2]) || 8080;
  await serve(port);
  for (const [k, v] of Object.entries(mounts())) console.log("http://localhost:" + port + k + "  <-  " + v);
}
