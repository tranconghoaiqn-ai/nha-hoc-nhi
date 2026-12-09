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
  const DAY = 864e5;
  const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const newKid = (name = "") => ({ name, sec: {}, days: [], stars: 0, words: {}, simon: {}, dance: {}, cook: {}, log: [], created: Date.now() });
  const starsOf = acc => acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : acc >= 0.4 ? 1 : 0;
  const danceStars = s => s >= 0.78 ? 3 : s >= 0.6 ? 2 : s >= 0.35 ? 1 : 0;
  function fix(k) { for (const f of ["words", "simon", "dance", "cook", "sec"]) if (!k[f] || typeof k[f] !== "object") k[f] = {}; if (!Array.isArray(k.days)) k.days = []; if (!Array.isArray(k.log)) k.log = []; k.stars = k.stars || 0; return k; }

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
    if (!today.some(x => x.p === "cook" || x.p === "pretend")) return { kind: "cook", id: recipeNext.id, why: "Vận động xong rồi! Vào Bếp Nhí làm món " + recipeNext.title + " nhé." };
    const due = heardList(k).slice(0, 3);
    return { kind: "words", why: due.length ? "Ôn mấy từ mới: " + due.map(w => C.WORDS[w].en).join(", ") + "." : "Hôm nay con giỏi lắm! Nghỉ ngơi thôi." };
  }

  /* ---------- time, days, the hub's summary ---------- */
  function mark(k, now = Date.now()) { const d = dayKey(now); if (!k.days.includes(d)) { k.days.push(d); if (k.days.length > 60) k.days.shift(); } }
  function addTime(k, sec, now = Date.now()) { const d = dayKey(now); k.sec[d] = (k.sec[d] || 0) + sec; mark(k, now); const keys = Object.keys(k.sec).sort(); while (keys.length > 30) delete k.sec[keys.shift()]; }
  const minutes = (k, now = Date.now(), days = 1) => { let s = 0; for (let i = 0; i < days; i++) s += k.sec[dayKey(now - i * DAY)] || 0; return Math.round(s / 60); };
  function streak(k, now = Date.now()) { let n = 0; for (let i = 0; i < 400; i++) { if (k.days.includes(dayKey(now - i * DAY))) n++; else if (i > 0) break; } return n; }
  const TOTAL = C.SIMON.length + C.DANCES.reduce((a, d) => a + d.phrases.length + 1, 0) + C.RECIPES.length;
  function doneCount(k) {
    let n = C.SIMON.filter(L => ((k.simon[L.lv] || {}).best || 0) >= 2).length;
    for (const d of C.DANCES) { const r = k.dance[d.id]; if (!r) continue; n += d.phrases.filter((_, i) => (r.ph[i] || 0) >= 2).length + (r.full >= 2 ? 1 : 0); }
    n += C.RECIPES.filter(r => k.cook[r.id] && k.cook[r.id].cooked).length;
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
      cooked: Object.keys(k.cook).filter(id => k.cook[id].cooked), recent: k.log.slice(0, 5).map(x => x.p + ":" + x.what + (x.score == null ? "" : "@" + x.score)),
      suggestion: recommend(k, now).why };
  }
  const api = { newKid, fix, word, learned, learnedList, heardList, starsOf, danceStars, simonOpen, simonDone, simonWeak, danceOpen, fullOpen, danceDone,
    pretendDone, cooked, recommend, addTime, minutes, streak, summary, context, doneCount, TOTAL, dayKey,
    open: () => true, cpuOpen: () => true };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
