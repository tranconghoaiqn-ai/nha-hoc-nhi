// Guitar AI Tutor 0.21: telling a down strum from an up strum by the order the strings sound, after a calibration (synthetic strums).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const D = require("../app/games/guitar/core/strum.js");

const SR = 48000;
const rand = seed => { let a = seed; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
/* a plucked string by its harmonics (1/n loudness, higher ones fading faster), with a short pick noise: unlike the
   tab player's Karplus-Strong voice, its low band follows the string's register, as a real guitar's does */
function note(midi, len, R) {
  const f0 = 440 * Math.pow(2, (midi - 69) / 12), y = new Float32Array(Math.round(SR * len)), ph = [];
  for (let n = 1; n <= 24 && n * f0 < 9000; n++) ph.push([n, R() * 6.28]);
  for (let i = 0; i < y.length; i++) {
    const t = i / SR; let v = 0;
    for (const [n, p] of ph) v += Math.sin(2 * Math.PI * n * f0 * t + p) / Math.pow(n, 1.1) * Math.exp(-t * (2 + n * 0.8));
    y[i] = v * Math.min(1, t / 0.0015) + (t < 0.002 ? (R() * 2 - 1) * 0.3 * (1 - t / 0.002) : 0);
  }
  return y;
}
/* a strum of an open chord: each string `gap` s after the one before, from the bass (down) or the treble (up) */
function strum(midis, { up = false, gap = 0.01, at = 0.1, len = 0.25, seed = 1, noise = 0.002 } = {}) {
  const y = new Float32Array(Math.round(SR * len)), R = rand(seed);
  const order = up ? midis.slice().reverse() : midis;
  order.forEach((m, k) => {
    const s = note(m, len, R), o = Math.round((at + k * gap + (R() - 0.5) * 0.002) * SR), v = (up ? 0.6 : 0.8) * (0.85 + R() * 0.3);
    for (let i = 0; i + o < y.length; i++) y[i + o] += s[i] * v * 0.1;
  });
  for (let i = 0; i < y.length; i++) y[i] += (R() * 2 - 1) * noise;
  return y;
}
const CHORDS = { C: [48, 52, 55, 60, 64], G: [43, 47, 50, 55, 59, 67], Am: [45, 52, 57, 60, 64], Em: [40, 47, 52, 55, 59, 64], D: [50, 57, 62, 66] };

const take = (ms, up, gap, seed) => D.bands(strum(up ? ms.slice(-4) : ms, { up, gap, seed }), SR);

test("0.21: after a calibration on the learner's own strums, down and up strums are told apart", () => {
  const cal = [];
  for (const ms of [CHORDS.Am, CHORDS.C]) for (const seed of [1, 2, 3]) for (const up of [false, true]) cal.push({ dir: up ? "up" : "down", f: D.features(take(ms, up, 0.01, seed), 0.1) });
  const m = D.train(cal);
  assert.ok(m.ok, JSON.stringify(m));
  let right = 0, wrong = 0, n = 0;
  for (const ms of Object.values(CHORDS)) for (const gap of [0.008, 0.012]) for (const seed of [7, 8]) for (const up of [false, true]) {
    const d = D.direction(take(ms, up, gap, seed), 0.1, m); n++;
    if (d.dir === (up ? "up" : "down")) right++; else if (d.dir) wrong++;
  }
  assert.ok(right / n >= 0.8, "right " + right + "/" + n);
  assert.ok(wrong / n <= 0.1, "wrong " + wrong + "/" + n);
});

test("0.21: a calibration that cannot tell the two apart is refused; rows of a take get the direction heard", () => {
  const same = [1, 2, 3, 4].flatMap(seed => [{ dir: "down", f: D.features(take(CHORDS.Am, false, 0.01, seed), 0.1) }, { dir: "up", f: D.features(take(CHORDS.Am, false, 0.01, seed + 10), 0.1) }]);
  assert.equal(D.train(same).ok, false);
  assert.equal(D.train([{ dir: "down", f: [0] }]).ok, false);
  const cal = [1, 2, 3].flatMap(seed => [false, true].map(up => ({ dir: up ? "up" : "down", f: D.features(take(CHORDS.Am, up, 0.01, seed), 0.1) })));
  const m = D.train(cal);
  const rows = [{ tok: "X", t: 0.1, dev: 0, hit: true }, { tok: "B", t: 0.1, hit: true }];
  const r = D.check(rows, take(CHORDS.Am, true, 0.01, 5), m);
  assert.equal(rows[0].heardDir, "up"); assert.equal(rows[0].wrongDir, true); assert.deepEqual(r, { read: 1, wrong: 1 });
  assert.equal(D.direction(D.bands(new Float32Array(SR / 2), SR), 0.1, m).dir, null);
  assert.equal(D.samples([{ tok: "X", t: 0.1, dev: 0, hit: true }, { tok: "L", t: 0.1, hit: false }], take(CHORDS.C, false, 0.01, 1)).length, 1);
});
