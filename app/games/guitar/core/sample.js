"use strict";
/* 🎸 Tiếng đàn của tôi: the learner plucks each open string of their own guitar once; the app keeps the sound (on
   this device only) and plays tabs and backing with it, every note from the nearest recorded string below it,
   sped up to the right pitch (at most an octave; higher notes keep the made-up string sound). No DOM. */
const GSample = (() => {
  const OPEN = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
  const NAME = { 1: "Mi cao (e)", 2: "Si (B)", 3: "Sol (G)", 4: "Rê (D)", 5: "La (A)", 6: "Mi trầm (E)" };

  /* where the pluck starts: the first sample over a quarter of the peak, 5 ms earlier */
  function onsetOf(d, sr) {
    let peak = 0; for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    if (peak < 0.01) return -1;
    for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) >= peak * 0.25) return Math.max(0, i - Math.round(sr * 0.005));
    return -1;
  }
  /* the note from the pluck: `secs` long, a short fade in, a fade out at the end, peak 0.9. null = nothing heard */
  function cut(d, sr, { secs = 2.5 } = {}) {
    const on = onsetOf(d, sr); if (on < 0) return null;
    const n = Math.min(d.length - on, Math.round(secs * sr)); if (n < sr * 0.5) return null;
    const out = new Float32Array(n); let peak = 0;
    for (let i = 0; i < n; i++) { out[i] = d[on + i]; peak = Math.max(peak, Math.abs(out[i])); }
    const fin = Math.round(sr * 0.002), fout = Math.round(sr * 0.25);
    for (let i = 0; i < n; i++) {
      let g = 0.9 / peak;
      if (i < fin) g *= i / fin;
      if (i > n - fout) g *= (n - i) / fout;
      out[i] *= g;
    }
    return out;
  }
  /* is it the string asked for? cents off its open pitch (a whole tone off = another string, or far out of tune) */
  function check(string, midiHeard) {
    const cents = Math.round((midiHeard - OPEN[string]) * 100);
    return { ok: Math.abs(cents) <= 100, cents };
  }
  /* which recorded string plays `midi`: the highest one at or below it; rate = speed-up. null = use the synth */
  function pick(midi, have) {
    let best = null;
    for (const s of Object.keys(have)) { const m = have[s].midi; if (m <= midi + 0.5 && (!best || m > have[best].midi)) best = s; }
    if (best == null) {
      for (const s of Object.keys(have)) if (!best || have[s].midi < have[best].midi) best = s;
      if (best == null || have[best].midi - midi > 2) return null;
    }
    const shift = midi - have[best].midi;
    if (shift > 12) return null;
    return { string: +best, rate: Math.pow(2, shift / 12) };
  }
  const api = { OPEN, NAME, onsetOf, cut, check, pick };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
