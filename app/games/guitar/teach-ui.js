"use strict";
/* 🎓 The teaching card of a scale or arpeggio level in Luyện: where the level sits in the program, the shape on the
   neck with the finger of each place and its roots, what each hand does, the common mistakes, and a speed ladder
   (look, listen, 60%, 80%, full tempo, above). Each note of the row below gets its finger and pick stroke. */
const TeachUi = (() => {
  const NS = "http://www.w3.org/2000/svg";
  /* the shape across the neck: string 1 on top as in a tab, frets left to right, the finger in each dot */
  function neck(sh) {
    const n = sh.to - sh.from + 1, W = 40 + n * 44, H = 132, x = f => 28 + (f - sh.from + 0.5) * 44, y = s => 14 + (s - 1) * 20;
    const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 " + W + " " + H); s.setAttribute("width", Math.round(W * 1.5)); s.setAttribute("height", Math.round(H * 1.5)); s.setAttribute("class", "teach-neck");
    s.setAttribute("role", "img"); s.setAttribute("aria-label", "Hình thế tay, ngăn " + sh.from + " đến " + sh.to);
    const add = (tag, at, txt) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; s.append(e); return e; };
    for (let st = 1; st <= 6; st++) add("line", { x1: 28, y1: y(st), x2: 28 + n * 44, y2: y(st), class: "st" });
    for (let f = 0; f <= n; f++) add("line", { x1: 28 + f * 44, y1: y(1), x2: 28 + f * 44, y2: y(6), class: sh.from === 1 && f === 0 ? "nut" : "fr" });
    for (let f = sh.from; f <= sh.to; f++) add("text", { x: x(f), y: H - 4, class: "fn" }, f);
    for (const d of sh.dots) {
      if (d.f === 0) { add("circle", { cx: 16, cy: y(d.s), r: 7, class: "open" + (d.root ? " root" : "") }); add("text", { x: 16, y: y(d.s) + 4, class: "fi" }, "0"); continue; }
      add("circle", { cx: x(d.f), cy: y(d.s), r: 9, class: "dot" + (d.root ? " root" : "") });
      add("text", { x: x(d.f), y: y(d.s) + 4, class: "fi" }, d.finger);
    }
    return s;
  }
  const step = (prog, key) => ((prog.ladder || {})[key]) || 0;
  /* draw into box for the exercise; setBpm(b) sets the take's tempo; listen() plays the model */
  function draw(box, ex, { prog, key, setBpm, listen, passed }) {
    box.textContent = "";
    if (!ex || !ex.melodic || !/^(scale|run)$/.test(ex.area)) { box.hidden = true; return; }
    box.hidden = false;
    const L = GTeach.lesson(ex);
    const head = el("div", "teach-stage");
    const dots = el("div", "teach-path");
    GTeach.STAGES.forEach((s, i) => { const d = el("span", "tp" + (i + 1 === L.stageNo ? " on" : i + 1 < L.stageNo ? " past" : ""), String(i + 1)); d.title = s.name + ": " + s.what; dots.append(d); });
    head.append(el("b", null, "Giai đoạn " + L.stageNo + "/" + L.stages + ": " + L.stage.name), el("span", "small muted", " · " + L.stage.what), dots);
    box.append(head);
    const sh = GTeach.shape(ex), fig = el("div", "teach-fig");
    fig.append(neck(sh), el("p", "small muted", "Số trong chấm là ngón tay trái (1 trỏ, 2 giữa, 3 áp út, 4 út, 0 dây buông). Chấm đậm là nốt gốc." + (L.shifts ? " Bài có " + L.shifts + " chỗ dời thế tay, đánh dấu ⇢ dưới nốt." : "")));
    box.append(fig);
    /* the how-to folds away once the level is passed */
    const how = el("details", "teach-how"); how.open = !passed; how.append(el("summary", null, "📖 Cách tập bài này: mục đích, hai tay, lỗi hay gặp"));
    const sec = (t, body, to = how) => { const d = el("div", "teach-sec"); d.append(el("h4", null, t)); if (typeof body === "string") d.append(el("p", null, body)); else d.append(body); to.append(d); };
    sec("🎯 Tập để làm gì", L.goal + (L.extra ? " " + L.extra : ""));
    sec("✋ Tay trái", L.left);
    sec("🎸 Tay phải: " + (L.pick === "eco" ? "gảy tiết kiệm" : "gảy luân phiên"), L.right);
    const ul = el("ul"); L.mistakes.forEach(m => ul.append(el("li", null, m))); sec("⚠️ Lỗi hay gặp", ul);
    box.append(how);
    /* the ladder: each tempo step is ticked once a take at that tempo or faster reached 85% */
    const got = step(prog, key), row = el("div", "teach-ladder");
    L.steps.forEach((s, i) => {
      const done = s.ratio ? got >= s.ratio - 1e-9 || (s.ratio === 1 && passed) : false;
      const b = el("button", "btn small" + (done ? " done" : ""), (done ? "✓ " : (i + 1) + ". ") + s.name);
      b.title = s.how;
      b.onclick = () => { if (s.id === "hear") listen(); else if (s.ratio) setBpm(Math.max(30, Math.round(ex.bpm * s.ratio / 5) * 5)); else box.querySelector(".teach-neck").scrollIntoView({ block: "center", behavior: "smooth" }); hint.textContent = s.how; };
      row.append(b);
    });
    const hint = el("p", "small muted", "Bấm từng bước theo thứ tự. " + L.steps[2].how);
    const d = el("div", "teach-sec"); d.append(el("h4", null, "🪜 Các bước tập"), row, hint); box.append(d);
  }
  /* finger, stroke and shift marks for the note row */
  function marks(ex) {
    if (!ex || !ex.melodic || !/^(scale|run)$/.test(ex.area)) return null;
    const f = GTeach.fingers(ex), p = GTeach.picks(ex);
    return ex.notes.map((t, i) => (f.shift[i] ? "⇢" : "") + (f.fingers[i] ?? "") + " " + GTeach.arrow(p[i]));
  }
  /* a take at bpm with score: remember the highest tempo ratio passed */
  function record(prog, key, ex, bpm, res) {
    if (!res || res.score < 85 || !ex.bpm) return;
    const L = prog.ladder || (prog.ladder = {}), r = Math.round(bpm / ex.bpm * 100) / 100;
    if (r > (L[key] || 0)) L[key] = r;
  }
  return { draw, marks, record, neck };
})();
