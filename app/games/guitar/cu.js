"use strict";
/* Cú on the "Hôm nay" page: the 15-minute session, the 8 stages for beginners, Hỏi Cú (AI when the hub has it,
   rules otherwise), and the notebook of habits with a drill for each. */
const Cu = (() => {
  const C = GCoach, prog = () => DB.prog;
  /* go somewhere from a plan step */
  function go(g) {
    if (!g) return;
    if (g.tab) Tabs.show(g.tab);
    else if (g.area) Practice.openLevel(g.area, g.n);
    else if (g.changes) { Tabs.show("luyen"); PSeg.show("change"); }
    else if (g.song) { Tabs.show("songs"); Songs.open(g.song); }
  }

  /* ---------- the session ---------- */
  let sess = null, clockT = 0;
  function startSession() {
    sess = { at: Date.now(), steps: C.session(prog(), DB.items), i: 0, warned: false };
    $("sessBox").hidden = false; $("sessNote").textContent = ""; drawSession(); tick();
    clearInterval(clockT); clockT = setInterval(tick, 1000);
    reveal("sessBox", { block: "start" });
  }
  function tick() {
    if (!sess) return;
    const s = Math.floor((Date.now() - sess.at) / 1000); $("sessClock").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); drawBar($("sessClock").textContent);
    if (s >= 15 * 60 && !sess.warned) { sess.warned = true; toast("Đã 15 phút: nghỉ tay một chút nhé, đầu ngón cần nghỉ."); }
  }
  /* the bar under the tabs on every screen: which step, and one button to the next one */
  function drawBar(clock) {
    const st = sess && sess.steps[sess.i]; $("sessBar").hidden = !st; if (!st) return;
    if (clock) sess.clock = clock;
    $("sessBarText").textContent = "⏱ " + (sess.clock || "0:00") + " · Bước " + (sess.i + 1) + "/" + sess.steps.length + ": " + st.title;
    $("sessBarNext").textContent = st.id === "wrap" ? "Nghe Cú tổng kết" : "Xong, bước tiếp ▶";
  }
  $("sessBarNext").onclick = () => next(true);
  function drawSession() {
    drawBar();
    const box = $("sessSteps"); box.textContent = "";
    sess.steps.forEach((st, k) => {
      const r = el("div", "step" + (k < sess.i ? " done" : k === sess.i ? " next" : ""));
      const t = el("div", "step-main"); t.append(el("b", null, st.title), el("div", "small muted", st.min + " phút"));
      const act = el("div", "row");
      if (k === sess.i) {
        if (st.go) { const b = el("button", "btn small primary", "Làm ▶"); b.onclick = () => go(st.go); act.append(b); }
        const d = el("button", "btn small", st.id === "wrap" ? "Nghe Cú tổng kết" : "Xong bước này ✓"); d.onclick = () => next(); act.append(d);
      }
      if (act.children.length) t.append(act);
      r.append(el("span", "tick", k < sess.i ? "✓" : String(k + 1)), t); box.append(r);
    });
  }
  /* goOn = true: open the next step at once instead of waiting on Hôm nay */
  async function next(goOn) {
    if (!sess) return;
    const st = sess.steps[sess.i];
    if (!st) return;
    if (st.id === "wrap") { Tabs.show("today"); return wrap(); }
    sess.i++; drawSession(); Today.draw();
    const now = sess.steps[sess.i];
    if (now.id === "wrap") { Tabs.show("today"); reveal("sessBox", { block: "start" }); }
    else if (goOn === true && now.go) { go(now.go); window.scrollTo(0, 0); }
  }
  async function wrap() {
    const rule = C.wrapUp(prog(), sess.at);
    $("sessNote").textContent = "🦉 " + rule;
    prog().sessions = (prog().sessions || []).concat({ at: sess.at, min: Math.round((Date.now() - sess.at) / 60000) }).slice(-60); save();
    const ai = await Hub.ask("Viết 2-3 câu nhận xét buổi tập guitar vừa xong: khen một điều cụ thể, chỉ một việc cho buổi sau.", C.brief(prog(), DB.items, { session: rule }));
    if (ai && ai.text) $("sessNote").textContent = "🦉 " + ai.text;
    sess.i = sess.steps.length; drawSession(); clearInterval(clockT);
    return $("sessNote").textContent;
  }
  $("sessBtn").onclick = startSession;
  $("sessEnd").onclick = () => { clearInterval(clockT); sess = null; $("sessBox").hidden = true; drawBar(); };

  /* ---------- 8 stages ---------- */
  function drawMap() {
    const box = $("mapList"); box.textContent = ""; box.closest(".card").hidden = !!prog().kid;
    if (prog().kid) return;
    const map = C.adultMap(prog(), DB.items); $("mapSum").textContent = Math.round(map.reduce((a, r) => a + r.pct, 0) / map.length) + "% cả lộ trình";
    for (const r of map) {
      const row = el("div", "map-row"), bar = el("div", "bar"), fill = el("i"); fill.style.width = r.pct + "%"; bar.append(fill);
      const t = el("div"); t.append(el("b", null, r.name), el("small", "muted", " " + r.have + "/" + r.of + " · " + r.what));
      row.append(t, bar);
      if (r.go && r.pct < 100) { const b = el("button", "btn small", "Tập ▶"); b.onclick = () => go(r.go); row.append(b); } else row.append(el("span", "small", r.pct >= 100 ? "✓" : ""));
      box.append(row);
    }
  }
  function drawStages() {
    const show = prog().kid;
    $("stageCard").hidden = !show;
    if (!show) return;
    const st = C.stage(prog(), DB.items);
    $("stageHead").textContent = "🌱 Lộ trình 8 chặng · " + st.done + "/8";
    const box = $("stageList"); box.textContent = "";
    for (const s of st.list) {
      const r = el("div", "step" + (s.done ? " done" : s.now ? " next" : ""));
      const t = el("div", "step-main"); t.append(el("b", null, s.id + ". " + s.name), el("div", "small muted", s.goal + " · Mốc: " + s.test));
      if (s.now) { const b = el("button", "btn small primary", "Tập chặng này ▶"); b.onclick = () => go(s.go); const a = el("div", "row"); a.append(b); t.append(a); }
      r.append(el("span", "tick", s.done ? "✓" : String(s.id)), t); box.append(r);
    }
  }

  /* ---------- Hỏi Cú ---------- */
  async function ask(qid, text) {
    const rule = qid ? C.answer(prog(), qid, DB.items) : null, box = $("askReply");
    box.hidden = false; box.textContent = rule ? "🦉 " + rule : "🦉 Cú đang nghĩ...";
    const ai = await Hub.ask(text, C.brief(prog(), DB.items, rule ? { builtIn: rule, asked: text } : { asked: text }));
    if (ai && ai.text) box.textContent = "🦉 " + (rule ? rule + "\n\nCú nói thêm: " : "") + ai.text;
    else if (!rule) box.textContent = "🦉 " + C.answer(prog(), "", DB.items) + " Hãy thử các câu hỏi nhanh ở trên.";
    return box.textContent;
  }
  for (const q of C.ASK) { const b = el("button", "chip", q.q); b.onclick = () => ask(q.id, q.q); $("askChips").append(b); }
  $("askGo").onclick = () => { const t = $("askText").value.trim(); if (t) ask(null, t); };
  $("askText").addEventListener("keydown", e => { if (e.key === "Enter") $("askGo").click(); });

  /* ---------- notebook ---------- */
  function drawBook() {
    const box = $("noteBook"); box.textContent = "";
    const hs = C.habits(prog());
    if (!hs.length) box.append(el("p", "small muted", "Chơi vài bài có chấm điểm, Cú sẽ ghi lại lỗi hay mắc và giao bài luyện đúng chỗ đó."));
    for (const h of hs) {
      const r = el("div", "plan-row"), t = el("div"); t.append(el("b", null, h.text), el("div", "small muted", h.tip)); r.append(t);
      if (h.drill) { const b = el("button", "btn small", "Luyện ▶"); b.onclick = () => go(h.drill); r.append(b); }
      box.append(r);
    }
    const perf = DB.items.filter(i => i.perf || i.tabBest).sort((a, b) => ((b.perf || {}).at || 0) - ((a.perf || {}).at || 0)).slice(0, 5);
    if (perf.length) { const ul = el("ul", "small"); perf.forEach(i => ul.append(el("li", null, i.title + ": " + (i.perf ? "biểu diễn " + i.perf.best + "% " + "⭐".repeat(i.perf.stars) + (i.bpm ? " ở " + i.bpm + " BPM" : "") : "") + (i.tabBest ? " · tab " + i.tabBest + "%" : "")))); box.append(ul); }
    $("weekNote").textContent = "📅 " + C.weekNote(prog());
  }
  function draw() { drawMap(); drawStages(); drawBook(); }
  Tabs.on("today", draw);
  draw();
  return { draw, startSession, next, wrap, ask, go, get sess() { return sess; } };
})();
