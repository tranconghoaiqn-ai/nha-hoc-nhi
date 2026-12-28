"use strict";
/* Chord shapes, tabs, scales by position, and the quizzes of "Tai & hoà âm". No DOM.
   A shape is 6 frets from string 6 to string 1 ("x" = not played). */
const GTheory = (() => {
  const M = (typeof GMusic !== "undefined") ? GMusic : require("./music.js");
  const OPEN = [40, 45, 50, 55, 59, 64]; /* strings 6..1 */
  const SHAPES = {
    C: "x32010", G: "320003", D: "xx0232", A: "x02220", E: "022100", F: "133211", B: "x24442",
    Am: "x02210", Em: "022000", Dm: "xx0231", Bm: "x24432", Fm: "133111", Cm: "x35543", Gm: "355333",
    C7: "x32310", G7: "320001", D7: "xx0212", A7: "x02020", E7: "020100", B7: "x21202",
    Am7: "x02010", Em7: "020000", Dm7: "xx0211", Cmaj7: "x32000", Fmaj7: "xx3210", Gmaj7: "3x443x", Amaj7: "x02120", Dmaj7: "xx0222",
    Asus4: "x02230", Dsus4: "xx0233", Esus4: "022200", Cadd9: "x32033",
    /* 0.25: the barre chords Vietnamese sheets use most, in the low position (Bb was a barre at fret 6) */
    Bb: "x13331", Bbm: "x13321", "F#m": "244222", "C#m": "x46654", "G#m": "466444"
  };
  const shape = name => SHAPES[name] ? SHAPES[name].split("").map(c => c === "x" ? null : +c) : null;
  /* the shape to draw for a chord a tab plays (own: frets per string, string 6 first, null = not played). The book shape
     stays unless the tab frets a string otherwise, or never goes below a string the book frets (small F, not the barre);
     strings above the tab's lowest that it does not play keep the book fret. */
  function mergeShape(book, own) {
    if (!own || !own.some(f => f != null)) return book;
    if (!book) return own;
    const low = own.findIndex(f => f != null), bookLow = book.findIndex(f => f != null);
    const differs = own.some((f, i) => f != null && f !== book[i]);
    const cut = low > bookLow && book.slice(bookLow, low).some(f => f > 0);
    if (!differs && !cut) return book;
    return book.map((f, i) => i < low ? null : own[i] != null ? own[i] : f);
  }
  /* the notes a shape sounds, string 6 first: [{string, fret, midi}] */
  const shapeNotes = name => (shape(name) || []).map((f, i) => f == null ? null : { string: 6 - i, fret: f, midi: OPEN[i] + f }).filter(Boolean);
  /* strum it: one note per string, as "string:fret" for GPatterns.melodyPlan */
  const shapeTab = name => shapeNotes(name).map(n => n.string + ":" + n.fret);

  /* ASCII tab: six lines (e B G D A E, top = string 1), "-" = time passing, digits = frets.
     Returns the notes in order; notes in the same column are played together (only the first counts for pitch). */
  function parseTab(text) {
    const lines = String(text || "").split(/\r?\n/).map(l => l.replace(/\s+$/, "")).filter(l => /^\s*[eBGDAEbgdae]?\s*\|?[-0-9|hpbx/\\~.]+/.test(l) && /-/.test(l));
    const out = [];
    for (let blk = 0; blk + 6 <= lines.length; blk += 6) {
      const rows = lines.slice(blk, blk + 6).map(l => l.replace(/^\s*[a-zA-Z]?\s*\|?/, ""));
      const len = Math.max(...rows.map(r => r.length)), cols = [];
      for (let x = 0; x < len; x++) {
        const notes = [];
        rows.forEach((r, i) => {
          if (/\d/.test(r[x] || "") && !/\d/.test(r[x - 1] || "")) {
            const m = r.slice(x).match(/^\d{1,2}/); notes.push({ string: i + 1, fret: +m[0] });
          }
        });
        if (notes.length) cols.push(notes);
      }
      out.push(...cols);
    }
    return out.map(c => c.sort((a, b) => b.string - a.string));
  }
  /* for grading a tab: one event per column; the highest string of the column is the note checked */
  const tabNotes = cols => cols.map(c => { const n = c[c.length - 1]; return n.string + ":" + n.fret; });

  /* a scale on the neck: the notes of `steps` from a root, inside a 4-5 fret box starting at `fret` */
  const STEPS = { major: [2, 2, 1, 2, 2, 2, 1], minor: [2, 1, 2, 2, 1, 2, 2], pentaMinor: [3, 2, 2, 3, 2], pentaMajor: [2, 2, 3, 2, 3] };
  function scaleBox(rootPc, kind, fret) {
    const pcs = new Set(); let pc = rootPc; for (const s of STEPS[kind]) { pcs.add(M.mod(pc)); pc += s; }
    const notes = [];
    for (let i = 0; i < 6; i++) for (let f = Math.max(0, fret); f <= fret + 4; f++) if (pcs.has(M.mod(OPEN[i] + f))) notes.push({ string: 6 - i, fret: f, midi: OPEN[i] + f });
    /* one way up: keep rising pitches only, at most one note per pitch */
    const seen = new Set(), up = notes.sort((a, b) => a.midi - b.midi).filter(n => !seen.has(n.midi) && seen.add(n.midi));
    return up.map(n => n.string + ":" + n.fret);
  }
  /* CAGED: the five boxes of C major, low to high on the neck */
  const CAGED = [["C", 0], ["A", 2], ["G", 4], ["E", 7], ["D", 9]].map(([sh, fr]) => ({ name: "C trưởng thế " + sh, fret: fr, notes: scaleBox(0, "major", fr) }));

  /* ---------- quizzes ---------- */
  const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
  const shuffle = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const KEYS = ["C", "G", "D", "A", "E", "F", "Am", "Em", "Dm", "Bm"];
  const keyOf = k => ({ root: M.parse(k).root, minor: k.endsWith("m") });
  /* "which key has these chords?" */
  function qKey(r = Math.random) {
    const k = pick(KEYS, r), kk = keyOf(k), chart = M.keyChart(kk.root, kk.minor).filter(x => !/dim|°/.test(x.chord) && !/hòa âm/.test(x.deg));
    const chords = shuffle(chart, r).slice(0, 3).map(x => x.chord);
    const others = shuffle(KEYS.filter(x => x !== k && x !== M.keyName({ root: M.mod(kk.root + (kk.minor ? 3 : -3)), minor: !kk.minor })), r).slice(0, 3);
    return { kind: "key", q: "Ba hợp âm " + chords.join(", ") + " thuộc giọng nào?", choices: shuffle([k, ...others], r), answer: k };
  }
  /* "in key X, degree Y is?" */
  function qDegree(r = Math.random) {
    const k = pick(KEYS, r), kk = keyOf(k), chart = M.keyChart(kk.root, kk.minor).slice(0, 7), row = pick(chart.filter(x => !/°|dim/.test(x.deg + x.chord)), r);
    const wrong = shuffle(chart.filter(x => x.chord !== row.chord), r).slice(0, 3).map(x => x.chord);
    return { kind: "degree", q: "Giọng " + k + ", bậc " + row.deg + " là hợp âm nào?", choices: shuffle([row.chord, ...wrong], r), answer: row.chord };
  }
  /* ear: the app plays the tonic chord, then another; which degree? (major keys, I IV V vi) */
  function qEar(r = Math.random) {
    const root = pick([0, 2, 5, 7, 9], r), degs = [["I", 0, ""], ["IV", 5, ""], ["V", 7, ""], ["vi", 9, "m"]], d = pick(degs, r);
    const chord = (iv, q) => { const third = q === "m" ? 3 : 4; return [48 + M.mod(root + iv), 48 + M.mod(root + iv) + third, 48 + M.mod(root + iv) + 7]; };
    return { kind: "ear", q: "Nghe hợp âm chủ, rồi một hợp âm nữa. Hợp âm sau là bậc mấy?", play: [chord(0, ""), chord(d[1], d[2])], choices: degs.map(x => x[0]), answer: d[0] };
  }
  /* "which scale?" from its step pattern */
  function qScale(r = Math.random) {
    const opts = [["Trưởng", "2 2 1 2 2 2 1"], ["Thứ tự nhiên", "2 1 2 2 1 2 2"], ["Ngũ cung thứ", "3 2 2 3 2"], ["Ngũ cung trưởng", "2 2 3 2 3"]];
    const o = pick(opts, r);
    return { kind: "scale", q: "Âm giai có khoảng cách " + o[1] + " (cung = 2, nửa cung = 1) là âm giai gì?", choices: opts.map(x => x[0]), answer: o[0] };
  }
  const QUIZ = { key: qKey, degree: qDegree, ear: qEar, scale: qScale };
  /* singing the home note: the nearest key name for a sung frequency */
  const keyFromMidi = (midi, minor) => M.keyName({ root: M.mod(Math.round(midi)), minor });

  const api = { OPEN, SHAPES, shape, mergeShape, shapeNotes, shapeTab, parseTab, tabNotes, STEPS, scaleBox, CAGED, QUIZ, KEYS, keyFromMidi, shuffle };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
