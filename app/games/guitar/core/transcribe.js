"use strict";
/* 🎙 Chép intro từ bản thu: the notes a transcription model heard (Basic Pitch, vendor/basic-pitch) -> a tab.
   In: notes { startTimeSeconds, durationSeconds, pitchMidi, amplitude }. Out: the six-line tab text the app
   already plays and grades (GTabScore), on a grid of 1/sub beat at the song's tempo.
   What a machine hears is not always what was played: quiet or very short notes are dropped, at most 3 notes sound
   together (the melody on top, the bass at the bottom), and every note gets the place on the neck nearest to the
   hand. The learner listens to it and fixes what is wrong. No DOM. */
const GTranscribe = (() => {
  const TS = typeof GTabScore !== "undefined" ? GTabScore : require("./tabscore.js");
  const OPEN = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
  const LO = 40, HI = 88, MAXF = 15;

  /* a model also "hears" the overtones of a string (an octave, an octave and a fifth, two octaves... above it) and a
     note that keeps ringing as if it was played again: those are not notes the player picked */
  const OVERTONE = new Set([12, 19, 24, 28, 31, 36]);
  function ghost(n, all) {
    const t = n.startTimeSeconds, a = n.amplitude || 0;
    return all.some(m => {
      if (m === n || (m.amplitude || 0) <= a) return false;
      const t0 = m.startTimeSeconds, sounding = t0 - 0.06 <= t && t <= t0 + m.durationSeconds + 0.05;
      if (sounding && OVERTONE.has(n.pitchMidi - m.pitchMidi)) return true;
      /* an octave below a louder note that still rings */
      if (m.pitchMidi - n.pitchMidi === 12 && t0 - 0.06 <= t && t <= t0 + m.durationSeconds + 0.35 && a < (m.amplitude || 0) * 0.65) return true;
      /* the same string still ringing when the next note is picked */
      return m.pitchMidi === n.pitchMidi && t0 < t - 0.06 && t - t0 < 1.2 && a < (m.amplitude || 0) * 0.92;
    });
  }
  /* the notes worth keeping: in the guitar's range, not too quiet next to the loudest, not a click, not a ghost */
  function clean(notes, { minAmp = 0.25, minDur = 0.06 } = {}) {
    const ok = (notes || []).filter(n => n && n.pitchMidi >= LO - 1 && n.pitchMidi <= HI + 12 && n.durationSeconds >= minDur);
    const top = Math.max(0, ...ok.map(n => n.amplitude || 0));
    return ok.filter(n => (n.amplitude || 0) >= top * minAmp && !ghost(n, ok) && n.pitchMidi >= LO && n.pitchMidi <= HI)
      .sort((a, b) => a.startTimeSeconds - b.startTimeSeconds);
  }

  /* the tempo of the notes heard: for every tempo, how well the starts sit on its eighths, beats and sixteenths
     together; a tempo and its double fit alike, so the one nearer to what the song should be (`near`) is taken.
     null when there are too few notes or no grid fits clearly. */
  function tempo(notes, { near = 80 } = {}) {
    const kept = clean(notes), on = [];
    for (const n of kept) { const p = on[on.length - 1]; if (p && n.startTimeSeconds - p.t < 0.05) p.a = Math.max(p.a, n.amplitude || 0); else on.push({ t: n.startTimeSeconds, a: n.amplitude || 0 }); }
    if (on.length < 8 || on[on.length - 1].t - on[0].t < 4) return null;
    const sum = on.reduce((a, o) => a + o.a, 0);
    const fit = step => { let x = 0, y = 0; for (const o of on) { const w = 2 * Math.PI * o.t / step; x += o.a * Math.cos(w); y += o.a * Math.sin(w); } return Math.hypot(x, y) / sum; };
    let best = null;
    for (let bpm = 45; bpm <= 170; bpm += 0.25) {
      const b = 60 / bpm, grid = fit(b / 2), oct = Math.log2(bpm / near);
      const s = (grid + 0.5 * fit(b) + 0.3 * fit(b / 4)) * Math.exp(-oct * oct * 1.2);
      if (!best || s > best.s) best = { s, bpm, grid: Math.max(grid, fit(b / 4)) };
    }
    return best.grid >= 0.6 ? best.bpm : null;
  }

  /* notes -> columns of midi numbers on a grid of 1/sub beat from the first note; at most `poly` notes a column */
  function quantize(notes, bpm, { sub = 4, poly = 3, maxBars = 8, meter = 4 } = {}) {
    if (!notes.length) return [];
    const step = 60 / bpm / sub, t0 = notes[0].startTimeSeconds, max = maxBars * meter * sub;
    const cols = [];
    for (const n of notes) {
      const c = Math.round((n.startTimeSeconds - t0) / step);
      if (c >= max) break;
      (cols[c] = cols[c] || []).push(n);
    }
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i] || [];
      const by = new Map(); c.forEach(n => { const o = by.get(n.pitchMidi); if (!o || n.amplitude > o.amplitude) by.set(n.pitchMidi, n); });
      let ms = [...by.values()].sort((a, b) => b.pitchMidi - a.pitchMidi);
      if (ms.length > poly) { const loud = ms.slice(1, -1).sort((a, b) => b.amplitude - a.amplitude).slice(0, poly - 2); ms = [ms[0], ...loud, ms[ms.length - 1]].sort((a, b) => b.pitchMidi - a.pitchMidi); }
      cols[i] = ms.map(n => n.pitchMidi);
    }
    return cols;
  }

  /* where each column is played: distinct strings, the frets close together and close to the hand before */
  const spots = m => [1, 2, 3, 4, 5, 6].filter(s => m - OPEN[s] >= 0 && m - OPEN[s] <= MAXF).map(s => ({ string: s, fret: m - OPEN[s] }));
  function place(cols) {
    let hand = 2, dropped = 0;
    const out = cols.map(c => {
      if (!c || !c.length) return [];
      const opts = c.map(spots);
      let best = null;
      const walk = (i, used, pick) => {
        if (i === opts.length) {
          const fr = pick.filter(p => p.fret > 0).map(p => p.fret);
          const span = fr.length ? Math.max(...fr) - Math.min(...fr) : 0;
          if (span > 4) return;
          const mid = fr.length ? fr.reduce((a, b) => a + b, 0) / fr.length : hand;
          const cost = span + Math.abs(mid - hand) * 0.6 + mid * 0.08 + pick.filter(p => p.fret === 0).length * -0.2;
          if (!best || cost < best.cost) best = { cost, pick: pick.slice(), mid };
          return;
        }
        for (const o of opts[i]) if (!used.has(o.string)) { used.add(o.string); pick.push(o); walk(i + 1, used, pick); pick.pop(); used.delete(o.string); }
      };
      walk(0, new Set(), []);
      if (!best) {
        /* too wide to play together: keep the top note (the melody) */
        const o = opts[0][0]; dropped += c.length - (o ? 1 : 0);
        if (!o) return [];
        best = { pick: [o], mid: o.fret || hand };
      }
      if (best.mid) hand = hand * 0.5 + best.mid * 0.5;
      return best.pick.map(p => ({ string: p.string, fret: p.fret }));
    });
    return { cols: out, dropped };
  }

  /* the whole way: heard notes -> tab text */
  function toTab(notes, { bpm = 80, meter = 4, sub = 4, maxBars = 8 } = {}) {
    const kept = clean(notes);
    const q = quantize(kept, bpm, { sub, meter, maxBars });
    const per = meter * sub;
    while (q.length % per) q.push([]);
    const p = place(q);
    const n = p.cols.reduce((a, c) => a + c.length, 0);
    const text = n ? TS.toText(p.cols, { meter, sub }) : "";
    /* the editor's doc (item.tabDoc) next to the text, as the editor saves it */
    const doc = { meter, sub, cols: p.cols, sections: [], chords: [], open: Object.assign({}, OPEN), capo: 0 };
    return { text, doc, n, bars: q.length / per, heard: (notes || []).length, kept: kept.length, dropped: p.dropped, cols: p.cols };
  }

  const api = { clean, tempo, quantize, place, toTab, spots };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
