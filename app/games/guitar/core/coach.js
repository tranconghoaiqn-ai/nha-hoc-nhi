"use strict";
/* Cú Sensei's teaching rules for the guitar (no AI needed, no DOM):
   - a skill profile measured from takes (and the learner's own answers for what the app cannot hear yet)
   - levels that open one after another; a level is passed by one good take at its tempo and "vững" (solid)
     when passed again on another day
   - the placement test sets the starting skills and passes the levels the learner already plays well
   - a plan for each song in the song book (watch, the style's rhythm, words and chords, chord changes,
     play along slowed down, the whole song)
   - what to practise today, and a short comment after each take. */
const GCoach = (() => {
  const P = (typeof GPatterns !== "undefined") ? GPatterns : require("./patterns.js");
  const RD = (typeof GRead !== "undefined") ? GRead : require("./reading.js");
  const M = (typeof GMusic !== "undefined") ? GMusic : require("./music.js");
  const T = (typeof GTheory !== "undefined") ? GTheory : require("./theory.js");
  const SH = (typeof GSheet !== "undefined") ? GSheet : require("./sheet.js");
  const RU = (typeof GRuns !== "undefined") ? GRuns : require("./runs.js");
  /* clean chords: pluck each string of the shape, the app hears which one buzzes or is muted */
  const CHORDS = ["Em", "Am", "C", "G", "D", "E", "Dm", "A", "F", "Bm"];
  /* the beginners' exercises (mother and child): open strings on the beat, then eighths, three folk/children's tunes
     on strings 1-3 (public domain), the pop strum. Played in order. */
  const sp = x => x.split(" ");
  const NHI = [
    { name: "Gảy dây buông theo phách", slots: "X X X X", meter: 4, sub: 1, bpm: 70, kind: "time" },
    { name: "Móc đơn: hai cú mỗi phách", slots: "X X X X X X X X", meter: 4, sub: 2, bpm: 70, kind: "time" },
    { name: "Kìa con bướm vàng", notes: sp("2:1 2:3 1:0 2:1 2:1 2:3 1:0 2:1 1:0 1:1 1:3 1:0 1:1 1:3 1:3 1:5 1:3 1:1 1:0 2:1 1:3 1:5 1:3 1:1 1:0 2:1 2:1 3:0 2:1 2:1 3:0 2:1"), bpm: 80, kind: "scale" },
    { name: "Sao lấp lánh (Twinkle)", notes: sp("2:1 2:1 1:3 1:3 1:5 1:5 1:3 1:1 1:1 1:0 1:0 2:3 2:3 2:1"), bpm: 70, kind: "scale" },
    { name: "Bài ca vui (Ode to Joy)", notes: sp("1:0 1:0 1:1 1:3 1:3 1:1 1:0 2:3 2:1 2:1 2:3 1:0 1:0 2:3 2:3"), bpm: 80, kind: "scale" },
    { name: "Quạt Pop X - X L - L X L", slots: "X - X L - L X L", meter: 4, sub: 2, bpm: 70, kind: "strum", bars: 8 }
  ];
  const DAY = 864e5;
  const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const SKILLS = [
    { id: "tune", name: "Lên dây" }, { id: "time", name: "Giữ nhịp" }, { id: "strum", name: "Quạt" }, { id: "pick", name: "Rải" },
    { id: "scale", name: "Âm giai" }, { id: "barre", name: "Hợp âm chặn", self: true }, { id: "change", name: "Đổi hợp âm" },
    { id: "bass", name: "Đi bass" }, { id: "clean", name: "Hợp âm sạch" }, { id: "intro", name: "Intro / tab" }, { id: "solo", name: "Solo" },
    { id: "harm", name: "Hoà âm" }, { id: "ear", name: "Luyện tai" }
  ];
  /* the questions of the placement test for what the app cannot hear yet */
  const QUESTIONS = [
    { id: "barre", q: "Bấm hợp âm chặn (F, Bm) vang rõ?" }, { id: "change", q: "Đổi hợp âm không bị ngắt nhịp?" },
    { id: "bass", q: "Đi bass khi đệm (bass luân phiên, nối bass)?" }, { id: "intro", q: "Đánh intro theo tab?" }, { id: "solo", q: "Solo hoặc chạy âm giai?" }
  ];
  const SELF = [20, 55, 85];
  const DIRS = [
    { id: "dem", name: "Đệm hát", about: "Điệu, rải, quạt, đổi hợp âm, đệm trọn bài" },
    { id: "finger", name: "Fingerstyle", about: "Rải, đi bass, intro, âm giai" },
    { id: "solo", name: "Solo / giai điệu", about: "Âm giai, chạy ngón, intro, solo" }
  ];
  const newProg = () => ({ placed: null, self: {}, skills: {}, levels: {}, custom: {}, days: {}, dir: null });

  /* ---------- levels ---------- */
  const AREAS = () => P.STYLES.map(s => s.id).concat("scale", "run", "tech", "chord", "doc", "nhi");
  const key = (area, n) => area + ":" + n;
  const rec = (prog, area, n) => prog.levels[key(area, n)] || null;
  const passed = (prog, area, n) => { const r = rec(prog, area, n); return !!(r && r.passes && r.passes.length); };
  const solid = (prog, area, n) => { const r = rec(prog, area, n); return !!(r && r.passes && new Set(r.passes).size >= 2); };
  function needs(area, n) {
    if (area === "tech" || area === "chord") return [];
    if (area === "scale" || area === "nhi" || area === "doc") return n > 1 ? [n - 1] : [];
    /* 0.26 chạy ngón: the arpeggios are open from the start, each group after them opens one by one */
    if (area === "run") return n <= RU.LEVELS.filter(l => l.chords).length ? [] : [n - 1];
    return { 1: [], 2: [1], 3: [], 4: [3], 5: [2, 4] }[n] || [];
  }
  function state(prog, area, n) {
    if (solid(prog, area, n)) return "solid";
    if (passed(prog, area, n)) return "pass";
    return needs(area, n).every(m => passed(prog, area, m)) ? "open" : "lock";
  }
  /* what one level asks for: pattern (or notes), tempo, meter */
  function exercise(prog, area, n) {
    if (area === "nhi") {
      const e = NHI[n - 1]; if (!e) return null;
      if (e.notes) return { area, n, melodic: true, name: e.name, notes: e.notes, bpm: e.bpm, meter: 4, sub: 1, kind: e.kind };
      return { area, n, melodic: false, name: e.name, kind: e.kind, text: e.slots, slots: P.parse(e.slots), meter: e.meter, sub: e.sub, bpm: e.bpm, bars: e.bars || 4 };
    }
    if (area === "chord") {
      const c = CHORDS[n - 1]; if (!c) return null;
      return { area, n, melodic: true, name: "Hợp âm " + c + " (gảy từng dây)", chord: c, notes: T.shapeTab(c), bpm: 50, meter: 4, sub: 1, kind: "clean" };
    }
    if (area === "tech") {
      const t = P.TECH[n - 1]; if (!t) return null;
      if (t.melodic) return { area, n, melodic: true, name: t.name, notes: t.notes, bpm: t.bpm, meter: 4, sub: 1, kind: "bass" };
      return { area, n, melodic: false, name: t.name, kind: t.id === "rai-quat" || t.id === "rumba-xen" ? "change" : "strum", text: t.text, slots: P.parse(t.text), meter: t.meter, sub: t.sub, bpm: t.bpm, bars: 4 };
    }
    if (area === "doc") {
      const L = RD.LEVELS[n - 1]; if (!L) return null;
      const seed = ((prog.read || {})[n]) || n * 101, bars = RD.make(n, { seed }), sl = RD.slots(bars);
      return { area, n, melodic: false, name: "Đọc tiết tấu · " + L.name, kind: "time", read: bars, about: L.about, seed,
        text: sl.join(" "), slots: sl, meter: 4, sub: 4, bpm: L.bpm, bars: 4 };
    }
    if (area === "run") {
      const r = RU.level(n, prog.runSong); if (!r || !r.notes || !r.notes.length) return null;
      return { area, n, id: r.id, melodic: true, name: r.name, notes: r.notes, bpm: r.bpm, meter: 4, sub: r.sub, kind: "scale", about: r.about, chords: r.chords };
    }
    if (area === "scale") {
      const s = P.SCALES[n - 1]; if (!s) return null;
      return { area, n, id: s.id, melodic: true, name: s.name, notes: s.notes, bpm: s.bpm, meter: 4, sub: 1, kind: "scale" };
    }
    const st = P.style(area), L = P.LEVELS[n - 1]; if (!st || !L) return null;
    const custom = (prog.custom || {})[area] || {};
    const text = custom[L.kind] || st[L.kind];
    return { area, n, melodic: false, name: st.name + " · " + L.name, style: st, kind: L.kind === "adv" ? "strum" : L.kind,
      text, slots: P.parse(text), meter: st.meter, sub: st.sub, bpm: Math.round(st.bpm * L.speed), bars: 4 };
  }
  const levelName = (area, n) => area === "doc" ? (RD.LEVELS[n - 1] || {}).name : area === "scale" ? (P.SCALES[n - 1] || {}).name : area === "run" ? (RU.LEVELS[n - 1] || {}).name : area === "tech" ? (P.TECH[n - 1] || {}).name : area === "chord" ? CHORDS[n - 1] : area === "nhi" ? (NHI[n - 1] || {}).name : (P.LEVELS[n - 1] || {}).name;
  const range = n => Array.from({ length: n }, (_, i) => i + 1);
  const levelsOf = area => area === "doc" ? range(RD.LEVELS.length) : area === "tech" ? range(P.TECH.length) : area === "scale" ? range(P.SCALES.length) : area === "run" ? range(RU.LEVELS.length) : area === "chord" ? range(CHORDS.length) : area === "nhi" ? range(NHI.length) : [1, 2, 3, 4, 5];

  /* ---------- skills ---------- */
  function skill(prog, id, value, now = Date.now()) {
    const s = prog.skills[id];
    prog.skills[id] = s ? { v: Math.round(0.7 * s.v + 0.3 * value), at: now, n: s.n + 1 } : { v: Math.round(value), at: now, n: 1 };
  }
  /* a measured skill fades 1 point a day after 10 days without practice (never below 60% of what it was) */
  function skillV(prog, id, now = Date.now()) {
    const s = prog.skills[id]; if (!s) return null;
    const k = SKILLS.find(x => x.id === id), idle = (now - s.at) / DAY - 10;
    return k && !k.self && idle > 0 ? Math.max(Math.round(s.v * 0.6), Math.round(s.v - idle)) : s.v;
  }
  /* a measured skill not practised for 10 days shows "cần ôn" */
  const stale = (prog, id, now = Date.now()) => { const s = prog.skills[id]; return !!(s && !SKILLS.find(k => k.id === id).self && now - s.at > 10 * DAY); };

  /* one take. counted = played at the level's tempo (a slowed-down take is practice and opens nothing) */
  function record(prog, area, n, res, { counted = true, now = Date.now(), seconds = 0 } = {}) {
    const k = key(area, n), r = prog.levels[k] || (prog.levels[k] = { best: 0, tries: 0, passes: [], at: 0 });
    const before = AREAS().flatMap(a => levelsOf(a).map(m => state(prog, a, m) === "lock" ? key(a, m) : null)).filter(Boolean);
    const wasPassed = r.passes.length > 0;
    r.tries++; r.at = now; if (counted) r.best = Math.max(r.best, res.score);
    if (counted && res.pass && res.bpm) r.bpm = Math.max(r.bpm || 0, res.bpm);
    let newDay = false;
    if (counted && res.pass && !r.passes.includes(dayKey(now))) { r.passes.push(dayKey(now)); newDay = true; }
    const ex = exercise(prog, area, n);
    skill(prog, ex ? ex.kind : "time", res.score, now);
    /* timing alone feeds "Giữ nhịp" */
    const timing = res.n ? Math.round(100 * res.rows.filter(x => x.hit && Math.abs(x.dev) <= 60).length / res.n) : 0;
    skill(prog, "time", timing, now);
    addTime(prog, seconds, now);
    logTake(prog, area, n, res, ex, now);
    const unlocked = before.filter(kk => { const [a, m] = kk.split(":"); return state(prog, a, +m) !== "lock"; });
    return { firstPass: newDay && !wasPassed, solidNow: newDay && wasPassed && solid(prog, area, n), unlocked };
  }
  /* the notebook: the last 80 takes, each with what went wrong */
  function logTake(prog, area, n, res, ex, now) {
    const miss = {}; res.rows.filter(r => !r.hit).forEach(r => miss[r.tok] = (miss[r.tok] || 0) + 1);
    const wrong = res.rows.filter(r => r.hit && r.note === false).map(r => r.tok.split(":")[0]);
    const late = res.rows.filter(r => r.hit && r.dev > 60).length, early = res.rows.filter(r => r.hit && r.dev < -60).length;
    prog.log = (prog.log || []).concat({ at: now, area, n, score: res.score, lean: res.lean, miss, wrong, late, early, extra: res.extra, kind: ex ? ex.kind : "" }).slice(-80);
  }
  /* habits that keep coming back over the last 15 takes, each with the drill that works on it */
  function habits(prog) {
    const L = (prog.log || []).slice(-15); if (L.length < 3) return [];
    const out = [], sum = f => L.reduce((a, x) => a + f(x), 0), takes = f => L.filter(f).length;
    const ups = sum(x => x.miss.L || 0), late = sum(x => x.late), early = sum(x => x.early), extra = sum(x => x.extra);
    const strings = {}; L.forEach(x => (x.wrong || []).forEach(s => strings[s] = (strings[s] || 0) + 1));
    const badString = Object.entries(strings).sort((a, b) => b[1] - a[1])[0];
    if (ups >= 4 && takes(x => x.miss.L) >= 2) out.push({ id: "ups", text: "Hay sót cú quạt lên (L): " + ups + " lần trong " + L.length + " lần chơi gần đây.", drill: prog.kid ? { area: "nhi", n: 2 } : { area: "ballad", n: 3 }, tip: "Tập móc đơn: tay đi xuống-lên đều như con lắc, quạt lên nhẹ nhưng phải chạm dây." });
    if (late >= 6 && late > early * 2) out.push({ id: "late", text: "Tay hay vào trễ so với click (" + late + " cú lệch trễ quá 60 ms).", drill: prog.kid ? { area: "nhi", n: 1 } : { tab: "metro" }, tip: "Đếm to 1-2-3-4, gảy ngay khi nghe click, đừng chờ nghe xong." });
    if (early >= 6 && early > late * 2) out.push({ id: "early", text: "Tay hay vội trước click (" + early + " cú sớm quá 60 ms).", drill: prog.kid ? { area: "nhi", n: 1 } : { tab: "metro" }, tip: "Thả lỏng vai, gảy đúng lúc click vang, giảm 10 BPM." });
    if (extra >= 6) out.push({ id: "extra", text: "Hay có tiếng thừa ngoài mẫu (" + extra + " lần).", drill: null, tip: "Ô \"-\" là nghỉ: tay vẫn vung nhưng không chạm dây." });
    if (badString && badString[1] >= 3) out.push({ id: "string" + badString[0], text: "Dây " + badString[0] + " hay rè hoặc sai nốt (" + badString[1] + " lần).", drill: { area: "chord", n: 3 }, tip: "Dựng ngón cong, đè sát phím, không để thịt ngón chạm dây " + badString[0] + "." });
    return out;
  }
  function addTime(prog, sec, now = Date.now()) { if (sec > 0) { const d = dayKey(now); prog.days[d] = (prog.days[d] || 0) + Math.round(sec); } }
  function streak(prog, now = Date.now()) {
    let n = 0, t = now;
    if (!prog.days[dayKey(t)]) t -= DAY;
    while (prog.days[dayKey(t)]) { n++; t -= DAY; }
    return n;
  }

  /* ---------- placement ---------- */
  function place(prog, scores, answers, now = Date.now()) {
    prog.placed = now; prog.self = Object.assign({}, answers);
    for (const q of QUESTIONS) if (answers[q.id] != null) prog.skills[q.id] = { v: SELF[answers[q.id]], at: now, n: 1 };
    /* measured beats self-assessed */
    for (const [id, v] of Object.entries(scores)) if (v != null) prog.skills[id] = { v: Math.round(v), at: now, n: 1 };
    const give = (area, n) => { const r = prog.levels[key(area, n)] || (prog.levels[key(area, n)] = { best: 0, tries: 0, passes: [], at: now }); if (!r.passes.includes(dayKey(now))) r.passes.push(dayKey(now)); r.placed = true; };
    if ((scores.strum || 0) >= 85) { give("ballad", 3); give("ballad", 4); }
    if ((scores.pick || 0) >= 85) { give("ballad", 1); give("ballad", 2); give("slowrock", 1); give("slowrock", 2); }
    if ((scores.scale || 0) >= 85) { give("scale", 1); give("scale", 2); }
    return prog;
  }

  /* ---------- a song's plan ---------- */
  function chordPairs(sheetText, top = 3) {
    const chords = M.chordsOf(M.parseSheet(sheetText)), count = new Map();
    for (let i = 1; i < chords.length; i++) {
      const a = chords[i - 1], b = chords[i]; if (a === b) continue;
      const k = [a, b].sort().join("↔"); count.set(k, (count.get(k) || 0) + 1);
    }
    return [...count.entries()].sort((x, y) => y[1] - x[1]).slice(0, top).map(([k]) => k.split("↔"));
  }
  function songStyle(item) { for (const n of item.styles || []) { const s = P.byName(n); if (s) return s; } return null; }
  /* the song's own analysis (key, capo, hard chords, sections, style guess) when it has chords */
  /* item.chart = chords only, from Cú's song card (no lyrics): used until the learner pastes the page with the lyrics */
  function songInfo(item) {
    const src = item.sheet || item.chart;
    if (!src) return null;
    const a = SH.analyse(src, item.sheet ? item.info || {} : {});
    if (a.total && !item.sheet) a.chartOnly = true;
    return a.total ? a : null;
  }

  /* ---------- Cú's song card (cu-sensei action "guitar-song") ---------- */
  /* what is sent: the title (not personal), links, the chord names of the learner's copy (never the lyrics), level */
  function songAsk(prog, item, web = false) {
    const an = songInfo(item), st = songStyle(item);
    const passedL = [];
    for (const s of P.STYLES) for (const m of levelsOf(s.id)) if (passed(prog, s.id, m)) passedL.push(s.name + " " + m);
    return { task: "song", title: String(item.title || "").slice(0, 100), links: (item.links || []).slice(0, 4), chords: an ? an.chords.slice(0, 30) : [],
      key: an ? an.keyName : "", style: st ? st.name : "", bpm: item.bpm || null, dir: prog.dir || "dem", passed: passedL.slice(-12), web: !!web };
  }
  const chunk = (a, n) => { const out = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; };
  /* Cú's sections -> a chord-only sheet ("Phiên khúc:" then [Am] [Dm] ... four bars a line) */
  function chartOf(ai) {
    if (!ai || !ai.sections || !ai.sections.length) return "";
    const line = cs => chunk(cs, 4).map(l => l.map(c => "[" + c + "]").join(" ")).join("\n");
    const parts = [];
    if (ai.intro && ai.intro.chords && ai.intro.chords.length && !ai.sections.some(s => /intro/i.test(s.name))) parts.push("Intro:\n" + line(ai.intro.chords));
    for (const s of ai.sections) parts.push(String(s.name).replace(/[:\[\]]/g, "").slice(0, 20) + ":\n" + line(s.chords));
    return parts.join("\n\n");
  }
  /* a pattern from Cú only if it fits the style (else the style's own) */
  function aiPattern(ai, kind) {
    const st = ai && P.byName(ai.style); if (!st) return null;
    const t = ai[kind];
    return t && !P.check(t, st.meter, st.sub) ? t : st[kind];
  }
  /* how hard a song is, 1-5: Cú's word if asked, else from the chords (barre chords, hard changes), else unknown */
  function songLevel(item) {
    if (item.ai && item.ai.level) return item.ai.level;
    if (item.tag && item.tag.level) return item.tag.level;
    const an = songInfo(item); if (!an) return null;
    return Math.max(1, Math.min(5, 1 + Math.min(2, an.hard.length) + (an.chords.length > 7 ? 1 : 0) + (an.changes.some(x => x.hard >= 2) ? 1 : 0)));
  }
  /* the song book in an order: "easy" / "hard" by level; "next" = what Cú would practise first: songs already
     started or marked "Có thể học", easy before hard, styles already passed first, unknown level last */
  function sortSongs(items, prog, mode) {
    if (!mode) return items;
    const lv = i => songLevel(i) ?? (mode === "hard" ? 0 : 6);
    if (mode === "easy") return items.slice().sort((a, b) => lv(a) - lv(b));
    if (mode === "hard") return items.slice().sort((a, b) => lv(b) - lv(a));
    const score = i => {
      if (i.kind !== "song") return 100;
      if (i.status === "known") return 90;
      const st = songStyle(i) || (i.tag && P.byName(i.tag.style)), ready = st && levelsOf(st.id).some(m => passed(prog, st.id, m));
      return lv(i) * 3 + ({ can: 0, want: 2, ok: 6 }[i.status] ?? 4) - (i.plan && i.plan.at ? 4 : 0) - (ready ? 2 : 0) + (i.links.length ? 0 : 1);
    };
    return items.slice().sort((a, b) => score(a) - score(b));
  }
  function songPlan(item, prog, items = []) {
    const p = item.plan || {}, st = songStyle(item), steps = [], an = songInfo(item);
    const bpm = item.bpm || (an && an.bpm) || (st ? st.bpm : null);
    if (!st) {
      const g = an && an.style;
      steps.push({ id: "style", title: "Chọn điệu của bài", guess: g ? g.name : null,
        why: (g ? "Hợp âm chỉ gợi ý yếu: " + g.name + " (" + g.why + "). " : "") + "Điệu là nhịp của bài, hợp âm không nói được: nghe bản mẫu (hoặc để Cú nghe video) rồi chọn điệu. Có điệu thì Cú mới chọn đúng bài luyện rải, quạt.", done: false });
    }
    steps.push({ id: "watch", title: "Xem, nghe bản mẫu", why: item.links.length ? "Nghe vài lần, để ý điệu, tone và chỗ chuyển đoạn." : "Thêm một link video hoặc bản thu để nghe.", done: !!p.watch });
    steps.push({ id: "sheet", title: "Dán lời và hợp âm", why: an && an.chartOnly ? "Đã có hợp âm từng đoạn Cú tìm (chưa có lời). Muốn có lời: mở link nguồn, chép cả trang rồi bấm 📋 Dán cả trang (lời chỉ lưu trên máy này)." : "Mở trang hợp âm (link trong bài), chép cả trang rồi bấm 📋 Dán cả trang: app tự tách lời, hợp âm, tone và điệu.", done: !!item.sheet });
    if (st) {
      const kind = prog.dir === "finger" ? [1, 2] : [3, 4];
      const n = [kind[0], kind[1]].find(m => !passed(prog, st.id, m)) || null;
      const split = an && an.sections.some(x => x.name === "Phiên khúc") && an.sections.some(x => x.name === "Điệp khúc");
      steps.push({ id: "rhythm", title: "Luyện điệu " + st.name + (n ? ": " + levelName(st.id, n) : ""), area: st.id, n: n || kind[1],
        why: (n ? "Chấm bằng micro, đạt 85% là qua." : "Đã qua, giữ tay bằng cách ôn lại khi cần.") +
          (split && prog.dir !== "finger" ? " Nếu bản mẫu nhẹ ở phiên khúc và lên ở điệp khúc thì thử rải phiên khúc, quạt điệp khúc; nghe bản mẫu để chắc." : "") +
          (bpm ? " Bài khoảng " + bpm + " BPM." : ""), done: !n });
    }
    if (an && an.hard.length) {
      const capo = an.capo.fret && an.capo.hard < an.hard.length;
      const drill = an.hard.map(c => CHORDS.indexOf(c) + 1).filter(n => n > 0);
      steps.push({ id: "hard", title: capo ? "Kẹp capo ngăn " + an.capo.fret + " (bấm thế " + an.capo.shapeKey + ")" : "Tập hợp âm khó: " + an.hard.join(", "),
        why: capo ? "Bớt hợp âm chặn: " + an.hard.join(", ") + " thành " + an.capo.shapes.filter((c, i) => an.chords[i] && an.hard.includes(an.chords[i])).join(", ") + ". Hoặc giữ tone gốc và tập riêng các thế khó." :
          "Bấm từng thế cho sạch tiếng trước khi ghép vào bài.", capo: capo ? an.capo.fret : 0, drill: drill[0] ? { area: "chord", n: drill[0] } : null,
        done: !!p.hard || (drill.length > 0 && drill.length === an.hard.length && drill.every(n => passed(prog, "chord", n))) });
    }
    const pairs = an ? an.changes.map(x => x.pair) : [];
    steps.push({ id: "changes", title: pairs.length ? "Đổi hợp âm: " + pairs.map(x => x.join(" ↔ ")).join(", ") : "Đổi các cặp hợp âm khó",
      why: "Mỗi cặp 1 phút, đổi đúng phách 1, không nhìn tay. Cặp khó nhất xếp trước.", pairs, done: !!p.changes });
    if (st && an) {
      const slow = Math.max(40, Math.round((bpm || st.bpm) * 0.8 / 5) * 5);
      steps.push({ id: "along", title: "Đệm theo bảng hợp âm ở " + slow + " BPM", bpm: slow,
        why: "Bảng hợp âm chạy theo click, mỗi ô nhịp một hợp âm. Đạt 85% thì tăng dần lên tempo bài.", done: !!(item.along && item.along.best >= 85) });
    }
    if (an && an.key) steps.push({ id: "intro", title: item.tab ? (item.tabGen || item.tabArr ? "Tập đoạn dạo Cú soạn" : item.tabRec ? "Tập intro chép từ bản thu" : "Tập intro của bài") : "Intro: chép từ bản thu, dán tab gốc, hoặc để Cú soạn đoạn dạo", why: item.tab ? "Chơi tab và chấm từng nốt; đạt 85% là xong." + (item.tabRec ? " Tab do máy chép theo tai: nghe lại, nốt sai thì sửa ở ✏️ Soạn tab." : "") : "Bật video ở đoạn intro rồi 🎙 Nghe và chép: Cú chép intro gốc thành tab (có thể sai vài nốt, sửa được). Có tab gốc thì dán vào ô Tab (hoặc mở file Guitar Pro). Hoặc Cú soạn một đoạn dạo trên vòng hợp âm của bài (câu cuối điệp khúc hoặc vòng quen của giọng " + an.keyName + "): không phải intro gốc nhưng luôn khớp hợp âm.", done: (item.tabBest || 0) >= 85 });
    steps.push({ id: "slow", title: "Đệm theo bản mẫu ở 0.75×", why: "Video YouTube trong app: chậm lại, lặp A–B đoạn khó.", done: !!p.slow });
    steps.push({ id: "full", title: "Đệm trọn bài không dừng", why: "Đạt thì Cú chuyển bài sang \"Tạm ổn\".", done: !!p.full || item.status === "ok" || item.status === "known" });
    const related = items.filter(i => i.kind === "lesson" && st && (i.styles || []).includes(st.name)).slice(0, 6);
    const done = steps.filter(s => s.done).length;
    return { style: st, info: an, bpm, steps, next: steps.find(s => !s.done) || null, done, total: steps.length, related };
  }

  /* ---------- today ---------- */
  function todayPlan(prog, items, now = Date.now()) {
    const out = [];
    if (prog.kid) {
      const st = stage(prog, items);
      if (st.cur) out.push({ type: "stage", go: st.cur.go, title: "Chặng " + st.cur.id + ": " + st.cur.name, why: "Mốc qua chặng: " + st.cur.test + "." });
      const h = habits(prog)[0]; if (h && h.drill) out.push({ type: "level", area: h.drill.area, n: h.drill.n, title: "Luyện chỗ hay sai", why: h.tip });
      return out;
    }
    if (!prog.placed) out.push({ type: "placement", title: "Kiểm tra trình độ (10 phút)", why: "Để Cú biết anh/chị đang ở đâu và mở sẵn các cấp đã vững." });
    /* a level passed once on another day: play it again to make it solid */
    const review = Object.entries(prog.levels).filter(([k, r]) => r.passes.length && new Set(r.passes).size < 2 && !r.passes.includes(dayKey(now)))
      .sort((a, b) => a[1].at - b[1].at)[0];
    if (review) { const [a, n] = review[0].split(":"); out.push({ type: "level", area: a, n: +n, title: "Ôn: " + (P.style(a) ? P.style(a).name + " · " : "") + levelName(a, +n), why: "Qua lần hai vào hôm khác là \"vững\"." }); }
    /* the weakest measured skill, in the learner's direction */
    const want = prog.dir === "solo" ? ["scale", "time", "pick"] : prog.dir === "finger" ? ["pick", "time", "scale"] : ["strum", "pick", "time"];
    const weak = want.filter(id => skillV(prog, id) != null).sort((a, b) => skillV(prog, a) - skillV(prog, b))[0] || want[0];
    const songStyles = items.filter(i => i.kind === "song" && (i.status === "can" || i.status === "want")).map(songStyle).filter(Boolean).map(s => s.id);
    const styleOrder = [...new Set(songStyles.concat(["ballad", "slowrock", "bolero", "valse", "bossa", "rumba", "fox"]))];
    const kindLevels = weak === "scale" || weak === "time" && prog.dir === "solo" ? null : weak === "pick" ? [1, 2] : [3, 4, 5];
    let next = null;
    if (kindLevels) for (const a of styleOrder) { const n = kindLevels.find(m => state(prog, a, m) === "open"); if (n) { next = { area: a, n }; break; } }
    if (!next) { const n = [1, 2, 3, 4, 5].find(m => state(prog, "scale", m) === "open"); if (n) next = { area: "scale", n }; }
    /* a soloist past the first scales runs on: arpeggios, chord loops, the pentatonic boxes */
    if (prog.dir === "solo" && (!next || next.area === "scale" && passed(prog, "scale", 2))) { const n = levelsOf("run").find(m => state(prog, "run", m) === "open" && !passed(prog, "run", m)); if (n) next = { area: "run", n }; }
    if (next && !(review && review[0] === key(next.area, next.n)))
      out.push({ type: "level", area: next.area, n: next.n, title: (P.style(next.area) ? P.style(next.area).name + " · " : "") + levelName(next.area, next.n),
        why: skillV(prog, weak) != null ? "Kỹ năng " + SKILLS.find(s => s.id === weak).name.toLowerCase() + " đang thấp nhất (" + skillV(prog, weak) + "/100)." :
          next.area !== "scale" && songStyles.includes(next.area) ? "Điệu của bài anh/chị đang muốn học." : "Bắt đầu từ cấp đang mở." });
    /* rhythm reading: the next open level, when the learner keeps time weakest or every other day while it is unfinished */
    const docN = levelsOf("doc").find(m => state(prog, "doc", m) === "open");
    if (docN && prog.placed && (weak === "time" || new Date(now).getDate() % 2 === 0) && !out.some(x => x.area === "doc"))
      out.push({ type: "level", area: "doc", n: docN, title: "Đọc tiết tấu · " + levelName("doc", docN), why: "Đọc được nốt và dấu lặng thì tự tập bài mới nhanh hơn." });
    /* one song in progress: its next step */
    const songs = items.filter(i => i.kind === "song" && i.status !== "known");
    const rank = i => (i.plan && i.plan.at ? -1 - i.plan.at / 1e13 : 0) + ({ can: 0, want: 1, ok: 2 }[i.status] ?? 3) + (i.links.length ? 0 : 0.5);
    /* the song in progress first; a second one already started (or opened from a file) takes turns with it */
    const ranked = songs.sort((a, b) => rank(a) - rank(b) || (b.links.length - a.links.length));
    ranked.filter((s, k) => k === 0 || s.plan && s.plan.at).slice(0, 2).forEach(song => {
      const sp = songPlan(song, prog, items);
      if (sp.next) out.push({ type: "song", itemId: song.id, step: sp.next.id, title: song.title + ": " + sp.next.title, why: "Bước " + (sp.done + 1) + "/" + sp.total + " của lộ trình bài." });
    });
    return out;
  }

  /* ---------- after a take ---------- */
  function comment(res, ex) {
    const lines = [];
    if (res.pass) lines.push(res.stars === 3 ? "Rất chắc tay, đạt " + res.score + "%." : "Đạt " + res.score + "%, qua cấp này.");
    else if (res.score >= 60) lines.push("Được " + res.score + "%, gần tới rồi (cần 85%).");
    else lines.push("Mới " + res.score + "%. Thử chậm lại 5–10 BPM cho chắc rồi tăng dần.");
    if (Math.abs(res.lean) >= 25) lines.push(res.lean > 0 ? "Tay hay trễ khoảng " + res.lean + " ms: nghe click và gảy sớm hơn một chút." : "Tay hay vội khoảng " + -res.lean + " ms: thả lỏng, chờ click.");
    const missed = res.rows.filter(r => !r.hit);
    if (missed.length) {
      const byTok = {}; missed.forEach(r => byTok[r.tok] = (byTok[r.tok] || 0) + 1);
      const [tok, c] = Object.entries(byTok).sort((a, b) => b[1] - a[1])[0];
      const what = tok === "L" ? "cú quạt lên (L), quạt lên thường nhẹ quá nên micro không nghe" : tok === "B" ? "tiếng bass (B)" : /^[1-6]+$/.test(tok) ? "nốt dây " + tok.split("").join("+") : tok === "Đ" ? "tiếng chặn (Đ)" : tok === "S" ? "cú slap (S)" : tok === "P" ? "cú palm mute (P), palm nhỏ tiếng nên gảy dứt khoát hơn" : tok === "X" ? "cú quạt xuống (X)" : "nốt " + tok;
      lines.push("Sót " + missed.length + " tiếng, nhiều nhất là " + what + (c > 1 ? " (" + c + " lần)" : "") + ".");
    }
    if (res.extra) lines.push("Thừa " + res.extra + " tiếng ngoài mẫu: giữ tay đúng ô, ô \"-\" là nghỉ.");
    if (ex && ex.kind === "clean") {
      const bad = res.rows.filter(r => !r.hit || r.note === false).map(r => r.tok.split(":")[0]);
      return (bad.length ? "Dây " + bad.join(", ") + " chưa vang đúng: ngón đè chưa sát phím, hoặc chạm vào dây bên cạnh. Bấm lại, gảy chậm từng dây." : "Hợp âm vang sạch cả " + res.n + " dây! ") + (res.pass ? "" : " Đạt " + res.score + "%.");
    }
    if (ex && ex.melodic && res.wrongNotes) {
      const w = res.rows.find(r => r.hit && r.note === false);
      lines.push("Sai " + res.wrongNotes + " nốt" + (w ? ", ví dụ ô " + (w.i + 1) + " (" + w.tok.replace(":", " ngăn ") .replace(/^(\d)/, "dây $1") + ")" : "") + ".");
    }
    return lines.join(" ");
  }
  /* one minute of chord changes: one strum per change, counted from the onsets; 30 a minute = 100 */
  function changes(prog, pair, count, now = Date.now()) {
    prog.changes = prog.changes || {};
    const k = pair.join("-"), r = prog.changes[k] || (prog.changes[k] = { best: 0, at: 0 });
    r.best = Math.max(r.best, count); r.at = now;
    skill(prog, "change", Math.min(100, Math.round(count / 30 * 100)), now);
    return r;
  }
  /* tuning: 6 strings in tune; quicker = better (under a minute = 100) */
  function tuned(prog, seconds, now = Date.now()) { skill(prog, "tune", Math.max(40, Math.min(100, Math.round(100 - Math.max(0, seconds - 60) / 3))), now); }
  /* a quiz round: 10 questions -> % right feeds Hoà âm or Luyện tai */
  function quiz(prog, kind, right, total, now = Date.now()) { if (total) skill(prog, kind === "ear" ? "ear" : "harm", Math.round(100 * right / total), now); }
  /* ---------- the grown-up's map: the 7 areas of the plan plus rhythm reading, each with progress and the next thing to do ---------- */
  function adultMap(prog, items = []) {
    const passedOf = (a, L) => L.filter(m => passed(prog, a, m)).length;
    const styles = P.STYLES.map(s => s.id), styleDone = styles.reduce((x, a) => x + passedOf(a, [1, 2, 3, 4, 5]), 0);
    const pickDone = styles.reduce((x, a) => x + passedOf(a, [1, 2]), 0) + passedOf("tech", [5, 6]);
    const tabs = items.filter(i => (i.tabBest || 0) >= 85), soloTabs = tabs.filter(i => (i.styles || []).includes("Solo") || /solo/i.test(i.title));
    const firstOpen = (a, L) => L.find(m => state(prog, a, m) === "open");
    const nextStyle = () => { for (const a of styles) { const m = firstOpen(a, [1, 2, 3, 4, 5]); if (m) return { area: a, n: m }; } return null; };
    const pct = (a, b) => Math.round(100 * Math.min(a, b) / b);
    const rows = [
      { id: "dieu", name: "Điệu đệm", what: "7 điệu × 5 cấp", have: styleDone, of: 35, go: nextStyle() },
      { id: "rai", name: "Rải và đi bass", what: "rải 7 điệu, đổi bass, đi bass", have: pickDone, of: 16, go: (() => { for (const a of styles) { const m = firstOpen(a, [1, 2]); if (m) return { area: a, n: m }; } return !passed(prog, "tech", 5) ? { area: "tech", n: 5 } : { area: "tech", n: 6 }; })() },
      { id: "chuyen", name: "Chuyển kiểu đệm", what: "rải sang quạt, xen kẽ, đổi thế 30 lần/phút", have: passedOf("tech", [1, 2, 3, 4]) + Math.min(2, Object.values(prog.changes || {}).filter(r => r.best >= 30).length), of: 6, go: firstOpen("tech", [1, 2, 3, 4]) ? { area: "tech", n: firstOpen("tech", [1, 2, 3, 4]) } : { changes: true } },
      { id: "intro", name: "Intro và outro", what: "tab chấm từng nốt, đạt 85%", have: tabs.length - soloTabs.length, of: 5, go: { tab: "songs" } },
      { id: "amgiai", name: "Âm giai và thế tay", what: "5 bài âm giai + 5 thế CAGED", have: passedOf("scale", levelsOf("scale")), of: levelsOf("scale").length, go: firstOpen("scale", levelsOf("scale")) ? { area: "scale", n: firstOpen("scale", levelsOf("scale")) } : null },
      { id: "hoaam", name: "Hoà âm và luyện tai", what: "câu đố đạt 80%", have: ((skillV(prog, "harm") || 0) >= 80 ? 1 : 0) + ((skillV(prog, "ear") || 0) >= 80 ? 1 : 0), of: 2, go: { tab: "ear" } },
      { id: "solo", name: "Solo", what: "tab bài solo đạt 85%", have: soloTabs.length, of: 3, go: { tab: "songs" } },
      { id: "doc", name: "Đọc tiết tấu", what: "8 cấp: nốt đen, trắng, tròn, móc đơn, lặng, đảo phách, chấm dôi, móc kép", have: passedOf("doc", levelsOf("doc")), of: levelsOf("doc").length, go: firstOpen("doc", levelsOf("doc")) ? { area: "doc", n: firstOpen("doc", levelsOf("doc")) } : null }
    ];
    rows.forEach(r => { r.pct = pct(r.have, r.of); });
    return rows;
  }

  /* ---------- the 8 stages for beginners (mother, child) ---------- */
  const changeBest = (prog, a, b) => Math.max(((prog.changes || {})[a + "-" + b] || {}).best || 0, ((prog.changes || {})[b + "-" + a] || {}).best || 0);
  const STAGES = [
    { id: 1, name: "Làm quen", goal: "Cầm đàn, tên 6 dây, tự lên dây", test: "Tự lên đủ 6 dây (nút 🎚 Lên dây ở trên cùng)", done: p => !!p.skills.tune, go: { tab: "tuner" } },
    { id: 2, name: "Giữ nhịp tay phải", goal: "Gảy đúng phách, đếm 1-2-3-4", test: "Qua 2 bài nhịp (85%)", done: p => passed(p, "nhi", 1) && passed(p, "nhi", 2), go: { area: "nhi", n: 1 } },
    { id: 3, name: "Chạy nốt", goal: "Mỗi ngón một phím", test: "Qua bài ngón 1-2-3-4", done: p => passed(p, "scale", 1), go: { area: "scale", n: 1 } },
    { id: 4, name: "Giai điệu đơn", goal: "Chơi bài quen trên dây 1, 2, 3", test: "Qua 3 bài giai điệu", done: p => [3, 4, 5].every(m => passed(p, "nhi", m)), go: { area: "nhi", n: 3 } },
    { id: 5, name: "Hợp âm đầu tiên", goal: "Em, Am, C, G, D, E vang đủ dây", test: "6 hợp âm sạch", done: p => [1, 2, 3, 4, 5, 6].every(m => passed(p, "chord", m)), go: { area: "chord", n: 1 } },
    { id: 6, name: "Chuyển hợp âm", goal: "Đổi thế không dừng nhịp", test: "30 lần/phút cho Em-Am, C-G, G-D", done: p => changeBest(p, "Em", "Am") >= 30 && changeBest(p, "C", "G") >= 30 && changeBest(p, "G", "D") >= 30, go: { changes: true } },
    { id: 7, name: "Quạt chả theo điệu", goal: "Quạt đúng mẫu và đúng phách", test: "Quạt Pop, Ballad, Valse, Slow rock, Bolero", done: p => passed(p, "nhi", 6) && ["ballad", "valse", "slowrock", "bolero"].every(a => passed(p, a, 3)), go: { area: "nhi", n: 6 } },
    { id: 8, name: "Đệm hát trọn bài", goal: "Ghép hợp âm, điệu và lời", test: "Một bài Biểu diễn đạt 2 sao", done: (p, items) => (items || []).some(i => i.perf && i.perf.stars >= 2), go: { tab: "songs" } }
  ];
  function stage(prog, items) {
    const done = STAGES.filter(s => s.done(prog, items)).length, cur = STAGES.find(s => !s.done(prog, items)) || null;
    return { done, total: STAGES.length, cur, list: STAGES.map(s => ({ id: s.id, name: s.name, goal: s.goal, test: s.test, go: s.go, done: s.done(prog, items), now: s === cur })) };
  }

  /* ---------- the 15-minute session ---------- */
  function session(prog, items, now = Date.now()) {
    const t = todayPlan(prog, items, now), lv = t.filter(x => x.type === "level"), song = t.find(x => x.type === "song");
    const st = stage(prog, items), kid = !!prog.kid;
    const steps = [{ id: "tune", min: 1, title: "Lên dây", go: { tab: "tuner" } }];
    const review = lv.find(x => /^Ôn/.test(x.title)) || (habits(prog)[0] && habits(prog)[0].drill ? Object.assign({ title: "Luyện chỗ hay sai" }, habits(prog)[0].drill) : null);
    steps.push(Object.assign({ id: "warm", min: 3, title: "Khởi động: " + (review ? review.title : kid ? "gảy dây buông theo phách" : "ngón 1-2-3-4") }, review ? { go: review.tab ? { tab: review.tab } : { area: review.area, n: review.n } } : { go: kid ? { area: "nhi", n: 1 } : { area: "scale", n: 1 } }));
    const main = kid && st.cur ? Object.assign({ title: "Chặng " + st.cur.id + ": " + st.cur.name }, { go: st.cur.go }) : lv.find(x => !/^Ôn/.test(x.title)) ? { title: lv.find(x => !/^Ôn/.test(x.title)).title, go: { area: lv.find(x => !/^Ôn/.test(x.title)).area, n: lv.find(x => !/^Ôn/.test(x.title)).n } } : { title: "Một phút đổi thế", go: { changes: true } };
    steps.push({ id: "new", min: 6, title: "Bài mới: " + main.title, go: main.go });
    steps.push({ id: "song", min: 4, title: song ? song.title : "Chơi một bài hát cho vui", go: song ? { song: song.itemId } : { tab: "songs" } });
    steps.push({ id: "wrap", min: 1, title: "Cú tổng kết" });
    return steps;
  }
  /* what Cú says at the end of a session (rule-based; the AI may rewrite it) */
  function wrapUp(prog, sinceMs, now = Date.now()) {
    const L = (prog.log || []).filter(x => x.at >= sinceMs);
    const mins = Math.round(((prog.days[dayKey(now)] || 0)) / 60);
    if (!L.length) return "Hôm nay tập " + mins + " phút. Lần sau chơi ít nhất một bài có chấm điểm để Cú theo dõi tiến bộ nhé.";
    const best = L.slice().sort((a, b) => b.score - a.score)[0], h = habits(prog)[0];
    return "Hôm nay tập " + mins + " phút, " + L.length + " lần chơi, tốt nhất " + best.score + "% (" + (best.area === "scale" ? "âm giai" : best.area) + "). " +
      (h ? "Buổi sau tập riêng: " + h.tip : "Buổi sau tăng thêm 5 BPM cho bài đã qua.") + " Nhớ nghỉ tay nếu đầu ngón đau.";
  }

  /* ---------- Hỏi Cú: rule-based answers (used when the AI is not available) ---------- */
  const ASK = [
    { id: "today", q: "Hôm nay tập gì?" }, { id: "late", q: "Sao tay hay lệch nhịp?" }, { id: "buzz", q: "Tập gì để hết rè?" },
    { id: "song", q: "Bài nào hợp với mình?" }, { id: "fast", q: "Làm sao đánh nhanh hơn?" }
  ];
  function answer(prog, qid, items = []) {
    const h = habits(prog), weak = SKILLS.filter(s => skillV(prog, s.id) != null).sort((a, b) => skillV(prog, a.id) - skillV(prog, b.id))[0];
    if (qid === "today") { const t = todayPlan(prog, items); return t.length ? "Hôm nay: " + t.map(x => x.title).join("; ") + "." : "Ôn lại một điệu đã qua rồi đệm một bài cho vui."; }
    if (qid === "late") { const x = h.find(y => y.id === "late" || y.id === "early"); return x ? x.text + " " + x.tip : "Nhịp đang ổn. Muốn chắc hơn: bật metronome, gõ chân theo phách, đếm thành tiếng khi đánh."; }
    if (qid === "buzz") { const x = h.find(y => /^string/.test(y.id)); return (x ? x.text + " " : "") + "Ngón đè sát phím (gần thanh sắt), dựng ngón cong, móng tay cắt ngắn, ngón cái sau cần đàn. Tập ở Luyện → Hợp âm sạch, gảy từng dây."; }
    if (qid === "song") { const st = items.filter(i => i.kind === "song" && i.status === "can").map(i => i.title).slice(0, 3); return st.length ? "Các bài đang ở mức \"Có thể học\": " + st.join(", ") + ". Chọn bài có điệu anh/chị đã qua cấp quạt." : "Chọn bài có điệu đã qua cấp quạt chậm, tone dễ (C, G, Am, Em) hoặc dùng capo."; }
    if (qid === "fast") return "Tăng tốc từng bước: chơi đạt 85% thì +5 BPM (Công cụ, Nhịp, Tập tăng tốc). Tay thả lỏng, gảy nhỏ biên độ." + (weak ? " Kỹ năng thấp nhất lúc này: " + weak.name.toLowerCase() + "." : "");
    return "Cú chưa có câu trả lời sẵn cho câu này. Khi có mạng và AI, Cú sẽ trả lời chi tiết hơn.";
  }
  /* the compact brief the AI gets: no name, no audio */
  function brief(prog, items = [], extra = {}) {
    const sk = {}; SKILLS.forEach(s => { const v = skillV(prog, s.id); if (v != null) sk[s.id] = v; });
    const st = stage(prog, items);
    return Object.assign({ app: "guitar", adult: !prog.kid, dir: prog.dir, skills: sk, stage: prog.kid ? st.done + "/8" : undefined,
      today: todayPlan(prog, items).map(x => x.title).slice(0, 3), habits: habits(prog).map(h => h.text).slice(0, 3),
      streak: streak(prog), minutesToday: Math.round((prog.days[dayKey()] || 0) / 60),
      songs: { ok: items.filter(i => i.kind === "song" && (i.status === "ok" || i.status === "known")).length, learning: items.filter(i => i.kind === "song" && i.status === "can").length } }, extra);
  }
  /* ---------- briefs for Cú AI (numbers only: no sound, no name, no lyrics, no song title) ---------- */
  const cut = (s, n) => String(s || "").slice(0, n);
  function skillsBrief(prog) { const sk = {}; SKILLS.forEach(s => { const v = skillV(prog, s.id); if (v != null) sk[s.id] = v; }); return sk; }
  /* one graded take: what was played, the tempo, per bar and per stroke kind, drift, and the last scores of the same exercise */
  function takeBrief(prog, ex, res, an, extra = {}) {
    const recent = (prog.log || []).filter(x => ex.area && x.area === ex.area && x.n === ex.n).slice(-6, -1).map(x => x.score);
    return Object.assign({ app: "guitar", adult: !prog.kid, dir: prog.dir,
      review: { what: cut(ex.name, 60), pattern: ex.melodic ? undefined : cut(ex.text, 80), notes: ex.melodic ? ex.notes.length : undefined,
        meter: ex.meter, sub: ex.sub, bpm: res.bpm || null, levelBpm: ex.bpm || null, score: res.score, ok: res.ok, n: res.n, miss: res.miss, extra: res.extra,
        lean: res.lean, wrongNotes: res.wrongNotes || 0, drift: an ? an.drift : 0,
        bars: an ? an.bars.slice(0, 16).map(b => [b.bar + 1, b.score, b.lean, b.miss]) : [],
        kinds: an ? an.byKind.map(k => [k.cls, k.n, k.miss, k.lean]) : [], recent },
      skills: skillsBrief(prog) }, extra);
  }
  /* one song: key, style, tempo, chords, hard chords, capo, changes, section loops, and what the learner can already play */
  function songBrief(prog, item, an) {
    const st = songStyle(item);
    const lv = st ? levelsOf(st.id).filter(m => passed(prog, st.id, m)) : [];
    return { app: "guitar", adult: !prog.kid, dir: prog.dir,
      song: { key: an.keyName, style: st ? st.name : null, styleGuess: !st && an.style ? an.style.name : undefined, bpm: item.bpm || an.bpm || null, meter: an.meter,
        chords: an.chords.slice(0, 14), hard: an.hard, capo: an.capo.fret ? { fret: an.capo.fret, shapes: an.capo.shapeKey } : null,
        changes: an.changes.map(x => x.pair.join("-")), sections: an.sections.slice(0, 5).map(x => x.name + ": " + x.loop.slice(0, 6).join(" ")),
        passedLevels: lv, status: item.status, along: item.along ? item.along.best : null },
      skills: skillsBrief(prog) };
  }
  /* the hub's summary of one learner (parent corner) */
  function summary(prog, items, childId, now = Date.now()) {
    const st = stage(prog, items), week = Object.entries(prog.days).filter(([d]) => now - new Date(d).getTime() < 7 * DAY).reduce((a, [, v]) => a + v, 0);
    return { childId, minutesToday: Math.round((prog.days[dayKey(now)] || 0) / 60), minutesWeek: Math.round(week / 60), streak: streak(prog, now),
      done: st.done, total: st.total, label: st.cur ? "Chặng " + st.cur.id + ": " + st.cur.name : "Xong 8 chặng", next: st.cur ? st.cur.test : "", weak: habits(prog).map(h => h.text.split(" (")[0].split(":")[0]).slice(0, 3) };
  }
  /* weekly note for the learner (and parents) */
  function weekNote(prog, now = Date.now()) {
    const days = Object.entries(prog.days).filter(([d]) => now - new Date(d).getTime() < 7 * DAY), mins = Math.round(days.reduce((a, [, v]) => a + v, 0) / 60);
    const L = (prog.log || []).filter(x => now - x.at < 7 * DAY), passes = Object.values(prog.levels).filter(r => r.passes.some(d => now - new Date(d).getTime() < 7 * DAY)).length;
    return "7 ngày qua: tập " + days.length + " ngày, " + mins + " phút, " + L.length + " lần chơi có chấm, qua " + passes + " cấp." + (habits(prog)[0] ? " Cần chú ý: " + habits(prog)[0].text : "");
  }
  const api = { takeBrief, songBrief, songInfo, songAsk, chartOf, aiPattern, songLevel, sortSongs, logTake, adultMap, NHI, STAGES, stage, session, wrapUp, ASK, answer, brief, summary, weekNote, habits, CHORDS, quiz, SKILLS, levelsOf, changes, tuned, QUESTIONS, SELF, DIRS, dayKey, newProg, key, state, passed, solid, exercise, levelName, skill, skillV, stale, record, addTime, streak, place, chordPairs, songStyle, songPlan, todayPlan, comment };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
