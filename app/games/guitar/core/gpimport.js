"use strict";
/* A score opened by alphaTab (Guitar Pro .gp/.gp5/.gpx, MusicXML, MIDI...) turned into the app's own tab text, so a
   guitar track can be played, followed and graded by the tab player. Works on alphaTab's model only by its fields
   (tracks > staves > bars > voices > beats > notes, masterBars), so it is tested in Node without a browser.

   alphaTab numbers strings from the lowest (1) up; the app numbers them from the top e string (1) down.
   Times: ticks, 960 to a quarter note. Repeats are not unfolded: the bars are read as written. No DOM. */
const GScoreImport = (() => {
  const Q = 960;
  const TS = typeof GTabScore !== "undefined" ? GTabScore : typeof require === "function" ? require("./tabscore.js") : null;

  /* the tracks worth listing: name, instrument kind, and whether it can be practised (a 6-string fretted staff) */
  function tracks(score) {
    return score.tracks.map((t, i) => {
      const st = t.staves[0], strings = st && st.tuning ? st.tuning.length : 0;
      const perc = !!(st && st.isPercussion) || (t.playbackInfo && t.playbackInfo.primaryChannel === 9);
      let notes = 0;
      if (st) for (const b of st.bars) for (const v of b.voices) for (const bt of v.beats) notes += bt.notes.length;
      return { i, name: t.name || "Track " + (i + 1), strings, perc, notes, playable: !perc && strings === 6 && notes > 0 };
    });
  }

  /* the smallest steps per beat (1, 2, 3, 4, 6, 8) that put every note on a column, else 4 (rounded) */
  function pickSub(times, unit) {
    for (const s of [1, 2, 4, 3, 6, 8]) if (times.every(t => Math.abs(t / unit * s - Math.round(t / unit * s)) < 0.02)) return s;
    return 4;
  }

  /* one track (bars from..to, 1-based, inclusive) -> { text, bpm, meter, sub, bars, notes } */
  function toTab(score, ti, { from = 1, to = null } = {}) {
    const t = score.tracks[ti], st = t && t.staves[0];
    if (!st || !st.tuning || st.tuning.length !== 6) return null;
    const mbs = score.masterBars, last = Math.min(to || mbs.length, mbs.length), first = Math.max(1, Math.min(from, last));
    const mb0 = mbs[first - 1];
    const den = mb0.timeSignatureDenominator || 4, meter = mb0.timeSignatureNumerator || 4, unit = Q * 4 / den;
    const start = mb0.start;
    /* tuning: alphaTab lists it from the highest string; open[1] = top e */
    const open = {}; st.tuning.forEach((m, k) => { open[k + 1] = m; });
    const raw = [], chords = [], sections = [];
    for (let b = first - 1; b < last; b++) {
      const bar = st.bars[b], mb = mbs[b]; if (!bar) continue;
      if (mb.section && (mb.section.text || mb.section.marker)) sections.push({ name: String(mb.section.text || mb.section.marker).slice(0, 30), note: "", tick: mb.start - start });
      for (const v of bar.voices.slice(0, 1)) for (const bt of v.beats) {
        const tick = mb.start + bt.playbackStart - start;
        if (bt.chord && bt.chord.name) chords.push({ name: bt.chord.name, tick });
        for (const n of bt.notes) {
          if (n.isTieDestination) continue;
          if (n.fret == null || n.fret < 0) continue;
          raw.push({ tick, n, string: 7 - n.string });
        }
      }
    }
    if (!raw.length) return null;
    const sub = pickSub(raw.map(r => r.tick).concat(sections.map(s => s.tick), chords.map(c => c.tick)), unit);
    const col = tick => Math.round(tick / unit * sub);
    const barCols = meter * sub, nBars = last - first + 1;
    const cols = Array.from({ length: Math.max(nBars * barCols, col(raw[raw.length - 1].tick) + 1) }, () => []);
    /* slides and legato come from the note before on the same string */
    const prevOn = {};
    raw.sort((a, b) => a.tick - b.tick || a.string - b.string);
    for (const r of raw) {
      const n = r.n, c = col(r.tick), o = { string: r.string, fret: n.fret };
      if (n.isDead) o.dead = true;
      const p = prevOn[r.string];
      if (p && !p.dead && c > p.c) {
        if (n.isHammerPullDestination) o.tech = n.fret >= p.fret ? "h" : "p";
        else if (p.slideOut === 1 || p.slideOut === 2) o.tech = n.fret >= p.fret ? "su" : "sd";
      }
      if (n.hasBend && n.bendPoints && n.bendPoints.length) {
        const top = Math.max(...n.bendPoints.map(bp => bp.value));
        if (top >= 2) o.bend = Math.max(1, Math.round(top / 2));
      }
      if (n.vibrato) o.vib = true;
      if (cols[c].some(x => x.string === o.string)) continue;
      cols[c].push(o);
      prevOn[r.string] = { c, fret: n.fret, dead: o.dead, slideOut: n.slideOutType };
    }
    const secs = sections.map(s => ({ name: s.name, note: s.note, col: col(s.tick) }));
    const chs = []; chords.forEach(c => { const k = col(c.tick); if (!chs.length || chs[chs.length - 1].name !== c.name) chs.push({ name: c.name, col: k }); });
    const text = TS.toText(cols, { meter, sub, sections: secs, chords: chs, open });
    /* tempo in the beat the tab counts (a 6/8 bar counts eighth notes) */
    const q = tempoAt(score, first - 1);
    const bpm = Math.round(q * (den / 4));
    return { text, bpm, meter, sub, bars: nBars, notes: raw.length, from: first, to: last };
  }

  function tempoAt(score, b) {
    let bpm = score.tempo || 120;
    for (let k = 0; k <= b && k < score.masterBars.length; k++) {
      const a = score.masterBars[k].tempoAutomations || (score.masterBars[k].tempoAutomation ? [score.masterBars[k].tempoAutomation] : []);
      if (a && a.length) bpm = a[a.length - 1].value || bpm;
    }
    return bpm;
  }

  const api = { tracks, toTab, pickSub, tempoAt };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
