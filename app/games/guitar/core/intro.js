"use strict";
/* Intros: which chord loop to play an intro on (from the song itself or the usual loops of its key), and an intro
   made on that loop by rules, so it always fits the chords: picked (rải) in the song's style, a melody (chord tones
   on the beat, scale steps between, ending on the home note), or a bass walk (Bolero style). Output is a tab the app
   already plays and grades note by note. No DOM. */
const GIntro = (() => {
  const M = (typeof GMusic !== "undefined") ? GMusic : require("./music.js");
  const T = (typeof GTheory !== "undefined") ? GTheory : require("./theory.js");
  const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
  const mod = M.mod;

  /* the chord tones of a chord, as pitch classes, root first */
  function tones(name) {
    const c = M.parse(name); if (!c) return null;
    const q = c.q;
    let iv = [0, 4, 7];
    if (/^(m(?!aj)|min|-)/.test(q)) iv = [0, 3, 7];
    if (/dim|°/.test(q)) iv = [0, 3, 6];
    if (/aug|\+/.test(q)) iv = [0, 4, 8];
    if (/sus4/.test(q)) iv = [0, 5, 7]; else if (/sus2/.test(q)) iv = [0, 2, 7];
    if (/maj7/.test(q)) iv = iv.concat(11); else if (/7/.test(q)) iv = iv.concat(/dim/.test(q) ? 9 : 10);
    return { root: c.root, bass: c.bass != null ? c.bass : c.root, pcs: iv.map(i => mod(c.root + i)), minor: /^(m(?!aj)|min|-)/.test(q) };
  }
  /* where the hand sits for a chord: the open shape when the app knows it, else a barre at the root on string 6 or 5 */
  function voicing(name) {
    const t = tones(name); if (!t) return null;
    const plain = M.name({ root: t.root, q: (M.parse(name) || {}).q || "", bass: null });
    const sh = T.shape(name) || T.shape(plain);
    let frets = {};
    if (sh) sh.forEach((f, i) => { if (f != null) frets[6 - i] = f; });
    else {
      const f6 = mod(t.root - 4), f5 = mod(t.root - 9), pos = (f6 >= 1 && f6 <= 7) ? f6 : f5 || 12;
      for (const s of [6, 5, 4, 3, 2, 1]) {
        const cands = []; for (let f = Math.max(0, pos - 1); f <= pos + 3; f++) if (t.pcs.includes(mod(OPEN[s] + f))) cands.push(f);
        if (cands.length) frets[s] = s === 6 && f6 >= 1 && f6 <= 7 ? f6 : s === 5 && !(f6 >= 1 && f6 <= 7) ? f5 : cands[0];
      }
      if (!(f6 >= 1 && f6 <= 7)) delete frets[6];
    }
    /* the bass: the lowest string sounding the bass note (or the root), else the lowest string played */
    const low = [6, 5, 4].find(s => frets[s] != null && mod(OPEN[s] + frets[s]) === t.bass) || [6, 5, 4].find(s => frets[s] != null);
    /* the other bass for alternating: a chord tone on the string above the bass */
    const alt = low && frets[low - 1] != null ? low - 1 : null;
    const pos = Math.max(0, Math.min(...Object.values(frets).filter(f => f > 0).concat(99)) === 99 ? 0 : Math.min(...Object.values(frets).filter(f => f > 0)));
    return { name, t, frets, low, alt, pos };
  }
  const sf = (s, f) => s + ":" + f;

  /* the scale of the key (minor keys raise the 7th under a major V chord) */
  function scale(key) {
    const steps = key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    return steps.map(i => mod(key.root + i));
  }
  /* a note (midi) to a place on the neck near `pos`, on the strings allowed */
  function place(midi, pos, strings) {
    let best = null;
    for (const s of strings) {
      const f = midi - OPEN[s]; if (f < 0 || f > 12) continue;
      const cost = Math.abs(f - pos) + (f === 0 ? -0.5 : 0) + (f > pos + 4 ? 3 : 0);
      if (!best || cost < best.cost) best = { s, f, cost };
    }
    return best ? sf(best.s, best.f) : null;
  }

  function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- the three kinds ---------- */
  /* rải: bass then the treble strings in the style's order */
  function arp(chords, { meter, level }) {
    const per = level === 1 ? meter : meter * 2;
    const ORDER = { 4: level === 1 ? ["B", 3, 2, 1] : level === 2 ? ["B", 3, 2, 3, 1, 3, 2, 3] : ["B", 3, 2, 1, "A", 3, 2, 1], 3: level === 1 ? ["B", 2, 1] : ["B", 3, 2, 1, 2, 3] };
    const order = ORDER[meter] || ORDER[4];
    const out = [];
    for (const c of chords) {
      const v = voicing(c); if (!v) return null;
      for (let k = 0; k < per; k++) {
        const o = order[k % order.length];
        if (o === "B") out.push(sf(v.low, v.frets[v.low]));
        else if (o === "A") out.push(v.alt ? sf(v.alt, v.frets[v.alt]) : sf(v.low, v.frets[v.low]));
        else out.push(v.frets[o] != null ? sf(o, v.frets[o]) : sf(v.low, v.frets[v.low]));
      }
    }
    return { notes: out, sub: level === 1 ? 1 : 2 };
  }
  /* giai điệu: chord tones on the beats near the last note, scale steps between, the last note is the home note */
  /* giai điệu kiểu fingerstyle: a short rhythm (motif) the melody keeps in every bar, on the two top strings; the
     slots between are filled by the chord under it (bass first, then inner strings), so it sounds like a tune over its
     chords and not a run of notes. Strong slots take chord tones near the last note, weak ones a scale step toward
     the next; bar 3 answers bar 1 (same rhythm and shape); the last bar is the home note, then the chord ringing
     down to its bass. */
  const MOTIFS = { 8: [[0, 3, 4, 6], [0, 2, 3, 4, 6], [0, 2, 4, 5, 6], [0, 3, 4, 7]], 6: [[0, 2, 4], [0, 3, 4], [0, 2, 3, 4]], 4: [[0, 2], [0, 2, 3]], 3: [[0, 2], [0]] };
  function melody(chords, { meter, level, key, R, end = true, hi = 71 }) {
    const sc = scale(key), sub = level === 1 ? 1 : 2, per = meter * sub, out = [];
    const motifs = MOTIFS[per] || MOTIFS[8], motif = motifs[Math.floor(R() * motifs.length)];
    const LO = 57, HI = hi; /* A3..B4: strings 3-1 in the first frets, where a beginner's hand already is */
    let last = 64; { const v0 = voicing(chords[0]); if (v0) { const c = []; for (let m = 60; m <= 68; m++) if (v0.t.pcs.includes(mod(m))) c.push(m); if (c.length) last = c[Math.floor(R() * c.length)]; } }
    let prev = null;
    const near = (pcs, from, range = 5) => {
      const opts = []; for (let m = from - range; m <= from + range; m++) if (m >= LO && m <= HI && pcs.includes(mod(m))) opts.push(m);
      if (opts.length > 1 && opts.includes(prev)) opts.splice(opts.indexOf(prev), 1);
      /* move: the same note again only when nothing else fits */
      if (opts.length > 1 && opts.includes(from)) opts.splice(opts.indexOf(from), 1);
      if (!opts.length) return range < 12 ? near(pcs, from, range + 4) : from;
      opts.sort((a, b) => Math.abs(a - from) - Math.abs(b - from));
      return opts[Math.floor(R() * Math.min(2, opts.length))];
    };
    const shapes = []; /* the melody's moves in bar 1, reused by bar 3 */
    chords.forEach((c, ci) => {
      const v = voicing(c); if (!v) return;
      const pcs = v.t.pcs, five = key.minor && mod(key.root + 7) === v.t.root && !v.t.minor;
      const scl = five ? sc.map(p => p === mod(key.root + 10) ? mod(key.root + 11) : p) : sc;
      const lastBar = end && ci === chords.length - 1;
      /* the chord under the melody: bass, then the inner strings in turn */
      const inner = [4, 3].filter(x => v.frets[x] != null && x !== v.low);
      let fk = 0;
      const pitch = st => OPEN[st] + v.frets[st];
      const fill = k => {
        if (lastBar) { const seq = [v.low, v.low, 4, 3, 2, 3, 4, v.low].map(x => v.frets[x] != null ? x : v.low); return sf(seq[k % seq.length], v.frets[seq[k % seq.length]]); }
        let st = !inner.length ? v.low : inner[fk++ % inner.length];
        /* not the melody's own note again (it would sound like the tune stuck) */
        if (st !== v.low && pitch(st) === last) st = inner.find(x => pitch(x) !== last) || v.low;
        return sf(st, v.frets[st]);
      };
      for (let k = 0; k < per; k++) {
        const isMel = lastBar ? k === 0 : motif.includes(k);
        if (lastBar && k === per - 1) { out.push(sf(v.low, v.frets[v.low])); continue; }
        if (!isMel) { out.push(fill(k)); continue; }
        let m;
        const strong = k % sub === 0;
        if (lastBar) m = near([mod(key.root)], last, 7);
        else if (ci === 2 && shapes.length && chords.length >= 4) {
          /* the answer: the same move as bar 1, moved onto this chord's tones */
          const want = last + (shapes[motif.indexOf(k)] || 0);
          m = strong ? near(pcs, want, 2) : (scl.includes(mod(want)) && want >= LO && want <= HI ? want : near(scl, want, 2));
        } else if (strong) m = near(pcs, last, k === 0 ? 5 : 4);
        else {
          const up = R() < 0.5, cands = [1, 2].map(d => last + (up ? d : -d)).concat([1, 2].map(d => last + (up ? -d : d)));
          m = cands.find(x => scl.includes(mod(x)) && x >= LO && x <= HI) || last;
        }
        if (ci === 0) shapes.push(m - last);
        prev = last; last = m;
        const top = place(m, Math.min(3, v.pos), [1, 2, 3]);
        /* the first note of a bar sounds with the chord's bass (thumb and finger together), like fingerstyle */
        if (top && k === 0 && !lastBar && +top.split(":")[0] < v.low) out.push(sf(v.low, v.frets[v.low]) + "+" + top);
        else out.push(top || fill(k));
      }
    });
    return { notes: out.filter(Boolean), sub };
  }
  /* đi bass: the root on beat 1, then steps of the scale that lead to the next chord's root (Bolero intro) */
  function bass(chords, { meter, level, key }) {
    const sc = scale(key), out = [];
    const rootMidi = c => { const v = voicing(c); return v ? OPEN[v.low] + v.frets[v.low] : null; };
    chords.forEach((c, ci) => {
      const v = voicing(c); if (!v) return;
      const r = rootMidi(c), next = rootMidi(chords[(ci + 1) % chords.length]) || r;
      const line = [r];
      if (level >= 2 && v.alt) line.push(OPEN[v.alt] + v.frets[v.alt]);
      /* approach: walk in scale steps toward the next root, arriving next bar */
      const steps = meter - line.length; const path = [];
      let m = next; const dir = next >= r ? -1 : 1;
      for (let k = 0; k < steps; k++) { m += dir; while (!sc.includes(mod(m)) && Math.abs(m - next) < 6) m += dir; path.unshift(m); }
      line.push(...path);
      for (const n of line.slice(0, meter)) out.push(place(n, 2, [6, 5, 4, 3]) || place(n, 5, [6, 5, 4, 3]));
    });
    return { notes: out.filter(Boolean), sub: 1 };
  }
  const KINDS = [{ id: "arp", name: "Rải theo điệu" }, { id: "melody", name: "Giai điệu + bass" }, { id: "bass", name: "Đi bass" }];

  /* notes "s:f" (or "s:f+s:f" for notes struck together) -> 6-line ASCII tab, `perBar` notes per bar, 2 bars a block */
  function toTab(notes, perBar) {
    const blocks = [];
    for (let i = 0; i < notes.length; i += perBar * 2) {
      const rows = { 1: "e|", 2: "B|", 3: "G|", 4: "D|", 5: "A|", 6: "E|" };
      notes.slice(i, i + perBar * 2).forEach((n, k) => {
        const at = {}; String(n).split("+").forEach(x => { const [s, f] = x.split(":"); at[+s] = String(f); });
        const w = Math.max(...Object.values(at).map(f => f.length));
        for (let r = 1; r <= 6; r++) rows[r] += "-" + (at[r] != null ? at[r].padEnd(w, "-") : "-".repeat(w));
        if ((k + 1) % perBar === 0) for (let r = 1; r <= 6; r++) rows[r] += "-|";
      });
      blocks.push([1, 2, 3, 4, 5, 6].map(r => rows[r]).join("\n"));
    }
    return blocks.join("\n\n");
  }
  /* a seed that stays the same for the same song and choice, so making the intro again gives the same intro */
  function seedOf(...parts) { let h = 2166136261; for (const ch of parts.join("|")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function make(chords, { kind = "arp", level = 2, meter = 4, key = null, seed = Date.now(), end = true, hi = 71 } = {}) {
    const k = key || (() => { const c = M.parse(chords[0]); return c ? { root: c.root, minor: M.isMinor(c) } : { root: 0, minor: false }; })();
    const opts = { meter, level, key: k, R: rng(seed), end, hi };
    const r = kind === "melody" ? melody(chords, opts) : kind === "bass" ? bass(chords, opts) : arp(chords, opts);
    if (!r || !r.notes.length) return null;
    const perBar = meter * r.sub;
    return { kind, level, chords, sub: r.sub, notes: r.notes, perBar, tab: toTab(r.notes, perBar) };
  }

  /* loops for an intro: the end of the chorus, the song's own intro, the first line, then the usual loops of the key */
  function loops(an) {
    if (!an || !an.key) return [];
    const out = [], seen = new Set();
    const add = (label, chords, why) => { const k = chords.join(" "); if (chords.length >= 2 && !seen.has(k)) { seen.add(k); out.push({ label, chords, why }); } };
    const sq = cs => cs.filter((c, i) => i === 0 || c !== cs[i - 1]);
    const intro = an.sections.find(s => s.name === "Intro"), chorus = an.sections.find(s => s.name === "Điệp khúc"), verse = an.sections.find(s => s.name === "Phiên khúc") || an.sections[0];
    if (intro) add("Intro của bài", sq(intro.chords).slice(0, 8), "vòng intro trang bài ghi");
    if (chorus) add("4 hợp âm cuối điệp khúc", sq(chorus.chords).slice(-4), "intro hay mượn câu cuối điệp khúc");
    if (verse) add("Câu đầu phiên khúc", sq(verse.chords).slice(0, 4), "dẫn thẳng vào lời");
    for (const p of M.progressions(an.key.root, an.key.minor)) add("Vòng " + p.label, p.chords, "vòng quen của giọng " + an.keyName);
    return out.slice(0, 6);
  }

  const api = { tones, voicing, scale, make, toTab, loops, KINDS, seedOf };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
