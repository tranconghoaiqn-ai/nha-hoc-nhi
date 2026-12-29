"use strict";
/* A song page pasted whole (from a chord site, a document, a message): cleaned into the app's sheet format
   ("[Am]Lời [F]bài"), with its details (key, style, tempo, capo) read off the page, then analysed for practice:
   the key, a capo that avoids barre chords, the hard chords and changes, the sections and their progressions,
   a style guess when the page names none. Lyrics never leave the device. No DOM. */
const GSheet = (() => {
  const M = (typeof GMusic !== "undefined") ? GMusic : require("./music.js");
  const P = (typeof GPatterns !== "undefined") ? GPatterns : require("./patterns.js");

  const isChord = t => !!M.parse(t.replace(/^\(|\)$/g, ""));
  /* tokens allowed on a line of chords besides chords: bar lines, repeat marks, dashes */
  const FILLER = /^(\||\/|-+|\.+|x\d|\(x\d\)|\d+x|:\|\|?|\|\|?:|N\.?C\.?)$/i;
  function chordLine(line) {
    const toks = line.replace(/\[([^\]]+)\]/g, " $1 ").trim().split(/\s+/).filter(Boolean);
    if (!toks.length) return false;
    const ch = toks.filter(isChord).length;
    return ch > 0 && toks.every(t => isChord(t) || FILLER.test(t));
  }
  const SECTION = /^\s*[\[(]?\s*(intro|outro|interlude|coda|bridge|chorus|verse|pre-?chorus|phiên khúc|điệp khúc|đk|pk|dạo đầu|dạo|kết|nhạc dạo|vào bài|solo)\s*\d*\s*[\])]?\s*[:.]?\s*$/i;
  const SECTION_NAME = s => {
    const t = s.toLowerCase();
    if (/intro|dạo|vào bài/.test(t)) return "Intro";
    if (/outro|kết|coda/.test(t)) return "Kết";
    if (/chorus|điệp|đk/.test(t)) return "Điệp khúc";
    if (/verse|phiên|pk/.test(t)) return "Phiên khúc";
    if (/solo|interlude/.test(t)) return "Gian tấu";
    return s.trim().replace(/[\[\]():.]/g, "").trim();
  };
  /* a section's name with its number kept ("ĐK 2" -> "Điệp khúc 2"): a song's second chorus can have other chords */
  const numbered = s => { const n = (String(s).match(/(\d+)\s*[\])]?\s*[:.]?\s*$/) || [])[1]; const b = SECTION_NAME(String(s).trim().replace(/\s*\d+\s*([\])]?\s*[:.]?)\s*$/, "$1")); return n && !/\d$/.test(b) ? b + " " + n : b; };
  /* lines that belong to the web page around the song, not to the song */
  const JUNK = /(https?:\/\/|www\.|đăng nhập|đăng ký|quảng cáo|chia sẻ|báo lỗi|lượt xem|bình luận|theo dõi|tải về|tải app|thêm vào|yêu thích|facebook|zalo|youtube\.com|copyright|©|cookie|trang chủ|tìm kiếm|xem thêm|bài hát liên quan|hợp âm chuẩn|hopamchuan|tuner\.vn|playlist|đóng góp|in bài|chỉnh tone|cỡ chữ|tự cuộn|người đăng|ngày đăng)/i;
  /* page details: "Điệu: Ballad", "Tone: [Am]", "Tempo 72", "Capo 2", "Sáng tác: ..." */
  function meta(lines) {
    const m = {};
    for (const raw of lines) {
      const l = raw.trim();
      let x;
      if (!m.style && (x = l.match(/^(?:điệu|nhịp điệu|rhythm|style)\s*[:\-]?\s*(.+)$/i))) m.style = styleName(x[1]);
      if (!m.key && (x = l.match(/^(?:tone|key|giọng)\s*[:\-]?\s*\[?([A-G][#b]?m?)\]?/i))) m.key = x[1];
      if (!m.bpm && (x = l.match(/(?:tempo|bpm)\s*[:\-=]?\s*(\d{2,3})|(\d{2,3})\s*bpm/i))) { const v = +(x[1] || x[2]); if (v >= 40 && v <= 220) m.bpm = v; }
      if (m.capo == null && (x = l.match(/^capo\s*[:\-]?\s*(?:ngăn\s*)?(\d{1,2})/i))) m.capo = +x[1];
      if (!m.author && (x = l.match(/^(?:sáng tác|tác giả|nhạc sĩ|st)\s*[:\-]\s*(.+)$/i))) m.author = x[1].trim();
    }
    return m;
  }
  const STYLE_WORDS = [[/slow ?rock|slow/i, "Slow rock"], [/bolero/i, "Bolero"], [/ballad/i, "Ballad"], [/valse|van-?xơ|waltz/i, "Valse"], [/rumba/i, "Rumba"], [/bossa/i, "Bossa nova"], [/fox/i, "Fox"], [/disco/i, "Disco"], [/cha ?-?cha|chachacha/i, "Cha cha cha"], [/tango/i, "Tango"], [/blues/i, "Blues"]];
  function styleName(s) { for (const [re, n] of STYLE_WORDS) if (re.test(s)) return n; return null; }
  const isMeta = l => /^\s*(điệu|nhịp điệu|rhythm|style|tone|key|giọng|tempo|bpm|capo|sáng tác|tác giả|nhạc sĩ|st|ca sĩ|trình bày|thể hiện)\s*[:\-]/i.test(l);

  /* a line of chords above a line of words -> "[Am]words [F]words" by column */
  function merge(chordsLn, words) {
    const pos = []; const re = /\S+/g; let m;
    const clean = chordsLn.replace(/\[([^\]]+)\]/g, " $1 ");
    while ((m = re.exec(clean))) if (isChord(m[0])) pos.push({ at: m.index, c: m[0].replace(/^\(|\)$/g, "") });
    let out = "", last = 0;
    const w = words.padEnd(pos.length ? pos[pos.length - 1].at : 0, " ");
    for (const p of pos) {
      let at = Math.min(p.at, w.length);
      /* a chord over the gap before a word belongs to that word */
      for (let k = 0; k < 3 && at < w.length && w[at] === " " && /\S/.test(w.slice(at, at + 4)); k++) at++;
      /* do not cut a word: move to its start */
      while (at > last && at < w.length && /\S/.test(w[at - 1]) && /\S/.test(w[at])) at--;
      out += w.slice(last, at) + "[" + p.c + "]"; last = at;
    }
    return (out + w.slice(last)).replace(/\s+$/, "");
  }
  const onlyChords = l => l.replace(/\[([^\]]+)\]/g, " $1 ").trim().split(/\s+/).filter(isChord).map(c => "[" + c.replace(/^\(|\)$/g, "") + "]").join(" ");

  /* the whole pasted page -> { text, meta, title, sections, dropped } */
  function clean(raw) {
    const lines = String(raw || "").replace(/\r/g, "").replace(/\t/g, "    ").replace(/ /g, " ").split("\n");
    const info = meta(lines);
    const firstChord = lines.findIndex(l => chordLine(l) || /\[[A-G][^\]]{0,8}\]/.test(l));
    /* a title: the first meaningful line above the song (not junk, not details) */
    const head = lines.slice(0, Math.max(0, firstChord)).map(l => l.trim()).filter(l => l && !JUNK.test(l) && !isMeta(l) && !SECTION.test(l) && l.length <= 60);
    const title = head.length ? head[0].replace(/^(hợp âm|lời bài hát|chord)\s*[:\-]?\s*/i, "").replace(/\s*[-–|]\s*(hợp âm|chord).*$/i, "").trim() : "";
    const out = []; let dropped = 0;
    const body = firstChord >= 0 ? lines.slice(Math.max(0, firstChord - 1)) : lines;
    for (let i = 0; i < body.length; i++) {
      const l = body[i].replace(/\s+$/, "");
      if (!l.trim()) { if (out.length && out[out.length - 1] !== "") out.push(""); continue; }
      if (JUNK.test(l) || isMeta(l)) { dropped++; continue; }
      if (SECTION.test(l)) { out.push(numbered(l) + ":"); continue; }
      /* "Intro: [Am] [F] [C] [G]", "ĐK: words", "ĐK1: words", "ĐK 2: words" */
      const sec = l.match(/^\s*((?:intro|outro|điệp khúc|đk|phiên khúc|pk|dạo đầu|kết|chorus|verse)\s*\d*)\s*[:.]\s*(.+)$/i);
      if (sec) { out.push(numbered(sec[1]) + ":"); body[i] = sec[2]; i--; continue; }
      /* "1. Góc phố [Dm] này..." (0.25): a numbered verse, the way many chord sites write them */
      const vn = l.match(/^\s*([1-9])\s*[.)]\s+(.*\[[A-G][^\]]{0,8}\].*)$/);
      if (vn) { out.push("Phiên khúc " + vn[1] + ":"); body[i] = vn[2]; i--; continue; }
      if (chordLine(l) && !/\[[^\]]+\][^\s\[]/.test(l)) {
        const next = body[i + 1];
        if (next != null && next.trim() && !chordLine(next) && !SECTION.test(next) && !JUNK.test(next) && !isMeta(next) && !/\[[A-G][^\]]{0,8}\]/.test(next)) { out.push(merge(l, next.replace(/\s+$/, ""))); i++; }
        else out.push(onlyChords(l));
        continue;
      }
      /* a line of words that already holds chords in brackets, or plain words */
      out.push(l.trim().replace(/\[\s*([^\]]+?)\s*\]/g, (m, c) => isChord(c) ? "[" + c + "]" : m));
    }
    while (out.length && out[out.length - 1] === "") out.pop();
    const text = out.join("\n");
    return { text, meta: info, title, sections: sections(text), dropped };
  }

  /* sections of a sheet: header lines "Điệp khúc:" split it; each gets its chords in order */
  /* each chord also gets the syllables sung on it (words up to the next chord; words before a line's first chord
     belong to the chord before): 0 for a chord-only line. Vietnamese writes one syllable a word. */
  const words = t => String(t || "").split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  function sections(text) {
    const res = []; let cur = { name: "Bài", chords: [], syl: [], ends: [], lines: [] }, gap = false;
    for (const line of String(text || "").split("\n")) {
      const h = line.match(/^(Intro|Kết|Điệp khúc|Phiên khúc|Gian tấu|[^\[\]:]{2,20}):$/);
      if (h) { if (cur.chords.length || cur.name !== "Bài") res.push(cur); cur = { name: h[1], chords: [], syl: [], ends: [], lines: [] }; gap = false; continue; }
      /* each line with chords: where its chords start, how many, and every syllable sung on the line */
      const segs = M.parseSheet(line)[0] || [], k = segs.filter(sg => sg.chord).length;
      if (!line.trim()) { gap = true; continue; }
      /* 0.25: after a chorus of 6 lines or more, a stanza (after a blank line) that opens on the verse's first chord
         is a verse again: pages often label only the choruses, so the next verse would be strummed as chorus */
      const first = (segs.find(sg => sg.chord) || {}).chord, verse1 = (res.find(x => /^Phiên khúc/.test(x.name)) || {}).chords;
      if (gap && first && /^Điệp khúc/.test(cur.name) && verse1 && first === verse1[0] && cur.lines.length >= 6 && cur.chords[0] !== first) {
        res.push(cur); cur = { name: "Phiên khúc " + (res.filter(x => /^Phiên khúc/.test(x.name)).length + 1), chords: [], syl: [], ends: [], lines: [] };
      }
      gap = false;
      if (k) cur.lines.push({ from: cur.chords.length, n: k, syl: words(line.replace(/\[[^\]]*\]/g, " ")) });
      for (const sg of segs) {
        if (sg.chord) { cur.chords.push(sg.chord); cur.syl.push(words(sg.text)); cur.ends.push(false); }
        else if (cur.syl.length) cur.syl[cur.syl.length - 1] += words(sg.text);
        /* 0.30: words sung before the part's first chord (a pickup, "lấy đà"): the bar before leaves room for them */
        else if (!cur.chords.length && words(sg.text.replace(/^\s*\d+[.)]\s*/, ""))) cur.pick = (cur.pick || 0) + words(sg.text.replace(/^\s*\d+[.)]\s*/, ""));
      }
      if (cur.ends.length && words(line.replace(/\[[^\]]*\]/g, ""))) cur.ends[cur.ends.length - 1] = true;
    }
    if (cur.chords.length) res.push(cur);
    return res.filter(s => s.chords.length);
  }
  /* repeated runs of chords shortened: A B A B C -> "A B ×2 C" is too clever for a sheet; keep each run of the same chord once */
  const squeeze = cs => cs.filter((c, i) => i === 0 || c !== cs[i - 1]);

  /* chords a self-taught player holds open; everything else counts as hard (barre or stretch) */
  const OPEN = new Set(["C", "D", "Dm", "E", "Em", "G", "A", "Am", "E7", "A7", "D7", "G7", "B7", "C7", "Am7", "Em7", "Dm7", "Cmaj7", "Fmaj7", "Asus2", "Asus4", "Dsus2", "Dsus4", "Esus4", "Gsus4", "Csus4", "Cadd9", "Gmaj7", "Dmaj7", "Amaj7", "E5", "A5", "D5", "G5"]);
  const simple = c => { const p = M.parse(c); return p ? M.name({ root: p.root, q: p.q, bass: null }) : c; };
  const hardOne = c => !OPEN.has(simple(c));

  /* the key: a page's own "Tone" first; else the chord that fits most chords of the song as a key, ties to the first chord */
  function keyGuess(chords, pageKey) {
    if (pageKey && M.parse(pageKey)) { const p = M.parse(pageKey); return { root: p.root, minor: M.isMinor(p), from: "page" }; }
    const ps = chords.map(M.parse).filter(Boolean); if (!ps.length) return null;
    const first = ps[0]; let best = null;
    for (let r = 0; r < 12; r++) for (const minor of [false, true]) {
      const chart = M.keyChart(r, minor).map(x => M.parse(x.chord));
      const fit = ps.filter(c => chart.some(k => k && k.root === c.root && M.isMinor(k) === M.isMinor(c))).length;
      const tonic = ps.filter(c => c.root === r && M.isMinor(c) === minor).length;
      const s = fit * 10 + tonic * 3 + (first.root === r && M.isMinor(first) === minor ? 6 : 0) + (ps[ps.length - 1].root === r && M.isMinor(ps[ps.length - 1]) === minor ? 4 : 0);
      if (!best || s > best.s) best = { root: r, minor, s };
    }
    return { root: best.root, minor: best.minor, from: "chords" };
  }
  /* a hint at the style when the page names none. Chords say little about a style (a style is its rhythm: beats,
     beats split in two or three, tempo), so this is only a weak hint for the two progressions that really lean
     one way, never a decision: sure is false, and no tempo comes from it. Anything else: no hint (0.20; before,
     every minor song was called Slow rock and the rest Ballad). */
  function styleGuess(chords, key) {
    if (!key) return null;
    const ps = chords.map(M.parse).filter(Boolean), deg = c => M.mod(c.root - key.root);
    const has = (d, minor) => ps.some(c => deg(c) === d && M.isMinor(c) === minor);
    if (key.minor && has(5, true) && ps.some(c => deg(c) === 7 && !M.isMinor(c))) return { name: "Bolero", why: "giọng thứ có vòng i–iv–V7 hay gặp ở Bolero, nhưng ballad, slow rock cũng dùng vòng này", from: "chords", sure: false };
    if (!key.minor && has(9, true) && has(5, false) && has(7, false)) return { name: "Ballad", why: "vòng I–V–vi–IV hay gặp ở Ballad, nhưng nhiều điệu khác cũng dùng", from: "chords", sure: false };
    return null;
  }

  /* everything Cú needs to plan practice for one song */
  function analyse(text, info = {}) {
    const chords = M.chordsOf(M.parseSheet(text));
    const uniq = [...new Set(chords)];
    const count = {}; chords.forEach(c => count[c] = (count[c] || 0) + 1);
    const key = keyGuess(chords, info.key);
    const hard = uniq.filter(hardOne);
    /* capo: the fret (0..7) where the shapes to hold have the fewest hard chords, then the lowest fret */
    let capo = { fret: 0, hard: hard.length, shapes: uniq };
    /* one rare hard chord is not worth a capo */
    const worth = hard.length >= 2 || hard.some(c => count[c] / chords.length >= 0.2);
    for (let f = 1; worth && f <= 7; f++) {
      const shapes = uniq.map(c => M.transpose(c, -f)), h = shapes.filter(hardOne).length;
      if (h < capo.hard) capo = { fret: f, hard: h, shapes };
    }
    if (capo.fret && key) capo.shapeKey = M.keyName({ root: M.mod(key.root - capo.fret), minor: key.minor });
    /* the changes that come most, hardest first */
    const pairs = new Map();
    for (let i = 1; i < chords.length; i++) {
      const a = chords[i - 1], b = chords[i]; if (a === b) continue;
      const k = [a, b].sort().join("↔"), x = pairs.get(k) || { pair: [a, b].sort(), n: 0, hard: hardOne(a) + hardOne(b) };
      x.n++; pairs.set(k, x);
    }
    const changes = [...pairs.values()].sort((x, y) => y.hard - x.hard || y.n - x.n).slice(0, 3);
    const secs = sections(text).map(s => ({ name: s.name, chords: s.chords, syl: s.syl, ends: s.ends, lines: s.lines, pick: s.pick || 0, loop: squeeze(s.chords).slice(0, 8) }));
    const style = info.style ? { name: info.style, why: "trang bài ghi điệu " + info.style, from: "page", sure: true } : styleGuess(chords, key);
    const st = style && P.byName(style.name);
    /* a tempo only from the page, or the usual tempo of a style the page names: never from a hint */
    const bpm = info.bpm || (st && style.sure ? st.bpm : null);
    return { chords: uniq, count, total: chords.length, key, keyName: key ? M.keyName(key) : "", hard, capo, changes, sections: secs, style, bpm, meter: st ? st.meter : 4 };
  }

  /* the bookmarklet: on a chord page, copies the selection (or the song block, or the page) to the clipboard */
  const BOOKMARKLET = "javascript:(()=>{const s=String(getSelection()).trim();const b=document.querySelector('.song-lyric,.chord-sheet,#song-content,.lyric,pre,article,main')||document.body;const t=document.title+'\\n'+(s||b.innerText);navigator.clipboard.writeText(t).then(()=>{const d=document.createElement('div');d.textContent='Đã chép bài. Mở Guitar AI Tutor, bấm Dán từ bộ nhớ.';d.style.cssText='position:fixed;z-index:99999;left:50%;top:20px;transform:translateX(-50%);background:#2b2118;color:#fff;padding:12px 18px;border-radius:12px;font:16px sans-serif';document.body.append(d);setTimeout(()=>d.remove(),3500);});})()";

  /* how many bars each chord lasts, estimated from the words sung on it: about 3 syllables a bar, and the last word
     of a sung line is held (counts 2 more), 1 to 4 bars. A sheet without words: one bar a chord.
     Only a guess the learner can overrule (1 or 2 bars each): a chord sheet does not write how long a chord lasts. */
  /* 0.25: by sung line when the lines are known. A sung line lasts 1, 2, 4 or 8 bars (about 4 syllables a bar, the
     held last word counts 2), never fewer bars than chords; its bars are shared out evenly, the extra ones going to
     the chords at the end of the line (bars change on the beat, not on a word). Before, the words before a line's
     first chord counted for the chord before, so chords came out 1, 2, 1, 2 bars on many pages. */
  function barsOf(sec) {
    const syl = sec.syl || [], ends = sec.ends || [];
    if (!syl.some(n => n > 0)) return sec.chords.map(() => 1);
    if (sec.lines && sec.lines.length) {
      const out = sec.chords.map(() => 1);
      for (const ln of sec.lines) {
        if (!ln.syl) continue;
        const want = Math.pow(2, Math.round(Math.log2(Math.max(1, (ln.syl + 2) / 4))));
        const B = Math.max(want, Math.pow(2, Math.ceil(Math.log2(ln.n)))), base = Math.floor(B / ln.n);
        let rem = B - base * ln.n;
        for (let j = ln.n - 1; j >= 0; j--) { out[ln.from + j] = Math.min(4, base + (rem > 0 ? 1 : 0)); if (rem > 0) rem--; }
      }
      return out;
    }
    return sec.chords.map((c, i) => Math.max(1, Math.min(4, Math.round(((syl[i] || 0) + (ends[i] ? 2 : 0)) / 3))));
  }
  const api = { barsOf, clean, meta, merge, chordLine, sections, analyse, keyGuess, styleGuess, hardOne, OPEN, BOOKMARKLET };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
