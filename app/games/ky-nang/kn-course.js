"use strict";
/* Sân Kỹ Năng: one child's progress and Cú's rules. No DOM: loads in the page and in Node tests.
   - Cú bảo: 5 levels; a level opens when the one before has 2 stars (70% right).
   - Nhảy cùng Cú: a dance opens when the one before was danced whole with 2 stars; "cả bài" opens when every phrase
     of the dance has a star. Without a camera the child still dances: it counts as played, with no stars.
   - Bếp Nhí: every recipe is open; the pretend kitchen first, then cooking for real with a grown-up.
   - English: every word heard is counted; a word is "learned" when the child got it right twice on two different
     days (did the move, put the right food in the bowl, said it). Words heard but not learned come back first.
   Stars: 3 = 90%, 2 = 70%, 1 = 40%. */
const KNCourse = (() => {
  const C = typeof KNContent !== "undefined" ? KNContent : require("./kn-content.js");
  const C2 = typeof KNContent2 !== "undefined" ? KNContent2 : require("./kn-content2.js");
  const C3 = typeof KNContent3 !== "undefined" ? KNContent3 : require("./kn-content3.js");
  const CP = typeof KNPop !== "undefined" ? KNPop : require("./kn-pop.js");
  const DAY = 864e5;
  const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const newKid = (name = "") => fix({ name, sec: {}, days: [], stars: 0, words: {}, simon: {}, dance: {}, cook: {}, log: [], created: Date.now() });
  const starsOf = acc => acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : acc >= 0.4 ? 1 : 0;
  const danceStars = s => s >= 0.78 ? 3 : s >= 0.6 ? 2 : s >= 0.35 ? 1 : 0;
  function fix(k) { for (const f of ["words", "simon", "dance", "cook", "sec", "yoga", "moves", "chores", "safe", "polite", "shop", "hunt", "care", "shapes", "feel", "sci", "echo", "clap", "pop"]) if (!k[f] || typeof k[f] !== "object") k[f] = {}; if (!Array.isArray(k.days)) k.days = []; if (!Array.isArray(k.log)) k.log = []; if (!Array.isArray(k.books)) k.books = []; if (!Array.isArray(k.gallery)) k.gallery = []; k.stars = k.stars || 0; return k; }

  /* ---------- words ---------- */
  function word(k, key, ok = false, now = Date.now()) {
    if (!C.WORDS[key]) return;
    const w = k.words[key] || (k.words[key] = { n: 0, ok: 0, okDays: [], at: 0 });
    w.n++; w.at = now;
    if (ok) { w.ok++; const d = dayKey(now); if (!w.okDays.includes(d)) { w.okDays.push(d); if (w.okDays.length > 5) w.okDays.shift(); } }
  }
  const learned = (k, key) => { const w = k.words[key]; return !!w && w.okDays.length >= 2; };
  const learnedList = k => Object.keys(k.words).filter(x => learned(k, x));
  const heardList = k => Object.keys(k.words).filter(x => !learned(k, x));

  /* ---------- Cú bảo ---------- */
  const simonOpen = (k, lv) => lv === 1 || ((k.simon[lv - 1] || {}).best || 0) >= 2;
  function simonDone(k, lv, results, now = Date.now()) {
    const right = results.filter(r => r.ok).length, acc = results.length ? right / results.length : 0, stars = starsOf(acc);
    const s = k.simon[lv] || (k.simon[lv] = { best: 0, plays: 0, at: 0, miss: {} });
    s.plays++; s.at = now;
    for (const r of results) {
      const m = C.move(r.move); if (m) for (const w of m.words) word(k, w, r.ok, now);
      if (!r.ok) s.miss[r.move] = (s.miss[r.move] || 0) + 1;
    }
    if (stars > s.best) { k.stars += stars - s.best; s.best = stars; }
    log(k, "simon", lv, acc, now);
    return { acc, stars, best: s.best, opened: stars >= 2 && lv < C.SIMON.length ? lv + 1 : 0 };
  }
  /* moves that the child missed most, for Cú to ask again */
  function simonWeak(k) {
    const m = {}; for (const s of Object.values(k.simon)) for (const [id, n] of Object.entries(s.miss || {})) m[id] = (m[id] || 0) + n;
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
  }

  /* ---------- Nhảy cùng Cú ---------- */
  const dRec = (k, id) => k.dance[id] || (k.dance[id] = { ph: {}, full: 0, plays: 0, at: 0, nocam: 0 });
  const danceOpen = (k, id) => { const i = C.DANCES.findIndex(d => d.id === id); return i === 0 || (i > 0 && ((k.dance[C.DANCES[i - 1].id] || {}).full || 0) >= 2); };
  const fullOpen = (k, id) => { const d = C.dance(id); return !!d && d.phrases.every((_, i) => ((k.dance[id] || { ph: {} }).ph[i] || 0) >= 1); };
  /* part = phrase index, or "full"; score 0..1 (average match on the beats); null = danced without a camera */
  function danceDone(k, id, part, score, words = [], now = Date.now()) {
    const d = C.dance(id); if (!d) return { stars: 0 };
    const r = dRec(k, id); r.plays++; r.at = now;
    for (const w of words) word(k, w, score != null && score >= 0.5, now);
    if (score == null) { r.nocam++; log(k, "dance", id, null, now); return { stars: 0 }; }
    const stars = danceStars(score);
    if (part === "full") { if (stars > r.full) { k.stars += stars - r.full; r.full = stars; } }
    else { const b = r.ph[part] || 0; if (stars > b) { k.stars += stars - b; r.ph[part] = stars; } }
    log(k, "dance", id + ":" + part, score, now);
    return { stars, fullOpen: fullOpen(k, id) };
  }

  /* ---------- Bếp Nhí ---------- */
  const cRec = (k, id) => k.cook[id] || (k.cook[id] = { pretend: 0, cooked: 0, at: 0 });
  /* the pretend kitchen: tries = taps before the right food, per ingredient */
  function pretendDone(k, id, results, now = Date.now()) {
    const r = cRec(k, id), right = results.filter(x => x.ok).length, acc = results.length ? right / results.length : 0, stars = starsOf(acc);
    for (const x of results) word(k, x.w, x.ok, now);
    if (stars > r.pretend) { k.stars += stars - r.pretend; r.pretend = stars; }
    r.at = now; log(k, "pretend", id, acc, now);
    return { acc, stars };
  }
  function cooked(k, id, words = [], now = Date.now()) {
    const r = cRec(k, id); r.cooked++; r.at = now;
    for (const w of words) word(k, w, true, now);
    if (r.cooked === 1) k.stars += 3;
    log(k, "cook", id, 1, now);
    return { first: r.cooked === 1 };
  }

  function log(k, p, what, score, now) { k.log.unshift({ p, what, score: score == null ? null : Math.round(score * 100) / 100, at: now }); k.log.length = Math.min(k.log.length, 40); mark(k, now); }

  /* ---------- Yoga thú: per pose the share of the hold time reached (0..1) ---------- */
  const yogaOpen = (k, lv) => lv === 1 || ((k.yoga[lv - 1] || {}).best || 0) >= 2;
  function yogaDone(k, lv, results, now = Date.now()) {
    const done = results.filter(r => r.held >= 1).length, acc = results.length ? results.reduce((a, r) => a + Math.min(1, r.held), 0) / results.length : 0;
    const cam = results.some(r => r.held != null);
    const y = k.yoga[lv] || (k.yoga[lv] = { best: 0, plays: 0, at: 0 }); y.plays++; y.at = now;
    for (const r of results) { const p = C2.yoga(r.id); if (p) for (const w of p.words) word(k, w, r.held >= 1 || !cam, now); }
    word(k, "breathe", true, now);
    const stars = cam ? starsOf(acc) : 0;
    if (stars > y.best) { k.stars += stars - y.best; y.best = stars; }
    log(k, "yoga", lv, cam ? acc : null, now);
    return { stars, done, acc, opened: stars >= 2 && lv < C2.YLEVELS.length ? lv + 1 : 0 };
  }
  /* ---------- Thử thách vận động: a personal record per challenge; stars from the goals ---------- */
  function moveDone(k, id, value, now = Date.now()) {
    const ch = C2.challenge(id); if (!ch) return {};
    const m = k.moves[id] || (k.moves[id] = { best: 0, plays: 0, stars: 0, hist: [] });
    const record = value > m.best; if (record) m.best = value;
    m.plays++; m.hist.unshift({ v: value, at: now }); m.hist.length = Math.min(m.hist.length, 10);
    const stars = ch.goal.filter(g => value >= g).length;
    if (stars > m.stars) { k.stars += stars - m.stars; m.stars = stars; }
    for (const w of ch.words) word(k, w, value >= ch.goal[0], now);
    if (value >= 1) for (let i = 1; i <= Math.min(value, 10); i++) { const nw = C.NUM[i]; if (C.WORDS[nw]) word(k, nw, true, now); }
    log(k, "move", id, Math.min(1, value / ch.goal[2]), now);
    return { stars, record, best: m.best, first: m.plays === 1 };
  }
  /* ---------- Siêu nhân việc nhà: missions a parent confirmed, per day ---------- */
  function choreDone(k, id, now = Date.now()) {
    const ch = C2.chore(id); if (!ch) return {};
    const d = dayKey(now), list = k.chores[d] || (k.chores[d] = []);
    if (list.includes(id)) return { again: true };
    list.push(id); k.stars += 1;
    for (const w of ch.words) word(k, w, true, now);
    const keys = Object.keys(k.chores).filter(x => /^\d{4}-/.test(x)).sort(); while (keys.length > 60) delete k.chores[keys.shift()];
    log(k, "chore", id, 1, now);
    return { today: list.length };
  }
  /* missions confirmed in the 7 days up to now: [{ day, ids }] oldest first */
  function choreWeek(k, now = Date.now()) { const out = []; for (let i = 6; i >= 0; i--) { const d = dayKey(now - i * DAY); out.push({ day: d, ids: (k.chores[d] || []).slice() }); } return out; }
  /* ---------- An toàn và lễ phép ---------- */
  function safeDone(k, part, results, now = Date.now()) {
    const rec = part === "polite" ? k.polite : k.safe, right = results.filter(r => r.ok).length, acc = results.length ? right / results.length : 0, stars = starsOf(acc);
    for (const r of results) { const it = (part === "polite" ? C2.POLITE : C2.SAFETY).find(x => x.id === r.id); if (it) for (const w of it.words) word(k, w, r.ok, now); }
    if (stars > (rec.best || 0)) { k.stars += stars - (rec.best || 0); rec.best = stars; }
    rec.plays = (rec.plays || 0) + 1; rec.at = now;
    log(k, part, "all", acc, now);
    return { stars, acc };
  }
  /* ---------- Bé đi chợ ---------- */
  const shopOpen = (k, lv) => lv === 1 || ((k.shop[lv - 1] || {}).best || 0) >= 2;
  function shopDone(k, lv, results, now = Date.now()) {
    const right = results.filter(r => r.ok).length, acc = results.length ? right / results.length : 0, stars = starsOf(acc);
    const s = k.shop[lv] || (k.shop[lv] = { best: 0, plays: 0 }); s.plays++; s.at = now;
    for (const r of results) for (const w of r.words || []) word(k, w, r.ok, now);
    word(k, "money", true, now); word(k, "thousand", right > 0, now);
    if (stars > s.best) { k.stars += stars - s.best; s.best = stars; }
    log(k, "shop", lv, acc, now);
    return { stars, acc, opened: stars >= 2 && lv < C2.SHOP.length ? lv + 1 : 0 };
  }
  /* ---------- Kể chuyện cùng Cú: the child's books (10 newest) ---------- */
  function bookDone(k, b, now = Date.now()) {
    k.books.unshift({ hero: b.hero, place: b.place, thing: b.thing, choice: b.choice, extra: (b.extra || []).slice(0, 5).map(x => String(x).slice(0, 300)), at: now });
    k.books.length = Math.min(k.books.length, 10);
    const first = k.books.length === 1; if (first) k.stars += 3;
    for (const p of C2.story(b.hero, b.place, b.thing, b.choice).pages) for (const w of p.words) word(k, w, true, now);
    log(k, "story", b.hero, 1, now);
    return { first };
  }

  /* ---------- đợt 3 ---------- */
  const levelRec = (o, lv) => o[lv] || (o[lv] = { best: 0, plays: 0 });
  function bestUp(k, rec, stars) { if (stars > (rec.best || 0)) { k.stars += stars - (rec.best || 0); rec.best = stars; } }
  const huntOpen = (k, lv) => lv === 1 || ((k.hunt[lv - 1] || {}).best || 0) >= 2;
  /* results: [{ w, ok }] ok = found (not skipped) */
  function huntDone(k, lv, results, now = Date.now()) {
    const acc = results.length ? results.filter(r => r.ok).length / results.length : 0, stars = starsOf(acc), h = levelRec(k.hunt, lv);
    h.plays++; h.at = now; bestUp(k, h, stars);
    for (const r of results) word(k, r.w, r.ok, now);
    log(k, "hunt", lv, acc, now);
    return { stars, opened: stars >= 2 && lv < C3.HUNT.length ? lv + 1 : 0 };
  }
  /* a routine done today (once a day counts): 1 star; the first time ever 2 more */
  function careDone(k, id, now = Date.now()) {
    const c = C3.care(id); if (!c) return {};
    const rec = k.care[id] || (k.care[id] = { days: [], times: 0 }), d = dayKey(now);
    if (rec.days.includes(d)) return { again: true, streak: dayStreak(rec.days, now) };
    rec.days.push(d); rec.days = rec.days.slice(-60); rec.times++;
    const first = rec.times === 1; k.stars += first ? 3 : 1;
    for (const st of c.steps) for (const w of st.words) word(k, w, true, now);
    log(k, "care", id, 1, now);
    return { first, streak: dayStreak(rec.days, now) };
  }
  /* days in a row up to today */
  function dayStreak(days, now = Date.now()) { let n = 0; while (days.includes(dayKey(now - n * DAY))) n++; return n; }
  const shapeStars = sc => sc >= 0.8 ? 3 : sc >= 0.6 ? 2 : sc >= 0.4 ? 1 : 0;
  function shapeDone(k, id, score, now = Date.now()) {
    const s = C3.shape(id); if (!s) return {};
    const rec = k.shapes[id] || (k.shapes[id] = { best: 0, plays: 0 }), stars = shapeStars(score);
    rec.plays++; bestUp(k, rec, stars); word(k, s.word, stars >= 2, now);
    log(k, "shape", id, score, now);
    return { stars };
  }
  /* a drawing kept in the gallery (6 newest, small JPEG data URLs) */
  function artSave(k, img, prompt, now = Date.now()) {
    if (typeof img !== "string" || !img.startsWith("data:image/") || img.length > 120000) return { saved: false };
    k.gallery.unshift({ img, prompt: prompt ? String(prompt).slice(0, 80) : "", at: now }); k.gallery.length = Math.min(k.gallery.length, 6);
    const first = !k.feel.drew; if (first) { k.feel.drew = 1; k.stars += 2; }
    log(k, "draw", "free", 1, now);
    return { saved: true, first };
  }
  function feelDone(k, results, now = Date.now()) {
    const acc = results.length ? results.filter(r => r.ok).length / results.length : 0, stars = starsOf(acc), rec = k.feel.quiz || (k.feel.quiz = { best: 0, plays: 0 });
    rec.plays++; bestUp(k, rec, stars);
    for (const r of results) { const sc = C3.FEEL_SCENES.find(x => x.id === r.id); if (sc) for (const w of sc.words) word(k, w, r.ok, now); }
    log(k, "feel", "quiz", acc, now);
    return { stars };
  }
  /* how the child feels today (a diary of the last 30 days) */
  function feelToday(k, f, now = Date.now()) {
    if (!C3.FEELS.includes(f)) return {};
    const diary = k.feel.diary || (k.feel.diary = {}); diary[dayKey(now)] = f;
    const ks = Object.keys(diary).sort(); while (ks.length > 30) delete diary[ks.shift()];
    word(k, f, true, now); log(k, "checkin", f, null, now);
    return { ok: true };
  }
  /* an experiment done with a grown-up: what the child guessed and what happened */
  function sciDone(k, id, data, now = Date.now()) {
    const e = C3.sci(id); if (!e) return {};
    const rec = k.sci[id] || (k.sci[id] = { times: 0 }), first = !rec.times;
    rec.times++; rec.at = now; rec.data = data && typeof data === "object" ? JSON.parse(JSON.stringify(data)) : null;
    if (first) k.stars += 3;
    for (const w of e.words) word(k, w, true, now);
    log(k, "sci", id, 1, now);
    return { first };
  }
  const echoOpen = (k, lv) => lv === 1 || ((k.echo[lv - 1] || {}).best || 0) >= 2;
  function echoDone(k, lv, results, now = Date.now()) {
    const acc = results.length ? results.filter(r => r.ok).length / results.length : 0, stars = starsOf(acc), rec = levelRec(k.echo, lv);
    rec.plays++; bestUp(k, rec, stars); word(k, "music", true, now); word(k, "again", acc > 0, now);
    log(k, "echo", lv, acc, now);
    return { stars, opened: stars >= 2 && lv < C3.MLEVELS.length ? lv + 1 : 0 };
  }
  /* clap on the beat: share of beats with a clap near them (camera) */
  function clapDone(k, acc, now = Date.now()) {
    const stars = acc == null ? 0 : starsOf(acc); bestUp(k, k.clap, stars); k.clap.plays = (k.clap.plays || 0) + 1;
    word(k, "clap", acc != null && acc >= 0.5, now); word(k, "drum", true, now);
    log(k, "clap", "beat", acc, now);
    return { stars };
  }

  /* ---------- Đập bong bóng: a level opens with 2 stars on the one before; every pop of the called word teaches it ---------- */
  const popOpen = (k, lv) => lv === 1 || ((k.pop[lv - 1] || {}).best || 0) >= 2;
  function popDone(k, lv, score, words = [], now = Date.now()) {
    const stars = CP.stars(lv, score), rec = levelRec(k.pop, lv);
    rec.plays = (rec.plays || 0) + 1; rec.top = Math.max(rec.top || 0, score); bestUp(k, rec, stars);
    for (const w of words) word(k, w, true, now);
    word(k, "balloon", score > 0, now);
    log(k, "pop", lv, score, now);
    return { stars, opened: stars >= 2 && lv < CP.LEVELS.length ? lv + 1 : 0, top: rec.top };
  }

  /* ---------- what Cú suggests ---------- */
  function recommend(k, now = Date.now()) {
    const today = k.log.filter(x => dayKey(x.at) === dayKey(now));
    const moved = today.some(x => x.p === "simon" || x.p === "dance");
    let lv = 1; for (const L of C.SIMON) if (simonOpen(k, L.lv)) lv = L.lv;
    const sBest = (k.simon[lv] || {}).best || 0;
    const nextDance = C.DANCES.find(d => danceOpen(k, d.id) && ((k.dance[d.id] || {}).full || 0) < 2) || C.DANCES[0];
    const dr = k.dance[nextDance.id] || { ph: {} };
    const ph = nextDance.phrases.findIndex((_, i) => !(dr.ph[i] >= 2));
    const recipeNext = C.RECIPES.find(r => !(k.cook[r.id] && k.cook[r.id].cooked)) || C.RECIPES[0];
    if (!moved) {
      if (!k.simon[1]) return { kind: "simon", lv: 1, why: "Mình khởi động bằng trò Cú bảo nhé! Nghe tiếng Anh rồi làm theo." };
      if (sBest < 2) return { kind: "simon", lv, why: "Chơi Cú bảo cấp " + lv + " thêm lần nữa để lấy 2 sao nhé." };
      return { kind: "dance", id: nextDance.id, part: ph < 0 ? "full" : ph, why: ph < 0 ? "Nhảy cả bài " + nextDance.title + " nào!" : "Học đoạn " + (ph + 1) + " của bài " + nextDance.title + " nhé." };
    }
    const did = p => today.some(x => x.p === p);
    if (!did("cook") && !did("pretend") && !(k.cook[recipeNext.id] && k.cook[recipeNext.id].cooked)) return { kind: "cook", id: recipeNext.id, why: "Vận động xong rồi! Vào Bếp Nhí làm món " + recipeNext.title + " nhé." };
    if (!did("chore") && C2.choresFor(dayKey(now)).some(id => !(k.chores[dayKey(now)] || []).includes(id))) return { kind: "chores", why: "Siêu nhân ơi, hôm nay có nhiệm vụ việc nhà cho con nè!" };
    if (!did("yoga") && !did("move")) return { kind: "yoga", why: "Thư giãn với Yoga thú nhé: làm hươu cao cổ, làm cây!" };
    if (!did("care")) return { kind: "care", why: "Đến giờ tự chăm sóc rồi: rửa tay, đánh răng cùng Cú nhé!" };
    if (!did("checkin")) return { kind: "feel", why: "Hôm nay con thấy thế nào? Kể cho Cú nghe: How do you feel?" };
    if (!did("shop") && !did("story")) return Object.keys(k.shop).length <= Object.keys(k.books).length ? { kind: "shop", why: "Ra chợ mua đồ bằng tiếng Anh nào: How much is it?" } : { kind: "story", why: "Cùng Cú làm một cuốn truyện song ngữ nhé!" };
    const due = heardList(k).slice(0, 3);
    return { kind: "words", why: due.length ? "Ôn mấy từ mới: " + due.map(w => C.WORDS[w].en).join(", ") + "." : "Hôm nay con giỏi lắm! Nghỉ ngơi thôi." };
  }

  /* ---------- time, days, the hub's summary ---------- */
  function mark(k, now = Date.now()) { const d = dayKey(now); if (!k.days.includes(d)) { k.days.push(d); if (k.days.length > 60) k.days.shift(); } }
  function addTime(k, sec, now = Date.now()) { const d = dayKey(now); k.sec[d] = (k.sec[d] || 0) + sec; mark(k, now); const keys = Object.keys(k.sec).sort(); while (keys.length > 30) delete k.sec[keys.shift()]; }
  const minutes = (k, now = Date.now(), days = 1) => { let s = 0; for (let i = 0; i < days; i++) s += k.sec[dayKey(now - i * DAY)] || 0; return Math.round(s / 60); };
  function streak(k, now = Date.now()) { let n = 0; for (let i = 0; i < 400; i++) { if (k.days.includes(dayKey(now - i * DAY))) n++; else if (i > 0) break; } return n; }
  const TOTAL = C.SIMON.length + C.DANCES.reduce((a, d) => a + d.phrases.length + 1, 0) + C.RECIPES.length
    + C2.YLEVELS.length + C2.CHALLENGES.length + 2 + C2.SHOP.length + 1
    + C3.HUNT.length + C3.CARE.length + C3.SHAPES.length + 1 + C3.SCI.length + C3.MLEVELS.length + 1 + CP.LEVELS.length;
  function doneCount(k) {
    let n = C.SIMON.filter(L => ((k.simon[L.lv] || {}).best || 0) >= 2).length;
    for (const d of C.DANCES) { const r = k.dance[d.id]; if (!r) continue; n += d.phrases.filter((_, i) => (r.ph[i] || 0) >= 2).length + (r.full >= 2 ? 1 : 0); }
    n += C.RECIPES.filter(r => k.cook[r.id] && k.cook[r.id].cooked).length;
    n += C2.YLEVELS.filter(L => ((k.yoga[L.lv] || {}).best || 0) >= 2).length;
    n += C2.CHALLENGES.filter(c => ((k.moves[c.id] || {}).stars || 0) >= 2).length;
    n += ((k.safe.best || 0) >= 3 ? 1 : 0) + ((k.polite.best || 0) >= 2 ? 1 : 0);
    n += C2.SHOP.filter(L => ((k.shop[L.lv] || {}).best || 0) >= 2).length;
    n += k.books.length ? 1 : 0;
    n += C3.HUNT.filter(L => ((k.hunt[L.lv] || {}).best || 0) >= 2).length;
    n += C3.CARE.filter(c => k.care[c.id] && k.care[c.id].times > 0).length;
    n += C3.SHAPES.filter(s => ((k.shapes[s.id] || {}).best || 0) >= 2).length;
    n += ((k.feel.quiz || {}).best || 0) >= 2 ? 1 : 0;
    n += C3.SCI.filter(e => k.sci[e.id] && k.sci[e.id].times > 0).length;
    n += C3.MLEVELS.filter(L => ((k.echo[L.lv] || {}).best || 0) >= 2).length;
    n += (k.clap.best || 0) >= 2 ? 1 : 0;
    n += CP.LEVELS.filter(L => ((k.pop[L.lv] || {}).best || 0) >= 2).length;
    return n;
  }
  function summary(childId, k, now = Date.now()) {
    fix(k);
    const r = recommend(k, now), words = learnedList(k).length;
    return { childId, name: k.name, minutesToday: minutes(k, now), minutesWeek: minutes(k, now, 7), streak: streak(k, now), done: doneCount(k), total: TOTAL,
      label: "Thuộc " + words + " từ tiếng Anh · " + C.RECIPES.filter(x => k.cook[x.id] && k.cook[x.id].cooked).length + " món đã nấu", next: r.why,
      weak: simonWeak(k).map(id => C.move(id).en.replace(/!$/, "")) };
  }
  /* what Cú (the AI) gets: no name */
  function context(k, now = Date.now()) {
    return { game: "ky-nang", wordsLearned: learnedList(k).slice(0, 20).map(w => C.WORDS[w].en), wordsNew: heardList(k).slice(0, 10).map(w => C.WORDS[w].en),
      simon: Object.fromEntries(Object.entries(k.simon).map(([lv, s]) => [lv, s.best])), weakMoves: simonWeak(k),
      dances: Object.fromEntries(Object.entries(k.dance).map(([id, d]) => [id, { phrases: Object.values(d.ph), full: d.full }])),
      cooked: Object.keys(k.cook).filter(id => k.cook[id].cooked), yoga: Object.fromEntries(Object.entries(k.yoga).map(([lv, y]) => [lv, y.best])),
      records: Object.fromEntries(Object.entries(k.moves).map(([id, m]) => [id, m.best])), choresWeek: choreWeek(k, now).reduce((a, d) => a + d.ids.length, 0),
      safety: k.safe.best || 0, manners: k.polite.best || 0, shop: Object.fromEntries(Object.entries(k.shop).map(([lv, s]) => [lv, s.best])), books: k.books.length,
      hunt: Object.fromEntries(Object.entries(k.hunt).map(([lv, h]) => [lv, h.best])), care: Object.fromEntries(Object.entries(k.care).map(([id, c]) => [id, dayStreak(c.days, now)])),
      shapes: Object.fromEntries(Object.entries(k.shapes).map(([id, s]) => [id, s.best])), drawings: k.gallery.length, feelToday: (k.feel.diary || {})[dayKey(now)] || null,
      experiments: Object.keys(k.sci), music: Object.fromEntries(Object.entries(k.echo).map(([lv, e]) => [lv, e.best])), clap: k.clap.best || 0, balloons: Object.fromEntries(Object.entries(k.pop).map(([lv, e]) => [lv, e.best])), recent: k.log.slice(0, 5).map(x => x.p + ":" + x.what + (x.score == null ? "" : "@" + x.score)),
      suggestion: recommend(k, now).why };
  }
  const api = { newKid, fix, word, learned, learnedList, heardList, starsOf, danceStars, simonOpen, simonDone, simonWeak, danceOpen, fullOpen, danceDone,
    pretendDone, cooked, yogaOpen, yogaDone, moveDone, choreDone, choreWeek, safeDone, shopOpen, shopDone, bookDone, huntOpen, huntDone, careDone, dayStreak, shapeStars, shapeDone, artSave, feelDone, feelToday, sciDone, echoOpen, echoDone, clapDone, popOpen, popDone, recommend, addTime, minutes, streak, summary, context, doneCount, TOTAL, dayKey,
    open: () => true, cpuOpen: () => true };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
