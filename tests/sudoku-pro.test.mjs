// Sudoku for grown-ups: the solver, the technique grader, the graded bank, transforms, the daily puzzle, hints and records.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { APP } from "./helpers.mjs";
const require = createRequire(import.meta.url);
const P = require(APP + "games/sudoku/pro-core.js");
const BANK = require(APP + "games/sudoku/pro-bank.js");

const valid = g => P.UNITS.every(u => new Set(u.map(i => g[i])).size === 9 && u.every(i => g[i] >= 1 && g[i] <= 9));

test("the bank: every level has puzzles, each with exactly one solution, graded at its own level", () => {
  for (const L of P.LEVELS) {
    const list = BANK[L.id]; assert.ok(list.length >= 100, L.id);
    assert.equal(new Set(list).size, list.length, L.id + " has repeats");
    for (const s of list.slice(0, 25)) {
      const g = P.parse(s), clues = g.filter(Boolean).length;
      assert.equal(P.solve(g, 2).count, 1, L.id + " not unique");
      assert.ok(clues >= L.clues[0] && clues <= L.clues[1], L.id + " clues " + clues);
      assert.equal(P.grade(g).tier, L.tier, L.id + " " + s);
    }
  }
});

test("the grader never places a wrong digit nor removes the right one", () => {
  const r = P.rng(99);
  for (let k = 0; k < 150; k++) {
    const { puzzle, solution } = P.minimal(r); assert.ok(valid(solution));
    const g = puzzle.slice(), c = P.candidates(g); let s;
    while ((s = P.step(g, c))) for (let i = 0; i < 81; i++) {
      if (g[i]) assert.equal(g[i], solution[i], s.tech);
      else assert.ok(c[i] & P.bit(solution[i]), s.tech + " removed the answer");
    }
  }
});

test("each technique shows up somewhere in the bank, and the hard levels need it", () => {
  const seen = {};
  for (const lv of ["vua", "kho", "gioi"]) for (const s of BANK[lv].slice(0, 60)) for (const t of Object.keys(P.grade(P.parse(s)).techs)) seen[t] = 1;
  for (const t of ["nakedSingle", "hiddenSingle", "pointing", "nakedPair", "xWing", "xyWing"]) assert.ok(seen[t], t);
  for (const s of BANK.acmong.slice(0, 10)) assert.equal(P.grade(P.parse(s)).solved, false);
});

test("a transformed puzzle is a different grid with one solution and the same clue count", () => {
  for (const lv of ["de", "kho", "acmong"]) for (let k = 0; k < 5; k++) {
    const s = BANK[lv][k], t = P.transform(s, 1000 + k), g = P.parse(t);
    assert.notEqual(t, s); assert.equal(g.filter(Boolean).length, P.parse(s).filter(Boolean).length);
    assert.equal(P.solve(g, 2).count, 1);
  }
  assert.equal(P.transform(BANK.vua[0], 7), P.transform(BANK.vua[0], 7));
});

test("daily puzzle: same for the same day, level by weekday, different the next day", () => {
  const mon = new Date(2026, 11, 7, 9).getTime(), sat = new Date(2026, 11, 12, 20).getTime();
  const a = P.daily(BANK, mon), b = P.daily(BANK, mon + 3600e3), c = P.daily(BANK, mon + 86400e3);
  assert.equal(a.key, "2026-12-07"); assert.equal(a.puzzle, b.puzzle); assert.notEqual(a.puzzle, c.puzzle);
  assert.equal(a.level, "vua"); assert.equal(P.daily(BANK, sat).level, "acmong");
  assert.equal(P.solve(P.parse(a.puzzle), 2).count, 1);
});

test("hint: a wrong number first, else the next logical cell with the technique it needs", () => {
  const g = P.parse(BANK.de[0]), sol = P.solve(g, 1).solution;
  const empty = g.findIndex(v => !v), cur = g.slice(); cur[empty] = sol[empty] % 9 + 1;
  assert.deepEqual(P.hint(cur, sol), { kind: "wrong", cell: empty });
  const h = P.hint(g, sol); assert.equal(h.kind, "place"); assert.equal(h.value, sol[h.cell]); assert.equal(g[h.cell], 0);
  assert.ok(["nakedSingle", "hiddenSingle"].includes(h.tech));
  const hard = P.parse(BANK.gioi[0]), hs = P.solve(hard, 1).solution;
  let cur2 = hard.slice(), worst = 1;
  for (let k = 0; k < 81 && cur2.some(v => !v); k++) { const x = P.hint(cur2, hs); assert.equal(x.value, hs[x.cell]); worst = Math.max(worst, P.TECH[x.tech].tier); cur2[x.cell] = x.value; }
  assert.ok(cur2.every((v, i) => v === hs[i])); assert.equal(worst, 4);
});

test("notes: auto notes are the candidates; placing a number clears it from its peers' notes", () => {
  const g = P.parse(BANK.vua[1]), n = P.autoNotes(g), i = g.findIndex(v => !v), d = P.digits(n[i])[0];
  assert.ok(n.every((m, k) => g[k] ? m === 0 : m > 0));
  const after = P.clearNotes(n, i, d);
  assert.equal(after[i], 0); for (const p of P.PEERS[i]) assert.equal(after[p] & P.bit(d), 0);
});

test("records: best time only without hints, daily marked, a loss resets the streak", () => {
  const st = P.newStats();
  assert.equal(P.record(st, "kho", { won: true, sec: 600 }).best, true);
  assert.equal(P.record(st, "kho", { won: true, sec: 300, hints: 1 }).best, false);
  assert.equal(P.record(st, "kho", { won: true, sec: 500 }, "2026-12-07").best, true);
  P.record(st, "kho", { won: false, sec: 100 });
  assert.deepEqual(st.levels.kho, { played: 4, won: 3, best: 500, total: 1400, perfect: 2, streak: 0 });
  assert.equal(st.dailyDone["2026-12-07"], 500);
});
