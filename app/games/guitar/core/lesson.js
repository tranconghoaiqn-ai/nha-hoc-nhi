"use strict";
/* 🦉 Cú dạy từng câu: the path through a tab. Each câu: listen to it, play it note by note with the app waiting
   (wait mode), then in time at 60%, 80%, 100% of the tempo. Every two câu are joined (80%, 100%), and the whole tab
   is played once at the end. A step is passed at 85% or more; a take under 50% at 80% or 100% goes back one speed.
   State: { u: unit index, s: stage index, best: { "u.s": score } }. No DOM. */
const GLesson = (() => {
  const PASS = 85, LOW = 50;
  const STAGES = {
    listen: { name: "Nghe mẫu", speed: 0.7, how: "Nghe và xem câu chạy chậm (70%): nhìn tay trái trên cần đàn, nghe các nốt luyến, vuốt." },
    wait: { name: "Từng nốt", speed: null, how: "App chờ anh/chị đàn đúng từng nốt mới đi tiếp, không cần theo nhịp. Nốt sai hiện đỏ ngay." },
    s60: { name: "60%", speed: 0.6, how: "Đàn theo nhịp ở 60% tốc độ, có 1 ô nhịp đếm vào." },
    s80: { name: "80%", speed: 0.8, how: "Đàn theo nhịp ở 80% tốc độ." },
    s100: { name: "100%", speed: 1, how: "Đàn đúng tốc độ bài." }
  };
  const PLAN = { cau: ["listen", "wait", "s60", "s80", "s100"], join: ["s80", "s100"], all: ["s100"] };

  /* units for n câu: câu 1, câu 2, nối 1-2, câu 3, câu 4, nối 3-4, ..., cả bài */
  function units(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push({ kind: "cau", a: i, b: i });
      if (i % 2 === 1) out.push({ kind: "join", a: i - 1, b: i });
    }
    if (n > 1) out.push({ kind: "all", a: 0, b: n - 1 });
    return out;
  }
  const unitName = (u, secs) => u.kind === "cau" ? (secs[u.a] && secs[u.a].name || "Câu " + (u.a + 1)) : u.kind === "join" ? "Nối " + (secs[u.a] && secs[u.a].name || u.a + 1) + " + " + (secs[u.b] && secs[u.b].name || u.b + 1) : "Cả bài";
  const fresh = () => ({ u: 0, s: 0, best: {} });

  /* the step to do now: unit, stage, its range in beats over the sections ({beat, end}) */
  function step(st, secs) {
    const list = units(secs.length), u = list[st.u];
    if (!u) return null;
    const id = PLAN[u.kind][st.s], stage = STAGES[id];
    const from = u.kind === "all" ? 0 : secs[u.a].beat, to = u.kind === "all" ? secs[secs.length - 1].end : secs[u.b].end;
    return { unit: u, name: unitName(u, secs), stage: id, label: stage.name, speed: stage.speed, how: stage.how, from, to, index: st.u, total: list.length, stages: PLAN[u.kind] };
  }

  /* a result in: up (next stage or unit), stay, or down one speed */
  function advance(st, secs, score) {
    const now = step(st, secs); if (!now) return { move: "done" };
    const key = st.u + "." + st.s;
    st.best[key] = Math.max(st.best[key] || 0, score);
    if (now.stage === "listen" || score >= PASS) {
      st.s++;
      if (st.s >= PLAN[now.unit.kind].length) { st.u++; st.s = 0; }
      const nx = step(st, secs);
      return { move: nx ? "up" : "done", text: now.stage === "listen" ? "Giờ đàn từng nốt nhé." : nx ? "Đạt " + score + "%. " + (nx.index !== now.index ? "Xong " + now.name + ", sang " + nx.name + "." : "Lên " + nx.label + ".") : "Đạt " + score + "%. Xong cả bài, giỏi lắm!" };
    }
    const k = PLAN[now.unit.kind].indexOf(now.stage);
    if (score < LOW && (now.stage === "s80" || now.stage === "s100") && k > 0) {
      st.s = k - 1;
      return { move: "down", text: score + "%: còn nhanh quá. Về " + STAGES[PLAN[now.unit.kind][k - 1]].name + " cho chắc tay rồi lên lại." };
    }
    return { move: "stay", text: score + "%: cần " + PASS + "% để lên. Đàn lại " + now.label + (now.stage === "wait" ? ", chậm thôi, nhìn kỹ nốt đỏ." : ".") };
  }
  /* jump to a unit (the learner taps a câu on the path) */
  function goto(st, u) { st.u = u; st.s = 0; return st; }
  /* how far the path is done: 0-100 */
  function progress(st, secs) {
    const list = units(secs.length); let all = 0, done = 0;
    list.forEach((u, i) => { const n = PLAN[u.kind].length; all += n; done += i < st.u ? n : i === st.u ? st.s : 0; });
    return all ? Math.round(100 * done / all) : 0;
  }

  const api = { PASS, LOW, STAGES, PLAN, units, unitName, fresh, step, advance, goto, progress };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
