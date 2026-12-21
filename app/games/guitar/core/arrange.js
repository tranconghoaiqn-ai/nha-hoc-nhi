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
  const KINDS = [{ id: "pick", name: "Rải" }, { id: "strum", name: "Quạt" }, { id: "adv", name: "Nâng cao" }];
  const BAR_MAX = 64;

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
  function make(an, { style = null, kind = "pick", shift = 0, capo = 0, introKind = null, level = 2, seed = 1, len = 1 } = {}) {
    if (!an || !an.sections || !an.sections.length) return null;
    const st = style || P.STYLES[0];
    const meter = st.meter, sub = st.sub, per = meter * sub;
    const slots = P.parse(kind === "strum" ? st.strum : kind === "adv" ? st.adv : st.pick).slice(0, per);
    while (slots.length < per) slots.push("-");
    const key = an.key ? { root: M.mod(an.key.root + shift - capo), minor: an.key.minor } : null;
    const sh = c => M.shown(c, shift, capo, an.key);
    const cols = [], sections = [], chords = [], skipped = [];
    const addBar = (chord, slotsOf = slots) => {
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

    /* each section once, in the page's order; long ones are cut at 32 bars; câu of 4 bars */
    const seen = new Set(sections.length ? ["Intro"] : []); /* the page's intro was played as Cú's intro above */
    let bars = 0;
    for (const s of an.sections) {
      const base = s.name.replace(/\s*\d+$/, "");
      if (seen.has(base) && base !== "Bài") continue; seen.add(base);
      const lens = len === "lyric" ? S.barsOf(s) : s.chords.map(() => +len || 1);
      const list = s.chords.slice(0, 16).flatMap((c, i) => Array(lens[i]).fill(sh(c))).slice(0, 32);
      for (let q = 0; q < list.length && bars < BAR_MAX; q += 4) {
        const part = list.slice(q, q + 4);
        const name = base === "Bài" ? "Câu " + (sections.length + 1) : base + (list.length > 4 ? " " + (q / 4 + 1) : "");
        sections.push({ name, note: part.filter((c, i) => !i || c !== part[i - 1]).join(" – "), col: cols.length });
        for (const c of part) { if (addBar(c)) bars++; }
      }
      if (bars >= BAR_MAX) break;
    }
    if (!bars) return null;

    /* ending: the home chord, bass then the chord rung once */
    const home = key ? M.spell(key.root, M.flatsFor(key.root, key.minor)) + (key.minor ? "m" : "") : chords[chords.length - 1].name;
    const end = ["B", "X"].concat(Array(per - 2).fill("-"));
    sections.push({ name: "Kết", note: "Về " + home + ", rung hết tiếng", col: cols.length });
    addBar(home, end);

    const text = T.toText(cols, { meter, sub, sections, chords, capo });
    const notes = cols.reduce((a, c) => a + c.length, 0);
    return { text, sub, meter, bpm: an.bpm || st.bpm, bars: Math.round(cols.length / per), notes, sections: sections.length, style: st.name, kind, skipped: [...new Set(skipped)] };
  }

  const api = { make, bar, KINDS };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
