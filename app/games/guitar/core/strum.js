"use strict";
/* Which way a strum went (0.21). A down strum reaches the bass strings first and the treble strings last; an up
   strum the other way round (and often never reaches the bass). How that sounds depends a lot on the guitar, the
   strings and the microphone, so the app does not guess with fixed numbers: the learner plays a short calibration
   (4 down, 4 up, a few times) and the app learns how THEIR down and up strums sound, then reads each strum of a take
   by which of the two it is nearer to.
   What is compared: in the first ~25 ms after the attack, the share of the low band (l, under ~200 Hz: the bass
   strings) against the high band (b, over ~2 kHz), block by block, and how bright the strum is overall. The audio
   thread sends l and b every 128 samples; `bands` does the same on a buffer for tests. The reading is shown to the
   learner; it does not change the score. No DOM. */
const GStrum = (() => {
  /* one-pole filters: the low band, the high band (signal minus its 1.5 kHz low-pass) */
  function bands(samples, sr = 48000, block = 128) {
    const aL = 1 - Math.exp(-2 * Math.PI * 200 / sr), aH = 1 - Math.exp(-2 * Math.PI * 2000 / sr);
    let lo = 0, lo2 = 0, mid = 0; const out = [];
    for (let i0 = 0; i0 + block <= samples.length; i0 += block) {
      let sl = 0, sb = 0, se = 0;
      for (let i = i0; i < i0 + block; i++) {
        const x = samples[i];
        lo += aL * (x - lo); lo2 += aL * (lo - lo2);
        mid += aH * (x - mid);
        const hi = x - mid;
        sl += lo2 * lo2; sb += hi * hi; se += x * x;
      }
      out.push({ t: (i0 + block) / sr, e: Math.sqrt(se / block), l: Math.sqrt(sl / block), b: Math.sqrt(sb / block) });
    }
    return out;
  }
  const NB = 12;
  /* the features of the attack near `at`: the attack's start is found first (the first block above a fifth of the
     strum's peak), then the low share in 12 blocks (~32 ms) from there, then how bright the strum is */
  function features(frames, at) {
    const near = frames.filter(f => f.t >= at - 0.03 && f.t <= at + 0.06 && f.l != null);
    if (near.length < NB) return null;
    const pk = Math.max(...near.map(f => f.l + f.b)); if (!(pk > 1e-5)) return null;
    const i0 = near.findIndex(f => f.l + f.b >= pk * 0.2);
    const w = near.slice(i0, i0 + NB); if (w.length < NB) return null;
    /* the running low share (energy so far), which is steadier than block by block: it falls in a down strum
       as the treble strings join, and rises in an up strum as the bass strings join */
    const out = []; let cl = 0, cb = 0;
    w.forEach((f, k) => { cl += f.l * f.l; cb += f.b * f.b; if (k % 2) out.push(Math.sqrt(cl / (cl + cb + 1e-12)) * 2); });
    const first = out[0]; for (let k = 0; k < out.length; k++) out[k] -= first * 0.5;
    const L = w.reduce((a, f) => a + f.l, 0), B = w.reduce((a, f) => a + f.b, 0);
    out.push(Math.log10(B / (L + 1e-9) + 1e-3) / 2);
    return out;
  }
  const dist = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) * (x - b[i]), 0));
  const mean = list => list[0].map((_, i) => list.reduce((s, v) => s + v[i], 0) / list.length);
  /* samples [{ f, dir }] -> a model, or null when the two kinds do not sound different enough to tell apart */
  function train(samples) {
    const D = samples.filter(s => s.f && s.dir === "down").map(s => s.f), U = samples.filter(s => s.f && s.dir === "up").map(s => s.f);
    if (D.length < 3 || U.length < 3) return { ok: false, why: "few", down: D.length, up: U.length };
    const down = mean(D), up = mean(U), gap = dist(down, up);
    const spread = (D.reduce((s, f) => s + dist(f, down), 0) + U.reduce((s, f) => s + dist(f, up), 0)) / (D.length + U.length);
    /* how many of the learner's own strums the model reads right, each read by a model made without it */
    const without = (list, i) => mean(list.filter((_, j) => j !== i));
    const self = D.filter((f, i) => dist(f, without(D, i)) < dist(f, up)).length + U.filter((f, i) => dist(f, without(U, i)) < dist(f, down)).length;
    const acc = self / (D.length + U.length);
    return { ok: acc >= 0.85 && gap > spread * 0.5, down, up, gap: +gap.toFixed(3), spread: +spread.toFixed(3), acc: +acc.toFixed(2), n: D.length + U.length, at: Date.now() };
  }
  /* one attack -> { dir, margin } with a model; null dir when it is too close to call */
  function direction(frames, at, model) {
    const f = features(frames, at); if (!f || !model || !model.ok) return { dir: null, margin: 0 };
    const dd = dist(f, model.down), du = dist(f, model.up), margin = (du - dd) / (du + dd + 1e-9);
    return { dir: margin > 0.1 ? "down" : margin < -0.1 ? "up" : null, margin: +margin.toFixed(2) };
  }
  /* rows of a graded strum take + the take's frames + where the plan's time 0 is on the audio clock (t0) */
  function check(rows, frames, model, t0 = 0) {
    let read = 0, wrong = 0;
    for (const r of rows) {
      const want = r.tok === "X" ? "down" : r.tok === "L" ? "up" : null;
      if (!want || !r.hit) continue;
      const d = direction(frames, t0 + r.t + (r.dev || 0) / 1000, model);
      r.heardDir = d.dir; if (!d.dir) continue;
      read++; r.wrongDir = d.dir !== want; if (r.wrongDir) wrong++;
    }
    return { read, wrong };
  }
  /* the calibration take: 4 bars of down, up on each beat (quarter notes, the hand moving slowly) */
  const CALIB = { name: "Dạy app nghe chiều quạt", text: "X - L - X - L -", meter: 4, sub: 2, bpm: 60, bars: 4 };
  /* rows of a graded calibration take -> labelled samples */
  function samples(rows, frames, t0 = 0) {
    return rows.filter(r => r.hit && (r.tok === "X" || r.tok === "L")).map(r => ({ dir: r.tok === "X" ? "down" : "up", f: features(frames, t0 + r.t + (r.dev || 0) / 1000) })).filter(s => s.f);
  }
  const api = { bands, features, train, direction, check, samples, CALIB, NB };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
