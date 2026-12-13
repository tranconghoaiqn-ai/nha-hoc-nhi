// Writes app/games/guitar/data/bai-mau.gp: the app's own Am-Em example (the same intro as the 📄 Bài mẫu tab) as a
// Guitar Pro 7 file with a guitar and a bass track, so "Mở bản nhạc" can be tried without a file of one's own.
// Made with the vendored alphaTab: node tools/make-guitar-gp-sample.mjs
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const at = require("../app/vendor/alphatab/alphaTab.min.js");
export const TEX = `\\title "Bài mẫu Am - Em" \\subtitle "Guitar AI Tutor" \\tempo 66
\\track "Guitar" \\instrument 25
\\staff {score tabs}
\\ts 2 4
\\section "Câu 1" 0.5.8 {ch "Am"} 2.3.8 1.2.8 2.3.8 | 0.5.8 1.2.8 0.1.8 1.2.8 |
\\section "Câu 2" 5.1{sl}.8 7.1.8 5.1.8 5.2.8 | 0.6.8 {ch "Em"} 5.2.8 4.3.8 5.2.8 |
\\section "Câu 3" 2.4.8 0.3.8 0.3{h}.8 2.3.8 | 0.5.8 {ch "Am"} 3.2.8 3.2{h}.8 1.2.8 |
\\section "Câu 4" 0.5.8 2.3.8 1.2.8 2.3{v}.8 | 0.5.2 |
\\track "Bass" \\instrument 33
\\staff {score tabs} \\tuning G2 D2 A1 E1
\\ts 2 4
0.3.4 0.3.4 | 0.3.4 7.3.4 | 0.4.4 2.4.4 | 0.4.4 2.4.4 | 2.3.4 0.3.4 | 0.3.4 0.3.4 | 0.3.4 0.3.4 | 0.3.2 |
`;
export function make() {
  const s = new at.Settings();
  const imp = new at.importer.AlphaTexImporter(); imp.initFromString(TEX, s);
  return new at.exporter.Gp7Exporter().export(imp.readScore(), s);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = fileURLToPath(new URL("../app/games/guitar/data/bai-mau.gp", import.meta.url));
  writeFileSync(out, make()); console.log("wrote", out);
}
