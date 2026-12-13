"use strict";
/* "🦉 Cú dạy từng câu" in the Tab card: the path of GLesson over the tab's câu, the step to do now with what to do,
   and one button that runs it (listen at 70%, wait mode, a graded take at 60/80/100% on just that câu or join).
   The learner can tap any câu on the path to work on it. State per song: item.tabLesson { sig, u, s, best }; a
   different tab (another text) starts the path again. */
const LessonUi = (() => {
  const cur = () => Songs.cur;
  let busy = false;
  const secs = () => { const sc = TabPlayer.score; return sc ? sc.sections : []; };
  const sig = i => (i.tab || "").length + ":" + secs().map(s => s.name).join("|");
  function state() {
    const i = cur(); if (!i || !secs().length) return null;
    if (!i.tabLesson || i.tabLesson.sig !== sig(i)) { i.tabLesson = Object.assign(GLesson.fresh(), { sig: sig(i) }); }
    return i.tabLesson;
  }
  function open() { draw(); }
  function draw(note) {
    const st = state();
    $("tlBox").hidden = !st;
    if (!st) return;
    const ss = secs(), now = GLesson.step(st, ss), list = GLesson.units(ss.length), path = $("tlPath");
    path.textContent = "";
    list.forEach((u, k) => {
      const done = k < st.u, b = el("button", "chip" + (k === st.u ? " on" : "") + (done ? " done" : ""), (done ? "✓ " : "") + GLesson.unitName(u, ss));
      b.title = "Học " + GLesson.unitName(u, ss);
      b.onclick = () => { if (busy) return; GLesson.goto(st, k); save(); draw(); };
      path.append(b);
    });
    st.fin = !now;
    if (!now) {
      $("tlStep").textContent = "🎉 Đã đi hết lộ trình: cả bài ở 100%. Chạm một câu ở trên để ôn lại.";
      $("tlGo").hidden = true; $("tlSkip").hidden = true;
    } else {
      const dots = now.stages.map((x, k) => (k < st.s ? "●" : k === st.s ? "◉" : "○") + " " + GLesson.STAGES[x].name).join("  ");
      $("tlStep").textContent = "";
      $("tlStep").append(el("b", null, now.name + ": " + now.label), el("br"), el("span", "small", dots), el("br"), el("span", "small muted", now.how));
      $("tlGo").hidden = false; $("tlSkip").hidden = false;
      $("tlGo").textContent = now.stage === "listen" ? "▶ Nghe mẫu" : now.stage === "wait" ? "⏸ Bắt đầu đàn từng nốt" : "🎯 Đàn " + now.label;
    }
    $("tlInfo").textContent = (note ? note + " " : "") + "Lộ trình " + GLesson.progress(st, ss) + "%.";
  }
  function result(score) {
    const st = state(); if (!st) return null;
    const r = GLesson.advance(st, secs(), score);
    save(); busy = false; draw(r.text);
    if (r.move === "up" || r.move === "done") toast(r.text);
    return r;
  }
  async function go() {
    const st = state(); if (!st || busy) return null;
    const now = GLesson.step(st, secs()); if (!now) return null;
    TabPlayer.stop(); TabPlayer.waitOff();
    if (now.stage === "listen") {
      TabPlayer.setSpeed(now.speed); TabPlayer.play(now.from, now.to);
      return result(100);
    }
    if (now.stage === "wait") {
      const w = TabPlayer.wait({ from: now.from, to: now.to, onDone: r => result(r.score) });
      if (!w) { toast("Câu này không có nốt để đàn."); }
      $("tlInfo").textContent = "Đàn chậm từng nốt; đàn sai thì nốt hiện đỏ, đàn lại nốt đó.";
      return w;
    }
    busy = true;
    const r = await TabUi.take({ from: now.from, to: now.to }, now.speed);
    if (!r) { busy = false; draw(); return null; }
    return result(r.score);
  }
  $("tlGo").onclick = go;
  $("tlSkip").onclick = () => { const st = state(); if (!st || busy) return; const now = GLesson.step(st, secs()); if (!now) return; st.s++; if (st.s >= now.stages.length) { st.u++; st.s = 0; } save(); draw("Đã bỏ qua " + now.label + "."); };
  $("tlReset").onclick = () => { const i = cur(); if (!i || busy) return; delete i.tabLesson; save(); draw("Học lại từ câu đầu."); };
  return { open, draw, go, result, get state() { return state(); }, get busy() { return busy; }, set busy(v) { busy = v; } };
})();
