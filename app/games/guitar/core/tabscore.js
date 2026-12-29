"use strict";
/* A tab as a score the player can run: every note with its time (in beats), string, fret, pitch, the technique
   that joins it to the note before on its string (slide up/down, hammer-on, pull-off), a bend or vibrato, and
   finger hints (right hand p-i-m-a, left hand 1-4), plus the sections (câu) and chords written around the tab.

   Text format = the usual six-line ASCII tab, with a few extra lines the parser understands:
     Nhịp 2/4                      the meter (also "Meter 3/4")
     [Câu 1] Rải Am, bass La       a section starts here; the words after the name are its note
     Am          Em                a line of chord names right above a block: each chord starts at that column
     e|--0--5-/7--|                tab: h = hammer-on, p = pull-off, / \ s = slide, b = bend (7b9), ~ = vibrato,
                                   x = muted note
     1 & 2 & 3 & 4 &               a count line right above a block: one mark for every step, so empty steps (rests,
                                   notes held on) keep their time. toText writes it when a tab has any
   Without a count line, each column that holds a note is one step of 1/sub beat (as the app always read tabs).
   No DOM. */
const GTabScore = (() => {
  const OPEN = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
  const SOLF = ["Đô", "Đô#", "Rê", "Mi♭", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "Si♭", "Si"];
  const isTabLine = l => /^\s*[eBGDAEbgdae]?\s*\|?[-0-9|hpbsx/\\~.()]+\s*$/.test(l) && /-/.test(l);
  const prefixLen = l => (l.match(/^\s*[a-zA-Z]?\s*\|?/) || [""])[0].length;
  const CHORD = /^[A-G][#b]?(m|maj|min|dim|aug|sus|add)?\d{0,2}(sus\d|add\d|maj\d)?(\/[A-G][#b]?)?$/;
  const SECTION = /^\s*\[([^\]]{1,30})\]\s*(.*)$/;
  const COUNT = /^\s*\d(\s+[\d&.])*\s*$/;
  const name = midi => SOLF[((midi % 12) + 12) % 12];
  /* "Lên dây: D A D G B E" (low string first): each open string is the nearest pitch of that name to standard tuning */
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function readTuning(names) {
    const t = names.trim().split(/[\s,]+/).filter(Boolean);
    if (t.length !== 6) return null;
    const open = {};
    for (let k = 0; k < 6; k++) {
      const m = t[k].match(/^([A-Ga-g])([#b]?)$/); if (!m) return null;
      const pc = PC[m[1].toUpperCase()] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0), std = OPEN[6 - k];
      let d = ((pc - std) % 12 + 12) % 12; if (d > 5) d -= 12;
      open[6 - k] = std + d;
    }
    return open;
  }
  const LETTER = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const tuningLine = open => "Lên dây: " + [6, 5, 4, 3, 2, 1].map(s => LETTER[((open[s] % 12) + 12) % 12]).join(" ");

  function parse(text, { sub = 2 } = {}) {
    const lines = String(text || "").split(/\r?\n/).map(l => l.replace(/\s+$/, ""));
    let meter = 4, open = null, capo = 0;
    const notes = [], sections = [], chords = [];
    let col0 = 0; /* columns already placed by earlier blocks */
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const m = l.match(/^\s*(?:Nhịp|Meter)\s*:?\s*(\d)\s*\/\s*(\d)/i);
      if (m) { meter = +m[1]; continue; }
      const tu = l.match(/^\s*(?:Lên dây|Tuning)\s*:?\s*(.+)$/i);
      if (tu && readTuning(tu[1])) { open = readTuning(tu[1]); continue; }
      const cp = l.match(/^\s*Capo\s*:?\s*(\d{1,2})\s*$/i);
      if (cp) { capo = +cp[1]; continue; }
      const s = !isTabLine(l) && l.match(SECTION);
      if (s) { sections.push({ name: s[1].trim(), note: s[2].trim(), col: col0 }); continue; }
      if (!isTabLine(l)) continue;
      const rows = []; let k = i;
      while (k < lines.length && rows.length < 6 && isTabLine(lines[k])) rows.push(lines[k++]);
      if (rows.length < 6) { i = k - 1; continue; }
      /* a chord line right above the block (blank lines allowed between) */
      let up = i - 1, marks = null;
      const above = () => { while (up >= 0 && !lines[up].trim()) up--; };
      above();
      if (up >= 0 && COUNT.test(lines[up])) {
        const p = prefixLen(rows[0]); marks = [];
        for (let x = 0; x < lines[up].length; x++) if (lines[up][x] !== " ") marks.push(x - p);
        up--; above();
      }
      const chordLine = up >= 0 && lines[up].trim() && lines[up].trim().split(/\s+/).every(t => CHORD.test(t)) ? lines[up] : null;
      const block = readBlock(rows, marks);
      block.notes.forEach(n => { n.col += col0; notes.push(n); });
      if (chordLine) {
        const p = prefixLen(rows[0]), re = /\S+/g; let mm;
        while ((mm = re.exec(chordLine))) {
          const x = mm.index - p, c = block.xs.findIndex(v => v >= x);
          chords.push({ name: mm[0], col: col0 + (c < 0 ? block.xs.length - 1 : c) });
        }
      }
      col0 += block.xs.length; i = k - 1;
    }
    return finish({ notes, sections, chords, meter, sub, cols: col0, open: open || OPEN, capo });
  }

  /* six rows of one block -> notes with their column index inside the block (xs = character positions of columns) */
  function readBlock(rows, marks = null) {
    const strip = rows.map(r => r.slice(prefixLen(r)));
    const raw = [];
    strip.forEach((r, si) => {
      const string = si + 1;
      let last = null;
      for (let x = 0; x < r.length; x++) {
        const ch = r[x];
        if (ch === "x" || ch === "X") { if (r[x - 1] !== "x") { last = { x, string, fret: null, dead: true, pick: true }; raw.push(last); } continue; }
        if (!/\d/.test(ch) || /\d/.test(r[x - 1] || "")) continue;
        const fret = +r.slice(x).match(/^\d{1,2}/)[0], before = r[x - 1] || "", len = String(fret).length;
        if (before === "b" && last) { last.bendTo = fret; if (r[x + len] === "~") last.vib = true; x += len - 1; continue; }        /* 7b9: bend to the pitch of fret 9 */
        if (before === "(" && last && last.bendTo != null) { x += len - 1; continue; }     /* (7) release: not a new note */
        const n = { x, string, fret, pick: true };
        if (last && !last.dead && (before === "h" || before === "p" || before === "/" || before === "\\" || before === "s")) {
          n.pick = false; n.from = last;
          n.tech = before === "h" ? "h" : before === "p" ? "p" : fret >= last.fret ? "su" : "sd";
        }
        if (r[x + len] === "~") n.vib = true;
        raw.push(n); last = n; x += len - 1;
      }
    });
    const xs = marks || [...new Set(raw.map(n => n.x))].sort((a, b) => a - b);
    /* with a count line a note belongs to the last mark at or before it (h3 stands one place later than 3) */
    const colOf = x => { if (!marks) return xs.indexOf(x); let k = 0; while (k + 1 < xs.length && xs[k + 1] <= x) k++; return k; };
    const notes = raw.map(n => {
      const o = { col: colOf(n.x), string: n.string, fret: n.fret, pick: n.pick };
      if (n.dead) o.dead = true;
      if (n.tech) o.tech = n.tech;
      if (n.bendTo != null) o.bend = n.bendTo - n.fret;
      if (n.vib) o.vib = true;
      o._from = n.from || null; o._raw = n;
      return o;
    });
    /* link legato notes to the note they come from */
    notes.forEach(o => { if (o._from) o.fromRaw = o._from; });
    notes.forEach(o => { if (o.fromRaw) { const f = notes.find(p => p._raw === o.fromRaw); o.from = f; } delete o._from; delete o.fromRaw; });
    notes.forEach(o => delete o._raw);
    return { notes, xs };
  }

  /* times, lengths, pitches, names and finger hints; legato notes keep a link (index) to the note they come from */
  function finish(sc) {
    const { sub } = sc;
    sc.notes.sort((a, b) => a.col - b.col || a.string - b.string);
    sc.notes.forEach((n, i) => { n.i = i; });
    sc.notes.forEach(n => { if (n.from) n.from = n.from.i; });
    for (const n of sc.notes) {
      n.beat = n.col / sub;
      n.midi = n.dead ? null : (sc.open || OPEN)[n.string] + n.fret + (sc.capo || 0);
      n.name = n.midi == null ? "x" : name(n.midi);
      const next = sc.notes.find(m => m.string === n.string && m.col > n.col);
      const nextCol = sc.notes.find(m => m.col > n.col);
      n.dur = Math.min(2, ((next ? next.col : nextCol ? nextCol.col + 1 : n.col + sub) - n.col) / sub);
      if (n.pick) n.rh = n.string >= 4 ? "p" : n.string === 3 ? "i" : n.string === 2 ? "m" : "a";
    }
    /* left hand: the lowest fretted note around a note sets the hand's position; fingers 1-4 from there */
    sc.notes.forEach((n, i) => {
      if (n.dead || !n.fret) { n.lh = n.fret === 0 ? "0" : ""; return; }
      const near = sc.notes.slice(Math.max(0, i - 3), i + 4).filter(m => m.fret > 0 && Math.abs(m.fret - n.fret) <= 3);
      const base = Math.min(...near.map(m => m.fret));
      n.lh = String(Math.max(1, Math.min(4, n.fret - base + 1)));
    });
    sc.beats = Math.ceil(Math.max(sc.cols / sub, 1) / sc.meter) * sc.meter;
    /* sections: each runs to the next; none written = the whole tab, cut into 4-bar câu */
    if (!sc.sections.length) {
      const bars = sc.beats / sc.meter;
      for (let b = 0; b < bars; b += 4) sc.sections.push({ name: "Câu " + (b / 4 + 1), note: "", col: b * sc.meter * sub });
    }
    sc.sections.forEach((s, k) => { s.beat = s.col / sub; s.end = k + 1 < sc.sections.length ? sc.sections[k + 1].col / sub : sc.beats; });
    sc.sections = sc.sections.filter(s => s.end > s.beat);
    sc.chords.forEach(c => { c.beat = c.col / sub; });
    return sc;
  }

  /* what the player shows at a beat */
  const sectionAt = (sc, beat) => sc.sections.filter(s => s.beat <= beat + 1e-9).pop() || sc.sections[0] || null;
  function chordAt(sc, beat) {
    let k = -1; sc.chords.forEach((c, i) => { if (c.beat <= beat + 1e-9) k = i; });
    const cur = k >= 0 ? sc.chords[k] : null, next = sc.chords[k + 1] || null;
    return { cur, next, left: next ? next.beat - beat : null, span: next ? next.beat - (cur ? cur.beat : 0) : null };
  }

  /* the shape the tab really uses under chord k: per string, the fret played most (string 6 first, null = not played).
     A tab with a small F or a low Bb then shows that shape, not the book one. */
  function chordShape(sc, k) {
    const c = sc.chords[k]; if (!c) return null;
    const a = c.col, z = sc.chords[k + 1] ? sc.chords[k + 1].col : Infinity, cnt = {};
    for (const n of sc.notes) if (n.col >= a && n.col < z && n.fret != null && !n.dead) (cnt[n.string] = cnt[n.string] || {})[n.fret] = (cnt[n.string][n.fret] || 0) + 1;
    const out = [6, 5, 4, 3, 2, 1].map(st => { const m = cnt[st]; if (!m) return null; return +Object.keys(m).sort((x, y) => m[y] - m[x] || x - y)[0]; });
    return out.some(f => f != null) ? out : null;
  }

  /* the take to grade: one expected onset per column with a picked note (legato notes sound without a pluck); the
     pitch checked is the highest string of the column. countIn = one bar. Times in seconds. */
  function plan(sc, bpm, { from = 0, to = null } = {}) {
    const beat = 60 / bpm, end = to == null ? sc.beats : to, cin = sc.meter;
    const clicks = [], expected = [];
    const span = Math.ceil((end - from) / sc.meter) * sc.meter;
    for (let b = 0; b < cin + span; b++) clicks.push({ t: b * beat, accent: b % sc.meter === 0, count: b < cin });
    const cols = new Map();
    for (const n of sc.notes) {
      if (!n.pick || n.beat < from - 1e-9 || n.beat >= end - 1e-9) continue;
      const c = cols.get(n.col); if (!c || n.string < c.string) cols.set(n.col, n);
    }
    [...cols.values()].sort((a, b) => a.col - b.col).forEach((n, i) => expected.push({ t: (cin + n.beat - from) * beat, tok: n.dead ? "x" : n.string + ":" + n.fret, midi: n.bend ? null : n.midi /* a bend is heard on its way up: its time is graded, not its pitch */, i, slot: i, note: n.i }));
    return { slot: beat / sc.sub, bar: beat * sc.meter, clicks, expected, end: (cin + span) * beat, countIn: cin, from, beat };
  }

  /* back to text: columns of [{string, fret, tech, bend, vib, dead}] (a column may be empty = a rest step) */
  function toText(cols, { meter = 4, sub = 2, sections = [], chords = [], open = null, capo = 0 } = {}) {
    const cell = n => (n.tech === "h" ? "h" : n.tech === "p" ? "p" : n.tech === "su" ? "/" : n.tech === "sd" ? "\\" : "") +
      (n.dead ? "x" : String(n.fret)) + (n.bend ? "b" + (n.fret + n.bend) : "") + (n.vib ? "~" : "");
    const per = meter * sub, out = ["Nhịp " + meter + "/4"];
    if (open && [1, 2, 3, 4, 5, 6].some(k => open[k] !== OPEN[k])) out.push(tuningLine(open));
    if (capo) out.push("Capo " + capo);
    out.push("");
    const lineCols = per * 2; /* two bars per line */
    const rests = cols.some(c => !c.length), mark = k => k % sub === 0 ? String(k / sub + 1) : k % sub === sub / 2 ? "&" : ".";
    /* two bars per line, but a câu that starts in the middle of a line starts a new line, so its label sits on its
       first bar (0.30: a part of an odd number of bars put the next label one bar early) */
    for (let start = 0, end; start < cols.length; start = end) {
      end = Math.min(cols.length, start + lineCols);
      const cut = sections.map(s => s.col).filter(c => c > start && c < end).sort((a, b) => a - b)[0];
      if (cut != null) end = cut;
      const part = cols.slice(start, end);
      sections.filter(s => s.col >= start && s.col < end).forEach(s => out.push("[" + s.name + "]" + (s.note ? " " + s.note : "")));
      const widths = part.map(c => Math.max(1, ...c.map(n => cell(n).length)) + 1);
      const rows = [1, 2, 3, 4, 5, 6].map(s => "eBGDAE"[s - 1] + "|");
      let chordLine = "  ", countLine = "  ";
      part.forEach((c, k) => {
        if ((start + k) % per === 0 && k) rows.forEach((r, i) => { rows[i] += "|"; }), chordLine += " ", countLine += " ";
        countLine += " " + mark((start + k) % per).padEnd(widths[k], " ");
        const ch = chords.find(x => x.col === start + k);
        chordLine += (ch ? ch.name : "").padEnd(widths[k] + 1, " ");
        for (let s = 1; s <= 6; s++) { const n = c.find(x => x.string === s); rows[s - 1] += "-" + (n ? cell(n) : "").padEnd(widths[k], "-"); }
      });
      if (chordLine.trim()) out.push(chordLine.replace(/\s+$/, ""));
      if (rests) out.push(countLine.replace(/\s+$/, ""));
      rows.forEach(r => out.push(r + "-|"));
      out.push("");
    }
    return out.join("\n").replace(/\n+$/, "\n");
  }

  /* straight from columns (the editor's doc): rests kept, which the text cannot carry */
  function fromCols(cols, { meter = 4, sub = 2, sections = [], chords = [], open = null, capo = 0 } = {}) {
    const notes = [], lastOn = {};
    cols.forEach((col, c) => col.slice().sort((a, b) => a.string - b.string).forEach(x => {
      const o = { col: c, string: x.string, fret: x.dead ? null : x.fret, pick: true };
      if (x.dead) o.dead = true;
      const prev = lastOn[x.string];
      if (x.tech && prev && !prev.dead && !x.dead) { o.tech = x.tech; o.pick = false; o.from = prev; }
      if (x.bend) o.bend = x.bend; if (x.vib) o.vib = true;
      notes.push(o); lastOn[x.string] = o;
    }));
    let last = -1; cols.forEach((c, i) => { if (c.length) last = i; });
    return finish({ notes, sections: sections.map(s => ({ name: s.name, note: s.note || "", col: s.col })), chords: chords.map(x => ({ name: x.name, col: x.col })), meter, sub, cols: last + 1, open: open || OPEN, capo });
  }

  /* the app's own example: an Am-Em intro in 2/4 with a slide, a hammer-on, a pull-off and a vibrato */
  const SAMPLE_COLS = (() => {
    const c = s => s ? s.split(" ").map(t => { const m = t.match(/^(\d):([hp/\\]?)(\d+)(~?)$/); return { string: +m[1], fret: +m[3], tech: { h: "h", p: "p", "/": "su", "\\": "sd" }[m[2]], vib: !!m[4] }; }) : [];
    return [
      "5:0", "3:2", "2:1", "3:2", "5:0", "2:1", "1:0", "2:1",
      "1:5", "1:/7", "1:5", "2:5", "6:0", "2:5", "3:4", "2:5",
      "4:2", "3:0", "3:h2", "2:0", "5:0", "2:3", "2:p1", "3:2",
      "5:0", "3:2", "2:1", "3:2~"
    ].map(c);
  })();
  const SAMPLE = toText(SAMPLE_COLS, { meter: 2, sub: 2,
    sections: [{ name: "Câu 1", note: "Rải Am, bass La (ngón p), các dây trên i m a", col: 0 }, { name: "Câu 2", note: "Giai điệu, vuốt 5→7 trên dây 1, sang Em", col: 8 },
      { name: "Câu 3", note: "Luyến 0→2 dây Sol, láy 3→1 dây Si, về Am", col: 16 }, { name: "Câu 4", note: "Kết Am, rung nốt cuối", col: 24 }],
    chords: [{ name: "Am", col: 0 }, { name: "Em", col: 12 }, { name: "Am", col: 20 }] });

  const api = { OPEN, SOLF, name, readTuning, tuningLine, parse, plan, sectionAt, chordAt, chordShape, toText, fromCols, SAMPLE };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
