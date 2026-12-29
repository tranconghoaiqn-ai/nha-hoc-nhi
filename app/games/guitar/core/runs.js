"use strict";
/* 🏃 Chạy ngón: the runs a soloist practises, made by rule so they always fit the chords:
   - the arpeggio of one chord in its open shape (its chord tones on the strings the hand already holds, up and down)
   - a chord loop with one bar of eighths on each chord, each bar starting on the chord tone nearest the note before
     (the way a solo follows the chords), among them the loop of the song being learnt
   - the five boxes of the A minor pentatonic, the A harmonic minor (G# under E7), and runs in groups of 3 and 4.
   Out: { id, name, notes: ["string:fret"], bpm, sub, about }, played one note per click step and graded on time and
   pitch like the scales. No DOM. */
const GRuns = (() => {
  const M = typeof GMusic !== "undefined" ? GMusic : require("./music.js");
  const T = typeof GTheory !== "undefined" ? GTheory : require("./theory.js");
  const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
  const SMALL = { F: "xx3211", Bb: "x13331", Bm: "x24432" };

  /* the chord tones of a chord, as pitch classes */
  function tones(name) {
    const c = M.parse(name); if (!c) return null;
    const q = c.q, minor = /^(m(?!aj)|min|-)/.test(q);
    let iv = minor ? [0, 3, 7] : [0, 4, 7];
    if (/dim|°/.test(q)) iv = [0, 3, 6];
    if (/sus4/.test(q)) iv = [0, 5, 7]; else if (/sus2/.test(q)) iv = [0, 2, 7];
    if (/maj7/.test(q)) iv = iv.concat(11); else if (/7/.test(q)) iv = iv.concat(10);
    return iv.map(i => M.mod(c.root + i));
  }
  /* the chord tones in the open shape's place on the neck, low to high, from the bass string up */
  function arp(name) {
    const sh = SMALL[name] || T.SHAPES[name], pcs = tones(name); if (!sh || !pcs) return null;
    const frets = sh.split("").map(x => x === "x" ? null : +x), played = frets.map((f, i) => f == null ? null : 6 - i).filter(Boolean);
    const lowS = Math.max(...played), lo = Math.min(...frets.filter(f => f != null && f > 0).concat(9)), hi = Math.max(...frets.filter(f => f != null));
    const from = lo > 3 ? lo - 1 : 0, to = Math.max(hi, from + 3), out = [];
    for (let s = lowS; s >= 1; s--) {
      for (let f = from; f <= to; f++) if (pcs.includes(M.mod(OPEN[s] + f))) out.push({ s, f, m: OPEN[s] + f });
    }
    /* the bass first, then one place for each pitch going up */
    const seen = new Set(); const up = out.sort((a, b) => a.m - b.m).filter(n => !seen.has(n.m) && seen.add(n.m));
    const bass = up.findIndex(n => M.mod(n.m) === M.mod(M.parse(name).root));
    return up.slice(Math.max(0, bass)).map(n => n.s + ":" + n.f);
  }
  const updown = a => a.concat(a.slice(0, -1).reverse());
  const midi = sf => { const [s, f] = sf.split(":").map(Number); return OPEN[s] + f; };

  /* a loop: per chord one bar of 8 eighths, up four chord tones and back, starting near the last note */
  function loop(chords) {
    const out = []; let last = null;
    for (const c of chords) {
      const a = arp(c); if (!a || a.length < 3) return null;
      let i = last == null ? 0 : a.reduce((b, x, k) => Math.abs(midi(x) - last) < Math.abs(midi(a[b]) - last) ? k : b, 0);
      /* up four chord tones and back (down and back when the run starts near the top), turning at the shape's ends */
      const top = a.length - 1, path = [];
      let k = i, dir = i + 4 <= top || i < 2 ? 1 : -1, went = 0;
      while (path.length < 8) { path.push(a[k]); if (went === 4 || k + dir < 0 || k + dir > top) { dir = -dir; went = -8; } k += dir; went++; }
      out.push(...path); last = midi(path[path.length - 1]);
    }
    return out;
  }
  /* a box of a scale between two frets, low to high (one place for each pitch) */
  function box(rootPc, steps, from, to) {
    const pcs = new Set(); let pc = rootPc; for (const s of steps) { pcs.add(M.mod(pc)); pc += s; }
    const out = [];
    for (let s = 6; s >= 1; s--) for (let f = from; f <= to; f++) if (pcs.has(M.mod(OPEN[s] + f))) out.push({ s, f, m: OPEN[s] + f });
    const seen = new Set();
    return out.sort((a, b) => a.m - b.m || b.s - a.s).filter(n => !seen.has(n.m) && seen.add(n.m)).map(n => n.s + ":" + n.f);
  }
  /* 1-2-3, 2-3-4, ... up, then the same down */
  function groups(a, k, back = true) {
    const up = [], dn = [], r = back ? a.slice().reverse() : [];
    for (let i = 0; i + k <= a.length; i++) up.push(...a.slice(i, i + k));
    for (let i = 1; i + k <= r.length; i++) dn.push(...r.slice(i, i + k));
    return up.concat(dn);
  }
  const PENTA = [3, 2, 2, 3, 2], HARM = [2, 1, 2, 2, 1, 3, 1], NAT = [2, 1, 2, 2, 1, 2, 2];
  const A = 9;
  const ARPS = ["Am", "C", "G", "E7", "Dm", "F"];
  const LEVELS = [
    ...ARPS.map(c => ({ id: "arp-" + c, name: "Arpeggio " + c, chords: [c], bpm: 60, sub: 2, about: "Chạy các nốt của hợp âm " + c + " trong thế bấm quen, lên rồi xuống, móc đơn (2 nốt một click). Tay trái giữ thế, chỉ nhấc ngón khi cần." })),
    { id: "loop-1", name: "Vòng Am – Dm – E7 – Am", loop: ["Am", "Dm", "E7", "Am"], bpm: 60, sub: 2, about: "Mỗi hợp âm một ô nhịp: chạy 4 nốt của hợp âm lên rồi về. Ô sau bắt đầu ở nốt gần nốt vừa dừng: đó là cách câu solo đi theo hợp âm." },
    { id: "loop-2", name: "Vòng C – Am – F – G", loop: ["C", "Am", "F", "G"], bpm: 60, sub: 2, about: "Vòng hợp âm hay gặp nhất của nhạc trẻ. Nghe nốt đầu mỗi ô: nó luôn là nốt của hợp âm mới." },
    { id: "loop-3", name: "Vòng Am – G – F – E", loop: ["Am", "G", "F", "E"], bpm: 60, sub: 2, about: "Vòng đi xuống (như intro Chỉ còn những mùa nhớ ở La thứ). Trên E là nốt Sol#, không phải Sol." },
    { id: "penta-1", name: "Pentatonic La thứ thế 1, móc đơn", notes: updown(box(A, PENTA, 5, 8)), bpm: 70, sub: 2, about: "Thế 1 ngăn 5-8, 2 nốt một click. Ngón 1 ngăn 5, ngón 3 hoặc 4 ngăn 7-8." },
    ...[[7, 10, 2], [9, 13, 3], [12, 15, 4], [14, 17, 5]].map(([a, b, k]) => ({ id: "penta-" + k, name: "Pentatonic La thứ thế " + k + " (ngăn " + a + "-" + b + ")", notes: updown(box(A, PENTA, a, b)), bpm: 60, sub: 2, about: "Thế " + k + " nối tiếp thế " + (k - 1) + " lên cần đàn. Thuộc đủ 5 thế thì chạy được cả cần đàn trong giọng La thứ." })),
    { id: "harm", name: "La thứ hòa âm (Sol#) ngăn 5-9", notes: updown(box(A, HARM, 5, 9)), bpm: 60, sub: 2, about: "La thứ có Sol thăng, nghe ngay chất buồn của bolero và nhạc Việt giọng thứ. Dùng khi hợp âm là E hay E7." },
    { id: "grp3", name: "Chùm 3 nốt, pentatonic thế 1", notes: groups(box(A, PENTA, 5, 8), 3), bpm: 60, sub: 3, about: "1-2-3, 2-3-4, ... lên rồi xuống, chùm ba (3 nốt một click). Bài này làm ngón tay quen đổi dây khi chạy nhanh." },
    { id: "grp4", name: "Chùm 4 nốt, La thứ ngăn 5", notes: groups(box(A, NAT, 5, 8), 4, false), bpm: 60, sub: 2, about: "1-2-3-4, 2-3-4-5, ... đi lên, móc đơn. Đếm theo chùm 4 dù click đi 2 nốt một lần." },
    { id: "song", name: "Vòng của bài đang tập", song: true, bpm: 55, sub: 2, about: "Lấy 4 hợp âm đầu của bài mở gần nhất trong Sổ bài (thế bấm sau capo), chạy arpeggio theo từng ô. Chưa mở bài nào thì dùng vòng Am – G – F – E." }
  ];
  /* the chords of a song as held (shapes), the first 4 that the app has an arpeggio for, in order */
  function songLoop(chords) {
    const out = [];
    for (const c of chords || []) { const p = M.parse(c); if (!p) continue; const plain = M.name({ root: p.root, q: p.q, bass: null }); if (arp(plain) && out[out.length - 1] !== plain) out.push(plain); if (out.length === 4) break; }
    return out.length >= 2 ? out : null;
  }
  /* level n (1-based) -> the exercise, the song's loop for the last level */
  function level(n, song) {
    const L = LEVELS[n - 1]; if (!L) return null;
    let notes = L.notes, name = L.name, chords = L.chords || L.loop || null;
    if (L.chords) notes = updown(arp(L.chords[0]));
    if (L.loop) notes = loop(L.loop);
    if (L.song) {
      const sl = song && songLoop(song.chords);
      chords = sl || ["Am", "G", "F", "E"]; notes = loop(chords);
      name = sl ? "Vòng của bài " + song.title + ": " + chords.join(" – ") : L.name + " (Am – G – F – E)";
    }
    return { id: L.id, name, notes, bpm: L.bpm, sub: L.sub, about: L.about, chords };
  }
  /* ---------- 0.27: left-hand techniques and model solo phrases, as tabs for the tab player ----------
     They go to the song book as lessons, so "Cú dạy từng câu" teaches them câu by câu (listen, note by note, 60-80-100%)
     with the backing band on the chords written over the tab. A slot: "3:5" picked, "3:h7" hammer-on, "3:p5" pull-off,
     "3:/7" "3:\\5" slide, "3:7b9" bend to the pitch of fret 9, a trailing "~" vibrato, "" a rest. Phrases written for the app
     on the A minor pentatonic and the chords' notes. */
  function tabOf({ meter = 4, sub = 2, parts }) {
    const TS = typeof GTabScore !== "undefined" ? GTabScore : require("./tabscore.js");
    const cols = [], sections = [], chords = [];
    for (const p of parts) {
      sections.push({ name: p.name, note: p.note, col: cols.length });
      p.bars.forEach(([ch, slots]) => {
        if (slots.length !== meter * sub) throw new Error(p.name + ": " + slots.length);
        if (!chords.length || chords[chords.length - 1].name !== ch || chords[chords.length - 1].col < sections[sections.length - 1].col) chords.push({ name: ch, col: cols.length });
        for (const x of slots) cols.push(x.split(" ").filter(Boolean).map(t => {
          const m = t.match(/^(\d):([hp\/\\]?)(\d+)(?:b(\d+))?(~?)$/); if (!m) throw new Error(t);
          const o = { string: +m[1], fret: +m[3] };
          if (m[2]) o.tech = { h: "h", p: "p", "/": "su", "\\": "sd" }[m[2]];
          if (m[4]) o.bend = +m[4] - o.fret; if (m[5]) o.vib = true;
          return o;
        }));
      });
    }
    return TS.toText(cols, { meter, sub, sections, chords });
  }
  const r8 = s => s.split("|").map(x => x.trim());
  const TABS = [
    { id: "tech", title: "Kỹ thuật solo: luyến, vuốt, nhấn", bpm: 70, notes: "Bốn câu kỹ thuật tay trái trên pentatonic La thứ thế 1 (ngăn 5-8): luyến lên (h), luyến xuống (p), vuốt (/ \\), nhấn dây (b) và rung (~). Chỉ gảy nốt đầu, nốt sau do ngón tay trái tạo ra.",
      parts: [
        { name: "Luyến lên (h)", note: "Gảy nốt ngăn 5, đập ngón 3 hoặc 4 xuống ngăn 7-8 cho nốt thứ hai tự kêu", bars: [
          ["Am", r8("6:5|6:h8|5:5|5:h7|4:5|4:h7|3:5|3:h7")], ["Am", r8("2:5|2:h8|1:5|1:h8|1:5~|||")]] },
        { name: "Luyến xuống (p)", note: "Đặt sẵn ngón 1 ở ngăn 5, gảy ngăn 7-8 rồi kéo ngón xuống như gảy dây bằng tay trái", bars: [
          ["Am", r8("1:8|1:p5|2:8|2:p5|3:7|3:p5|4:7|4:p5")], ["Am", r8("5:7|5:p5|6:8|6:p5|6:5~|||")]] },
        { name: "Vuốt (/ \\)", note: "Giữ lực đè dây khi trượt ngón, chỉ gảy nốt đầu", bars: [
          ["Am", r8("4:5|4:/7|4:7|4:\\5|3:5|3:/7|3:7|3:\\5")], ["Am", r8("2:5|2:/8|2:10|2:\\8|1:5~|||")]] },
        { name: "Nhấn dây (b) và rung (~)", note: "Nhấn dây 3 ngăn 7 lên một cung cho bằng tiếng ngăn 9, ba ngón cùng đẩy. Rung: lắc nhẹ ngón trên phím", bars: [
          ["Am", r8("3:7b9||3:7|3:5|2:8b10||2:8|2:5")], ["Am", r8("1:5|1:8|2:8b10||1:5~|||")]] }
      ] },
    { id: "licks", title: "Câu solo mẫu La thứ (Am – Dm – E7 – Am)", bpm: 72, notes: "Bốn câu solo mẫu, mỗi câu 2 ô nhịp, đánh trên nền đệm. Nốt rơi vào phách 1 luôn là nốt của hợp âm lúc đó; trên E7 là Sol# để kéo về La. Bật ban nhạc đệm ở trình phát tab.",
      parts: [
        { name: "Câu 1: hỏi", note: "Am – Dm. Mi – Sol – La trên Am, dừng ở Rê trên Dm", bars: [
          ["Am", r8("2:5|2:h8|1:5||2:8|2:5|3:7|")], ["Dm", r8("3:7~||3:5|4:7||3:5|3:h7|")]] },
        { name: "Câu 2: đáp", note: "E7 – Am. Sol# trên E7 kéo về La, ngân và rung", bars: [
          ["E7", r8("2:5||3:7||4:6||4:7|4:6")], ["Am", r8("4:7~|||||5:7|4:5|4:7")]] },
        { name: "Câu 3: nhấn dây", note: "Am – Dm. Nhấn Rê lên Mi trên Am, rồi xuống Fa – Rê trên Dm", bars: [
          ["Am", r8("3:7b9||2:5|1:5|2:8|2:5|3:7|3:5")], ["Dm", r8("2:6||2:5||3:7~|||")]] },
        { name: "Câu 4: kết", note: "E7 – Am. Đi xuống Rê – Đô – Si – Sol#, về La rung tiếng", bars: [
          ["E7", r8("3:7|3:5|4:9|4:7|4:6|||4:7")], ["Am", r8("4:7~|||||||")]] }
      ] }
  ];
  const tabs = () => TABS.map(t => ({ id: t.id, title: t.title, bpm: t.bpm, notes: t.notes, tab: tabOf(t) }));
  const api = { LEVELS, level, arp, loop, box, groups, songLoop, tones, TABS, tabs, tabOf, SOLO_V: "0.27" };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
