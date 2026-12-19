"use strict";
/* The plucked string of the tab player (Karplus-Strong), as plain numbers so a test can check it: a burst of soft
   noise one period long, then a delay line that averages two neighbours, so it rings and dulls like a string.
   The averaging reads one sample before the period: that sample does not exist for the first one, so it counts
   as 0. (Reading it as y[-1] gave NaN, and one NaN through a Web Audio filter silences that filter for good:
   the "nghe không được / rè" of 0.32.0.) No DOM. */
const GSynth = (() => {
  /* midi -> { data: Float32Array normalised to peak 1, N: period in samples, fix: playbackRate that corrects
     the rounding of N } */
  function string(midi, sr = 48000, { seconds = 2.4, rand = Math.random } = {}) {
    const f = 440 * Math.pow(2, (midi - 69) / 12), N = Math.max(2, Math.round(sr / f - 0.5)), len = Math.round(sr * seconds);
    const y = new Float32Array(len);
    let lp = 0;
    for (let i = 0; i < N && i < len; i++) { lp = lp * 0.55 + (rand() * 2 - 1) * 0.45; y[i] = lp; }
    const decay = midi < 52 ? 0.9985 : midi < 64 ? 0.997 : 0.9955;
    for (let i = N; i < len; i++) y[i] = decay * 0.5 * (y[i - N] + (i - N - 1 >= 0 ? y[i - N - 1] : 0));
    let peak = 0;
    for (let i = 0; i < Math.min(len, N * 4); i++) peak = Math.max(peak, Math.abs(y[i]));
    if (peak > 0 && Number.isFinite(peak)) for (let i = 0; i < len; i++) y[i] /= peak;
    return { data: y, N, fix: f / (sr / (N + 0.5)) };
  }
  /* true when every sample is a finite number (a guard and a test) */
  function clean(data) { for (let i = 0; i < data.length; i++) if (!Number.isFinite(data[i])) return false; return true; }
  const api = { string, clean };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
