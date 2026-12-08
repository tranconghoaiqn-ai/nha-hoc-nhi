// Cờ vây Nhí: liberties, captures, suicide, ko, scoring, the capture game, the computer's levels, and every lesson.
import { test } from "node:test";
import assert from "node:assert/strict";
import { GO, GOAI, GOLessons } from "./helpers.mjs";
const { BLACK, WHITE, EMPTY, PASS } = GO;

test("liberties, capture, suicide is not allowed unless it captures", () => {
  const b = new GO.Board(5).setup(["b3", "c4", "d3"], ["c3"]);
  assert.equal(b.libs(b.parse("c3")), 1);
  assert.equal(b.play(b.parse("c2")), 1);
  assert.equal(b.c[b.parse("c3")], EMPTY); assert.equal(b.caps[BLACK], 1);
  const s = new GO.Board(5).setup(["b3", "c4", "d3", "c2"], [], WHITE);
  assert.equal(s.legal(s.parse("c3")), false);
  assert.equal(s.play(s.parse("c3")), -1);
  const corner = new GO.Board(5).setup(["a2", "b1"], ["a3", "b2", "c1"], WHITE);
  assert.equal(corner.legal(corner.parse("a1")), true, "filling the last liberty is fine when it captures");
});
test("ko: the stone cannot be taken back at once, but can after a move elsewhere", () => {
  const b = new GO.Board(5).setup(["b3", "c4", "c2"], ["c3", "d4", "d2", "e3"]);
  assert.equal(b.play(b.parse("d3")), 1);
  assert.equal(b.legal(b.parse("c3")), false);
  b.play(b.parse("a5")); b.play(b.parse("a1"));
  assert.equal(b.legal(b.parse("c3")), true);
});
test("area scoring with komi and dead stones; the capture game winner", () => {
  const b = new GO.Board(5, 0.5).setup(["c1", "c2", "c3", "c4", "c5"], ["d1", "d2", "d3", "d4", "d5"]);
  let sc = b.score(); assert.equal(sc.black, 15); assert.equal(sc.white, 10); assert.equal(sc.diff, 4.5);
  b.setup(["e3"], []); sc = b.score([b.parse("e3")]); assert.equal(sc.white, 10);
  const c = new GO.Board(5).setup(["b3", "c4", "d3"], ["c3"]); c.play(c.parse("c2"));
  assert.equal(GO.captureWinner(c, 1), BLACK); assert.equal(GO.captureWinner(c, 2), 0);
});
test("the computer captures when it can, runs from atari, and passes when the board is settled", () => {
  const b = new GO.Board(5).setup(["c3"], ["b3", "c4", "d3"], WHITE);
  for (const level of [2, 4]) assert.equal(GOAI.choose(b.clone(), { level, seed: 3 }).move, b.parse("c2"), "level " + level);
  const run = new GO.Board(7).setup(["c4", "d5", "e4"], ["d4"], WHITE);
  assert.equal(GOAI.choose(run, { level: 2, seed: 1 }).move, run.parse("d3"));
  const full = new GO.Board(5, 0.5).setup(["a2", "a4", "b1", "b2", "b3", "b4", "b5", "c1", "c2", "c3", "c4", "c5"], ["d1", "d2", "d3", "d4", "d5", "e2", "e4"], WHITE); full.passes = 1;
  assert.equal(GOAI.choose(full, { level: 3, seed: 1 }).move, PASS);
});
test("a stronger level beats a weaker one on 7×7 (level 4 vs level 1, 2 games)", { timeout: 120000 }, () => {
  GOAI.setSeed(7); let wins = 0;
  for (let g = 0; g < 2; g++) {
    const b = new GO.Board(7), strong = g ? WHITE : BLACK;
    while (b.passes < 2 && b.moves < 150) b.play(GOAI.choose(b, { level: b.turn === strong ? 4 : 1 }).move);
    const sc = b.score(GOAI.deadStones(b)); if ((sc.diff > 0) === (strong === BLACK)) wins++;
  }
  assert.equal(wins, 2);
});

/* lessons: tap answers, and each play exercise has a way through with White's replies */
function solve(e, b, made) {
  for (const p of b.points()) {
    if (!b.legal(p, BLACK)) continue;
    const a = b.clone(); a.play(p);
    const r = GOLessons.judge(e, b, a, p, made + 1);
    if (r === "ok") return [a.name(p)];
    if (r === "fail" || e.type !== "capture") continue;
    a.play(GOLessons.reply(a, e.targets));
    if (GOLessons.escaped(e, a)) continue;
    const near = a.libList(a.parse(e.targets[0])).length <= 2;
    if (near && made + 1 < e.max) { const s = solve(e, a, made + 1); if (s) return [a.name(p), ...s]; }
  }
  return null;
}
test("every lesson exercise is sound and can be solved", { timeout: 120000 }, () => {
  for (const L of GOLessons.LESSONS) {
    assert.ok(L.say.length && L.ex.length, L.id);
    L.ex.forEach((e, i) => {
      const tag = L.id + " #" + (i + 1), b = GOLessons.board(e);
      assert.ok(e.goal && e.hint, tag + " goal and hint");
      for (const p of b.points()) if (b.c[p] !== EMPTY) assert.ok(b.libs(p) >= 1, tag + " stone without liberty at " + b.name(p));
      if (e.type === "libs") assert.ok(GOLessons.liberties(e).length >= 2, tag);
      else if (e.type === "forbid") { const f = GOLessons.forbidden(e); assert.ok(f.length >= 1 && f.length <= 2, tag + " " + f); }
      else if (e.type === "match") assert.ok(e.n >= 5 && e.level >= 1, tag);
      else if (e.type === "accept") for (const a of e.accept) assert.ok(b.legal(b.parse(a)), tag);
      else assert.ok(solve(e, b, 0), tag + " has no solution");
    });
  }
  /* the life lesson really makes two eyes */
  const e = GOLessons.LESSONS.find(l => l.id === "hai-mat").ex[0], b = GOLessons.board(e); b.play(b.parse("b1"));
  assert.ok(!b.legal(b.parse("a1"), WHITE) && !b.legal(b.parse("c1"), WHITE));
  /* the ladder: playing it out captures */
  const t = GOLessons.LESSONS.find(l => l.id === "thang").ex[0], tb = GOLessons.board(t);
  for (const m of ["c4", "e5", "d3", "f4", "e2", "g3", "f1", "g2"]) { tb.play(tb.parse(m)); if (tb.c[tb.parse("c5")] !== WHITE) break; tb.play(GOLessons.reply(tb, t.targets)); }
  assert.notEqual(tb.c[tb.parse("c5")], WHITE);
  assert.equal(GOLessons.LESSONS.length, 11);
});
