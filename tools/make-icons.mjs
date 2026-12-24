/* Makes the app icons (PNG) of all three apps from art/logo-*.svg, with headless Chrome.
   Run: node tools/make-icons.mjs <logo.svg> <icons folder>   (default: this app). CHROME = path of Chrome when it is not on the PATH. */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = p => fileURLToPath(new URL(p, import.meta.url));
const logo = process.argv[2] || here("../app/art/logo-nha.svg"), out = process.argv[3] || here("../app/icons/");
const svg = readFileSync(logo, "utf8"), dir = mkdtempSync(join(tmpdir(), "icons-"));
/* maskable and Apple icons fill the whole square (the system cuts the corners itself), the drawing a little smaller */
const full = svg.replace(/rx="118"/g, 'rx="0"').replace(/<path d="M118 12h276[^>]*>/, "").replace('<g data-art="">', '<g transform="translate(36 36) scale(.86)">');
for (const [name, size, mask] of [["icon-192.png", 192], ["icon-512.png", 512], ["icon-maskable-512.png", 512, true], ["apple-touch-icon.png", 180, true], ["favicon-32.png", 32]]) {
  const page = join(dir, name + ".html");
  writeFileSync(page, `<style>html,body{margin:0;background:transparent;overflow:hidden}svg{display:block;width:${size}px;height:${size}px}</style>${mask ? full : svg}`);
  execFileSync(process.env.CHROME || "google-chrome", ["--headless=new", "--no-sandbox", "--hide-scrollbars", "--default-background-color=00000000", `--window-size=${size},${size}`, "--screenshot=" + join(out, name), pathToFileURL(page).href], { stdio: "ignore" });
}
console.log("icons written to", out);
