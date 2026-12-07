// Sudoku Nhí core: every level makes a valid puzzle with exactly one solution, the ladder, stars and the hub summary.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { APP } from "./helpers.mjs";
const S = createRequire(import.meta.url)(APP + "games/sudoku/sudoku-core.js");

test("every level: a full valid solution, the givens match it, exactly one solution, about the planned number of clues", () => {
  for (const L of S.LEVELS) for (const seed of [1, 42, 9999]) {
    const p = S.make(L.id, seed), d = S.SIZES[p.size], n = d.n;
    assert.equal(p.solution.length, n * n);
    assert.equal(S.conflicts(p.solution.slice(), p.size).size, 0, L.id + " solution breaks a rule");
    p.puzzle.forEach((v, i) => { if (v) assert.equal(v, p.solution[i]); });
    assert.equal(S.countSolutions(p.puzzle, d, 3), 1, L.id + " not unique");
    const clues = p.puzzle.filter(Boolean).length;
    assert.ok(clues >= L.clues && clues <= L.clues + (n === 9 ? 6 : 3), L.id + " clues " + clues);
  }
});
test("same seed, same puzzle; conflicts are found", () => {
  assert.deepEqual(S.make("6b", 7).puzzle, S.make("6b", 7).puzzle);
  const g = [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.deepEqual([...S.conflicts(g, 4)].sort(), [0, 1]);
});
test("ladder: 3 wins open the next level; stars by mistakes and hints; summary for the hub", () => {
  const k = S.newKid("Bin"), now = Date.now();
  assert.equal(S.unlocked(k), 0);
  assert.equal(S.win(k, "4a", { sec: 40 }, now), 3);
  assert.equal(S.win(k, "4a", { mistakes: 2 }, now), 2);
  assert.equal(S.win(k, "4a", { mistakes: 2, hints: 3 }, now), 1);
  assert.equal(S.unlocked(k), 1); assert.equal(k.stars, 6); assert.equal(k.best["4a"], 40);
  S.addTime(k, 125, now);
  const s = S.summary("c1", k, now);
  assert.equal(s.childId, "c1"); assert.equal(s.done, 1); assert.equal(s.total, S.LEVELS.length);
  assert.match(s.label, /Qua 1\/10 cấp · 3 câu đố/); assert.match(s.next, /Cấp 2: 4×4 Dễ \(0\/3\)/);
  assert.equal(s.minutesToday, 2); assert.equal(s.streak, 1); assert.deepEqual(s.weak, []);
  S.win(k, "4b", { mistakes: 5 }, now); assert.deepEqual(S.weak(k), ["4×4 Dễ"]);
  const y = S.newKid(); y.days = [S.dayKey(now - 864e5), S.dayKey(now - 2 * 864e5)];
  assert.equal(S.streak(y, now), 2, "yesterday still counts until today ends");
});
