import test from "node:test";
import assert from "node:assert/strict";
import { GPatterns as P, GVary as V } from "./helpers.mjs";

test("every style has 6-8 variations and each fits its meter", () => {
  for (const s of P.STYLES) {
    const L = V.lib(s.id);
    assert.ok(L.length >= 6 && L.length <= 8, s.id + " has " + L.length);
    for (const v of L) assert.equal(P.check(v.text, s.meter, s.sub), null, s.id + " " + v.id);
    assert.deepEqual([...new Set(L.map(v => v.lvl))].sort(), [1, 2, 3], s.id + " goes from easy to hard");
  }
});

test("a pattern fills 4 bars; automatic variation keeps the frame of the style", () => {
  assert.equal(V.toBars("B 3 2 3 1 3 2 3 X - X L - L X L", 4, 2, 4).split(" ").length, 32);
  for (const s of P.STYLES) for (const v of V.lib(s.id)) for (const lv of [1, 2, 3]) for (let seed = 1; seed < 25; seed++) {
    const src = V.bars(V.toBars(v.text, s.meter, s.sub), s.meter, s.sub), out = V.vary(v.text, s.meter, s.sub, lv, seed), b = V.bars(out, s.meter, s.sub);
    assert.equal(P.check(out, s.meter, s.sub), null, out);
    assert.equal(b.length, 4);
    b.forEach((bar, i) => { assert.equal(bar[0], src[i][0], "first slot kept"); src[i].forEach((t, k) => { if (t === "B") assert.equal(bar[k], "B", "bass kept"); }); });
    if (lv === 1) assert.deepEqual(b[0], src[0], "light variation keeps bar 1");
  }
  assert.equal(V.vary("X - X L - L X L", 4, 2, 2, 7), V.vary("X - X L - L X L", 4, 2, 2, 7), "same seed, same variation");
  assert.notEqual(V.vary("X - X L - L X L", 4, 2, 2, 7), V.toBars("X - X L - L X L", 4, 2));
});

test("rotation chains 4 variations into 16 bars", () => {
  const r = V.rotation(V.lib("ballad"), 4, 2, 5);
  assert.equal(r.names.length, 4); assert.equal(new Set(r.names).size, 4);
  assert.equal(V.bars(r.text, 4, 2).length, 16); assert.equal(P.check(r.text, 4, 2), null);
});

test("a take is read bar by bar: the weak bar, slowing down, late up-strokes", () => {
  const plan = P.takePlan({ slots: P.parse(V.toBars("X - X L - L X L", 4, 2)), meter: 4, sub: 2, bpm: 72, bars: 4 });
  const hits = plan.expected.filter((e, i) => !(e.bar === 2 && i % 2)).map(e => e.t + e.bar * 0.02 + (e.tok === "L" ? 0.045 : 0));
  const an = V.analyse(plan, P.grade(plan, hits));
  assert.equal(an.bars.length, 4);
  assert.equal(an.focus, 2); assert.match(an.tips[0], /Ô nhịp 3 yếu nhất/);
  assert.ok(an.drift >= 30); assert.ok(an.tips.some(t => /chậm dần/.test(t)));
  assert.ok(an.tips.some(t => /quạt lên trễ hơn/.test(t)));
  const good = V.analyse(plan, P.grade(plan, plan.expected.map(e => e.t)));
  assert.equal(good.focus, null); assert.match(good.tips[0], /Đều tay cả 4 ô nhịp/);
  assert.equal(V.barOfPattern(P.parse("B 3 2 3 1 3 2 3 X - X L - L X L"), 4, 2, 3), "X - X L - L X L");
});
