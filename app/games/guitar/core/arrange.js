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
  const KINDS = [{ id: "song", name: "Rải + quạt" }, { id: "pick", name: "Rải" }, { id: "strum", name: "Quạt" }, { id: "adv", name: "Nâng cao" }, { id: "mel", name: "Fingerstyle có giai điệu" }];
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
  const minFret = v => { const f = Object.values(v.frets).filter(x => x > 0); return f.length ? Math.min(...f) : 0; };
  function hammer(b, key, r, v) {
    const sc = key ? I.scale(key) : null, can = [], bar0 = v && Object.values(v.frets).every(f => f == null || f > 0) ? minFret(v) : 0;
    for (let j = 2; j < b.length; j++) {
      const x = b[j], y = b[j - 1];
      if (x.length !== 1 || y.length > 1 || x[0].dead || x[0].string > 4 || x[0].string < 2 || x[0].fret < 2) continue;
      /* under a barre the hammer starts on the barre, never below it (the first finger holds it) */
      const f0 = [x[0].fret - 2, x[0].fret - 1].find(f => f >= bar0 && (!sc || sc.includes(M.mod(OPEN[x[0].string] + f))));
      if (f0 != null) can.push({ j, s: x[0].string, f0, f: x[0].fret });
    }
    if (!can.length) return false;
    const c = can[Math.floor(r() * can.length)];
    b[c.j - 1] = [{ string: c.s, fret: c.f0 }]; b[c.j] = [{ string: c.s, fret: c.f, tech: "h" }];
    return true;
  }
  /* ---------- 0.30: the "đơn dẫn", a single-note run on the dominant that leads back into the home chord ----------
     A part that ends on the dominant (E7 in A minor) before the next part starts again: the last bar of it keeps the
     chord on beat 1 and runs single notes on the scale (harmonic minor in a minor key: G#) to the leading tone or the
     2nd, so the next part's first chord lands on its root. Lines in scale steps, 1 = the key's root, low register for
     bolero (the bass strings, as bolero players do), else the middle strings. The seed picks the line. */
  const LEADS = [
    [5, 4, 3, 2, 1, 7, 1, 7], [3, 2, 1, 7, 6, 5, 6, 7], [5, 6, 7, 1, 2, 1, 7, 2], [1, 7, 6, 5, 4, 3, 2, 7],
    [5, 3, 4, 2, 3, 1, 2, 7], [2, 3, 4, 5, 4, 3, 2, 7]
  ];
  function leadIn(v, key, per, sub, lowReg, r, pick = 0) {
    if (!key) return null;
    const steps = key.minor ? [0, 2, 3, 5, 7, 8, 11] : [0, 2, 4, 5, 7, 9, 11];
    const line = LEADS[Math.floor(r() * LEADS.length)];
    /* the notes fill the bar after beat 1 (beat 1 = bass and chord), one per step of a half beat */
    /* words sung before the next part's first chord (lấy đà) get the end of the bar: the run stops before them */
    const step = Math.max(1, sub / 2), room = Math.min(Math.floor(per / 2 / step), pick), slots = Math.floor((per - sub) / step) - room;
    if (slots < 2) return null;
    const use = line.slice(line.length - slots);
    const base = (lowReg ? 40 : 52) + ((key.root - (lowReg ? 40 : 52)) % 12 + 12) % 12; /* the key's root in the register */
    const midis = use.map(d => base + steps[(d - 1 + 7) % 7] + (d <= 0 ? -12 : 0));
    /* keep the line in one octave around the start: the leading tone sits under the root */
    for (let i = 0; i < midis.length; i++) if (use[i] === 7) midis[i] -= 12;
    const lift = Math.min(...midis) < (lowReg ? 40 : 50) ? 12 : 0;
    const strings = lowReg ? [6, 5, 4, 3] : [4, 3, 2, 1], out = [];
    for (const m of midis.map(x => x + lift)) {
      let best = null;
      for (const st of strings) { const f = m - OPEN[st]; if (f >= 0 && f <= 4 && (!best || f < best.fret)) best = { string: st, fret: f }; }
      if (!best) return null;
      out.push(best);
    }
    const b = Array.from({ length: per }, () => []);
    b[0] = [{ string: v.low, fret: v.frets[v.low] }].concat([3, 2, 1].filter(st => v.frets[st] != null).map(st => ({ string: st, fret: v.frets[st] })));
    out.forEach((n, i) => { b[sub + i * step] = [n]; });
    return b;
  }
  /* a chord tone on string 1 or 2 above the bass on beat 1, the nearest to the one before (a line that moves) */
  function topNote(b, v, prev) {
    const pcs = v.t.pcs, can = [];
    const lo = minFret(v), hiF = Math.max(0, ...Object.values(v.frets).filter(x => x != null));
    /* a fretted top note stays within 4 frets of the shape the hand holds */
    for (const s of [1, 2]) for (let f = 0; f <= 5; f++) if (pcs.includes(M.mod(OPEN[s] + f)) && (f === 0 || !lo || (Math.abs(f - lo) <= 3 && Math.abs(hiF - f) <= 3))) can.push({ string: s, fret: f, m: OPEN[s] + f });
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
      /* P = palm-muted bass; S = slap, the treble strings hit dead */
      if (u === "B" || u === "P") return [note(v.low)];
      if (u === "S") return strings.filter(s => s <= 4).map(s => ({ string: s, fret: 0, dead: true }));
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
    /* 0.30: the hand's patterns. Each kind of part has the style's own pattern (all its bars, a 2-bar pattern is no
       longer cut to one) and, from the style's library, others of the same hand (picked or strummed). A part sung
       again takes a fuller one, and at level 3 the second câu of a part develops with another; the seed picks which. */
    const rp = rnd(seed * 104729 + 7);
    const bodyLevel = kind === "adv" ? Math.max(3, level) : level;
    const barsOfPat = t => { const a = P.parse(t), out = []; for (let i = 0; i < Math.max(1, Math.ceil(a.length / per)); i++) { const b = a.slice(i * per, (i + 1) * per); while (b.length < per) b.push("-"); out.push(b); } return out; };
    const strummy = a => a.some(t => /^[XLĐD]/i.test(t));
    const base0 = { pick: barsOfPat(verse || st.pick), strum: barsOfPat(chorus || st.strum), adv: barsOfPat(st.adv || st.strum) };
    const fill0 = a => a.flat().filter(t => t !== "-").length / a.length;
    const Vy = typeof GVary !== "undefined" ? GVary : (typeof require !== "undefined" ? (() => { try { return require("./vary.js"); } catch (e) { return null; } })() : null);
    const family = mode => (Vy ? Vy.lib(st.id) : []).map(v => barsOfPat(v.text)).filter(b => strummy(b.flat()) === strummy(base0[mode].flat()) && !Object.values(base0).some(x => x.flat().join(" ") === b.flat().join(" ")));
    const choose = (list, pred) => { const c = list.filter(pred); const from = c.length ? c : list; return from.length ? from[Math.floor(rp() * from.length)] : null; };
    for (const s0 of an.sections) {
      let s = s0;
      const base = s.name.replace(/\s*\d+$/, "");
      if (base === "Intro" && sections.length) continue; /* the page's intro was played as Cú's intro above */
      /* a part sung again is kept (0.30) and played fuller; written again with only its first chords (as pages do), it
         takes the chords of its first time */
      const first = base !== "Bài" ? played.find(p => p.base === base && (p.chords + " ").startsWith(s.chords.join(" ") + " ")) : null;
      if (first && first.s.chords.length > s.chords.length) s = Object.assign({}, first.s, { name: s.name });
      const rep = played.filter(p => p.base === base).length;
      /* the same name sung again is told apart: "Phiên khúc lần 2" */
      if (rep && played.some(p => p.s.name === s.name)) s = Object.assign({}, s, { name: s.name + " lần " + (rep + 1) });
      played.push({ base, chords: s.chords.join(" "), s });
      const lens = len === "lyric" ? S.barsOf(s) : s.chords.map(() => +len || 1);
      const list = s.chords.slice(0, 32).flatMap((c, i) => Array(lens[i]).fill(sh(c))).slice(0, 48);
      const mode = kind === "mel" ? "mel" : kind !== "song" ? kind : CHORUS.test(base) ? (choruses++ && st.adv ? "adv" : "strum") : "pick";
      const fam = bodyLevel >= 2 && mode !== "mel" ? family(mode) : [];
      const hasHit = b => b.flat().some(t => /^[ĐD]/i.test(t));
      const own = rep > 0 && fam.length ? choose(fam, b => fill0(b) > fill0(base0[mode]) && (mode !== "adv" || hasHit(b))) : base0[mode];
      const grow = (bodyLevel >= 3 || rep > 0) && fam.length ? choose(fam, b => b !== own) : own;
      /* 0.30: a câu of 4 bars is planned like a player would: the pattern, the pattern changed, another one that
         develops it, and an ending bar (half the pattern, then the bass walks on); the next câu starts from another
         of the patterns, so no three bars in a row are played the same way */
      const pats = mode === "mel" ? [base0.pick] : [own, grow].concat(fam.filter(b => b !== own && b !== grow).slice(0, 1)).filter((b, i, a) => b && a.indexOf(b) === i);
      /* with only one pattern, the developing bar picks the treble strings in another order (3 and 2 swapped, or 2 and 1) */
      const swapOf = b => { const t = b.join(" "), [x, y] = /3/.test(t) && /2/.test(t) ? ["3", "2"] : ["2", "1"];
        return b.map(tok => tok.replace(/[0-9]/g, d => d === x ? y : d === y ? x : d)); };
      const cadOf = b => b.slice(0, Math.ceil(per / 2)).concat(Array(per - Math.ceil(per / 2)).fill("-"));
      let bi = 0;
      for (let q = 0; q < list.length; q += 4) {
        const part = list.slice(q, q + 4), ci = q / 4, A = pats[ci % pats.length], B = pats[(ci + 1) % pats.length];
        const planned = k => { const i = bi++; if (bodyLevel <= 1) return own[i % own.length]; const pk = (k === 2 ? B : A); let b = pk[i % pk.length]; if (k === 2 && B === A) b = swapOf(b); return k === 3 && part.length === 4 ? cadOf(b) : b; };
        const name = base === "Bài" ? "Câu " + (sections.length + 1) : s.name + (list.length > 4 ? (/\d$/.test(s.name) ? "." : " ") + (q / 4 + 1) : "");
        part.forEach((c, k) => bars0.push({ c, mode, pos: k, end: k === part.length - 1, rep, slots: planned(k), lastQ: q + 4 >= list.length, pick: q === 0 && k === 0 ? s.pick || 0 : 0, sec: k ? null : { name, note: part.filter((x, i) => !i || x !== part[i - 1]).join(" – ") } }));
      }
    }
    const pat = { pick: base0.pick[0], strum: base0.strum[0], adv: base0.adv[0], mel: base0.pick[0] };
    /* 0.30: "Fingerstyle có giai điệu": each câu gets a tune Cú makes up over its chords (the intro's motif melody,
       thumb on the bass), not the song's own melody; a part's last câu comes home, the others stay open */
    if (kind === "mel" && key) {
      let g = 0;
      for (let b = 0; b < bars0.length; g++) {
        let e = b + 1; while (e < bars0.length && !bars0[e].sec) e++;
        const grp = bars0.slice(b, e), lv = sub % 2 === 0 ? 2 : 1;
        const m = I.make(grp.map(x => x.c), { kind: "melody", level: lv, meter, key, seed: seed * 31 + g * 7 + 1, end: grp[grp.length - 1].lastQ, hi: 67 }); /* up to G on string 1, fret 3: the hand stays in the first position */
        const k = m ? sub / m.sub : 0;
        if (m && Number.isInteger(k) && m.notes.length === grp.length * m.perBar) grp.forEach((x, i) => {
          const bc = [];
          m.notes.slice(i * m.perBar, (i + 1) * m.perBar).forEach(n => { bc.push(n.split("+").map(y => { const [s1, f1] = y.split(":").map(Number); return { string: s1, fret: f1 }; })); for (let z = 1; z < k; z++) bc.push([]); });
          /* the thumb's bass on beat 1 of every bar, the last one too */
          const v = I.voicing(x.c); if (v && v.low && bc[0] && !bc[0].some(n => n.string >= 4)) bc[0] = bc[0].filter(n => n.string !== v.low).concat({ string: v.low, fret: v.frets[v.low] });
          x.mel = bc;
        });
        if (grp[0].sec) grp[0].sec.note += " · giai điệu Cú tự đặt trên hợp âm, không phải giai điệu bài hát";
        b = e;
      }
    }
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
        ham: () => hammer(b, key, r, v) && "luyến (h)",
        top: () => { top = topNote(b, v, top); return "nốt cao trên bass"; },
        bassFirst: () => { if (!strum(b[0]) || !b[1] || b[1].length) return false; b[1] = b[0].filter(n => n.string !== v.low); b[0] = [bassN()]; return "bass rồi quạt"; },
        mute: () => { const j = b.findIndex((c, i) => i >= half && c.length >= 2 && c.every(n => n.string <= 3 && !n.dead)); if (j < 0) return false; b[j] = [4, 3, 2, 1].map(s => ({ string: s, fret: 0, dead: true })); return "chặn"; },
        open: () => { const j = b.findIndex((c, i) => i >= half && c.length && c.every(n => n.dead)); if (j < 0) return false; b[j] = b.find(strum) ? b.find(strum).filter(n => n.string !== v.low).map(n => Object.assign({}, n)) : b[j]; return "phách chặn mở thành quạt"; },
        altHalf: () => { const a = altBass(v); if (!a || !b[half] || b[half].some(n => n.string > 3 && !n.dead)) return false; b[half] = [a].concat(b[half].filter(n => n.string <= 3 && !n.dead)); return "bass nốt 5 ở giữa ô"; }
      };
      /* the seed reorders the changes a bar may take, so another seed gives another arrangement (0.30) */
      const mix = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) if (r() < 0.5) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const tryOps = list => { for (const k of mix(list)) { const d = OPS[k](); if (d) { did.push(d); return true; } } return false; };
      const fill = () => { const w = walk(v, nv, key, step); if (!w.length) return false; w.forEach((n, i) => { b[per - w.length + i] = [n]; }); did.push("bass dẫn sang " + nx.c); return true; };
      if (bodyLevel <= 1) { if (x.end && nv) fill(); }
      else if (x.mode === "pick") {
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
      /* still the same as the bar before on the same chord: any change that can be made, else a top note */
      const key0 = a => JSON.stringify(a.map(c => c.map(n => [n.string, n.fret, n.tech || "", !!n.dead])));
      if (again && bodyLevel > 1 && key0(b) === key0(cols.slice(col - per, col))) {
        if (!tryOps(["altHalf", "alt", "bassFirst", "mute", "open", "ham"]) || key0(b) === key0(cols.slice(col - per, col))) { top = topNote(b, v, top); did.push("nốt cao trên bass"); }
      }
      for (let j = 0; j < per; j++) cols[col + j] = b[j];
      return did;
    }
    for (let b = 0; b < bars0.length && bars < BAR_MAX; b++) {
      const x = bars0[b], nx = bars0[b + 1];
      if (x.sec) sections.push(Object.assign({ col: cols.length, did: [] }, x.sec));
      const into = kind === "song" && nx && nx.sec && x.mode === "pick" && nx.mode !== "pick";
      const back = kind === "song" && nx && nx.sec && x.mode !== "pick" && nx.mode === "pick";
      let slots = x.slots || pat[x.mode] || slots0;
      if (into) slots = pat.pick.slice(0, per / 2).concat(pat[nx.mode].slice(0, per / 2)); /* the strum starts on beat 3 */
      if (back) { slots = ["X"].concat(Array(per - 1).fill("-")); slots[per / 2] = "Đ"; }
      const col = cols.length;
      if (addBar(x.c, slots)) {
        bars++;
        if (x.mel) for (let j = 0; j < per; j++) cols[col + j] = x.mel[j].map(n => Object.assign({}, n));
        else if (colour && !into && !back) { const did = colourBar(col, x, nx, bars0[b - 1]); if (did.length) { varied++; if (secOf(col)) secOf(col).did.push("ô " + (x.pos + 1) + " " + did.join(", ")); } }
        /* the part ends on the dominant and the next part starts: a "đơn dẫn" leads back home */
        const dom = key && M.parse(x.c), v = dom && I.voicing(x.c);
        if (colour && dom && v && v.low && nx && nx.sec && !into && !back && M.mod(dom.root - key.root) === 7 && !/m(?!aj)/.test(dom.q)) {
          const L = leadIn(v, key, per, sub, st.id === "bolero", r, nx.pick || 0);
          if (L) { for (let j = 0; j < per; j++) cols[col + j] = L[j]; const last = sections[sections.length - 1]; if (last) last.note += " · ô cuối: câu đơn dẫn trên " + x.c + " (âm giai " + (key.minor ? "thứ hòa âm" : "trưởng") + ")" + (nx.pick ? ", chừa chỗ cho " + nx.pick + " chữ lấy đà" : "") + " về " + nx.c; }
        }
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
