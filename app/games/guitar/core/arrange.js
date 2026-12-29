"use strict";
/* "Cú soạn bài tập": a whole song as a tab to practise, made only from what the app already knows of it (its chords
   by section from the pasted page or Cú's chord chart, its style, key, capo): an intro on a loop of the song (GIntro),
   then every section once (Phiên khúc, Điệp khúc...) with the style's accompaniment on each chord, cut into câu of
   4 bars, and an ending. Each chord lasts 1 or 2 bars, or as long as the words sung on it say
   (GSheet.barsOf, a guess; the learner chooses on the song page). Rải = the style's picking pattern, Quạt = its strum (X down = the chord's strings from the
   bass up, L up = the 3 top strings, Đ = muted hit, B = bass note). The result is the app's own tab text, so the
   tab player plays it, lights the neck, shows chord and câu, and grades it. No DOM. */
const GArrange = (() => {
  /* top-level consts of the other scripts are not window properties: name each one */
  const M = typeof GMusic !== "undefined" ? GMusic : require("./music.js");
  const P = typeof GPatterns !== "undefined" ? GPatterns : require("./patterns.js");
  const I = typeof GIntro !== "undefined" ? GIntro : require("./intro.js");
  const T = typeof GTabScore !== "undefined" ? GTabScore : require("./tabscore.js");
  const S = typeof GSheet !== "undefined" ? GSheet : require("./sheet.js");
  const KINDS = [{ id: "song", name: "Rải + quạt" }, { id: "pick", name: "Rải" }, { id: "strum", name: "Quạt" }, { id: "adv", name: "Nâng cao" }];
  const BAR_MAX = 160;
  const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
  const CHORUS = /^(Điệp khúc|Gian tấu)/;
  /* a bass note on string 6, 5 or 4 (fret 0-5), the target's own string first */
  function bassAt(midi, pref) {
    for (const s of [pref, 6, 5, 4]) { const f = midi - OPEN[s]; if (s && f >= 0 && f <= 5) return { string: s, fret: f }; }
    return null;
  }
  /* the note that leads into a chord's bass: a step below (the leading tone into the home chord), else above */
  function approach(chord, key) {
    const v = I.voicing(chord); if (!v || !v.low) return null;
    const t = OPEN[v.low] + v.frets[v.low], sc = key ? I.scale(key) : null, inKey = m => !sc || sc.includes(M.mod(m));
    const home = key && M.mod(t) === key.root;
    for (const m of home ? [t - 1] : [t - 1, t - 2, t + 2, t + 1]) if (home || inKey(m)) { const b = bassAt(m, v.low); if (b) return b; }
    return null;
  }

  /* ---------- 0.26: no two bars alike ----------
     A song arranged by hand keeps the hand's pattern but changes something in nearly every bar: the bass moves to the
     chord's fifth halfway, a note is hammered on, the last bar of a câu walks the bass into the next chord, a strummed
     bar starts with the bass alone, a verse sung again carries a line on top. Which change goes where depends on the
     bar's place in its câu, on how many times its part was already played and on the seed. */
  const rnd = seed => { let a = (seed >>> 0) || 1; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
  const low = v => OPEN[v.low] + v.frets[v.low];
  /* the chord's fifth on another bass string, below the root first (Am: E on string 6; Dm: A on string 5) */
  function altBass(v) {
    for (const m of [low(v) - 5, low(v) + 7]) for (const s of [6, 5, 4]) { if (s === v.low) continue; const f = m - OPEN[s]; if (f >= 0 && f <= 3) return { string: s, fret: f }; }
    return null;
  }
  /* the scale steps from one bass note toward the next chord's, the last k of them (the nearest to the target);
     the leading tone under a chord that holds it (G# in E7 going to Am) */
  function walk(v, nv, key, k) {
    if (!key || !nv || !nv.low) return [];
    const from = low(v); let to = low(nv);
    while (to - from > 6) to -= 12; while (from - to > 6) to += 12;
    if (from === to) return [];
    const sc = I.scale(key).slice(), lt = M.mod(key.root - 1);
    if (v.t.pcs.includes(lt)) sc[sc.indexOf(M.mod(key.root - 2))] = lt;
    const dir = to > from ? 1 : -1, out = [];
    for (let m = from + dir; m !== to; m += dir) if (sc.includes(M.mod(m))) out.push(m);
    if (!out.length || out.length > 4) return [];
    const got = out.slice(-k).map(m => bassAt(m, v.low)); return got.every(Boolean) ? got : [];
  }
  /* a hammer-on from a scale step below one of the treble notes the hand already picks */
  function hammer(b, key, r) {
    const sc = key ? I.scale(key) : null, can = [];
    for (let j = 2; j < b.length; j++) {
      const x = b[j], y = b[j - 1];
      if (x.length !== 1 || y.length > 1 || x[0].dead || x[0].string > 4 || x[0].string < 2 || x[0].fret < 2) continue;
      const f0 = [x[0].fret - 2, x[0].fret - 1].find(f => f >= 0 && (!sc || sc.includes(M.mod(OPEN[x[0].string] + f))));
      if (f0 != null) can.push({ j, s: x[0].string, f0, f: x[0].fret });
    }
    if (!can.length) return false;
    const c = can[Math.floor(r() * can.length)];
    b[c.j - 1] = [{ string: c.s, fret: c.f0 }]; b[c.j] = [{ string: c.s, fret: c.f, tech: "h" }];
    return true;
  }
  /* a chord tone on string 1 or 2 above the bass on beat 1, the nearest to the one before (a line that moves) */
  function topNote(b, v, prev) {
    const pcs = v.t.pcs, can = [];
    for (const s of [1, 2]) for (let f = 0; f <= 5; f++) if (pcs.includes(M.mod(OPEN[s] + f))) can.push({ string: s, fret: f, m: OPEN[s] + f });
    if (!can.length) return prev;
    can.sort((a, c) => Math.abs(a.m - (prev || 67)) - Math.abs(c.m - (prev || 67)) || c.m - a.m);
    const t = can.find(c => c.m !== prev) || can[0];
    b[0] = b[0].filter(n => n.string > 2 && n.string !== t.string).concat({ string: t.string, fret: t.fret });
    return t.m;
  }

  /* one bar of the pattern on one chord -> columns of notes */
  function bar(slots, chord) {
    const v = I.voicing(chord); if (!v) return null;
    const strings = [6, 5, 4, 3, 2, 1].filter(s => v.frets[s] != null && s <= v.low);
    const note = s => ({ string: s, fret: v.frets[s] });
    return slots.map(t => {
      const u = t.toUpperCase();
      if (u === "-") return [];
      if (u === "B" || u === "P" || u === "S") return [note(v.low)];
      if (u === "X") return strings.map(note);
      if (u === "L") return strings.filter(s => s <= 3).map(note);
      if (u === "Đ" || u === "D") return strings.filter(s => s <= 4).map(s => ({ string: s, fret: 0, dead: true }));
      if (/^[1-6]+$/.test(u)) return u.split("").map(Number).map(s => v.frets[s] != null ? note(s) : note(v.low));
      if (/^[BXLĐPS][1-6]+$/.test(u)) return [note(v.low)];
      return [];
    });
  }

  /* an = GSheet.analyse(...) of the song; style = a GPatterns style; shift/capo as the song is set up */
  function make(an, { style = null, kind = "pick", shift = 0, capo = 0, introKind = null, level = 2, seed = 1, len = 1, verse = null, chorus = null, colour = true } = {}) {
    if (!an || !an.sections || !an.sections.length) return null;
    const st = style || P.STYLES[0];
    const meter = st.meter, sub = st.sub, per = meter * sub;
    const slots0 = P.parse(kind === "strum" ? st.strum : kind === "adv" ? st.adv : st.pick).slice(0, per);
    while (slots0.length < per) slots0.push("-");
    const key = an.key ? { root: M.mod(an.key.root + shift - capo), minor: an.key.minor } : null;
    const sh = c => M.shown(c, shift, capo, an.key);
    const cols = [], sections = [], chords = [], skipped = [];
    const addBar = (chord, slotsOf = slots0) => {
      const b = bar(slotsOf, chord); if (!b) { skipped.push(chord); return false; }
      const col = cols.length;
      if (!chords.length || chords[chords.length - 1].name !== chord) chords.push({ name: chord, col });
      cols.push(...b); return true;
    };

    /* intro: the song's own intro loop, else the last 4 chords of the chorus, else the usual loop of the key */
    const loops = I.loops(an);
    if (loops.length) {
      const lp = loops[0], ch = lp.chords.slice(0, 4).map(sh);
      const ik = introKind || (st.id === "bolero" ? "bass" : "melody");
      let r = I.make(ch, { kind: ik, level, meter, key, seed });
      /* a 12/8 feel (3 steps a beat) takes the intro one note a beat */
      if (r && !Number.isInteger(sub / r.sub)) r = I.make(ch, { kind: ik, level: 1, meter, key, seed });
      if (r && r.notes.length) {
        /* the intro's own grid (sub 1 or 2) put on the song's grid */
        const k = sub / r.sub;
        if (Number.isInteger(k)) {
          sections.push({ name: "Intro", note: (ik === "bass" ? "Đi bass" : ik === "melody" ? "Giai điệu + bass" : "Rải") + " trên " + ch.join(" – ") + " (đoạn dạo Cú soạn theo hợp âm, không phải intro gốc của bài)", col: 0 });
          r.notes.forEach((n, i) => {
            const c = Math.floor(i / r.perBar);
            if (i % r.perBar === 0 && (!chords.length || chords[chords.length - 1].name !== ch[c])) chords.push({ name: ch[c], col: cols.length });
            cols.push(n.split("+").map(x => { const [s, f] = x.split(":").map(Number); return { string: s, fret: f }; }));
            for (let e = 1; e < k; e++) cols.push([]);
          });
          while (cols.length % per) cols.push([]);
        }
      }
    }

    /* each section in the page's order; a section that repeats one already played (same name, same chords) is left
       out; long ones are cut at 48 bars; câu of 4 bars. "Rải + quạt" (0.25): verses picked, choruses strummed, a later
       chorus with the muted hit, and a joining bar wherever the hand changes (half picked then strummed into the
       chorus, one ringing strum and a bass walk back to picking) */
    const introCols = cols.length, introChords = chords.length;
    const played = [], bars0 = [];
    let choruses = 0;
    for (const s of an.sections) {
      const base = s.name.replace(/\s*\d+$/, "");
      /* a verse written again with only its first chords (as pages do) is the same verse */
      if (base !== "Bài" && played.some(p => p.base === base && (p.chords + " ").startsWith(s.chords.join(" ") + " "))) continue;
      if (base === "Intro" && sections.length) continue; /* the page's intro was played as Cú's intro above */
      const rep = played.filter(p => p.base === base).length;
      played.push({ base, chords: s.chords.join(" ") });
      const lens = len === "lyric" ? S.barsOf(s) : s.chords.map(() => +len || 1);
      const list = s.chords.slice(0, 32).flatMap((c, i) => Array(lens[i]).fill(sh(c))).slice(0, 48);
      const mode = kind !== "song" ? kind : CHORUS.test(base) ? (choruses++ && st.adv ? "adv" : "strum") : "pick";
      for (let q = 0; q < list.length; q += 4) {
        const part = list.slice(q, q + 4);
        const name = base === "Bài" ? "Câu " + (sections.length + 1) : s.name + (list.length > 4 ? (/\d$/.test(s.name) ? "." : " ") + (q / 4 + 1) : "");
        part.forEach((c, k) => bars0.push({ c, mode, pos: k, end: k === part.length - 1, rep, sec: k ? null : { name, note: part.filter((x, i) => !i || x !== part[i - 1]).join(" – ") } }));
      }
    }
    const pat = { pick: P.parse(verse || st.pick), strum: P.parse(chorus || st.strum), adv: P.parse(st.adv || st.strum) };
    for (const k in pat) { pat[k] = pat[k].slice(0, per); while (pat[k].length < per) pat[k].push("-"); }
    let bars = 0, varied = 0, top = null;
    const r = rnd(seed * 7919 + 1);
    const secOf = col => { for (let i = sections.length - 1; i >= 0; i--) if (sections[i].col <= col) return sections[i].did ? sections[i] : null; return null; };
    /* what changes in this bar (a list of short names for the section's note); the bar is rewritten in place */
    function colourBar(col, x, nx, pv) {
      const v = I.voicing(x.c); if (!v || !v.low) return [];
      const b = cols.slice(col, col + per), did = [], half = per / 2, step = sub;
      const nv = nx && nx.c !== x.c ? I.voicing(nx.c) : null, again = pv && pv.c === x.c;
      const bassN = () => ({ string: v.low, fret: v.frets[v.low] });
      const strum = c => c && c.length >= 3 && !c[0].dead;
      /* each change says whether it could be made; the first that can is made */
      const OPS = {
        alt: () => { const a = altBass(v); if (!a || !b[half]) return false; b[half] = [a].concat(b[half].filter(n => n.string <= 3)); return "bass đổi sang nốt 5"; },
        ham: () => hammer(b, key, r) && "luyến (h)",
        top: () => { top = topNote(b, v, top); return "nốt cao trên bass"; },
        bassFirst: () => { if (!strum(b[0]) || !b[1] || b[1].length) return false; b[1] = b[0].filter(n => n.string !== v.low); b[0] = [bassN()]; return "bass rồi quạt"; },
        mute: () => { const j = b.findIndex((c, i) => i >= half && c.length >= 2 && c.every(n => n.string <= 3 && !n.dead)); if (j < 0) return false; b[j] = [4, 3, 2, 1].map(s => ({ string: s, fret: 0, dead: true })); return "chặn"; },
        open: () => { const j = b.findIndex((c, i) => i >= half && c.length && c.every(n => n.dead)); if (j < 0) return false; b[j] = b.find(strum) ? b.find(strum).filter(n => n.string !== v.low).map(n => Object.assign({}, n)) : b[j]; return "phách chặn mở thành quạt"; },
        altHalf: () => { const a = altBass(v); if (!a || !b[half] || b[half].some(n => n.string > 3 && !n.dead)) return false; b[half] = [a].concat(b[half].filter(n => n.string <= 3 && !n.dead)); return "bass nốt 5 ở giữa ô"; }
      };
      const tryOps = list => { for (const k of list) { const d = OPS[k](); if (d) { did.push(d); return true; } } return false; };
      const fill = () => { const w = walk(v, nv, key, step); if (!w.length) return false; w.forEach((n, i) => { b[per - w.length + i] = [n]; }); did.push("bass dẫn sang " + nx.c); return true; };
      if (x.mode === "pick") {
        if (x.rep > 0 && (x.pos === 0 || x.pos === 2)) tryOps(["top"]);
        const order = [null, ["alt", "ham", "top"], ["ham", "alt", "top"], ["alt", "ham", "top"]][x.pos] || (again ? ["ham", "alt"] : null);
        if (order) tryOps(order); else if (again) tryOps(["ham", "alt"]);
        if (x.pos === 2 && x.rep > 0) tryOps(["alt"]);
        if (x.end && nv) fill();
      } else {
        const order = [null, ["bassFirst", "altHalf", "mute", "open"], [x.mode === "adv" ? "open" : "mute", "altHalf", "bassFirst"], ["altHalf", "bassFirst", "mute", "open"]][x.pos] || null;
        if (order) tryOps(order); else if (again) tryOps(["altHalf", "bassFirst", "mute", "open"]);
        if (x.end && nv && !fill() && x.pos === 3) { for (let j = per - step; j < per; j++) b[j] = []; did.push("ngắt cho ngân"); }
      }
      for (let j = 0; j < per; j++) cols[col + j] = b[j];
      return did;
    }
    for (let b = 0; b < bars0.length && bars < BAR_MAX; b++) {
      const x = bars0[b], nx = bars0[b + 1];
      if (x.sec) sections.push(Object.assign({ col: cols.length, did: [] }, x.sec));
      const into = kind === "song" && nx && nx.sec && x.mode === "pick" && nx.mode !== "pick";
      const back = kind === "song" && nx && nx.sec && x.mode !== "pick" && nx.mode === "pick";
      let slots = pat[x.mode] || slots0;
      if (into) slots = pat.pick.slice(0, per / 2).concat(pat[nx.mode].slice(0, per / 2)); /* the strum starts on beat 3 */
      if (back) { slots = ["X"].concat(Array(per - 1).fill("-")); slots[per / 2] = "Đ"; }
      const col = cols.length;
      if (addBar(x.c, slots)) {
        bars++;
        if (colour && !into && !back) { const did = colourBar(col, x, nx, bars0[b - 1]); if (did.length) { varied++; if (secOf(col)) secOf(col).did.push("ô " + (x.pos + 1) + " " + did.join(", ")); } }
        /* the joining bar ends on a bass walk into the next chord */
        if (into || back) {
          const a = approach(nx.c, key), v = I.voicing(x.c);
          if (back && v && v.low) cols[col + per - 2] = [{ string: v.low, fret: v.frets[v.low] }];
          if (a) cols[col + per - 1] = [a];
          if (sections.length && sections[sections.length - 1].col <= col) {
            const last = sections[sections.length - 1];
            if (!/nối/.test(last.note)) last.note += into ? " · ô cuối nối sang quạt: nửa đầu rải, nửa sau quạt, bass dẫn vào " + nx.c : " · ô cuối nối về rải: quạt một cái cho ngân, chặn, bass dẫn về " + nx.c;
          }
        }
      }
    }
    if (!bars) return null;
    for (const sc of sections) { if (sc.did && sc.did.length) sc.note += " · biến tấu: " + sc.did.join("; "); delete sc.did; }

    /* ending (0.25): the start of the intro again, softer, then the chords that close a song in this key (VI – V7 – i
       in a minor key, IV – V7 – I in a major one), fewer notes each bar, and the home chord left ringing */
    const home = key ? M.spell(key.root, M.flatsFor(key.root, key.minor)) + (key.minor ? "m" : "") : chords[chords.length - 1].name;
    const f = key ? M.flatsFor(key.root, key.minor) : undefined;
    const close = key ? [M.spell(key.root + (key.minor ? 8 : 5), f), M.spell(key.root + 7, f) + "7", home] : [home];
    const back = introCols ? Math.min(introCols, per * 3) : 0;
    if (back) {
      sections.push({ name: "Kết 1", note: "Nhắc lại đầu intro, nhỏ và chậm dần: người nghe nhận ra bài sắp hết", col: cols.length });
      const at = cols.length;
      chords.slice(0, introChords).filter(c => c.col < back).forEach(c => chords.push({ name: c.name, col: at + c.col }));
      for (let k = 0; k < back; k++) cols.push(cols[k].map(n => Object.assign({}, n)));
    }
    sections.push({ name: back ? "Kết 2" : "Kết", note: (close.length > 1 ? close.join(" – ") + " thưa dần, rồi " : "Về ") + home + " ngân hết tiếng", col: cols.length });
    const thin = ["B"].concat(["3", "2", "1"].slice(0, Math.max(1, Math.min(3, per / 2 - 1)))), pad = a => a.concat(Array(per - a.length).fill("-"));
    if (close.length > 1) { addBar(close[0], pad(thin)); addBar(close[1], pad(thin)); }
    addBar(home, pad(thin));
    addBar(home, pad(["X"]));

    const text = T.toText(cols, { meter, sub, sections, chords, capo });
    const notes = cols.reduce((a, c) => a + c.length, 0);
    return { text, sub, meter, bpm: an.bpm || st.bpm, bars: Math.round(cols.length / per), notes, sections: sections.length, style: st.name, kind, skipped: [...new Set(skipped)], varied };
  }

  const api = { make, bar, KINDS };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
