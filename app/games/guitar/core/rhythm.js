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
  /* key: "e" = loudness, "h" = bite (see worklet.js; better for an acoustic guitar heard by a phone). floor may be
     "auto": a few times the room's level (the quiet part of the take), so a faint microphone still hears the strums. */
  function onsets(frames, { ratio = 2.4, floor = 0.01, back = 0.04, gap = 0.004, refractory = 0.09, key = "e", k = 4, min = 0.002 } = {}) {
    const out = []; let last = -Infinity;
    const val = f => f[key] != null ? f[key] : f.e;
    const fl = floor === "auto" ? Math.max(min, noise(frames, key) * k) : floor;
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i], v = val(f); if (v < fl || f.t - last < refractory) continue;
      let s = 0, n = 0;
      for (let j = i - 1; j >= 0 && f.t - frames[j].t <= back; j--) if (f.t - frames[j].t >= gap) { s += val(frames[j]); n++; }
      const before = n ? s / n : 0;
      if (v > Math.max(fl, before * ratio)) { out.push(f.t); last = f.t; }
    }
    return out;
  }
  /* the room's level: the 20th percentile of the readings (a take is mostly ringing and quiet between strums) */
  function noise(frames, key = "e") {
    if (!frames.length) return 0;
    const v = frames.map(f => f[key] != null ? f[key] : f.e).sort((a, b) => a - b);
    return v[Math.floor(v.length * 0.2)];
  }
  /* "Kiểm tra thu âm": the learner strums once on each of the clicks. Every way of listening (loudness or bite, how far
     above the room, how sharp the jump) is tried; the one that hears the most strums with the fewest extra sounds wins,
     and its delay is measured. Returns { ok, key, k, ratio, heard, extra, latency, spread, noise } */
  function tune(frames, clicks, { quiet = null } = {}) {
    let best = null;
    for (const key of ["h", "e"]) {
      if (!frames.some(f => f[key] != null)) continue;
      const room = quiet && quiet.length ? noise(quiet, key) * 2.5 : noise(frames, key); /* quiet = readings while nobody plays */
      for (const k of [2, 3, 4, 6, 9, 14]) for (const ratio of [1.8, 2.4, 3.2]) {
        const hits = onsets(frames, { key, floor: Math.max(0.0015, room * k), ratio });
        const cal = calibrate(clicks, hits, { min: 1 });
        const heard = cal.ok ? cal.n : 0;
        const used = cal.ok ? clicks.filter(c => hits.some(t => Math.abs(t - c - cal.latency / 1000) <= 0.08)).length : 0;
        const extra = Math.max(0, hits.filter(t => t >= clicks[0] - 0.1 && t <= clicks[clicks.length - 1] + 0.6).length - used);
        const score = used * 2 - extra * 1.5 - (cal.ok ? cal.spread / 20 : 0);
        if (!best || score > best.score) best = { score, key, k, ratio, floor: Math.max(0.0015, room * k), heard: used, extra, latency: cal.latency, spread: cal.spread, noise: room };
      }
    }
    if (!best) return { ok: false, heard: 0, extra: 0 };
    best.ok = best.heard >= Math.ceil(clicks.length * 0.75) && best.extra <= Math.ceil(clicks.length * 0.25);
    return best;
  }
  /* the tempo of music heard (a song playing from the video while the microphone listens): autocorrelation of the
     onset strength in 10 ms steps; between 50 and 180 BPM, with a gentle preference for 70-130 */
  function tempo(frames, { key = "h" } = {}) {
    if (frames.length < 50) return null;
    const t0 = frames[0].t, step = 0.01, n = Math.floor((frames[frames.length - 1].t - t0) / step) + 1;
    if (n < 600) return null;
    const env = new Float64Array(n);
    for (const f of frames) { const i = Math.floor((f.t - t0) / step); const v = f[key] != null ? f[key] : f.e; if (v > env[i]) env[i] = v; }
    const flux = new Float64Array(n);
    for (let i = 1; i < n; i++) flux[i] = Math.max(0, env[i] - env[i - 1]);
    const mean = flux.reduce((a, b) => a + b, 0) / n; for (let i = 0; i < n; i++) flux[i] -= mean;
    let best = null;
    for (let bpm = 50; bpm <= 180; bpm++) {
      const lag = 60 / bpm / step, l0 = Math.floor(lag), fr = lag - l0;
      let s = 0; for (let i = 0; i + l0 + 1 < n; i++) s += flux[i] * (flux[i + l0] * (1 - fr) + flux[i + l0 + 1] * fr);
      const w = s * (bpm >= 70 && bpm <= 130 ? 1.15 : 1);
      if (!best || w > best.w) best = { bpm, w };
    }
    return best && best.w > 0 ? best.bpm : null;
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
  const api = { STYLES, style, clampBpm, tapTempo, trainerBpm, onsets, noise, tune, tempo, median, calibrate, nearestBeat, score };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
