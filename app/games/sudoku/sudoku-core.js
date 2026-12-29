"use strict";
/* Sudoku Nhí core: grids of 4×4 (2×2 boxes), 6×6 (2×3 boxes) and 9×9 (3×3 boxes), a generator that only makes puzzles
   with exactly one solution, the level ladder, and the progress kept per child. No DOM, so Node tests run it. */
const SudokuCore = (() => {
  const SIZES = { 4: { n: 4, br: 2, bc: 2 }, 6: { n: 6, br: 2, bc: 3 }, 9: { n: 9, br: 3, bc: 3 } };
  /* the ladder: 3 wins on a level opens the next one */
  const LEVELS = [
    { id: "4a", size: 4, clues: 11, name: "4×4 Làm quen" }, { id: "4b", size: 4, clues: 8, name: "4×4 Dễ" }, { id: "4c", size: 4, clues: 6, name: "4×4 Khéo" },
    { id: "6a", size: 6, clues: 24, name: "6×6 Dễ" }, { id: "6b", size: 6, clues: 19, name: "6×6 Vừa" }, { id: "6c", size: 6, clues: 15, name: "6×6 Khó" },
    { id: "9a", size: 9, clues: 42, name: "9×9 Dễ" }, { id: "9b", size: 9, clues: 34, name: "9×9 Vừa" }, { id: "9c", size: 9, clues: 29, name: "9×9 Khó" }, { id: "9d", size: 9, clues: 25, name: "9×9 Siêu" }
  ];
  const WINS_TO_PASS = 3;

  /* a small seeded random, so a puzzle can be made again from its seed */
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* may value v (1..n) go at cell i of grid g? */
  function fits(g, i, v, d) {
    const { n, br, bc } = d, r = Math.floor(i / n), c = i % n;
    for (let k = 0; k < n; k++) if (g[r * n + k] === v || g[k * n + c] === v) return false;
    const r0 = r - r % br, c0 = c - c % bc;
    for (let y = r0; y < r0 + br; y++) for (let x = c0; x < c0 + bc; x++) if (g[y * n + x] === v) return false;
    return true;
  }
  /* counts solutions up to `limit` (fills from the emptiest-choice cell first) */
  function countSolutions(g, d, limit = 2) {
    const n = d.n, a = g.slice(); let found = 0;
    (function go() {
      if (found >= limit) return;
      let best = -1, opts = null;
      for (let i = 0; i < a.length; i++) if (!a[i]) {
        const o = []; for (let v = 1; v <= n; v++) if (fits(a, i, v, d)) o.push(v);
        if (!o.length) return;
        if (!opts || o.length < opts.length) { best = i; opts = o; if (o.length === 1) break; }
      }
      if (best < 0) { found++; return; }
      for (const v of opts) { a[best] = v; go(); a[best] = 0; if (found >= limit) return; }
    })();
    return found;
  }
  function solved(d, r) {
    const n = d.n, g = new Array(n * n).fill(0);
    (function go(i) {
      if (i === g.length) return true;
      for (const v of shuffle(Array.from({ length: n }, (_, k) => k + 1), r)) { if (fits(g, i, v, d)) { g[i] = v; if (go(i + 1)) return true; g[i] = 0; } }
      return false;
    })(0);
    return g;
  }
  /* { size, solution, puzzle (0 = empty), seed, level } with exactly one solution */
  function make(levelId, seed = Date.now()) {
    const L = LEVELS.find(l => l.id === levelId) || LEVELS[0], d = SIZES[L.size], r = rng(seed);
    const solution = solved(d, r), puzzle = solution.slice();
    let clues = puzzle.length;
    for (const i of shuffle([...puzzle.keys()], r)) {
      if (clues <= L.clues) break;
      const keep = puzzle[i]; puzzle[i] = 0;
      if (countSolutions(puzzle, d, 2) !== 1) puzzle[i] = keep; else clues--;
    }
    return { size: L.size, box: [d.br, d.bc], solution, puzzle, seed, level: L.id };
  }
  /* cells that break a rule (same value twice in a row, column or box) */
  function conflicts(g, size) {
    const d = SIZES[size], bad = new Set();
    for (let i = 0; i < g.length; i++) if (g[i]) { const v = g[i]; g[i] = 0; if (!fits(g, i, v, d)) bad.add(i); g[i] = v; }
    return bad;
  }
  const complete = (g, solution) => g.every((v, i) => v === solution[i]);

  /* ---------- progress of one child ---------- */
  const dayKey = (t = Date.now()) => { const x = new Date(t); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  function newKid(name) { return { name: name || "", wins: {}, mistakes: {}, hints: {}, stars: 0, sec: {}, days: [], best: {}, created: Date.now() }; }
  /* a level is passed with 3 puzzles, or at once with a clean one (no mistake, no hint): no waiting for a child who can */
  const cleared = (k, id) => (k.wins[id] || 0) >= WINS_TO_PASS || !!(k.clean && k.clean[id]);
  function unlocked(k) { let i = 0; while (i < LEVELS.length - 1 && cleared(k, LEVELS[i].id)) i++; return i; }
  const passed = k => LEVELS.filter(l => cleared(k, l.id)).length;
  /* a finished puzzle: stars 3 (no mistake, no hint), 2 (≤ 2 of them), 1 */
  function win(k, levelId, { mistakes = 0, hints = 0, sec = 0 } = {}, now = Date.now()) {
    const stars = mistakes + hints === 0 ? 3 : mistakes + hints <= 2 ? 2 : 1;
    k.wins[levelId] = (k.wins[levelId] || 0) + 1;
    k.mistakes[levelId] = (k.mistakes[levelId] || 0) + mistakes;
    k.hints[levelId] = (k.hints[levelId] || 0) + hints;
    k.stars += stars; if (stars === 3) (k.clean || (k.clean = {}))[levelId] = 1;
    if (sec && (!k.best[levelId] || sec < k.best[levelId])) k.best[levelId] = Math.round(sec);
    const d = dayKey(now); if (!k.days.includes(d)) { k.days.push(d); k.days = k.days.slice(-60); }
    return stars;
  }
  function addTime(k, sec, now = Date.now()) {
    const d = dayKey(now); k.sec[d] = (k.sec[d] || 0) + sec;
    const keep = Object.keys(k.sec).sort().slice(-60); for (const x of Object.keys(k.sec)) if (!keep.includes(x)) delete k.sec[x];
  }
  const minutes = (k, now = Date.now(), days = 1) => { let s = 0; for (let i = 0; i < days; i++) s += k.sec[dayKey(now - i * 864e5)] || 0; return Math.round(s / 60); };
  /* days in a row with a win, ending today (or yesterday, so the streak does not vanish before today's game) */
  function streak(k, now = Date.now()) {
    let i = k.days.includes(dayKey(now)) ? 0 : 1, n = 0;
    while (k.days.includes(dayKey(now - i * 864e5))) { n++; i++; }
    return n;
  }
  /* levels with many mistakes or hints per win */
  function weak(k) {
    return LEVELS.filter(l => (k.wins[l.id] || 0) >= 1 && ((k.mistakes[l.id] || 0) + (k.hints[l.id] || 0)) / k.wins[l.id] >= 3).map(l => l.name).slice(0, 3);
  }
  /* the summary every game in Nhà Học Nhí sends */
  function summary(childId, k, now = Date.now()) {
    const p = passed(k), cur = LEVELS[unlocked(k)], won = Object.values(k.wins).reduce((a, b) => a + b, 0);
    return { childId, name: k.name, minutesToday: minutes(k, now), minutesWeek: minutes(k, now, 7), streak: streak(k, now), done: p, total: LEVELS.length,
      label: "Qua " + p + "/" + LEVELS.length + " cấp · " + won + " câu đố", next: p >= LEVELS.length ? "Thử phá kỷ lục thời gian 9×9 Siêu" : "Cấp " + (LEVELS.indexOf(cur) + 1) + ": " + cur.name + " (" + (k.wins[cur.id] || 0) + "/" + WINS_TO_PASS + ")",
      weak: weak(k) };
  }

  const api = { SIZES, LEVELS, WINS_TO_PASS, rng, fits, countSolutions, make, conflicts, complete, newKid, cleared, unlocked, passed, win, addTime, minutes, streak, weak, summary, dayKey };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
