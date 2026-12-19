// Guitar AI Tutor 0.19.1: the tab player's plucked string never makes NaN (0.32.0 did, which went silent and buzzy).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const S = require("../app/games/guitar/core/synth.js");

test("0.19.1: every string, every rate: all samples finite, peak 1, the note rings then fades", () => {
  for (const sr of [44100, 48000]) for (const midi of [40, 45, 50, 52, 55, 59, 64, 76, 88]) {
    const k = S.string(midi, sr);
    assert.ok(S.clean(k.data), "NaN in midi " + midi + " @" + sr);
    let peak = 0; for (const x of k.data) peak = Math.max(peak, Math.abs(x));
    assert.ok(peak > 0.99 && peak < 1.5, "peak " + peak);
    const rms = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += k.data[i] * k.data[i]; return Math.sqrt(s / (b - a)); };
    const n = k.data.length;
    assert.ok(rms(0, n / 10) > rms(n * 0.9, n), "fades");
    if (midi <= 76) assert.ok(rms(n / 10, n / 5) > 0.01, "still rings");
    assert.ok(Math.abs(k.fix - 1) < 0.05);
  }
});
test("0.19.1: the same random numbers give the same string", () => {
  const r = () => { let a = 1; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
  assert.deepEqual(S.string(57, 48000, { rand: r(), seconds: 0.1 }).data, S.string(57, 48000, { rand: r(), seconds: 0.1 }).data);
  assert.equal(S.clean(new Float32Array([0, NaN])), false);
});
