"use strict";
/* Chords as people write them in Vietnamese song sheets ("[Dm] Gượng cười lên [C] che..."): reading, changing key,
   capo shapes, the chords of a key and the common progressions. No DOM. */
const GMusic = (() => {
  const SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  /* how guitar sheets usually spell the black keys when nothing says otherwise */
  const USUAL = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const mod = n => ((n % 12) + 12) % 12;

  /* "F#m7/C#" -> { root: 6, q: "m7", bass: 1 }; null when it is not a chord */
  const RE = /^([A-G])([#b♯♭]?)((?:maj|min|m|M|dim|aug|sus|add|°|ø|\+|-|[0-9]|\(|\)|b|#|♯|♭)*)(?:\/([A-G])([#b♯♭]?))?$/;
  function parse(s) {
    const t = String(s || "").trim().replace(/♯/g, "#").replace(/♭/g, "b");
    const m = t.match(RE); if (!m) return null;
    const acc = a => a === "#" ? 1 : a === "b" ? -1 : 0;
    return { root: mod(PC[m[1]] + acc(m[2])), q: m[3] || "", bass: m[4] ? mod(PC[m[4]] + acc(m[5])) : null };
  }
  const isMinor = c => /^(m(?!aj)|min|-)/.test(c.q);
  const spell = (pc, flats) => (flats === true ? FLAT : flats === false ? SHARP : USUAL)[mod(pc)];
  function name(c, flats) { return spell(c.root, flats) + c.q + (c.bass != null ? "/" + spell(c.bass, flats) : ""); }
  /* keys written with flats: F Bb Eb Ab Db major, Dm Gm Cm Fm Bbm minor */
  function flatsFor(rootPc, minor) { return minor ? [2, 7, 0, 5, 10, 3].includes(rootPc) : [5, 10, 3, 8, 1].includes(rootPc); }
  function transpose(s, n, flats) { const c = parse(s); if (!c) return s; return name({ root: c.root + n, q: c.q, bass: c.bass == null ? null : c.bass + n }, flats); }

  /* a sheet: lines of segments { chord, text }; a chord is any [..] that reads as a chord */
  function parseSheet(text) {
    return String(text || "").replace(/\r/g, "").split("\n").map(line => {
      const segs = []; let cur = { chord: null, text: "" };
      for (const tok of line.split(/(\[[^\]\n]{1,12}\])/)) {
        const inner = /^\[.*\]$/.test(tok) ? tok.slice(1, -1).trim() : null;
        if (inner && parse(inner)) { if (cur.chord || cur.text) segs.push(cur); cur = { chord: inner, text: "" }; }
        else cur.text += tok;
      }
      if (cur.chord || cur.text) segs.push(cur);
      return segs;
    });
  }
  const chordsOf = sheet => sheet.flat().filter(s => s.chord).map(s => s.chord);
  /* the key a song is in: its first chord is the usual guess for Vietnamese sheets (they start on the tonic) */
  function keyOf(chords) {
    const c = chords.map(parse).find(Boolean); if (!c) return null;
    return { root: c.root, minor: isMinor(c) };
  }
  const keyName = (k, flats) => k ? spell(k.root, flats != null ? flats : flatsFor(k.root, k.minor)) + (k.minor ? "m" : "") : "";
  /* what to show for one chord: the sounding chord moved by `shift`, then the shape to hold with a capo on fret `capo` */
  function shown(chord, shift, capo, key) {
    const k = key ? { root: mod(key.root + shift - capo), minor: key.minor } : null;
    return transpose(chord, shift - capo, k ? flatsFor(k.root, k.minor) : undefined);
  }

  /* the chords of a key, degree by degree */
  const MAJOR = [[0, "", "I"], [2, "m", "ii"], [4, "m", "iii"], [5, "", "IV"], [7, "", "V"], [9, "m", "vi"], [11, "dim", "vii°"]];
  const MINOR = [[0, "m", "i"], [2, "dim", "ii°"], [3, "", "III"], [5, "m", "iv"], [7, "m", "v"], [8, "", "VI"], [10, "", "VII"]];
  function keyChart(rootPc, minor) {
    const f = flatsFor(mod(rootPc), minor);
    const rows = (minor ? MINOR : MAJOR).map(([iv, q, deg]) => ({ deg, chord: spell(rootPc + iv, f) + q }));
    /* minor songs nearly always borrow the major V (E or E7 in Am) to come home */
    if (minor) rows.push({ deg: "V (hòa âm)", chord: spell(rootPc + 7, f) + "7" });
    return rows;
  }
  const PROGRESSIONS = {
    major: [["I V vi IV", [0, 4, 5, 3]], ["I vi IV V (vòng 50)", [0, 5, 3, 4]], ["vi IV I V", [5, 3, 0, 4]], ["I IV V I", [0, 3, 4, 0]], ["ii V I", [1, 4, 0]]],
    minor: [["i iv V i (Bolero)", [0, 3, 7, 0]], ["i VI III VII", [0, 5, 2, 6]], ["i VII VI V", [0, 6, 5, 7]], ["i iv VII III", [0, 3, 6, 2]]]
  };
  function progressions(rootPc, minor) {
    const chart = keyChart(rootPc, minor);
    return PROGRESSIONS[minor ? "minor" : "major"].map(([label, idx]) => ({ label, chords: idx.map(i => chart[i].chord) }));
  }
  /* a capo for every fret 0..7: which key the hands play in. "easy" = open shapes most players know */
  const EASY = new Set(["C", "G", "D", "A", "E", "Am", "Em", "Dm"]);
  function capoTable(key) {
    const out = [];
    for (let capo = 0; capo <= 7; capo++) {
      const k = { root: mod(key.root - capo), minor: key.minor }, nm = keyName(k);
      out.push({ capo, shapeKey: nm, easy: EASY.has(nm) });
    }
    return out;
  }
  const api = { SHARP, FLAT, parse, name, isMinor, spell, flatsFor, transpose, parseSheet, chordsOf, keyOf, keyName, shown, keyChart, progressions, capoTable, mod };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
