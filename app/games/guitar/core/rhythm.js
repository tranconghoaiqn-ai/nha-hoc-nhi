"use strict";
/* Time keeping without the DOM: rhythm presets, tap tempo, the speed trainer, finding the moment a strum starts in a
   stream of loudness readings, measuring the device's delay, and scoring hits against the beat. */
const GRhythm = (() => {
  /* meter = beats in a bar, sub = clicks per beat (3 = triplets). Tempos are starting points, every song differs. */
  const STYLES = [
    { id: "ballad", name: "Ballad", meter: 4, sub: 2, bpm: 72 },
    { id: "slowrock", name: "Slow rock", meter: 4, sub: 3, bpm: 60 },
    { id: "bolero", name: "Bolero", meter: 4, sub: 2, bpm: 66 },
    { id: "valse", name: "Valse", meter: 3, sub: 1, bpm: 120 },
    { id: "bossa", name: "Bossa nova", meter: 4, sub: 2, bpm: 120 },
    { id: "rumba", name: "Rumba", meter: 4, sub: 2, bpm: 100 },
    { id: "fox", name: "Fox", meter: 4, sub: 1, bpm: 120 },
    { id: "pop", name: "Pop", meter: 4, sub: 2, bpm: 90 }
  ];
  const style = id => STYLES.find(s => s.id === id) || null;
  const clampBpm = b => Math.max(30, Math.min(240, Math.round(b)));

  /* taps: times in ms. Median gap of the last 6 taps; a pause over 2 s starts again */
  function tapTempo(taps) {
    let t = taps.slice(-7);
    for (let i = t.length - 1; i > 0; i--) if (t[i] - t[i - 1] > 2000) { t = t.slice(i); break; }
    if (t.length < 3) return null;
    const gaps = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b);
    return clampBpm(60000 / gaps[gaps.length >> 1]);
  }

  /* speed trainer: start slow, add `step` BPM every `bars` bars, stop at the target */
  function trainerBpm({ start, target, step = 5, bars = 4 }, bar) {
    const up = Math.floor(Math.max(0, bar) / Math.max(1, bars)) * step;
    return start <= target ? Math.min(target, start + up) : Math.max(target, start - up);
  }

  /* frames: [{ t (seconds), e (rms) }] every few ms. An onset = loudness jumps well above what came just before.
     Returns the onset times. refractory: no second onset within that many seconds (one strum rings for a while). */
  function onsets(frames, { ratio = 2.4, floor = 0.01, back = 0.04, gap = 0.004, refractory = 0.09 } = {}) {
    const out = []; let last = -Infinity;
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i]; if (f.e < floor || f.t - last < refractory) continue;
      let s = 0, n = 0;
      for (let j = i - 1; j >= 0 && f.t - frames[j].t <= back; j--) if (f.t - frames[j].t >= gap) { s += frames[j].e; n++; }
      const before = n ? s / n : 0;
      if (f.e > Math.max(floor, before * ratio)) { out.push(f.t); last = f.t; }
    }
    return out;
  }

  const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  /* clicks and onsets in seconds: each click takes the first onset from 60 ms before to 450 ms after it.
     latency = median delay (output + input + the player's habit), spread = median distance from it (how steady). */
  function calibrate(clicks, hits, { min = 8 } = {}) {
    const offs = [];
    for (const c of clicks) {
      const h = hits.find(t => t >= c - 0.06 && t <= c + 0.45);
      if (h != null) offs.push((h - c) * 1000);
    }
    if (offs.length < min) return { ok: false, n: offs.length };
    const lat = median(offs), spread = median(offs.map(o => Math.abs(o - lat)));
    return { ok: true, n: offs.length, latency: Math.round(lat), spread: Math.round(spread * 10) / 10 };
  }

  /* one hit against the beat grid: beats every `period` s from `t0`, hit already moved back by the latency.
     dev in ms, negative = early. */
  function nearestBeat(t, t0, period) {
    const k = Math.round((t - t0) / period);
    return { beat: k, dev: Math.round(((t - t0) - k * period) * 1000) };
  }
  /* score a run of deviations: average distance, share within the tolerance, lean (early/late) */
  function score(devs, tol = 60) {
    if (!devs.length) return null;
    const abs = devs.map(Math.abs);
    return {
      n: devs.length,
      avg: Math.round(abs.reduce((a, b) => a + b, 0) / abs.length),
      within: Math.round(100 * abs.filter(d => d <= tol).length / abs.length),
      lean: Math.round(median(devs))
    };
  }
  const api = { STYLES, style, clampBpm, tapTempo, trainerBpm, onsets, median, calibrate, nearestBeat, score };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
