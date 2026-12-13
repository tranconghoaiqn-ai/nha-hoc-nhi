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
    { id: "disco", name: "Disco", meter: 4, sub: 2, bpm: 120 },
    { id: "chacha", name: "Cha cha cha", meter: 4, sub: 2, bpm: 116 },
    { id: "tango", name: "Tango", meter: 4, sub: 2, bpm: 120 },
    { id: "blues", name: "Blues", meter: 4, sub: 3, bpm: 80 },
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

  /* the groove of music heard: where in the bar the hits fall, folded over all bars at the tempo found, then matched
     to the accent shape of each style (8 eighth-note slots, or 12 for a triplet feel), with the style's usual tempo
     as a soft prior. Returns the meter, whether beats split in 2 or 3, how strong the off-beats are and the styles
     ranked (score 0..1). A guess to show with its reasons, never a verdict. */
  const SHAPES = {
    disco: { s: [1, .85, 1, .85, 1, .85, 1, .85], lo: 105, hi: 140 },
    fox: { s: [1, .15, .9, .15, 1, .15, .9, .15], lo: 95, hi: 150 },
    ballad: { s: [1, .35, .55, .5, .8, .35, .6, .5], lo: 58, hi: 95 },
    bolero: { s: [1, .2, .7, .8, .9, .2, .7, .35], lo: 55, hi: 80 },
    rumba: { s: [1, .2, .3, 1, .25, .3, 1, .3], lo: 85, hi: 115 },
    bossa: { s: [1, .25, .3, .95, .3, .3, .9, .3], lo: 110, hi: 150 },
    chacha: { s: [1, .2, .85, .2, .85, .2, .95, .9], lo: 100, hi: 130 },
    tango: { s: [1, .1, .95, .1, .95, .1, .9, .55], lo: 105, hi: 135 },
    slowrock: { s: [1, .55, .55, .9, .55, .55, .9, .55, .55, .9, .55, .55], tri: true, lo: 48, hi: 78 },
    blues: { s: [1, .1, .7, .9, .1, .7, .9, .1, .7, .9, .1, .7], tri: true, lo: 70, hi: 120 },
    valse: { s: [1, .25, .55, .25, .55, .25], meter: 3, lo: 85, hi: 190 }
  };
  function groove(frames, bpm, { key = "h" } = {}) {
    if (!bpm || frames.length < 50) return null;
    const t0 = frames[0].t, step = 0.005, n = Math.floor((frames[frames.length - 1].t - t0) / step) + 1;
    const env = new Float64Array(n);
    for (const f of frames) { const i = Math.floor((f.t - t0) / step); const v = f[key] != null ? f[key] : f.e; if (v > env[i]) env[i] = v; }
    const flux = new Float64Array(n); for (let i = 1; i < n; i++) flux[i] = Math.max(0, env[i] - env[i - 1]);
    const p = 60 / bpm / step;                       /* beat length in steps */
    const at = x => { let m = 0; for (let i = Math.max(0, Math.round(x - 4)); i <= Math.min(n - 1, Math.round(x + 4)); i++) if (flux[i] > m) m = flux[i]; return m; };
    const beats = Math.floor(n / p) - 1; if (beats < 8) return null;
    /* phase of the beat: the offset where the beat grid collects the most */
    let ph = 0, best = -1;
    for (let o = 0; o < p; o += 2) { let s = 0; for (let k = 0; k < beats; k++) s += at(o + k * p); if (s > best) { best = s; ph = o; } }
    const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
    const on = [], half = [], thirds = [];
    for (let k = 0; k < beats; k++) { const b = ph + k * p; on.push(at(b)); half.push(at(b + p / 2)); thirds.push((at(b + p / 3) + at(b + 2 * p / 3)) / 2); }
    const mOn = mean(on) || 1e-9, offbeat = mean(half) / mOn, tri = mean(thirds) / Math.max(1e-9, mean(half));
    /* meter: beat strengths repeat every 3 or every 4 */
    const mb = mean(on), d = on.map(v => v - mb);
    const ac = lag => { let s = 0, c = 0; for (let k = 0; k + lag < d.length; k++) { s += d[k] * d[k + lag]; c++; } return c ? s / c : 0; };
    const meter = ac(3) > ac(4) * 1.15 && ac(3) > ac(2) ? 3 : 4;
    const triplet = tri > 1.25;
    /* fold into slots; the bar starts on the strongest beat of the cycle */
    const per = meter === 3 ? 6 : triplet ? 12 : 8, slotsPerBeat = per / meter;
    let start = 0, top = -1;
    for (let s = 0; s < meter; s++) { let v = 0; for (let k = s; k < beats; k += meter) v += on[k]; if (v > top) { top = v; start = s; } }
    const fold = new Array(per).fill(0), cnt = new Array(per).fill(0);
    for (let k = start; k + meter <= beats; k += meter) for (let j = 0; j < per; j++) { fold[j] += at(ph + k * p + j * p / slotsPerBeat); cnt[j]++; }
    const mx = Math.max(...fold.map((v, j) => v / Math.max(1, cnt[j]))) || 1;
    const shape = fold.map((v, j) => +(v / Math.max(1, cnt[j]) / mx).toFixed(2));
    const cos = (a, b) => { let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return x && y ? s / Math.sqrt(x * y) : 0; };
    const ranked = Object.entries(SHAPES).filter(([, t]) => (t.meter || 4) === meter && !!t.tri === triplet && t.s.length === per).map(([id, t]) => {
      const tempoFit = bpm >= t.lo && bpm <= t.hi ? 1 : Math.max(0, 1 - Math.min(Math.abs(bpm - t.lo), Math.abs(bpm - t.hi)) / 40);
      /* the grid may start on the wrong eighth (syncopated styles fool the beat phase): every start is tried, a shifted
         one counts a little less */
      let fit = 0; for (let r = 0; r < per; r++) fit = Math.max(fit, cos(shape.slice(r).concat(shape.slice(0, r)), t.s) * (r ? 0.96 : 1));
      return { id, score: +(fit * (0.75 + 0.25 * tempoFit)).toFixed(3) };
    }).sort((a, b) => b.score - a.score);
    return { bpm, meter, triplet, offbeat: +offbeat.toFixed(2), shape, ranked };
  }

  /* tempo and groove together: the autocorrelation tempo may be half, double or 2/3 of the felt beat, so each of
     those is tried and the reading whose groove fits a style best wins */
  function styleGuess(frames, { key = "h" } = {}) {
    const h = tempo(frames, { key }); if (!h) return null;
    let best = null;
    for (const m of [1, 2, 0.5, 1.5, 2 / 3, 3]) { /* 3: a waltz heard one bar to a beat */
      const b = Math.round(h * m); if (b < 45 || b > 200) continue;
      const g = groove(frames, b, { key }); if (!g || !g.ranked.length) continue;
      if (!best || g.ranked[0].score > best.ranked[0].score + 0.01) best = g;
    }
    return best ? Object.assign(best, { heard: h }) : null;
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
  const api = { STYLES, style, clampBpm, tapTempo, trainerBpm, onsets, noise, tune, tempo, groove, styleGuess, SHAPES, median, calibrate, nearestBeat, score };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
