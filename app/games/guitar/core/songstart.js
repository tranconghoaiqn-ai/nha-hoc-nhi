"use strict";
/* 🚀 "Học bài này từ A đến Z": what a beginner needs from just a song's name or a chord link.
   - styleOf(): the chord page's style word (Disco, Slow, Rock, Habanera...) to one of the app's styles;
   - accomp(): how to accompany THIS song: a picking pattern for the verses and a strumming one for the chorus,
     picked from the style's variations at the learner's level (seeded by the title, so two songs of the same style
     do not always get the same pair, and the same song keeps its pair);
   - steps(): the path from nothing to playing the whole song, each step done or not, with the next one.
   No DOM. */
const GStart = (() => {
  const P = typeof GPatterns !== "undefined" ? GPatterns : require("./patterns.js");
  const V = typeof GVary !== "undefined" ? GVary : require("./vary.js");
  const WORDS = [[/slow ?rock|^slow$|slow/i, "Slow rock"], [/bolero/i, "Bolero"], [/ballad/i, "Ballad"], [/valse|waltz|boston|van/i, "Valse"],
    [/rumba/i, "Rumba"], [/bossa/i, "Bossa nova"], [/fox/i, "Fox"], [/disco|twist|surf|dance|pop ?dance/i, "Disco"], [/cha ?-?cha/i, "Cha cha cha"],
    [/tango|habanera/i, "Tango"], [/blues/i, "Blues"], [/rock|pop|country|folk/i, "Ballad"]];
  function styleOf(word) {
    const w = String(word || "").trim(); if (!w) return null;
    for (const [re, n] of WORDS) if (re.test(w)) return { name: n, from: w, exact: n.toLowerCase().replace(/ /g, "") === w.toLowerCase().replace(/ /g, "") };
    return null;
  }
  const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const isPick = t => /\d/.test(t) && !/[XL]/.test(t.replace(/B/g, ""));
  const isStrum = t => /[XL]/.test(t);
  /* level 1-3 (from the learner's passes); the verse is picked, the chorus strummed; finger-style learners pick both */
  function accomp(style, { level = 1, title = "", finger = false } = {}) {
    if (!style) return null;
    const lib = V.lib(style.id), R = V.rng(hash(title + style.id));
    const fit = (test, base) => {
      const ok = lib.filter(v => test(v.text) && v.lvl <= Math.max(1, level));
      const pool = ok.length ? ok : lib.filter(v => test(v.text));
      if (!pool.length) return base;
      const top = Math.max(...pool.map(v => v.lvl)), best = pool.filter(v => v.lvl === top);
      const v = best[Math.floor(R() * best.length)];
      return { name: v.name, text: v.text, lvl: v.lvl };
    };
    const verse = fit(isPick, { name: "Rải cơ bản", text: style.pick, lvl: 1 });
    const chorus = finger ? fit(t => isPick(t) && t !== verse.text, verse) : fit(isStrum, { name: "Quạt cơ bản", text: style.strum, lvl: 1 });
    return { style: style.name, verse, chorus, why: "Gợi ý để tập theo điệu " + style.name + " ở trình độ của anh/chị, không phải cách đệm của bản gốc: phiên khúc " + (verse.name || "rải").toLowerCase() + ", điệp khúc " + (chorus.name || "quạt").toLowerCase() + ". Nghe bản mẫu, thấy khác thì bấm Cách đệm khác." };
  }

  /* the beginner's path for a song. item: the song; ctx: { an (songInfo), st (style), hardDone } */
  function chordsHow(an) {
    const list = (an.chords || []).slice(0, 10).join(" ");
    const hard = (an.hard || []).map(h => h.name || h).filter(Boolean);
    return (an.chords || []).length + " hợp âm: " + list + (hard.length ? " · cần tập riêng: " + hard.join(", ") : "") +
      (an.capo && an.capo.fret ? " · gợi ý capo " + an.capo.fret + " cho dễ bấm" : "");
  }
  function steps(item, { an = null, st = null } = {}) {
    const out = [];
    out.push({ id: "sheet", name: "Lấy lời và hợp âm", done: !!(item.sheet || item.chart), how: item.src ? "Từ " + item.src.site : "Tự tìm trên Hợp Âm Chuẩn theo tên bài, hoặc từ link hợp âm đã lưu." });
    out.push({ id: "style", name: "Điệu và tempo", done: !!st, how: st ? st.name + (item.src && item.src.style ? " (trang ghi " + item.src.style + ")" : "") : "Theo trang hợp âm. Trang không ghi thì nghe bản mẫu rồi chọn điệu (hợp âm không cho biết điệu)." });
    out.push({ id: "chords", name: "Các thế hợp âm của bài", done: !!an, how: an ? chordsHow(an) : "" });
    out.push({ id: "accomp", name: "Cách đệm của bài", done: !!item.accomp, how: item.accomp ? item.accomp.why : "Cú gợi ý mẫu rải, quạt theo điệu đã chọn và trình độ của anh/chị." });
    out.push({ id: "tab", name: "Bài tập trọn bài (tab)", done: !!(item.tab && item.tab.trim()), how: "Intro + đệm từng đoạn, chia câu để tập." });
    out.push({ id: "lesson", name: "Cú dạy từng câu đến cả bài", done: !!(item.tabLesson && item.tabLesson.fin), how: item.tabLesson && item.tabLesson.u ? "Đã qua " + item.tabLesson.u + " chặng. Nghe, chờ từng nốt, rồi 60% → 80% → 100%." : "Nghe, chờ từng nốt, rồi 60% → 80% → 100%." });
    const next = out.find(s => !s.done) || null;
    return { steps: out, next, done: out.filter(s => s.done).length, total: out.length };
  }
  const api = { styleOf, accomp, steps, hash };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
