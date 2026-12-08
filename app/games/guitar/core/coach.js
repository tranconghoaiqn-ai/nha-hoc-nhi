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
  const M = (typeof GMusic !== "undefined") ? GMusic : require("./music.js");
  const T = (typeof GTheory !== "undefined") ? GTheory : require("./theory.js");
  /* clean chords: pluck each string of the shape, the app hears which one buzzes or is muted */
  const CHORDS = ["Em", "Am", "C", "G", "D", "E", "Dm", "A", "F", "Bm"];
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
  const AREAS = () => P.STYLES.map(s => s.id).concat("scale", "tech", "chord");
  const key = (area, n) => area + ":" + n;
  const rec = (prog, area, n) => prog.levels[key(area, n)] || null;
  const passed = (prog, area, n) => { const r = rec(prog, area, n); return !!(r && r.passes && r.passes.length); };
  const solid = (prog, area, n) => { const r = rec(prog, area, n); return !!(r && r.passes && new Set(r.passes).size >= 2); };
  function needs(area, n) {
    if (area === "tech" || area === "chord") return [];
    if (area === "scale") return n > 1 ? [n - 1] : [];
    return { 1: [], 2: [1], 3: [], 4: [3], 5: [2, 4] }[n] || [];
  }
  function state(prog, area, n) {
    if (solid(prog, area, n)) return "solid";
    if (passed(prog, area, n)) return "pass";
    return needs(area, n).every(m => passed(prog, area, m)) ? "open" : "lock";
  }
  /* what one level asks for: pattern (or notes), tempo, meter */
  function exercise(prog, area, n) {
    if (area === "chord") {
      const c = CHORDS[n - 1]; if (!c) return null;
      return { area, n, melodic: true, name: "Hợp âm " + c + " (gảy từng dây)", chord: c, notes: T.shapeTab(c), bpm: 50, meter: 4, sub: 1, kind: "clean" };
    }
    if (area === "tech") {
      const t = P.TECH[n - 1]; if (!t) return null;
      if (t.melodic) return { area, n, melodic: true, name: t.name, notes: t.notes, bpm: t.bpm, meter: 4, sub: 1, kind: "bass" };
      return { area, n, melodic: false, name: t.name, kind: t.id === "rai-quat" || t.id === "rumba-xen" ? "change" : "strum", text: t.text, slots: P.parse(t.text), meter: t.meter, sub: t.sub, bpm: t.bpm, bars: 4 };
    }
    if (area === "scale") {
      const s = P.SCALES[n - 1]; if (!s) return null;
      return { area, n, melodic: true, name: s.name, notes: s.notes, bpm: s.bpm, meter: 4, sub: 1, kind: "scale" };
    }
    const st = P.style(area), L = P.LEVELS[n - 1]; if (!st || !L) return null;
    const custom = (prog.custom || {})[area] || {};
    const text = custom[L.kind] || st[L.kind];
    return { area, n, melodic: false, name: st.name + " · " + L.name, style: st, kind: L.kind === "adv" ? "strum" : L.kind,
      text, slots: P.parse(text), meter: st.meter, sub: st.sub, bpm: Math.round(st.bpm * L.speed), bars: 4 };
  }
  const levelName = (area, n) => area === "scale" ? (P.SCALES[n - 1] || {}).name : area === "tech" ? (P.TECH[n - 1] || {}).name : area === "chord" ? CHORDS[n - 1] : (P.LEVELS[n - 1] || {}).name;
  const range = n => Array.from({ length: n }, (_, i) => i + 1);
  const levelsOf = area => area === "tech" ? range(P.TECH.length) : area === "scale" ? range(P.SCALES.length) : area === "chord" ? range(CHORDS.length) : [1, 2, 3, 4, 5];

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
    let newDay = false;
    if (counted && res.pass && !r.passes.includes(dayKey(now))) { r.passes.push(dayKey(now)); newDay = true; }
    const ex = exercise(prog, area, n);
    skill(prog, ex ? ex.kind : "time", res.score, now);
    /* timing alone feeds "Giữ nhịp" */
    const timing = res.n ? Math.round(100 * res.rows.filter(x => x.hit && Math.abs(x.dev) <= 60).length / res.n) : 0;
    skill(prog, "time", timing, now);
    addTime(prog, seconds, now);
    const unlocked = before.filter(kk => { const [a, m] = kk.split(":"); return state(prog, a, +m) !== "lock"; });
    return { firstPass: newDay && !wasPassed, solidNow: newDay && wasPassed && solid(prog, area, n), unlocked };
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
  function songPlan(item, prog, items = []) {
    const p = item.plan || {}, st = songStyle(item), steps = [];
    if (!st) steps.push({ id: "style", title: "Chọn điệu của bài", why: "Cú cần biết điệu để chọn bài luyện rải, quạt phù hợp.", done: false });
    steps.push({ id: "watch", title: "Xem, nghe bản mẫu", why: item.links.length ? "Nghe vài lần, để ý điệu, tone và chỗ chuyển đoạn." : "Thêm một link video hoặc bản thu để nghe.", done: !!p.watch });
    if (st) {
      const kind = prog.dir === "finger" ? [1, 2] : [3, 4];
      const n = [kind[0], kind[1]].find(m => !passed(prog, st.id, m)) || null;
      steps.push({ id: "rhythm", title: "Luyện điệu " + st.name + (n ? ": " + levelName(st.id, n) : ""), area: st.id, n: n || kind[1],
        why: n ? "Chấm bằng micro, đạt 85% là qua." : "Đã qua, giữ tay bằng cách ôn lại khi cần.", done: !n });
    }
    steps.push({ id: "sheet", title: "Dán lời và hợp âm", why: "Lấy từ trang hợp âm (link trong bài), dán vào ô Lời và hợp âm.", done: !!(item.sheet && M.chordsOf(M.parseSheet(item.sheet)).length) });
    const pairs = item.sheet ? chordPairs(item.sheet) : [];
    steps.push({ id: "changes", title: pairs.length ? "Đổi hợp âm: " + pairs.map(x => x.join(" ↔ ")).join(", ") : "Đổi các cặp hợp âm khó",
      why: "Mỗi cặp 1 phút theo metronome chậm, đổi đúng phách 1, không nhìn tay.", pairs, done: !!p.changes });
    steps.push({ id: "slow", title: "Đệm theo bản mẫu ở 0.75×", why: "Video YouTube trong app: chậm lại, lặp A–B đoạn khó.", done: !!p.slow });
    steps.push({ id: "full", title: "Đệm trọn bài không dừng", why: "Đạt thì Cú chuyển bài sang \"Tạm ổn\".", done: !!p.full || item.status === "ok" || item.status === "known" });
    const related = items.filter(i => i.kind === "lesson" && st && (i.styles || []).includes(st.name)).slice(0, 6);
    const done = steps.filter(s => s.done).length;
    return { style: st, steps, next: steps.find(s => !s.done) || null, done, total: steps.length, related };
  }

  /* ---------- today ---------- */
  function todayPlan(prog, items, now = Date.now()) {
    const out = [];
    if (!prog.placed) out.push({ type: "placement", title: "Kiểm tra trình độ (10 phút)", why: "Để Cú biết anh/chị đang ở đâu và mở sẵn các cấp đã vững." });
    /* a level passed once on another day: play it again to make it solid */
    const review = Object.entries(prog.levels).filter(([k, r]) => r.passes.length && new Set(r.passes).size < 2 && !r.passes.includes(dayKey(now)))
      .sort((a, b) => a[1].at - b[1].at)[0];
    if (review) { const [a, n] = review[0].split(":"); out.push({ type: "level", area: a, n: +n, title: "Ôn: " + (a === "scale" ? "" : P.style(a).name + " · ") + levelName(a, +n), why: "Qua lần hai vào hôm khác là \"vững\"." }); }
    /* the weakest measured skill, in the learner's direction */
    const want = prog.dir === "solo" ? ["scale", "time", "pick"] : prog.dir === "finger" ? ["pick", "time", "scale"] : ["strum", "pick", "time"];
    const weak = want.filter(id => skillV(prog, id) != null).sort((a, b) => skillV(prog, a) - skillV(prog, b))[0] || want[0];
    const songStyles = items.filter(i => i.kind === "song" && (i.status === "can" || i.status === "want")).map(songStyle).filter(Boolean).map(s => s.id);
    const styleOrder = [...new Set(songStyles.concat(["ballad", "slowrock", "bolero", "valse", "bossa", "rumba", "fox"]))];
    const kindLevels = weak === "scale" || weak === "time" && prog.dir === "solo" ? null : weak === "pick" ? [1, 2] : [3, 4, 5];
    let next = null;
    if (kindLevels) for (const a of styleOrder) { const n = kindLevels.find(m => state(prog, a, m) === "open"); if (n) { next = { area: a, n }; break; } }
    if (!next) { const n = [1, 2, 3, 4, 5].find(m => state(prog, "scale", m) === "open"); if (n) next = { area: "scale", n }; }
    if (next && !(review && review[0] === key(next.area, next.n)))
      out.push({ type: "level", area: next.area, n: next.n, title: (next.area === "scale" ? "" : P.style(next.area).name + " · ") + levelName(next.area, next.n),
        why: skillV(prog, weak) != null ? "Kỹ năng " + SKILLS.find(s => s.id === weak).name.toLowerCase() + " đang thấp nhất (" + skillV(prog, weak) + "/100)." :
          next.area !== "scale" && songStyles.includes(next.area) ? "Điệu của bài anh/chị đang muốn học." : "Bắt đầu từ cấp đang mở." });
    /* one song in progress: its next step */
    const songs = items.filter(i => i.kind === "song" && i.status !== "known");
    const rank = i => (i.plan && i.plan.at ? -1 - i.plan.at / 1e13 : 0) + ({ can: 0, want: 1, ok: 2 }[i.status] ?? 3) + (i.links.length ? 0 : 0.5);
    const song = songs.sort((a, b) => rank(a) - rank(b) || (b.links.length - a.links.length))[0];
    if (song) { const sp = songPlan(song, prog, items); if (sp.next) out.push({ type: "song", itemId: song.id, step: sp.next.id, title: song.title + ": " + sp.next.title, why: "Bước " + (sp.done + 1) + "/" + sp.total + " của lộ trình bài." }); }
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
  const api = { CHORDS, quiz, SKILLS, levelsOf, changes, tuned, QUESTIONS, SELF, DIRS, dayKey, newProg, key, state, passed, solid, exercise, levelName, skill, skillV, stale, record, addTime, streak, place, chordPairs, songStyle, songPlan, todayPlan, comment };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
