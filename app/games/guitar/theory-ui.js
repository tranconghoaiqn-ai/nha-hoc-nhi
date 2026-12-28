"use strict";
/* Chord diagrams (and their sound), the song's tab with grading, the quizzes of "Tai", colour chords, singing the key. */
const Diagram = (() => {
  /* a small SVG of one shape: 6 strings, 5 frets from the lowest fretted one */
  function svg(name, own) {
    /* own: the shape a tab plays; it wins where it differs from the book shape on a string it plays */
    const sh = GTheory.mergeShape(GTheory.shape(name), own); if (!sh) return null;
    const fr = sh.filter(f => f), lo = fr.length && Math.max(...fr) > 4 ? Math.min(...fr) : 1;
    const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), W = 96, H = 112, x = i => 14 + i * 14, y = f => 22 + (f - lo + 0.5) * 18;
    s.setAttribute("viewBox", "0 0 " + W + " " + H); s.setAttribute("class", "diagram");
    const add = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); s.append(e); return e; };
    for (let i = 0; i < 6; i++) add("line", { x1: x(i), y1: 22, x2: x(i), y2: 22 + 5 * 18, class: "st" });
    for (let f = 0; f <= 5; f++) add("line", { x1: x(0), y1: 22 + f * 18, x2: x(5), y2: 22 + f * 18, class: f === 0 && lo === 1 ? "nut" : "fr" });
    if (lo > 1) add("text", { x: 2, y: 22 + 13, class: "lo" }).textContent = lo;
    sh.forEach((f, i) => {
      if (f == null) add("text", { x: x(i) - 4, y: 16, class: "mute" }).textContent = "×";
      else if (f === 0) add("circle", { cx: x(i), cy: 12, r: 4, class: "open" });
      else add("circle", { cx: x(i), cy: y(f), r: 6, class: "dot" });
    });
    return s;
  }
  function draw(box, name) {
    box.textContent = "";
    const s = svg(name); const b = el("button", "shape");
    b.append(el("b", null, name)); if (s) b.append(s); else b.append(el("small", "muted", "chưa có thế"));
    b.onclick = () => strum(name); box.append(b); return b;
  }
  function strum(name) {
    const c = GAudio.context(), t = c.currentTime + 0.05, v = DB.set.metro.vol;
    GTheory.shapeNotes(name).forEach((n, i) => GAudio.pluck(t + i * 0.03, n.midi, v * 0.7, 1.6));
  }
  function chord(midis, t, v) { midis.forEach((m, i) => GAudio.pluck(t + i * 0.02, m, v * 0.6, 1.2)); }
  return { svg, draw, strum, chord };
})();

/* the song's tab: parsed as it is typed (techniques, câu and chords too), shown in the tab player, played back and
   graded note by note (Intro / tab, or Solo for solo songs). With "Lặp câu" on, only the current câu is played and
   graded. Legato notes (hammer-on, pull-off, slide) are not graded as strums: they sound without a pluck. */
const TabUi = (() => {
  const cur = () => Songs.cur;
  let score = null;
  /* a tab written in the editor plays from its doc (rests kept) while the text is unchanged */
  const read = () => {
    const i = cur(), doc = i && i.tabDoc && i.tabDoc.text === $("sTab").value ? i.tabDoc.doc : null;
    score = doc ? GTabScore.fromCols(doc.cols, doc) : GTabScore.parse($("sTab").value, { sub: +$("tabSub").value || 2 });
    return score.notes.length ? score : null;
  };
  let force = null; /* a range set by Cú's lesson for one take */
  const range = () => { if (force) return force; const sec = TabPlayer.loop && score ? GTabScore.sectionAt(score, TabPlayer.cursor) : null; return sec ? { from: sec.beat, to: sec.end } : {}; };
  const ex = () => {
    const sc = read(); if (!sc) return null;
    const r = range(), p0 = GTabScore.plan(sc, 60, r);
    return { melodic: true, notes: p0.expected.map(e => e.tok), bpm: +$("tabBpm").value || 70, sub: sc.sub, meter: sc.meter, name: "Tab", kind: "tab",
      planFn: b => GTabScore.plan(sc, b, r) };
  };
  function refresh() {
    const e = ex(), i = cur();
    const legato = score ? score.notes.filter(n => n.tech).length : 0;
    $("tabInfo").textContent = e ? score.notes.length + " nốt · " + score.sections.length + " câu" + (legato ? " · " + legato + " nốt luyến/vuốt" : "") + (i && i.tabBest ? " · tốt nhất " + i.tabBest + "%" : "") : "";
    TabPlayer.setScore(e ? score : null, +$("tabBpm").value || 70);
    /* 0.25: a note-by-note row only for a short tab: a whole song is hundreds of notes, which the strip above already shows */
    if (e && e.notes.length <= SLOTS_MAX) drawSlots($("tabSlots"), e, null); else $("tabSlots").textContent = "";
  }
  const SLOTS_MAX = 64;
  $("sTab").addEventListener("input", () => { if (!cur()) return; cur().tab = $("sTab").value; save(); refresh(); });
  ["tabBpm", "tabSub"].forEach(id => $(id).addEventListener("change", () => { if (!cur()) return; cur().tabBpm = +$("tabBpm").value; cur().tabSub = +$("tabSub").value; save(); refresh(); }));
  $("tabListen").onclick = () => { if (!read()) { toast("Dán tab 6 dòng trước."); return; } TabPlayer.setBpm(+$("tabBpm").value || 70); TabPlayer.play(); };
  $("tabSample").onclick = () => {
    const i = cur(); if (!i) return;
    if (i.tab && i.tab.trim() && $("tabSample").dataset.sure !== "1") { $("tabSample").dataset.sure = "1"; $("tabSample").textContent = "Chạm lần nữa: thay tab"; setTimeout(() => { $("tabSample").dataset.sure = ""; $("tabSample").textContent = "📄 Bài mẫu"; }, 3000); return; }
    $("tabSample").dataset.sure = ""; $("tabSample").textContent = "📄 Bài mẫu";
    i.tabPrev = i.tab || ""; i.tab = GTabScore.SAMPLE; i.tabBpm = 66; i.tabSub = 2; save(); open();
    reveal("tpStage", { block: "start" });
    toast("Bài mẫu: intro Am–Em có vuốt, luyến, láy và rung. Bấm ▶ để nghe và xem.");
  };
  $("tabGo").onclick = async () => {
    const e = ex(); if (!e) { toast("Dán tab 6 dòng trước."); return; }
    if (Runner.busy) { Runner.stop(); return; }
    TabPlayer.stop();
    const tempo = Math.round(e.bpm * TabPlayer.speed), item = cur();
    $("tabGo").textContent = "⏹ Dừng";
    let plan = null;
    const out = await Runner.run(e, tempo, t => { plan = plan || e.planFn(tempo); lightSlot($("tabSlots"), e, plan, t); TabPlayer.follow(t, plan); });
    $("tabGo").textContent = "🎯 Chơi và chấm";
    if (!out) return;
    const r = out.res;
    if (e.notes.length <= SLOTS_MAX) drawSlots($("tabSlots"), e, r.rows);
    TabPlayer.showResults(out.plan, r.rows);
    const solo = (item.styles || []).includes("Solo") || /solo/i.test(item.title);
    GCoach.skill(DB.prog, solo ? "solo" : "intro", r.score); GCoach.addTime(DB.prog, out.seconds);
    const whole = !TabPlayer.loop && !force;
    if (whole && TabPlayer.speed >= 1) item.tabBest = Math.max(item.tabBest || 0, r.score);
    save(); if (Songs.cur === item) Songs.drawPlan();
    $("tabResult").textContent = "⭐".repeat(r.stars) + " " + r.score + "% · " + (whole ? "" : "một câu · ") + (TabPlayer.speed < 1 ? Math.round(TabPlayer.speed * 100) + "% tốc độ · " : "") + GCoach.comment(r, e) +
      (whole && TabPlayer.speed < 1 && r.pass ? " Qua ở tốc độ chậm: tăng dần lên 100% để tính điểm bài." : "");
    Drift.after(r);
    $("tabInfo").textContent = $("tabInfo").textContent.replace(/ · tốt nhất \d+%/, "") + (item.tabBest ? " · tốt nhất " + item.tabBest + "%" : "");
    return r;
  };
  /* one graded take over beats from-to at a speed (Cú's lesson) */
  async function take(r, sp) {
    if (Runner.busy) return null;
    force = r; TabPlayer.setSpeed(sp);
    try { return await $("tabGo").onclick(); } finally { force = null; }
  }
  function open() { const i = cur(); if (!i) return; $("sTab").value = i.tab || ""; $("tabBpm").value = i.tabBpm || 70; $("tabSub").value = i.tabSub || 2; $("tabResult").textContent = ""; refresh(); if (typeof LessonUi !== "undefined") LessonUi.open(); }
  return { open, ex, refresh, take };
})();

/* "Cú tạo intro": loops from the song (end of the chorus, its own intro, first line) and the usual loops of its key;
   an intro picked, as a melody or as a bass walk, made by GIntro and put in the tab box above */
const IntroUi = (() => {
  let loop = 0, kind = "arp", list = [], an = null;
  const cur = () => Songs.cur;
  function open() {
    const i = cur(); if (!i) return;
    an = GCoach.songInfo(i); list = GIntro.loops(an);
    const ci = i.ai && i.ai.intro && i.ai.intro.chords;
    if (an && an.key && ci && ci.length >= 2) list = [{ label: "Intro Cú gợi ý", chords: ci.slice(0, 8), why: i.ai.intro.how || "Cú gợi ý" }].concat(list.filter(l => l.chords.join(" ") !== ci.join(" "))).slice(0, 6);
    $("introGen").hidden = !list.length;
    if (!list.length) return;
    loop = Math.min(loop, list.length - 1); draw();
  }
  function draw() {
    const i = cur(), lb = $("inLoops"); lb.textContent = "";
    list.forEach((l, k) => { const b = el("button", "chip" + (k === loop ? " on" : ""), l.label + ": " + l.chords.map(c => GMusic.shown(c, i.shift || 0, i.capo || 0, null)).join(" – ")); b.title = l.why; b.onclick = () => { loop = k; draw(); }; lb.append(b); });
    const kb = $("inKinds"); kb.textContent = "";
    GIntro.KINDS.forEach(x => { const b = el("button", "chip" + (x.id === kind ? " on" : ""), x.name); b.onclick = () => { kind = x.id; draw(); }; kb.append(b); });
    $("inUndo").hidden = !i.tabPrev;
    $("inInfo").textContent = i.tabGen ? "Tab đang là đoạn dạo Cú soạn (" + (GIntro.KINDS.find(x => x.id === i.tabGen.kind) || {}).name + ", vòng " + i.tabGen.chords.join(" – ") + "), không phải intro gốc của bài." : "";
    $("inNext").hidden = !i.tabGen;
  }
  function make() {
    const i = cur(); if (!i || !list.length) return null;
    const shift = i.shift || 0, capo = i.capo || 0, l = list[loop];
    const chords = l.chords.map(c => GMusic.shown(c, shift, capo, null));
    const key = an.key ? { root: GMusic.mod(an.key.root + shift - capo), minor: an.key.minor } : null;
    const st = GCoach.songStyle(i), meter = st ? st.meter : 4;
    const level = +$("inLevel").value || 2;
    /* the same song, loop, kind and level give the same intro; "Phương án khác" moves to the next one */
    const r = GIntro.make(chords, { kind, level, meter, key, seed: GIntro.seedOf(i.id, chords.join(" "), kind, level, i.introVar || 0) });
    if (!r) { toast("Chưa tạo được intro cho vòng này."); return null; }
    if (i.tab && !i.tabGen) i.tabPrev = i.tab;
    i.tab = r.tab; i.tabGen = { kind, level: r.level, chords }; i.tabSub = r.sub;
    const bpm = i.bpm || (an && an.bpm) || 70; i.tabBpm = Math.max(40, Math.round(bpm * (r.sub > 1 ? 0.7 : 0.9) / 5) * 5);
    save(); TabUi.open(); draw();
    toast("Đã soạn đoạn dạo " + chords.length + " ô nhịp trên " + chords.join(" – ") + ". Bấm 🔊 Nghe, rồi 🎯 Chơi và chấm. Không ưng thì bấm 🔀 Phương án khác.");
    return r;
  }
  $("inMake").onclick = make;
  $("inNext").onclick = () => { const i = cur(); if (!i) return; i.introVar = (i.introVar || 0) + 1; make(); };
  $("inUndo").onclick = () => { const i = cur(); if (!i || !i.tabPrev) return; i.tab = i.tabPrev; delete i.tabPrev; delete i.tabGen; save(); TabUi.open(); draw(); };
  $("sTab").addEventListener("input", () => { const i = cur(); if (i && i.tabGen) { delete i.tabGen; save(); draw(); } });
  /* select Cú's intro loop (first in the list when the song card has one) */
  function pickCu() { const k = list.findIndex(l => l.label === "Intro Cú gợi ý"); if (k >= 0) { loop = k; draw(); } }
  return { open, make, pickCu, get list() { return list; }, set kind(k) { kind = k; } };
})();

/* Tai & hoà âm: rounds of 10 questions; the result feeds Hoà âm (key, degree, scale) or Luyện tai (ear) */
const Quiz = (() => {
  const KINDS = [["key", "Hợp âm thuộc giọng"], ["degree", "Bậc trong giọng"], ["scale", "Nhận âm giai"], ["ear", "Nghe bậc hợp âm"]];
  let kind = "key", q = null, right = 0, n = 0, answered = false;
  const api = { rng: Math.random };
  function kinds() {
    const box = $("qKinds"); box.textContent = "";
    for (const [k, name] of KINDS) { const b = el("button", "chip" + (k === kind ? " on" : ""), name); b.onclick = () => { kind = k; right = n = 0; kinds(); next(); }; box.append(b); }
  }
  function play() { if (!q || !q.play) return; const c = GAudio.context(), t = c.currentTime + 0.05, v = DB.set.metro.vol; q.play.forEach((ch, i) => Diagram.chord(ch, t + i * 1.3, v)); }
  function next() {
    q = GTheory.QUIZ[kind](api.rng); answered = false;
    $("qText").textContent = "Câu " + (n + 1) + "/10. " + q.q; $("qPlay").hidden = !q.play; $("qInfo").textContent = right + " đúng";
    const box = $("qChoices"); box.textContent = "";
    for (const c of q.choices) { const b = el("button", "btn big", c); b.onclick = () => answer(c, b); box.append(b); }
    if (q.play) play();
  }
  function answer(c, b) {
    if (answered) return; answered = true; n++;
    const ok = c === q.answer; if (ok) right++;
    b.classList.add(ok ? "good" : "bad");
    if (!ok) [...$("qChoices").children].find(x => x.textContent === q.answer).classList.add("good");
    if (n >= 10) {
      GCoach.quiz(DB.prog, kind, right, n); save(); Today.draw();
      $("qInfo").textContent = "🦉 Xong lượt: " + right + "/10 đúng. " + (right >= 8 ? "Rất vững!" : right >= 5 ? "Khá rồi, làm thêm lượt nữa nhé." : "Xem lại bảng hợp âm theo giọng ở thẻ Hợp âm rồi thử lại.");
      right = n = 0; setTimeout(next, 2500);
    } else { $("qInfo").textContent = right + " đúng"; setTimeout(next, ok ? 700 : 1600); }
  }
  $("qPlay").onclick = play;
  Tabs.on("ear", () => { kinds(); if (!q) next(); });
  api.answer = c => answer(c, [...$("qChoices").children].find(x => x.textContent === c)); api.next = next;
  Object.defineProperties(api, { q: { get: () => q }, right: { get: () => right }, n: { get: () => n } });
  return api;
})();

/* Hợp âm tab additions: shapes of the key's chords, colour chords, singing the home note */
const ChordsPlus = (() => {
  const COLOR_MAJ = [[0, "maj7"], [2, "m7"], [4, "m7"], [5, "maj7"], [7, "7"], [9, "m7"], [0, "add9"], [7, "sus4"]];
  const COLOR_MIN = [[0, "m7"], [3, "maj7"], [5, "m7"], [7, "7"], [8, "maj7"], [10, "7"], [7, "sus4"]];
  function draw() {
    const root = +$("kRoot").value, minor = $("kMode").value === "1", f = GMusic.flatsFor(root, minor);
    const sh = $("kShapes"); sh.textContent = "";
    for (const r of GMusic.keyChart(root, minor)) { const d = el("div"); Diagram.draw(d, r.chord); sh.append(d.firstChild); }
    const col = $("kColor"); col.textContent = "";
    for (const [iv, q] of minor ? COLOR_MIN : COLOR_MAJ) {
      const name = GMusic.spell(root + iv, f) + q, b = el("button", "kc");
      b.append(el("b", null, name), el("small", null, GTheory.SHAPES[name] ? "chạm để nghe" : "")); b.onclick = () => Diagram.strum(name); col.append(b);
    }
  }
  $("kRoot").addEventListener("change", draw); $("kMode").addEventListener("change", draw);
  async function sing(fake) {
    let midis = fake || null;
    if (!midis) {
      if (!(await Mic.ensure())) return null;
      $("singInfo").textContent = "Đang nghe... hát và giữ nốt"; midis = [];
      const end = performance.now() + 2500;
      await new Promise(done => { const tick = () => { const b = GAudio.samples(), r = b && GPitch.detect(b, GAudio.sampleRate); if (r && r.clarity > 0.85) midis.push(GPitch.midiOf(r.freq, DB.set.a4)); performance.now() > end ? done() : requestAnimationFrame(tick); }; tick(); });
    }
    if (midis.length < 5) { $("singInfo").textContent = "Chưa nghe rõ. Hát to hơn, gần máy hơn."; return null; }
    const m = midis.slice().sort((a, b) => a - b)[midis.length >> 1];
    const maj = GTheory.keyFromMidi(m, false), min = GTheory.keyFromMidi(m, true), pc = GMusic.mod(Math.round(m));
    const capoMaj = GMusic.capoTable({ root: pc, minor: false }).find(c => c.easy && c.capo), capoMin = GMusic.capoTable({ root: pc, minor: true }).find(c => c.easy && c.capo);
    const easy = n => ["C", "G", "D", "A", "E", "Am", "Em", "Dm"].includes(n);
    $("singInfo").textContent = "Nốt " + GPitch.label(Math.round(m)) + " → giọng " + maj + (easy(maj) ? "" : capoMaj ? " (capo " + capoMaj.capo + ", bấm thế " + capoMaj.shapeKey + ")" : "") +
      " hoặc " + min + (easy(min) ? "" : capoMin ? " (capo " + capoMin.capo + ", thế " + capoMin.shapeKey + ")" : "");
    return { maj, min };
  }
  $("singBtn").onclick = () => sing();
  draw();
  return { draw, sing };
})();
