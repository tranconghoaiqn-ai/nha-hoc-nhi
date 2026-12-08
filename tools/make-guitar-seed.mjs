// Builds app/games/guitar/seed.js, the starting song book, from the learner's sheet:
//   node tools/make-guitar-seed.mjs path/to/link-hoc-nhac.xlsx
// Only titles, styles, status and links go in (and short pattern notes of lessons): no lyrics or tabs.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { GXlsx, GSongbook } from "../tests/helpers.mjs";
const src = process.argv[2];
if (!src) { console.error("usage: node tools/make-guitar-seed.mjs file.xlsx"); process.exit(1); }
const buf = readFileSync(src);
const wb = await GXlsx.read(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
const items = GSongbook.merge([], GSongbook.fromWorkbook(wb)).items;
const out = items.map(i => {
  const o = { kind: i.kind, title: i.title.trim(), styles: i.styles, status: i.status, links: i.links };
  if (i.kind === "lesson" && i.notes && i.notes.length <= 120) o.notes = i.notes;
  return o;
});
const file = fileURLToPath(new URL("../app/games/guitar/seed.js", import.meta.url));
writeFileSync(file, `"use strict";
/* The learner's starting song book, made by tools/make-guitar-seed.mjs from their sheet (titles, styles, status and links only).
   Loaded once into an empty song book; "Nạp lại sổ mẫu" in Cài đặt adds what is missing. */
const GSeed = { v: "${new Date().toISOString().slice(0, 10)}", items: ${JSON.stringify(out, null, 0).replace(/\},\{/g, "},\n  {")} };
if (typeof module !== "undefined") module.exports = GSeed;
`);
console.log(out.length + " items -> " + file);
