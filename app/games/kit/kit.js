"use strict";
/* The shared part of the board games in Nhà Học Nhí (Cờ tướng Nhí, Cờ vây Nhí): saving per child, the bridge to the hub,
   time counting, Cú Sensei (speech, the bubble, questions to the AI through the hub), and the home screen pieces
   (Cú's suggestion, the learning path, the computer levels).
   Bridge, same as Sudoku Nhí: hub -> game { target, cmd: hello | summary | pause, id }; game -> hub { source, type:
   ready | hello | summary | ask | lesson | game, id?, data }. The hub answers "ask" with { re, reply, ai }.
   ?grown=1 = opened from "Ba mẹ chơi": everything open, nothing sent to the hub. ?quiet=1 = loaded hidden to answer. */
const Kit = (() => {
  const $ = id => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const params = new URLSearchParams(location.search);
  const embedded = params.get("embed") === "1" && window.parent !== window;
  const hub = embedded && params.get("hub") === "1", quiet = hub && params.get("quiet") === "1";
  const grown = params.get("grown") === "1";
  if (hub) document.documentElement.classList.add("in-hub");
  if (grown) document.documentElement.classList.add("grown");

  function init({ source, key, course, version = "1.0.0", onHello, onPause, playing }) {
    let DB = { kids: {}, opts: {} };
    try { const d = JSON.parse(localStorage.getItem(key)); if (d && d.kids) DB = Object.assign(DB, d); } catch (e) {}
    const save = () => { try { localStorage.setItem(key, JSON.stringify(DB)); } catch (e) {} };
    let childId = grown ? "grown" : (hub && !quiet && params.get("child")) || (hub ? null : "guest");
    const kid = () => childId ? (DB.kids[childId] || (DB.kids[childId] = course.newKid())) : null;
    const K = { DB, save, kid, get childId() { return childId; }, hub, quiet, grown, embedded, paused: false };
    const allOpen = () => grown || (DB.opts && DB.opts.allOpen);
    K.open = id => allOpen() || course.open(kid(), id);
    K.cpuOpen = lv => allOpen() || course.cpuOpen(kid(), lv);

    /* bridge */
    const post = msg => { try { window.parent.postMessage(msg, location.origin); } catch (e) {} };
    K.emit = (type, data) => { if (embedded && !grown) post({ source, type, data }); };
    K.sendSummary = () => { if (hub && childId && !grown) post({ source, type: "summary", data: course.summary(childId, kid()) }); };
    const waiting = new Map(); let seq = 0;
    /* ask Cú Sensei through the hub; resolves { text, ai } or null (not in the hub, or no answer in time) */
    K.ask = (question, context) => new Promise(resolve => {
      if (!hub || grown) return resolve(null);
      const id = "g" + (++seq);
      const t = setTimeout(() => { waiting.delete(id); resolve(null); }, 20000);
      waiting.set(id, r => { clearTimeout(t); resolve(r); });
      post({ source, type: "ask", id, data: { question: String(question).slice(0, 200), context: Object.assign({ game: source }, context || {}) } });
    });
    function answer(m) {
      if (m.cmd === "hello" && hub && !quiet && m.child && typeof m.child.id === "string") {
        childId = m.child.id.slice(0, 40);
        const k = kid(); k.name = String(m.child.name || "").slice(0, 20); if (m.child.age > 0 && m.child.age < 19) k.age = Math.round(m.child.age); save();
        K.paused = false; if ($("paused")) $("paused").classList.remove("on");
        if (onHello) onHello();
        return course.summary(childId, k);
      }
      if (m.cmd === "summary") return m.all ? Object.entries(DB.kids).filter(([id]) => id !== "guest" && id !== "grown").map(([id, k]) => course.summary(id, k)) : childId && childId !== "guest" && childId !== "grown" ? course.summary(childId, kid()) : null;
      if (m.cmd === "pause") { K.paused = true; if ($("paused")) $("paused").classList.add("on"); save(); if (onPause) onPause(); return { paused: true }; }
      return null;
    }
    window.addEventListener("message", e => {
      const m = e.data;
      if (!embedded || e.source !== window.parent || e.origin !== location.origin || !m) return;
      if (m.target === source && m.cmd === "answer" && m.re && waiting.has(m.re)) { const f = waiting.get(m.re); waiting.delete(m.re); f({ text: String(m.reply || ""), ai: !!m.ai }); return; }
      if (m.target !== source) return;
      post({ source, type: m.cmd, id: m.id, data: answer(m) });
    });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") save(); });
    /* time on a board, counted for the child */
    setInterval(() => {
      if (!childId || K.paused || document.visibilityState !== "visible" || !(playing && playing())) return;
      course.addTime(kid(), 1); if (Math.floor(Date.now() / 1000) % 10 === 0) save();
    }, 1000);
    K.ready = () => K.emit("ready", { version });
    return K;
  }

  function show(id) { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("on", s.id === id)); window.scrollTo(0, 0); }
  let toastT = 0;
  function toast(m) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2400); }
  /* a question with big buttons, in the page (no browser dialogs). options: [label, what to do, primary?] */
  function choose(text, options) {
    const old = $("chooseBox"); if (old) old.remove();
    const o = el("div", "overlay on"), c = el("div", "card"), r = el("div", "row center"); o.id = "chooseBox"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", text);
    for (const [label, f, primary] of options) { const b = el("button", "btn big" + (primary ? " primary" : ""), label); b.onclick = () => { o.remove(); if (f) f(); }; r.append(b); }
    c.append(el("div", "stars", "🦉"), el("h3", null, text), r); o.append(c); document.body.append(o); speak(text);
  }
  /* little sounds, so right and wrong are not told by colour or words alone */
  let ac = null;
  function sound(kind) {
    if (mute || quietPage()) return;
    try {
      if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); }
      if (ac.state === "suspended") ac.resume();
      const notes = { good: [660, 880], win: [523, 659, 784, 1047], bad: [330, 250] }[kind] || [];
      notes.forEach((f, i) => { const s = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.11; s.type = kind === "bad" ? "triangle" : "sine"; s.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); s.connect(g).connect(ac.destination); s.start(t); s.stop(t + 0.22); });
    } catch (e) {}
  }
  const quietPage = () => new URLSearchParams(location.search).get("quiet") === "1";
  /* Cú speaks Vietnamese when the device has a Vietnamese voice and the sound is on */
  let mute = false, unsaid = null;
  /* the list of voices arrives a moment after the page: the first sentence waits for it (3 seconds at most) */
  try { speechSynthesis.getVoices(); speechSynthesis.addEventListener("voiceschanged", () => { const u = unsaid; unsaid = null; if (u && Date.now() - u.at < 3000) speak(u.text); }); } catch (e) {}
  function speak(text) {
    try {
      if (mute || !window.speechSynthesis || quietPage()) return;
      const all = speechSynthesis.getVoices(); unsaid = all.length ? null : { text, at: Date.now() };
      const v = all.find(x => /^vi/i.test(x.lang)); if (!v) return;
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/[🦉⭐️🎉]/gu, "")); u.voice = v; u.lang = v.lang; u.rate = 0.95; speechSynthesis.speak(u);
    } catch (e) {}
  }
  /* the bubble under the board: Cú's words, with an optional "Tiếp" button for a lesson's explanation */
  const owl = text => { const o = el("span", "owl", "🦉"); o.setAttribute("role", "button"); o.setAttribute("aria-label", "Nghe Cú đọc lại"); o.onclick = () => speak(text); return o; };
  function bubble(text, { tone = "", next = null, nextLabel = "Tiếp ▶", other = null, otherLabel = "" } = {}) {
    const b = $("bubble"); b.className = "bubble " + tone; b.textContent = "";
    b.append(owl(text), el("span", "words", text));   /* a tap on the owl says it again */
    if (next) { const btn = el("button", "btn small primary", nextLabel); btn.id = "bubbleNext"; btn.onclick = next; b.append(btn); }
    if (other) { const btn = el("button", "btn small", otherLabel); btn.id = "bubbleOther"; btn.onclick = other; b.append(btn); }
    speak(text);
  }

  /* home screen: Cú's suggestion */
  function coach(K, course, rec, go) {
    const box = $("coach"); if (!box) return;
    $("coachText").textContent = rec ? rec.why : "Con đã học hết giáo trình rồi! Chơi với máy cấp cao hơn nhé.";
    { const o = box.querySelector(".owl"); if (o) { o.setAttribute("role", "button"); o.setAttribute("aria-label", "Nghe Cú đọc"); o.onclick = () => speak($("coachText").textContent); } }
    const b = $("coachGo"); b.hidden = !rec;
    if (rec) { b.textContent = rec.kind === "cpu" ? "▶ Đấu máy cấp " + rec.level : rec.kind === "review" ? "▶ Ôn bài " + rec.title : "▶ Học bài " + rec.title; b.onclick = () => go(rec); }
  }
  /* home screen: a game against the computer that was left in the middle (time up, tablet closed). label "" = none */
  function resume(label, go) {
    const old = $("resume"); if (old) old.remove(); if (!label) return;
    const d = el("div", "resume"), b = el("button", "btn primary", "▶ Chơi tiếp ván này"); d.id = "resume"; b.id = "resumeGo"; b.onclick = go;
    d.append(el("span", null, label), b); $("coach").after(d);
  }
  /* home screen: the learning path, stage by stage. Short by default: every lesson already open, then the next two
     locked ones; the rest folds into one "Còn N bài nữa" button, so a child does not face a wall of padlocks */
  let fullPath = false;
  function path(K, course, onLesson) {
    const box = $("path"); box.textContent = ""; const k = K.kid();
    let locked = 0, hidden = 0;
    course.stages.forEach((st, si) => {
      const sec = el("div", "stage"); sec.append(el("h3", null, st.icon + " Chặng " + (si + 1) + ": " + st.title));
      const row = el("div", "lessons");
      for (const L of st.lessons) {
        const open = K.open(L.id), done = course.done(k, L.id), stars = course.lessonStars(k, L.id);
        if (!open && ++locked > 2 && !fullPath) { hidden++; continue; }
        const b = el("button", "lesson" + (open ? "" : " lock") + (done ? " done" : "") + (open && !done ? " cur" : ""));
        b.dataset.lesson = L.id;
        const got = L.ex.filter((_, i) => course.exStars(k, L.id, i)).length;
        b.append(el("span", "ico", open ? L.icon : "🔒"), el("b", null, L.title),
          el("span", "small muted", done ? "⭐".repeat(stars) + "☆".repeat(3 - stars) : open ? got + "/" + L.ex.length + " bài tập" : "Mở sau bài trước"));
        b.onclick = () => { if (open) onLesson(L.id); else toast("Học xong bài trước để mở bài này nhé"); };
        row.append(b);
      }
      if (row.children.length) { sec.append(row); box.append(sec); }
    });
    if (hidden || fullPath && locked > 2) {
      const more = el("button", "btn path-more", fullPath ? "Thu gọn lộ trình" : "🔒 Còn " + hidden + " bài nữa · Xem cả lộ trình");
      more.id = "pathMore"; more.onclick = () => { fullPath = !fullPath; path(K, course, onLesson); };
      box.append(more);
    }
  }
  /* home screen: computer levels */
  function levels(K, course, onLevel) {
    const box = $("levels"); box.textContent = ""; const k = K.kid(), adv = course.advise(k);
    for (const L of course.levels) {
      const open = K.cpuOpen(L.id), c = k.cpu[L.id];
      const b = el("button", "lv" + (open ? "" : " lock") + (c && c.w ? " pass" : "") + (open && adv.level === L.id ? " cur" : ""));
      b.dataset.level = L.id;
      b.append(el("span", "small muted", "Cấp " + L.id), el("b", null, (open ? "" : "🔒 ") + L.name), el("span", "small", L.about),
        el("span", "small muted", c ? "Thắng " + c.w + " · thua " + c.l + (c.d ? " · hoà " + c.d : "") : ""));
      b.onclick = () => { if (open) onLevel(L.id); else toast(L.id === 1 ? "Học xong chặng 1 để mở đấu máy nhé" : "Thắng cấp " + (L.id - 1) + " để mở cấp này"); };
      box.append(b);
    }
  }
  function tabs() {
    document.querySelectorAll("#tabs [data-tab]").forEach(b => b.onclick = () => {
      document.querySelectorAll("#tabs [data-tab]").forEach(x => x.classList.toggle("on", x === b));
      document.querySelectorAll(".tab").forEach(t => t.hidden = t.id !== b.dataset.tab);
    });
  }
  const stars = n => "⭐".repeat(n) + "☆".repeat(3 - n);
  return { $, el, init, show, toast, speak, bubble, choose, sound, coach, resume, path, levels, tabs, stars, params, set mute(v) { mute = v; if (v) try { speechSynthesis.cancel(); } catch (e) {} } };
})();
