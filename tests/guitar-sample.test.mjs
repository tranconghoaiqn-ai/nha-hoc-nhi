// Guitar AI Tutor 0.22: the learner's own guitar sound, one pluck per open string.
import test from "node:test";
import assert from "node:assert/strict";
import { GSample as S } from "./helpers.mjs";

test("0.22: a pluck is cut from its start, faded and set to peak 0.9; silence gives nothing", () => {
  const sr = 8000, d = new Float32Array(sr * 3);
  for (let i = sr; i < d.length; i++) { const t = (i - sr) / sr; d[i] = Math.sin(2 * Math.PI * 110 * t) * 0.3 * Math.exp(-t * 2); }
  assert.ok(Math.abs(S.onsetOf(d, sr) - (sr - 40)) <= 5);
  const c = S.cut(d, sr, { secs: 1.5 });
  assert.equal(c.length, sr * 1.5);
  const peak = Math.max(...c.map(Math.abs)); assert.ok(peak <= 0.9 + 1e-6 && peak > 0.8);
  assert.ok(Math.abs(c[c.length - 1]) < 0.01, "faded out");
  assert.equal(S.cut(new Float32Array(sr * 2), sr), null);
});

test("0.22: each note comes from the nearest recorded string below it, an octave up at most", () => {
  const have = { 6: { midi: 40.1 }, 5: { midi: 45 }, 1: { midi: 64 } };
  assert.deepEqual(S.pick(45, have), { string: 5, rate: 1 });
  assert.equal(S.pick(52, have).string, 5); assert.ok(Math.abs(S.pick(52, have).rate - Math.pow(2, 7 / 12)) < 1e-9);
  assert.equal(S.pick(67, have).string, 1);
  assert.equal(S.pick(40, have).string, 6, "a slightly sharp low E still plays E");
  assert.equal(S.pick(80, have), null, "more than an octave above: the made-up string");
  assert.ok(S.check(5, 45.3).ok); assert.equal(S.check(5, 47).ok, false);
});
