"use strict";
/* Sudoku for grown-ups (9×9). A fast solver that counts solutions, a grader that solves the way a person does and
   reports the hardest technique it needed, hints that name that technique, and transforms that turn one puzzle into
   many of the same difficulty. No DOM, so Node tests and the bank builder (tools/make-sudoku-bank.mjs) run it. */
const SudokuPro = (() => {
  const ALL = 0x1ff;
  const bit = v => 1 << (v - 1);
  const pop = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  const digits = m => { const out = []; for (let v = 1; v <= 9; v++) if (m & bit(v)) out.push(v); return out; };
  const rowOf = i => (i / 9) | 0, colOf = i => i % 9, boxOf = i => ((rowOf(i) / 3) | 0) * 3 + ((colOf(i) / 3) | 0);

  /* the 27 units (9 rows, 9 columns, 9 boxes) and the 20 peers of each cell */
  const UNITS = [];
  for (let r = 0; r < 9; r++) UNITS.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
  for (let c = 0; c < 9; c++) UNITS.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
  for (let b = 0; b < 9; b++) { const r0 = ((b / 3) | 0) * 3, c0 = (b % 3) * 3, u = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) u.push((r0 + y) * 9 + c0 + x); UNITS.push(u); }
  const PEERS = Array.from({ length: 81 }, (_, i) => {
    const s = new Set(); for (const u of [UNITS[rowOf(i)], UNITS[9 + colOf(i)], UNITS[18 + boxOf(i)]]) for (const j of u) if (j !== i) s.add(j);
    return [...s];
  });
  const sees = (a, b) => a !== b && (rowOf(a) === rowOf(b) || colOf(a) === colOf(b) || boxOf(a) === boxOf(b));

  const parse = s => Array.from(String(s).replace(/[^0-9.]/g, "").slice(0, 81), ch => ch === "." ? 0 : +ch);
  const str = g => g.map(v => v || ".").join("");

  /* candidates of every empty cell; null when a filled cell already breaks a rule */
  function candidates(g) {
    const cand = new Array(81).fill(0);
    for (let i = 0; i < 81; i++) {
      if (g[i]) { for (const p of PEERS[i]) if (g[p] === g[i]) return null; continue; }
      let m = ALL; for (const p of PEERS[i]) if (g[p]) m &= ~bit(g[p]);
      cand[i] = m;
    }
    return cand;
  }

  /* ---------- solving by search ---------- */
  /* counts solutions up to `limit`; also returns the first one found */
  function solve(g, limit = 2) {
    const a = g.slice(), cand = candidates(a); let count = 0, first = null;
    if (!cand) return { count: 0, solution: null };
    (function go(cand) {
      if (count >= limit) return;
      let best = -1, bm = 0, bc = 10;
      for (let i = 0; i < 81; i++) if (!a[i]) { const c = pop(cand[i]); if (c === 0) return; if (c < bc) { bc = c; best = i; bm = cand[i]; if (c === 1) break; } }
      if (best < 0) { count++; if (!first) first = a.slice(); return; }
      for (const v of digits(bm)) {
        const next = cand.slice(), b = bit(v); let ok = true;
        a[best] = v; next[best] = 0;
        for (const p of PEERS[best]) if (!a[p] && (next[p] & b)) { next[p] &= ~b; if (!next[p]) { ok = false; break; } }
        if (ok) go(next);
        a[best] = 0;
        if (count >= limit) return;
      }
    })(cand);
    return { count, solution: first };
  }
  const unique = g => solve(g, 2).count === 1;

  /* a full random grid, then clues taken away while the answer stays unique (a minimal puzzle) */
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function fullGrid(r) {
    const g = new Array(81).fill(0);
    (function go(i) {
      if (i === 81) return true;
      const cand = candidates(g); const opts = shuffle(digits(cand[i]), r);
      for (const v of opts) { g[i] = v; if (go(i + 1)) return true; }
      g[i] = 0; return false;
    })(0);
    return g;
  }
  /* symmetric: clues leave in pairs mirrored through the centre, the classic look */
  function minimal(r, symmetric = true) {
    const solution = fullGrid(r), puzzle = solution.slice();
    for (const i of shuffle([...Array(41).keys()], r)) {
      const j = 80 - i, ki = puzzle[i], kj = puzzle[j];
      puzzle[i] = 0; if (symmetric) puzzle[j] = 0;
      if (!unique(puzzle)) { puzzle[i] = ki; puzzle[j] = kj; }
    }
    return { puzzle, solution };
  }

  /* ---------- solving like a person ---------- */
  const TECH = {
    nakedSingle: { tier: 1, vi: "Ô chỉ còn một số" }, hiddenSingle: { tier: 1, vi: "Số chỉ còn một chỗ" },
    pointing: { tier: 2, vi: "Khoá theo khối" }, claiming: { tier: 2, vi: "Khoá theo hàng/cột" },
    nakedPair: { tier: 3, vi: "Cặp lộ" }, hiddenPair: { tier: 3, vi: "Cặp ẩn" }, nakedTriple: { tier: 3, vi: "Bộ ba lộ" }, hiddenTriple: { tier: 3, vi: "Bộ ba ẩn" },
    xWing: { tier: 4, vi: "X-Wing" }, swordfish: { tier: 4, vi: "Swordfish" }, xyWing: { tier: 4, vi: "XY-Wing" },
    guess: { tier: 5, vi: "Thử và loại" }
  };
  function combos(arr, k, start = 0, pre = [], out = []) {
    if (pre.length === k) { out.push(pre.slice()); return out; }
    for (let i = start; i < arr.length; i++) { pre.push(arr[i]); combos(arr, k, i + 1, pre, out); pre.pop(); }
    return out;
  }
  /* one logical step on (g, cand), simplest technique first. Returns { tech, place?: [i, v], cells? } or null */
  function step(g, cand) {
    const put = (i, v, tech) => { g[i] = v; cand[i] = 0; for (const p of PEERS[i]) cand[p] &= ~bit(v); return { tech, place: [i, v] }; };
    const drop = (cells, mask) => { let any = false; for (const c of cells) if (!g[c] && (cand[c] & mask)) { cand[c] &= ~mask; any = true; } return any; };
    for (let i = 0; i < 81; i++) if (!g[i] && pop(cand[i]) === 1) return put(i, digits(cand[i])[0], "nakedSingle");
    for (const u of UNITS) for (let v = 1; v <= 9; v++) {
      let at = -1, n = 0; for (const c of u) if (!g[c] && (cand[c] & bit(v))) { at = c; n++; }
      if (n === 1) return put(at, v, "hiddenSingle");
    }
    /* pointing: inside a box the digit sits on one line, so the rest of that line cannot hold it; claiming: the reverse */
    for (let b = 18; b < 27; b++) for (let v = 1; v <= 9; v++) {
      const cs = UNITS[b].filter(c => !g[c] && (cand[c] & bit(v))); if (cs.length < 2) continue;
      for (const line of [rowOf, colOf]) if (cs.every(c => line(c) === line(cs[0]))) {
        const u = UNITS[(line === rowOf ? 0 : 9) + line(cs[0])].filter(c => boxOf(c) !== b - 18);
        if (drop(u, bit(v))) return { tech: "pointing", cells: cs, digit: v };
      }
    }
    for (let k = 0; k < 18; k++) for (let v = 1; v <= 9; v++) {
      const cs = UNITS[k].filter(c => !g[c] && (cand[c] & bit(v))); if (cs.length < 2) continue;
      if (cs.every(c => boxOf(c) === boxOf(cs[0]))) { const u = UNITS[18 + boxOf(cs[0])].filter(c => !UNITS[k].includes(c)); if (drop(u, bit(v))) return { tech: "claiming", cells: cs, digit: v }; }
    }
    /* naked and hidden pairs, then triples */
    for (const size of [2, 3]) {
      for (const u of UNITS) {
        const empty = u.filter(c => !g[c]); if (empty.length <= size) continue;
        for (const set of combos(empty.filter(c => pop(cand[c]) <= size), size)) {
          const m = set.reduce((a, c) => a | cand[c], 0);
          if (pop(m) === size && drop(empty.filter(c => !set.includes(c)), m)) return { tech: size === 2 ? "nakedPair" : "nakedTriple", cells: set };
        }
        const free = digits(empty.reduce((a, c) => a | cand[c], 0));
        for (const ds of combos(free, size)) {
          const m = ds.reduce((a, v) => a | bit(v), 0), where = empty.filter(c => cand[c] & m);
          if (where.length !== size || !ds.every(v => where.some(c => cand[c] & bit(v)))) continue;
          let any = false; for (const c of where) if (cand[c] & ~m) { cand[c] &= m; any = true; }
          if (any) return { tech: size === 2 ? "hiddenPair" : "hiddenTriple", cells: where };
        }
      }
    }
    /* fish: a digit confined to the same k columns in k rows (or the transpose) */
    for (const size of [2, 3]) for (let v = 1; v <= 9; v++) for (const byRow of [true, false]) {
      const lines = [];
      for (let a = 0; a < 9; a++) {
        const cells = UNITS[(byRow ? 0 : 9) + a].filter(c => !g[c] && (cand[c] & bit(v)));
        if (cells.length >= 2 && cells.length <= size) lines.push({ a, cross: cells.map(c => byRow ? colOf(c) : rowOf(c)) });
      }
      for (const set of combos(lines, size)) {
        const cross = [...new Set(set.flatMap(l => l.cross))]; if (cross.length !== size) continue;
        const keep = new Set(set.map(l => l.a)), cells = [];
        for (const x of cross) for (const c of UNITS[(byRow ? 9 : 0) + x]) if (!keep.has(byRow ? rowOf(c) : colOf(c))) cells.push(c);
        if (drop(cells, bit(v))) return { tech: size === 2 ? "xWing" : "swordfish", digit: v };
      }
    }
    /* XY-wing: a two-candidate pivot {a,b} sees {a,c} and {b,c}; whatever happens, c lands on one of the pincers */
    const bi = []; for (let i = 0; i < 81; i++) if (!g[i] && pop(cand[i]) === 2) bi.push(i);
    for (const p of bi) {
      const [a, b] = digits(cand[p]), around = bi.filter(x => sees(p, x));
      for (const x of around) for (const y of around) {
        if (x >= y) continue;
        const mx = cand[x], my = cand[y];
        for (const [first, second] of [[a, b], [b, a]]) {
          if (!(mx & bit(first)) || (mx & bit(second)) || !(my & bit(second)) || (my & bit(first))) continue;
          const c = mx & ~bit(first); if (c !== (my & ~bit(second)) || pop(c) !== 1) continue;
          const hit = []; for (let i = 0; i < 81; i++) if (!g[i] && i !== x && i !== y && i !== p && sees(i, x) && sees(i, y)) hit.push(i);
          if (drop(hit, c)) return { tech: "xyWing", cells: [p, x, y] };
        }
      }
    }
    return null;
  }
  /* grades a puzzle: { solved, tier (1..5), techs: {name: count}, steps } */
  function grade(puzzle) {
    const g = puzzle.slice(), cand = candidates(g), techs = {};
    if (!cand) return { solved: false, tier: 0, techs, steps: 0 };
    let tier = 1, steps = 0, s;
    while ((s = step(g, cand))) { techs[s.tech] = (techs[s.tech] || 0) + 1; tier = Math.max(tier, TECH[s.tech].tier); steps++; }
    const solved = g.every(Boolean);
    return { solved, tier: solved ? tier : 5, techs, steps };
  }

  /* ---------- levels ---------- */
  const LEVELS = [
    { id: "de", name: "Dễ", tier: 1, clues: [36, 40] },
    { id: "vua", name: "Vừa", tier: 2, clues: [22, 34] },
    { id: "kho", name: "Khó", tier: 3, clues: [20, 32] },
    { id: "gioi", name: "Chuyên gia", tier: 4, clues: [20, 30] },
    { id: "acmong", name: "Ác mộng", tier: 5, clues: [17, 30] }
  ];
  const level = id => LEVELS.find(l => l.id === id) || LEVELS[0];
  /* used by the bank builder: one puzzle string that grades exactly at this level, or null */
  function makeFor(levelId, r) {
    const L = level(levelId), { puzzle, solution } = minimal(r);
    const gr = grade(puzzle); if (gr.tier !== L.tier) return null;
    /* easy ones get clues back until they reach the friendly count */
    if (L.id === "de") { const holes = shuffle(puzzle.map((v, i) => v ? -1 : i).filter(i => i >= 0), r); const want = L.clues[0] + Math.floor(r() * (L.clues[1] - L.clues[0] + 1)); while (puzzle.filter(Boolean).length < want) { const i = holes.pop(); puzzle[i] = solution[i]; } }
    const clues = puzzle.filter(Boolean).length; if (clues < L.clues[0] || clues > L.clues[1]) return null;
    return str(puzzle);
  }

  /* ---------- same puzzle, new face: relabel digits, shuffle lines inside bands and bands, maybe transpose ---------- */
  function transform(s, seed) {
    const r = rng(seed), g = parse(s), digit = [0, ...shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], r)];
    const order = () => shuffle([0, 1, 2], r).flatMap(b => shuffle([0, 1, 2], r).map(x => b * 3 + x));
    const rows = order(), cols = order(), flip = r() < 0.5, out = new Array(81);
    for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { const v = g[rows[y] * 9 + cols[x]]; out[flip ? x * 9 + y : y * 9 + x] = v ? digit[v] : 0; }
    return str(out);
  }

  /* ---------- the daily puzzle: Monday gentle, the weekend hard; the same for everyone on the same day ---------- */
  const DAILY = ["gioi", "vua", "vua", "kho", "kho", "gioi", "acmong"]; /* by getDay(): Sunday first */
  function dayKey(t = Date.now()) { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function daily(bank, t = Date.now()) {
    const key = dayKey(t), lv = DAILY[new Date(t).getDay()], list = bank[lv] || [];
    let h = 2166136261; for (const ch of key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    return list.length ? { key, level: lv, puzzle: transform(list[h % list.length], h) } : null;
  }
  function pick(bank, levelId, seed) {
    const list = bank[levelId] || []; if (!list.length) return null;
    const r = rng(seed); return transform(list[Math.floor(r() * list.length)], Math.floor(r() * 4294967296));
  }

  /* ---------- a hint for the grid as the player has it now ---------- */
  /* first a wrong number, then the next cell that logic fills, named by the hardest technique needed to reach it */
  function hint(cur, solution) {
    for (let i = 0; i < 81; i++) if (cur[i] && cur[i] !== solution[i]) return { kind: "wrong", cell: i };
    const g = cur.slice(), cand = candidates(g); if (!cand) return null;
    let hardest = null, s;
    while ((s = step(g, cand))) {
      if (!hardest || TECH[s.tech].tier > TECH[hardest].tier) hardest = s.tech;
      if (s.place) return { kind: "place", cell: s.place[0], value: s.place[1], tech: hardest, vi: TECH[hardest].vi, direct: hardest === s.tech };
    }
    const i = cur.findIndex(v => !v); return i < 0 ? null : { kind: "place", cell: i, value: solution[i], tech: "guess", vi: TECH.guess.vi, direct: false };
  }

  /* ---------- notes ---------- */
  const autoNotes = cur => { const c = candidates(cur) || new Array(81).fill(0); return c.map((m, i) => cur[i] ? 0 : m); };
  /* placing v at i takes v out of the notes of its peers */
  function clearNotes(notes, i, v) { const out = notes.slice(); out[i] = 0; for (const p of PEERS[i]) out[p] &= ~bit(v); return out; }

  /* ---------- records ---------- */
  function newStats() { const s = {}; for (const L of LEVELS) s[L.id] = { played: 0, won: 0, best: 0, total: 0, perfect: 0, streak: 0 }; return { levels: s, dailyDone: {} }; }
  function record(stats, levelId, { won, sec, mistakes = 0, hints = 0 }, daily = null) {
    const st = stats.levels[levelId] || (stats.levels[levelId] = { played: 0, won: 0, best: 0, total: 0, perfect: 0, streak: 0 });
    st.played++;
    if (!won) { st.streak = 0; return { best: false }; }
    st.won++; st.total += sec; st.streak++;
    if (!mistakes && !hints) st.perfect++;
    const best = !hints && (!st.best || sec < st.best); if (best) st.best = sec;
    if (daily) stats.dailyDone[daily] = sec;
    return { best };
  }

  return { LEVELS, TECH, ALL, bit, pop, digits, parse, str, candidates, solve, unique, rng, minimal, grade, step, level, makeFor,
    transform, daily, pick, hint, autoNotes, clearNotes, dayKey, newStats, record, PEERS, UNITS, rowOf, colOf, boxOf, sees };
})();
if (typeof module !== "undefined") module.exports = SudokuPro;
