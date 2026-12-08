// Builds app/games/sudoku/pro-bank.js: puzzles for the grown-ups' Sudoku, graded by the techniques a person needs.
// Each puzzle has exactly one solution. The app turns each into many by relabelling and shuffling (same difficulty).
// Run: node tools/make-sudoku-bank.mjs [perLevel=200] [seed=2026]   then node tools/stamp.mjs
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const P = require("../app/games/sudoku/pro-core.js");
const per = +(process.argv[2] || 200), r = P.rng(+(process.argv[3] || 2026));
const bank = {};
for (const L of P.LEVELS) {
  const seen = new Set(); bank[L.id] = [];
  while (bank[L.id].length < per) { const s = P.makeFor(L.id, r); if (s && !seen.has(s)) { seen.add(s); bank[L.id].push(s); } }
  console.log(L.id, bank[L.id].length);
}
const out = fileURLToPath(new URL("../app/games/sudoku/pro-bank.js", import.meta.url));
writeFileSync(out, '"use strict";\n/* made by tools/make-sudoku-bank.mjs: 81 characters per puzzle, "." = empty */\nconst SUDOKU_BANK = ' + JSON.stringify(bank).replace(/\],/g, "],\n") + ";\nif (typeof module !== \"undefined\") module.exports = SUDOKU_BANK;\n");
