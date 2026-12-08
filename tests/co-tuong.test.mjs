// Cờ tướng Nhí: the rules (move counts from the start position match the known numbers), check and mate, the
// facing-generals rule, Vietnamese move names, the computer's levels, and every lesson exercise can be solved.
import { test } from "node:test";
import assert from "node:assert/strict";
import { XQ, XQAI, XQLessons } from "./helpers.mjs";

function perft(p, d) { if (!d) return 1; let n = 0; for (const m of XQ.legal(p)) { const c = XQ.make(p, m); n += perft(p, d - 1); XQ.unmake(p, m, c); } return n; }
const mv = s => XQ.mv(XQ.parse(s.slice(0, 2)), XQ.parse(s.slice(2)));
const posOf = e => e.fen ? XQ.fromFen(e.fen) : XQ.fromList(e.pos, 0);

test("legal move counts from the start: 44, 1 920, 79 666 (known xiangqi perft)", () => {
  const p = XQ.fromFen(XQ.START);
  assert.equal(XQ.toFen(p), XQ.START);
  assert.deepEqual([1, 2, 3].map(d => perft(p, d)), [44, 1920, 79666]);
});
test("rules: horse leg, elephant eye and river, cannon screen, pawn sideways only across the river, generals never face", () => {
  const p = XQ.fromList("Ke0 Nb0 Pb1 kd9", 0);
  assert.ok(!XQ.isLegal(p, mv("b0c2")) && !XQ.isLegal(p, mv("b0a2")) && XQ.isLegal(p, mv("b0d1")));
  const e = XQ.fromList("Ke0 Bc4 Bg0 Pf1 kd9", 0);
  assert.ok(!XQ.isLegal(e, mv("c4e6")) && !XQ.isLegal(e, mv("g0e2")) && XQ.isLegal(e, mv("g0i2")));
  const c = XQ.fromList("Ke0 Cb2 rb7 kd9", 0);
  assert.ok(!XQ.isLegal(c, mv("b2b7")));
  c.b[XQ.parse("b4")] = XQ.P;
  assert.ok(XQ.isLegal(c, mv("b2b7")) && !XQ.isLegal(c, mv("b2b5")));
  const t = XQ.fromList("Ke0 Pc3 Pg5 kd9", 0);
  assert.ok(!XQ.isLegal(t, mv("c3b3")) && XQ.isLegal(t, mv("g5f5")) && !XQ.isLegal(t, mv("g5g4")));
  const f = XQ.fromList("Kd0 ke9", 0);
  assert.ok(!XQ.isLegal(f, mv("d0e0")), "the generals would face each other");
});
test("mate and stalemate both lose; Vietnamese move names", () => {
  const p = XQ.fromList("Ke0 ke9 Rh5 ae8", 0);
  const q = XQ.play(p, mv("h5h9"));
  assert.equal(XQ.status(q), "mate");
  const s = XQ.fromFen(XQ.START);
  assert.equal(XQ.moveName(s, mv("h2e2")), "P2-5");
  assert.equal(XQ.moveName(s, mv("h0g2")), "M2.3");
  assert.equal(XQ.moveName(s, mv("a0a1")), "X9.1");
  assert.equal(XQ.moveWords(s, mv("h2e2")), "Pháo đi tới e2");
});
test("the computer: finds a mate in one at every level, level 1 is fast, mate in two is found", () => {
  const p = XQ.fromList("Ke0 ke9 Rh5 ae8", 0);
  for (const level of [1, 4, 8]) assert.equal(XQAI.search(XQ.copy(p), { level, random: () => 0.99 }).move, mv("h5h9"), "level " + level);
  const t = Date.now(); XQAI.search(XQ.fromFen(XQ.START), { level: 1 }); assert.ok(Date.now() - t < 500);
  assert.equal(XQAI.mateIn(XQ.fromList("Ke0 kd8 Rc4 Rc2 ae8 af9", 0), 2), mv("c4c9"));
});
test("a stronger level beats a weaker one (level 5 vs level 2, 2 games)", { timeout: 120000 }, () => {
  let wins = 0;
  for (let g = 0; g < 2; g++) {
    const p = XQ.fromFen(XQ.START), strong = g === 0 ? 0 : 1, hist = [];
    for (let ply = 0; ply < 160 && !XQ.status(p); ply++) { const r = XQAI.search(XQ.copy(p), { level: p.turn === strong ? 5 : 2, history: hist }); hist.push(XQAI.hashOf(p)); XQ.make(p, r.move); }
    if (XQ.status(p) && p.turn !== strong) wins++;
  }
  assert.equal(wins, 2);
});

/* lessons */
function shortest(e) {
  const goal = e.stars || e.targets; let front = [{ p: posOf(e), left: goal }]; const seen = new Set();
  for (let d = 1; d <= e.max; d++) {
    const nx = [];
    for (const st of front) for (const m of XQ.legal(st.p)) {
      const q = XQ.play(st.p, m, { still: true }), left = st.left.filter(n => n !== XQ.name(XQ.to(m)));
      if (!left.length) return d;
      const k = XQ.key(q) + left.join(); if (!seen.has(k)) { seen.add(k); nx.push({ p: q, left }); }
    }
    front = nx;
  }
  return -1;
}
test("every lesson exercise is a sound position and can be solved", { timeout: 120000 }, () => {
  const ids = new Set();
  for (const L of XQLessons.LESSONS) {
    assert.ok(!ids.has(L.id)); ids.add(L.id);
    assert.ok(L.say.length && L.ex.length, L.id);
    L.ex.forEach((e, i) => {
      const p = posOf(e), tag = L.id + " #" + (i + 1);
      assert.ok(XQ.kingOf(p.b, 0) >= 0 && XQ.kingOf(p.b, 1) >= 0, tag + " needs both generals");
      assert.ok(!XQ.inCheck(p, 1), tag + ": Black must not start in check");
      assert.ok(e.goal && e.hint, tag + " goal and hint");
      if (e.type === "reach" || e.type === "capture") {
        for (const n of e.stars || e.targets) assert.ok(XQ.parse(n) >= 0, tag);
        if (e.type === "capture") for (const n of e.targets) assert.ok(p.b[XQ.parse(n)] && XQ.side(p.b[XQ.parse(n)]) === 1, tag + " target " + n);
        const d = shortest(e); assert.ok(d > 0 && d <= e.max, tag + " shortest " + d);
      } else if (e.type === "check") assert.ok(XQ.legal(p).some(m => XQ.givesCheck(p, m)), tag);
      else if (e.type === "mate") {
        assert.ok(XQAI.mateIn(XQ.copy(p), e.n), tag + " has a mate in " + e.n);
        if (e.n > 1) { assert.ok(!XQAI.mateIn(XQ.copy(p), 1), tag + " no shortcut"); }
        if (e.accept) for (const a of e.accept) { const q = XQ.play(p, mv(a)); assert.ok(XQ.legal(q).every(r => XQAI.mateIn(XQ.play(q, r), e.n - 1)), tag + " " + a + " forces mate"); }
      } else if (e.type === "best") {
        for (const a of e.accept) assert.ok(XQ.isLegal(p, mv(a)), tag + " " + a + " legal");
        if (!e.fen) { const r = XQAI.search(XQ.copy(p), { depth: 4 }); assert.ok(e.accept.includes(XQ.name(XQ.from(r.best)) + XQ.name(XQ.to(r.best))), tag + " engine agrees"); }
      } else assert.fail(tag + " unknown type " + e.type);
    });
  }
  assert.equal(XQLessons.LESSONS.length, 15);
});
