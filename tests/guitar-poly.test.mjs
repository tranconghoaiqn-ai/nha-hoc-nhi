// Guitar AI Tutor 0.17: hearing several strings at once (six-string tuner, chords, strum direction), on synthetic strums.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const P = require("../app/games/guitar/core/poly.js");
const SR = 48000;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/* a plucked string: harmonics falling off, a slight decay, starting at t0 seconds */
function strumBuf(midis, { cents = [], gap = 0, dur = 0.34, t0 = 0.02, noise = 0.002 } = {}) {
  const n = Math.round(SR * dur), x = new Float32Array(n);
  midis.forEach((m, k) => {
    if (m == null) return;
    const f = P.hz(m) * Math.pow(2, (cents[k] || 0) / 1200), s = Math.round((t0 + k * gap) * SR), ph = rnd() * 6;
    for (let i = s; i < n; i++) { const t = (i - s) / SR, env = Math.exp(-t * 3) * Math.min(1, t * 800); let v = 0; for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f * h * t + ph * h) / Math.pow(h, 1.4); x[i] += 0.08 * env * v; }
  });
  for (let i = 0; i < n; i++) x[i] += (rnd() - 0.5) * noise;
  return x;
}
const STD = [40, 45, 50, 55, 59, 64];

test("0.17: six strings strummed open: each string's cents, within 4 cents", () => {
  const off = [-20, 0, 12, -8, 25, 3];
  const r = P.strings(strumBuf(STD, { cents: off }), SR, STD);
  r.forEach((s, i) => assert.ok(s.cents != null && Math.abs(s.cents - off[i]) <= 4, "string " + (6 - i) + ": " + s.cents + " vs " + off[i]));
});

test("0.17: a muted string is not heard", () => {
  const r = P.strings(strumBuf([null, 45, 50, 55, 59, 64]), SR, STD);
  assert.equal(r[0].cents, null);
  assert.ok(r.slice(1).every(s => s.cents != null));
});

test("0.17: chords from guitar voicings", () => {
  const V = { C: [null, 48, 52, 55, 60, 64], Am: [null, 45, 52, 57, 60, 64], G: [43, 47, 50, 55, 59, 67], E7: [40, 47, 50, 56, 59, 64], D: [null, null, 50, 57, 62, 66], Em: [40, 47, 52, 55, 59, 64], F: [41, 48, 53, 57, 60, 65], Dm: [null, null, 50, 57, 62, 65], A7: [null, 45, 52, 55, 61, 64] };
  for (const [name, v] of Object.entries(V)) {
    const c = P.chord(P.chroma(strumBuf(v), SR));
    assert.equal(c.name, name, name + " heard as " + c.name + " (" + c.score + ")");
  }
});

test("0.17: strum direction from which strings start first", () => {
  const down = P.strum(strumBuf([40, 47, 52, 55, 59, 64], { gap: 0.009 }), SR);
  assert.equal(down.dir, "down", JSON.stringify(down));
  /* up: high strings first = the same notes with the order reversed */
  const upb = (() => { const n = Math.round(SR * 0.34), x = new Float32Array(n); const ms = [40, 47, 52, 55, 59, 64]; ms.forEach((m, k) => { const b = strumBuf([m], { t0: 0.02 + (5 - k) * 0.009, noise: 0 }); for (let i = 0; i < n; i++) x[i] += b[i]; }); return x; })();
  assert.equal(P.strum(upb, SR).dir, "up", JSON.stringify(P.strum(upb, SR)));
  /* all at once: no direction */
  assert.equal(P.strum(strumBuf([40, 47, 52, 55, 59, 64]), SR).dir, null);
  });

test("0.17: a strum while the one before still rings", () => {
  const a = strumBuf([40, 47, 52, 55, 59, 64], { dur: 0.34 }), b = strumBuf([64, 59, 55, 52, 47, 40].reverse(), { t0: 0.17, gap: 0.009, dur: 0.34 });
  const x = new Float32Array(a.length); for (let i = 0; i < x.length; i++) x[i] = a[i] * 0.5 + b[i];
  assert.equal(P.strum(x, SR).dir, "down", JSON.stringify(P.strum(x, SR)));
});
