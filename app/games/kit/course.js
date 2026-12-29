"use strict";
/* Lộ trình học (the learning path) shared by Cờ tướng Nhí and Cờ vây Nhí: lessons in order, stars for each exercise,
   play against the computer level by level, and Cú Sensei's teacher rules on top:
     - a lesson opens when the one before it is finished; computer level 1 opens after the first stage, or
       at once for a child of 7 or older, who may know the game already
     - stars per exercise: 3 = no mistake and no hint, 2 = one slip or one hint, 1 = solved anyway
     - review: a finished lesson with few stars comes back two days later
     - the computer level follows the child: 2 wins in a row -> try the next level, 3 losses in a row -> go back one
     - what to do now: a review that is due, else the next lesson, else (or after 2 lessons today) a game at the right level
   Also the time played and the summary every game in Nhà Học Nhí sends. No DOM: loads in the page and in Node tests. */
const Course = (() => {
  const DAY = 864e5;
  const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

  function create({ stages, levels, game }) {
    const lessons = stages.flatMap(s => s.lessons);
    const firstStage = stages[0].lessons.map(l => l.id);
    const newKid = (name = "") => ({ name, ex: {}, lessons: {}, cpu: {}, games: [], sec: {}, days: [], stars: 0, created: Date.now() });
    const lesson = id => lessons.find(l => l.id === id) || null;
    const idx = id => lessons.findIndex(l => l.id === id);

    /* one exercise solved */
    function solve(k, lessonId, i, { mistakes = 0, hints = 0 } = {}, now = Date.now()) {
      const L = lesson(lessonId); if (!L) return 0;
      const stars = mistakes + hints === 0 ? 3 : mistakes + hints <= 1 ? 2 : 1;
      const key = lessonId + ":" + i, before = k.ex[key] || 0;
      if (stars > before) { k.ex[key] = stars; k.stars += stars - before; }
      const rec = k.lessons[lessonId] || (k.lessons[lessonId] = { tries: 0, mistakes: 0, hints: 0, at: 0, done: 0 });
      rec.tries++; rec.mistakes += mistakes; rec.hints += hints; rec.at = now;
      if (!rec.done && L.ex.every((_, j) => k.ex[lessonId + ":" + j])) rec.done = now;
      mark(k, now);
      return stars;
    }
    const exStars = (k, lessonId, i) => k.ex[lessonId + ":" + i] || 0;
    const done = (k, id) => !!(k.lessons[id] && k.lessons[id].done);
    /* average stars of a lesson, 0 when not finished */
    function lessonStars(k, id) {
      const L = lesson(id); if (!L || !done(k, id)) return 0;
      return Math.round(L.ex.reduce((a, _, i) => a + exStars(k, id, i), 0) / L.ex.length);
    }
    const open = (k, id) => { const i = idx(id); return i === 0 || (i > 0 && done(k, lessons[i - 1].id)); };
    const nextLesson = k => lessons.find(l => !done(k, l.id)) || null;
    const lessonsDone = k => lessons.filter(l => done(k, l.id)).length;

    /* the computer levels */
    const beaten = (k, lv) => !!(k.cpu[lv] && k.cpu[lv].w);
    const cpuOpen = (k, lv) => lv === 1 ? k.age >= 7 || firstStage.every(id => done(k, id)) : beaten(k, lv - 1);
    const topBeaten = k => { let t = 0; for (const l of levels) if (beaten(k, l.id)) t = l.id; return t; };
    function recordGame(k, lv, result, { moves = 0, mode = "" } = {}, now = Date.now()) {
      const c = k.cpu[lv] || (k.cpu[lv] = { w: 0, l: 0, d: 0 });
      c[result === "win" ? "w" : result === "loss" ? "l" : "d"]++;
      k.games.unshift({ lv, r: result, at: now, moves, mode }); k.games.length = Math.min(k.games.length, 20);
      if (result === "win") k.stars += 2;
      mark(k, now);
      return advise(k);
    }
    /* the level Cú suggests: where the child wins about half the time */
    function advise(k) {
      const g = k.games;
      const lastLv = g.length ? g[0].lv : 1;
      let streakW = 0, streakL = 0;
      for (const x of g) { if (x.lv !== lastLv) break; if (x.r === "win") { if (streakL) break; streakW++; } else if (x.r === "loss") { if (streakW) break; streakL++; } else break; }
      let level = lastLv, why = "same";
      if (streakW >= 2 && lastLv < levels.length && cpuOpen(k, lastLv + 1)) { level = lastLv + 1; why = "up"; }
      else if (streakL >= 3 && lastLv > 1) { level = lastLv - 1; why = "down"; }
      if (!g.length) { level = 1; why = "start"; }
      return { level, why, streakW, streakL };
    }
    /* a lesson to review: finished, 1 star on average, last seen 2+ days ago */
    function dueReview(k, now = Date.now()) {
      return lessons.find(l => done(k, l.id) && lessonStars(k, l.id) <= 1 && now - k.lessons[l.id].at >= 2 * DAY) || null;
    }
    /* what Cú Sensei suggests right now: { kind: "review" | "lesson" | "cpu", id?, level?, why } */
    function recommend(k, now = Date.now()) {
      const r = dueReview(k, now);
      if (r) return { kind: "review", id: r.id, title: r.title, why: "Bài " + r.title + " con làm chưa chắc, mình ôn lại nhé." };
      const n = nextLesson(k);
      const todayLessons = lessons.filter(l => k.lessons[l.id] && dayKey(k.lessons[l.id].at) === dayKey(now)).length;
      const canPlay = cpuOpen(k, 1);
      if (n && !(canPlay && todayLessons >= 2)) return { kind: "lesson", id: n.id, title: n.title, why: idx(n.id) === 0 ? "Mình bắt đầu từ bài đầu tiên nhé." : "Bài tiếp theo: " + n.title + "." };
      if (!canPlay) return n ? { kind: "lesson", id: n.id, title: n.title, why: "Bài tiếp theo: " + n.title + "." } : null;
      const a = advise(k), L = levels[a.level - 1];
      const why = a.why === "up" ? "Con thắng " + a.streakW + " ván liền rồi! Thử cấp " + L.name + " nhé." : a.why === "down" ? "Mình chơi cấp " + L.name + " cho vững tay đã nhé." :
        n && todayLessons >= 2 ? "Học hai bài rồi, giờ chơi một ván với " + L.name + " để dùng điều vừa học." : "Chơi một ván với " + L.name + ".";
      return { kind: "cpu", level: a.level, why };
    }
    /* lessons that are weak: finished with 1 star, or many mistakes */
    function weak(k) {
      return lessons.filter(l => { const r = k.lessons[l.id]; return r && r.done && (lessonStars(k, l.id) <= 1 || r.mistakes >= l.ex.length * 3); }).map(l => l.title).slice(0, 4);
    }

    /* time and days played */
    function mark(k, now = Date.now()) { const d = dayKey(now); if (!k.days.includes(d)) { k.days.push(d); if (k.days.length > 60) k.days.shift(); } }
    function addTime(k, sec, now = Date.now()) { const d = dayKey(now); k.sec[d] = (k.sec[d] || 0) + sec; mark(k, now); const keys = Object.keys(k.sec).sort(); while (keys.length > 30) delete k.sec[keys.shift()]; }
    const minutes = (k, now = Date.now(), days = 1) => { let s = 0; for (let i = 0; i < days; i++) s += k.sec[dayKey(now - i * DAY)] || 0; return Math.round(s / 60); };
    function streak(k, now = Date.now()) { let n = 0; for (let i = 0; ; i++) { if (k.days.includes(dayKey(now - i * DAY))) n++; else if (i > 0) break; if (i > 400) break; } return n; }

    /* the summary every game in Nhà Học Nhí sends; done/total = lessons finished + computer levels beaten */
    function summary(childId, k, now = Date.now()) {
      const ld = lessonsDone(k), top = topBeaten(k), r = recommend(k, now);
      const next = !r ? "" : r.kind === "cpu" ? "Đấu máy cấp " + r.level + ": " + levels[r.level - 1].name : (r.kind === "review" ? "Ôn bài " : "Bài ") + r.title;
      return { childId, name: k.name, minutesToday: minutes(k, now), minutesWeek: minutes(k, now, 7), streak: streak(k, now),
        done: ld + top, total: lessons.length + levels.length,
        label: "Học " + ld + "/" + lessons.length + " bài" + (top ? " · thắng máy cấp " + top : ""), next, weak: weak(k) };
    }
    /* what Cú (the AI) gets about this child's path: no names */
    function context(k, now = Date.now()) {
      const r = recommend(k, now), a = advise(k);
      return { game, lessonsDone: lessonsDone(k), lessonsTotal: lessons.length, nextLesson: (nextLesson(k) || {}).title || "", cpuBeaten: topBeaten(k),
        suggestedLevel: a.level, recentGames: k.games.slice(0, 5).map(g => g.r + "@" + g.lv), weak: weak(k), suggestion: r ? r.why : "" };
    }
    return { stages, lessons, levels, newKid, lesson, solve, exStars, done, lessonStars, open, nextLesson, lessonsDone, beaten, cpuOpen, topBeaten,
      recordGame, advise, dueReview, recommend, weak, addTime, minutes, streak, summary, context, dayKey };
  }
  const api = { create, dayKey };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
