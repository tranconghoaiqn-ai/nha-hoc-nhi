"use strict";
/* The tab editor's model: a tab as columns (one column = 1/sub of a beat, as the tab text counts), each column a
   list of notes {string 1-6 (1 = top e), fret, tech h|p|su|sd, bend (frets), vib, dead}; with the meter, sections
   (câu) and chords placed at columns, the tuning and capo. Every edit returns nothing and changes the doc; the UI
   keeps the undo copies (snap/restore). Also: checks a learner can act on, alphaTex for alphaTab (→ Guitar Pro file
   and print), a Standard MIDI File, and where on the neck a heard pitch can be played. No DOM. */
const GTabEdit = (() => {
  const T = typeof GTabScore !== "undefined" ? GTabScore : require("./tabscore.js");
  const OPEN = T.OPEN;

  /* ---------- doc ---------- */
  function blank({ meter = 4, sub = 2, bars = 4 } = {}) { return { meter, sub, cols: Array.from({ length: meter * sub * bars }, () => []), sections: [], chords: [], open: Object.assign({}, OPEN), capo: 0 }; }
  function fromText(text, sub = 2) {
    const sc = T.parse(text || "", { sub });
    if (!sc.notes.length) return blank({ meter: sc.meter, sub });
    const per = sc.meter * sub, n = Math.ceil(Math.max(sc.cols, 1) / per) * per;
    const cols = Array.from({ length: n }, () => []);
    for (const x of sc.notes) {
      const o = { string: x.string, fret: x.dead ? 0 : x.fret };
      if (x.dead) o.dead = true; if (x.tech) o.tech = x.tech; if (x.bend) o.bend = x.bend; if (x.vib) o.vib = true;
      cols[x.col].push(o);
    }
    /* sections written by the learner are kept; the 4-bar ones the player makes up are not */
    const written = /^\s*\[[^\]]+\]/m.test(text);
    return { meter: sc.meter, sub, cols, sections: written ? sc.sections.map(s => ({ name: s.name, note: s.note, col: s.col })) : [], chords: sc.chords.map(c => ({ name: c.name, col: c.col })), open: Object.assign({}, sc.open || OPEN), capo: sc.capo || 0 };
  }
  const toText = d => T.toText(trimmed(d).cols, { meter: d.meter, sub: d.sub, sections: d.sections, chords: d.chords, open: d.open, capo: d.capo });
  /* empty bars at the end are not written */
  function trimmed(d) {
    const per = d.meter * d.sub; let last = -1;
    d.cols.forEach((c, i) => { if (c.length) last = i; });
    const keep = Math.max(per, Math.ceil((last + 1) / per) * per);
    return Object.assign({}, d, { cols: d.cols.slice(0, keep) });
  }
  const snap = d => JSON.stringify(d);
  const restore = s => JSON.parse(s);
  const bars = d => Math.ceil(d.cols.length / (d.meter * d.sub));
  const barOf = (d, c) => Math.floor(c / (d.meter * d.sub));

  /* ---------- edits ---------- */
  function ensure(d, c) { while (d.cols.length <= c) for (let k = 0; k < d.meter * d.sub; k++) d.cols.push([]); }
  /* a fret on a string at a column: replaces what that string had there */
  function setNote(d, c, string, fret) {
    ensure(d, c);
    const col = d.cols[c].filter(n => n.string !== string);
    col.push({ string, fret }); col.sort((a, b) => a.string - b.string);
    d.cols[c] = col;
    return col.find(n => n.string === string);
  }
  function clearNote(d, c, string) { if (d.cols[c]) d.cols[c] = string == null ? [] : d.cols[c].filter(n => n.string !== string); }
  const noteAt = (d, c, string) => (d.cols[c] || []).find(n => n.string === string) || null;
  /* the note before on the same string (for h, p, slides) */
  function prevOn(d, c, string) { for (let k = c - 1; k >= 0; k--) { const n = noteAt(d, k, string); if (n) return n; } return null; }
  /* a technique on a note: h / p / slide come from the note before on its string; bend, vib, dead are the note's own */
  function setTech(d, c, string, tech) {
    const n = noteAt(d, c, string); if (!n) return "Chưa có nốt ở dây " + string + " chỗ này.";
    if (tech === "vib") { n.vib = !n.vib; return null; }
    if (tech === "dead") { n.dead = !n.dead; if (n.dead) { delete n.tech; delete n.bend; delete n.vib; } return null; }
    if (tech === "bend") { n.bend = n.bend === 1 ? 2 : n.bend === 2 ? 0 : 1; if (!n.bend) delete n.bend; return null; }
    if (tech === "none") { delete n.tech; delete n.bend; delete n.vib; delete n.dead; return null; }
    const p = prevOn(d, c, string);
    if (!p || p.dead) return "Luyến, láy, vuốt cần một nốt trước đó trên cùng dây " + string + ".";
    if (tech === "h" && n.fret <= p.fret) return "Luyến (h) đi lên: phím sau phải cao hơn phím " + p.fret + ".";
    if (tech === "p" && n.fret >= p.fret) return "Láy (p) đi xuống: phím sau phải thấp hơn phím " + p.fret + ".";
    if ((tech === "s") && n.fret === p.fret) return "Vuốt cần đổi phím.";
    n.tech = n.tech === tech || (tech === "s" && (n.tech === "su" || n.tech === "sd")) ? undefined : tech === "s" ? (n.fret > p.fret ? "su" : "sd") : tech;
    if (!n.tech) delete n.tech;
    return null;
  }
  function insertBar(d, b) { const per = d.meter * d.sub, at = b * per; d.cols.splice(at, 0, ...Array.from({ length: per }, () => [])); shift(d, at, per); }
  function deleteBar(d, b) {
    const per = d.meter * d.sub, at = b * per; if (bars(d) <= 1) { d.cols = d.cols.map(() => []); return; }
    d.cols.splice(at, per);
    d.sections = d.sections.filter(s => s.col < at || s.col >= at + per); d.chords = d.chords.filter(s => s.col < at || s.col >= at + per);
    shift(d, at + per, -per);
  }
  function shift(d, from, by) { for (const s of d.sections.concat(d.chords)) if (s.col >= from) s.col += by; }
  const copyBar = (d, b) => { const per = d.meter * d.sub; return JSON.stringify({ per, cols: d.cols.slice(b * per, b * per + per), chords: d.chords.filter(x => barOf(d, x.col) === b).map(x => ({ name: x.name, at: x.col - b * per })) }); };
  function pasteBar(d, b, clip) {
    const c = JSON.parse(clip), per = d.meter * d.sub; if (c.per !== per) return "Ô nhịp chép có " + c.per + " ô, ô nhịp này có " + per + ".";
    ensure(d, b * per + per - 1);
    for (let k = 0; k < per; k++) d.cols[b * per + k] = JSON.parse(JSON.stringify(c.cols[k] || []));
    d.chords = d.chords.filter(x => barOf(d, x.col) !== b).concat(c.chords.map(x => ({ name: x.name, col: b * per + x.at }))).sort((x, y) => x.col - y.col);
    return null;
  }
  function setSection(d, c, name, note = "") {
    d.sections = d.sections.filter(s => s.col !== c);
    if (name) d.sections.push({ name: String(name).slice(0, 30), note: String(note || "").slice(0, 80), col: c });
    d.sections.sort((a, b) => a.col - b.col);
  }
  function setChord(d, c, name) {
    d.chords = d.chords.filter(s => s.col !== c);
    if (name) d.chords.push({ name: String(name).trim(), col: c });
    d.chords.sort((a, b) => a.col - b.col);
  }

  /* every note up or down n frets (a transposition that keeps the shapes), chord names follow */
  function shiftFrets(d, n) {
    const fr = d.cols.flat().filter(x => !x.dead).map(x => x.fret);
    if (fr.some(f => f + n < 0)) return "Có dây buông: không xuống thêm được. Thử kẹp capo hoặc đổi thế bấm.";
    if (fr.some(f => f + n > 24)) return "Vượt phím 24.";
    d.cols.forEach(c => c.forEach(x => { if (!x.dead) x.fret += n; }));
    const M = typeof GMusic !== "undefined" ? GMusic : null;
    if (M) d.chords.forEach(c => { c.name = M.transpose(c.name, n); });
    return null;
  }

  /* ---------- checks ---------- */
  function check(d) {
    const out = [], per = d.meter * d.sub;
    d.cols.forEach((col, c) => {
      const fr = col.filter(n => !n.dead && n.fret > 0).map(n => n.fret);
      if (fr.length >= 2 && Math.max(...fr) - Math.min(...fr) > 4) out.push({ col: c, kind: "reach", text: "Ô nhịp " + (barOf(d, c) + 1) + ": các phím " + Math.min(...fr) + " và " + Math.max(...fr) + " cùng lúc quá xa cho một bàn tay." });
      for (const n of col) {
        if (n.fret > 24) out.push({ col: c, kind: "fret", text: "Ô nhịp " + (barOf(d, c) + 1) + ": phím " + n.fret + " vượt cần đàn." });
        if (n.tech && !prevOn(d, c, n.string)) out.push({ col: c, kind: "tech", text: "Ô nhịp " + (barOf(d, c) + 1) + ": nốt luyến/vuốt trên dây " + n.string + " không có nốt trước." });
      }
    });
    /* a jump the hand cannot make in time: more than 7 frets between two notes one step apart */
    for (let c = 1; c < d.cols.length; c++) {
      const a = d.cols[c - 1].filter(n => n.fret > 0 && !n.dead), b = d.cols[c].filter(n => n.fret > 0 && !n.dead && !n.tech);
      if (a.length && b.length && Math.min(...b.map(n => n.fret)) - Math.max(...a.map(n => n.fret)) > 7) out.push({ col: c, kind: "jump", text: "Ô nhịp " + (barOf(d, c) + 1) + ": nhảy thế bấm xa ngay sau một bước, khó kịp ở tốc độ thật." });
    }
    if (!d.cols.some(c => c.length)) out.push({ col: 0, kind: "empty", text: "Tab chưa có nốt nào." });
    const used = d.cols.reduce((x, c) => x + c.length, 0);
    return { issues: out, notes: used, bars: bars(trimmed(d)), per };
  }

  /* ---------- export ---------- */
  const NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const pitchName = m => NOTE[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  /* alphaTex: one beat per column (a rest when empty); triplet grids are written as tuplets */
  function toTex(d, { title = "", bpm = 80 } = {}) {
    const t = trimmed(d), base = { 1: 4, 2: 8, 3: 8, 4: 16, 6: 16, 8: 32 }[d.sub] || 8, tu = d.sub % 3 === 0 ? " {tu 3}" : "";
    const tuning = [1, 2, 3, 4, 5, 6].map(s => pitchName(d.open[s])).join(" ");
    const out = ['\\title "' + String(title || "Tab").replace(/"/g, "'") + '"', "\\tempo " + Math.round(bpm), "\\tuning " + tuning];
    if (d.capo) out.push("\\capo " + d.capo);
    out.push(".", "\\ts " + d.meter + " 4");
    const per = d.meter * d.sub, barsTxt = [];
    for (let b = 0; b * per < t.cols.length; b++) {
      const beats = [];
      for (let k = 0; k < per; k++) {
        const c = b * per + k, col = t.cols[c] || [];
        const sec = d.sections.find(s => s.col === c), ch = d.chords.find(s => s.col === c);
        let pre = sec ? '\\section "' + sec.name.replace(/"/g, "'") + '" ' : "";
        const effs = [];
        if (ch) effs.push('ch "' + ch.name.replace(/"/g, "'") + '"');
        if (tu) effs.push("tu 3");
        const beatEff = effs.length ? " {" + effs.join(" ") + "}" : "";
        if (!col.length) { beats.push(pre + "r." + base + beatEff); continue; }
        const notes = col.map(n => {
          const ne = [];
          /* alphaTab marks h/p and slides on the note they start from: put them on the earlier note */
          const next = t.cols.slice(c + 1).map(cc => cc.find(x => x.string === n.string)).find(Boolean);
          if (next && (next.tech === "h" || next.tech === "p")) ne.push("h");
          if (next && (next.tech === "su" || next.tech === "sd")) ne.push("sl");
          if (n.bend) ne.push("b (0 " + n.bend * 2 + ")");
          if (n.vib) ne.push("v");
          return (n.dead ? "x" : n.fret) + "." + n.string + (ne.length ? "{" + ne.join(" ") + "}" : "");
        });
        beats.push(pre + (notes.length > 1 ? "(" + notes.join(" ") + ")" : notes[0]) + "." + base + beatEff);
      }
      barsTxt.push(beats.join(" "));
    }
    out.push(barsTxt.join(" |\n"));
    return out.join("\n");
  }

  /* a format 0 Standard MIDI File: nylon guitar, each note held to the next note on its string (at most 2 beats) */
  function toMidi(d, bpm = 80) {
    const t = trimmed(d), tpq = 480, step = tpq / d.sub, ev = [];
    t.cols.forEach((col, c) => col.forEach(n => {
      if (n.dead) return;
      let end = c + 1; while (end < t.cols.length && !t.cols[end].some(x => x.string === n.string) && end - c < d.sub * 2) end++;
      const m = d.open[n.string] + n.fret + (d.capo || 0);
      ev.push([c * step, 0x90, m, 90], [end * step - 1, 0x80, m, 0]);
    }));
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const bytes = [], vlq = v => { const s = [v & 0x7f]; while ((v >>= 7)) s.unshift((v & 0x7f) | 0x80); return s; };
    const us = Math.round(60000000 / bpm);
    const trk = [0, 0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255, 0, 0xff, 0x58, 4, d.meter, 2, 24, 8, 0, 0xc0, 24];
    let last = 0; for (const [tk, st, m, v] of ev) { trk.push(...vlq(Math.max(0, Math.round(tk - last))), st, m, v); last = Math.max(last, Math.round(tk)); }
    trk.push(0, 0xff, 0x2f, 0);
    const str = s => [...s].map(ch => ch.charCodeAt(0)), u32 = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
    bytes.push(...str("MThd"), ...u32(6), 0, 0, 0, 1, (tpq >> 8) & 255, tpq & 255, ...str("MTrk"), ...u32(trk.length), ...trk);
    return new Uint8Array(bytes);
  }

  /* where a heard pitch can be played: every string that has it in frets 0-15, nearest to the hand first */
  function placesOf(d, midi, near = 0) {
    const out = [];
    for (let s = 1; s <= 6; s++) { const f = midi - d.open[s] - (d.capo || 0); if (f >= 0 && f <= 15) out.push({ string: s, fret: f }); }
    /* in the first position (hand at fret 4 or lower) an open string costs nothing */
    const cost = p => p.fret === 0 && near <= 4 ? 0 : Math.abs(p.fret - near);
    return out.sort((a, b) => cost(a) - cost(b) || a.fret - b.fret);
  }
  /* the hand's position around a column: the lowest fretted note in the bar so far */
  function handAt(d, c) { for (let k = c - 1; k >= Math.max(0, c - d.meter * d.sub); k--) { const f = (d.cols[k] || []).filter(n => n.fret > 0 && !n.dead).map(n => n.fret); if (f.length) return Math.min(...f); } return 0; }

  const api = { shiftFrets, blank, fromText, toText, trimmed, snap, restore, bars, barOf, setNote, clearNote, noteAt, prevOn, setTech, insertBar, deleteBar, copyBar, pasteBar, setSection, setChord, check, toTex, toMidi, placesOf, handAt, pitchName };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
