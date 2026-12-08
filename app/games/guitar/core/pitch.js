"use strict";
/* Pitch of one plucked string from a block of samples (YIN, de Cheveigné & Kawahara 2002), and how it sits against
   the strings of a tuning. No DOM: the tuner screen and the unit tests both use it. */
const GPitch = (() => {
  const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const SOLFA = ["Đô", "Đô#", "Rê", "Rê#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];
  /* midi numbers, lowest string first */
  const TUNINGS = [
    { id: "std", name: "Chuẩn (E A D G B E)", midi: [40, 45, 50, 55, 59, 64] },
    { id: "dropd", name: "Drop D (D A D G B E)", midi: [38, 45, 50, 55, 59, 64] },
    { id: "half", name: "Hạ nửa cung (Eb Ab Db Gb Bb Eb)", midi: [39, 44, 49, 54, 58, 63] },
    { id: "full", name: "Hạ một cung (D G C F A D)", midi: [38, 43, 48, 53, 57, 62] },
    { id: "openg", name: "Open G (D G D G B D)", midi: [38, 43, 50, 55, 59, 62] }
  ];
  const tuning = id => TUNINGS.find(t => t.id === id) || TUNINGS[0];

  function rms(buf) { let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return Math.sqrt(s / buf.length); }

  /* buf: Float32Array of samples, sr: sample rate. Returns { freq, clarity } or null when no clear note.
     Above 32 kHz the block is halved first (pairs averaged): four times less work and still far above 1.4 kHz. */
  function detect(buf, sr, { minF = 60, maxF = 1400, threshold = 0.15, floor = 0.006 } = {}) {
    if (!buf || buf.length < 256 || rms(buf) < floor) return null;
    let x = buf, rate = sr;
    if (sr > 32000) {
      x = new Float32Array(buf.length >> 1);
      for (let i = 0; i < x.length; i++) x[i] = (buf[2 * i] + buf[2 * i + 1]) * 0.5;
      rate = sr / 2;
    }
    const tauMin = Math.max(2, Math.floor(rate / maxF)), tauMax = Math.min(Math.ceil(rate / minF), (x.length >> 1) - 1);
    if (tauMax <= tauMin + 2) return null;
    const W = x.length - tauMax, d = new Float32Array(tauMax + 1);
    for (let tau = 1; tau <= tauMax; tau++) {
      let s = 0;
      for (let i = 0; i < W; i++) { const v = x[i] - x[i + tau]; s += v * v; }
      d[tau] = s;
    }
    /* cumulative mean normalised difference */
    const c = new Float32Array(tauMax + 1); c[0] = 1;
    let run = 0;
    for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; c[tau] = run > 0 ? d[tau] * tau / run : 1; }
    let best = -1;
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (c[tau] < threshold) { while (tau + 1 <= tauMax && c[tau + 1] < c[tau]) tau++; best = tau; break; }
    }
    if (best < 0) {
      let m = Infinity;
      for (let tau = tauMin; tau <= tauMax; tau++) if (c[tau] < m) { m = c[tau]; best = tau; }
      if (m > 0.35) return null;
    }
    /* parabolic interpolation around the dip */
    let t = best;
    if (best > 1 && best < tauMax) {
      const a = c[best - 1], b = c[best], e = c[best + 1], den = a + e - 2 * b;
      if (den !== 0) t = best + (a - e) / (2 * den);
    }
    return { freq: rate / t, clarity: Math.max(0, Math.min(1, 1 - c[best])) };
  }

  const midiOf = (f, a4 = 440) => 69 + 12 * Math.log2(f / a4);
  const freqOf = (m, a4 = 440) => a4 * Math.pow(2, (m - 69) / 12);
  /* name of the nearest note and how far off it is, in cents (-50 .. +50) */
  function note(f, a4 = 440) {
    const m = midiOf(f, a4), n = Math.round(m), pc = ((n % 12) + 12) % 12;
    return { midi: n, name: NAMES[pc], solfa: SOLFA[pc], octave: Math.floor(n / 12) - 1, cents: Math.round((m - n) * 1000) / 10 };
  }
  const label = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  /* the string of the tuning this pitch is meant for (nearest in semitones) and the cents to reach it */
  function nearestString(f, tun, a4 = 440) {
    const m = midiOf(f, a4); let i = 0;
    tun.midi.forEach((s, k) => { if (Math.abs(s - m) < Math.abs(tun.midi[i] - m)) i = k; });
    return { index: i, target: tun.midi[i], cents: Math.round((m - tun.midi[i]) * 1000) / 10 };
  }
  /* steady reading: the median of the last few frequencies, so one stray frame does not move the needle */
  function smoother(n = 5) {
    const q = [];
    return f => { if (f == null) { q.length = 0; return null; } q.push(f); if (q.length > n) q.shift(); const s = q.slice().sort((a, b) => a - b); return s[s.length >> 1]; };
  }
  const api = { NAMES, SOLFA, TUNINGS, tuning, rms, detect, midiOf, freqOf, note, label, nearestString, smoother };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
