"use strict";
/* "Biến tấu" card under Luyện: the variation library of the chosen style, the 4-bar editor, automatic variation,
   rotation of 4 variations (16 bars), and the bar-by-bar reading of a take (also shown under the main exercise). */
const VaryUi = (() => {
  const V = GVary;
  let style = null, cur = null, bpm = 0, tool = "X", last = null;
  const vp = () => { const p = DB.prog; return p.vary || (p.vary = { mine: {}, best: {} }); };
  const mine = () => style ? (vp().mine[style.id] || (vp().mine[style.id] = [])) : [];
  const perBar = () => style.meter * style.sub;
  const nBars = () => Math.max(1, Math.round(P.parse(cur.text).length / perBar()));

  function setStyle(id) {
    const s = id && P.style(id);
    $("vCard").hidden = !s;
    if (!s) { style = null; return; }
    if (style && style.id === s.id && cur) return;
    style = s; bpm = s.bpm; tool = s.sub > 1 ? "X" : "B";
    load(V.lib(s.id)[0], "lib");
  }
  function load(v, src, opts = {}) {
    cur = { id: v.id || null, name: v.name, src, text: V.toBars(v.text, style.meter, style.sub, opts.bars || Math.max(4, V.bars(v.text, style.meter, style.sub).length)) };
    if (opts.bpm) bpm = opts.bpm;
    last = null; draw();
  }
  function draw() {
    if (!style) return;
    $("vStyle").textContent = style.name;
    const lib = $("vLib"); lib.textContent = "";
    const best = vp().best;
    const chip = (v, src) => {
      const r = best[style.id + ":" + v.id];
      const b = el("button", "chip" + (cur && cur.id === v.id ? " on" : ""), (src === "mine" ? "★ " : "•".repeat(v.lvl || 1) + " ") + v.name + (r && r.best ? " · " + r.best + "%" : ""));
      b.title = v.text; b.onclick = () => load(v, src); return b;
    };
    V.lib(style.id).forEach(v => lib.append(chip(v, "lib")));
    mine().forEach(v => lib.append(chip(v, "mine")));
    const tb = $("vTools"); tb.textContent = "";
    for (const t of V.TOOLS) {
      const b = el("button", "chip tool" + (t === tool ? " on" : ""), t === "-" ? "nghỉ" : t);
      b.onclick = () => { tool = t; $("vMore").open = true; draw(); }; tb.append(b);
    }
    drawGrid(null);
    $("vName").value = cur.src === "mine" ? cur.name : "";
    $("vDel").hidden = cur.src !== "mine";
    $("vBpm").textContent = bpm;
    $("vInfo").textContent = cur.name + " · " + nBars() + " ô nhịp · nghe trên vòng " + Demo.loopOf(style.id).join(" – ");
    $("vResult").textContent = ""; $("vDetail").textContent = "";
  }
  function drawGrid(rows) {
    const g = $("vGrid"); g.textContent = "";
    g.style.gridTemplateColumns = "repeat(" + perBar() + ", minmax(26px, 1fr))"; g.classList.toggle("long", nBars() > 4);
    const toks = P.parse(cur.text), worst = {};
    if (rows) for (const r of rows) { const v = !r.hit ? 0 : r.ok ? 2 : 1; worst[r.slot] = Math.min(worst[r.slot] ?? 2, v); }
    toks.forEach((t, i) => {
      const k = i % perBar();
      const b = el("button", "slot vcell" + (t === "-" ? " rest" : "") + (k % style.sub === 0 ? " beat" : ""), t);
      PatView.face(b, t, k, style.sub);
      if (k === 0) { b.dataset.bar = Math.floor(i / perBar()) + 1; const ch = Demo.loopOf(style.id)[Math.floor(i / perBar()) % 4]; b.dataset.chord = ch; }
      if (rows && worst[i] != null) b.classList.add(["miss", "off", "good"][worst[i]]);
      if (rows && rows.some(r => r.slot === i && r.wrongDir)) b.classList.add("wrongdir");
      b.setAttribute("aria-label", "Ô nhịp " + (Math.floor(i / perBar()) + 1) + ", ô " + (k + 1) + ": " + t);
      b.onclick = () => paint(i);
      g.append(b);
    });
  }
  function paint(i) {
    if (Runner.busy) return;
    if (!$("vMore").open) { $("vMore").open = true; toast("Đã mở phần tự soạn: chọn nét rồi chạm vào ô để vẽ."); return; }
    const toks = P.parse(cur.text);
    toks[i] = toks[i] === tool ? "-" : tool;
    if (toks.every(t => t === "-")) { toast("Cần ít nhất một tiếng gảy."); return; }
    cur = { id: null, name: cur.src === "edit" ? cur.name : "Mẫu soạn", src: "edit", text: toks.join(" ") };
    draw();
  }
  const exOf = () => ({ melodic: false, name: cur.name, text: cur.text, slots: P.parse(cur.text), meter: style.meter, sub: style.sub, bars: nBars() });

  async function go() {
    if (Runner.busy) { Runner.stop(); return; }
    const ex = exOf(), plan = Runner.planOf(ex, bpm);
    $("vGo").textContent = "⏹ Dừng"; $("vResult").textContent = "Đếm vào 1 ô nhịp..."; $("vDetail").textContent = "";
    const out = await Runner.run(ex, bpm, t => lightSlot($("vGrid"), ex, plan, t));
    $("vGo").textContent = "▶ Chơi và chấm";
    if (!out) { $("vResult").textContent = ""; return; }
    finish(out, ex);
  }
  function finish({ plan, res, seconds }, ex) {
    last = res; res.bpm = bpm;
    const p = DB.prog, isPick = ex.slots.filter(t => /^[1-6]+$/.test(t)).length > ex.slots.filter(t => /^[XLP]$/.test(t)).length;
    if (bpm >= style.bpm * 0.75) C.skill(p, isPick ? "pick" : "strum", res.score);
    C.addTime(p, seconds); C.logTake(p, style.id, 0, res, { kind: isPick ? "pick" : "strum" }, Date.now());
    if (cur.id) { const k = style.id + ":" + cur.id, r = vp().best[k] || (vp().best[k] = { best: 0, bpm: 0, tries: 0 }); r.tries++; r.at = Date.now(); r.best = Math.max(r.best, res.score); if (res.pass) r.bpm = Math.max(r.bpm, bpm); }
    let kept = "";
    if (cur.src === "auto" && res.pass) { const v = keep("Tự biến tấu " + (mine().length + 1)); kept = " Đã giữ mẫu này vào thư viện: " + v.name + "."; }
    save();
    if (kept) draw();
    const dirNote = DirCheck.after(ex, arguments[0]);
    drawGrid(res.rows);
    $("vResult").textContent = "⭐".repeat(res.stars) + " " + res.score + "% · trúng " + res.ok + "/" + res.n + (res.avg != null ? " · lệch TB " + res.avg + " ms" : "") + kept + dirNote;
    detail($("vDetail"), plan, res, ex, b => focus(ex, b, bpm));
    if (typeof Today !== "undefined") Today.draw();
  }
  function keep(name) {
    const v = { id: "m" + Date.now().toString(36), name, text: cur.text, at: Date.now() };
    mine().push(v); cur = { id: v.id, name: v.name, src: "mine", text: v.text }; save(); return v;
  }

  /* the bar-by-bar reading: a bar chart of the bars, then Cú's points, then "Tập riêng ô nhịp N" */
  function detail(box, plan, res, ex, onFocus) {
    box.textContent = "";
    const an = V.analyse(plan, res);
    if (an.bars.length > 1) {
      const row = el("div", "barchart");
      for (const b of an.bars) {
        const c = el("div", "bc" + (an.worst && an.focus === b.bar ? " worst" : ""));
        const fill = el("i"); fill.style.height = Math.max(6, b.score) + "%";
        fill.className = b.score >= 85 ? "good" : b.score >= 60 ? "off" : "miss";
        c.append(el("span", "bc-col", null)); c.firstChild.append(fill);
        c.append(el("b", null, b.score + "%"), el("small", "muted", "ô " + (b.bar + 1) + (b.lean != null && Math.abs(b.lean) >= 20 ? (b.lean > 0 ? " · trễ " : " · sớm ") + Math.abs(b.lean) : "")));
        row.append(c);
      }
      box.append(row);
    }
    const ul = el("ul", "tips"); an.tips.forEach(t => ul.append(el("li", null, t))); box.append(ul);
    const row = el("div", "row");
    if (an.focus != null && onFocus && !ex.melodic) {
      const b = el("button", "btn small", "🎯 Tập riêng ô nhịp " + (an.focus + 1) + " (chậm hơn)");
      b.onclick = () => onFocus(an.focus); row.append(b);
    }
    /* Cú AI reads the score sheet of the take (never the sound) and explains where and why, and what to do */
    const ai = el("button", "btn small", "🦉 Cú thẩm định"), note = el("p", "ai-note");
    ai.onclick = async () => {
      ai.disabled = true; note.textContent = "🦉 Cú đang xem bảng chấm...";
      const r = await Hub.ask("Thẩm định lần chơi vừa rồi từ bảng chấm: sai ở ô nhịp nào, loại tiếng nào, vì sao hay gặp, và tập thế nào (BPM, tập riêng đoạn nào).", C.takeBrief(DB.prog, ex, res, an));
      note.textContent = r ? "🦉 " + r.text : "🦉 Cú AI chưa dùng được ở đây (cần đăng nhập tài khoản gia đình trong Nhà Học Nhí và bật Cú AI). Các nhận xét ở trên là Cú chấm theo luật, vẫn dùng được.";
      ai.disabled = false;
    };
    row.append(ai); box.append(row, note);
    return an;
  }
  /* one bar of an exercise, 4 times, at 85% of the tempo, in the editor */
  function focus(ex, b, atBpm) {
    const sid = ex.style ? ex.style.id : style && style.id;
    if (!sid) return;
    if (!style || style.id !== sid) setStyle(sid);
    const one = V.barOfPattern(ex.slots, ex.meter, ex.sub, b);
    load({ id: null, name: "Tập riêng ô nhịp " + (b + 1), text: one }, "focus", { bars: 4, bpm: Math.max(30, Math.round(atBpm * 0.85 / 5) * 5) });
    $("vCard").scrollIntoView({ behavior: "smooth", block: "start" });
    toast("Đã đưa ô nhịp " + (b + 1) + " vào bảng biến tấu, chậm hơn 15%.");
  }

  $("vGo").onclick = go;
  $("vListen").onclick = () => { const ex = exOf(); Demo.play(ex, Runner.planOf(ex, bpm), Demo.loopOf(style.id)); };
  $("vMinus").onclick = () => { bpm = Math.max(30, bpm - 5); $("vBpm").textContent = bpm; };
  $("vPlus").onclick = () => { bpm = Math.min(Math.round(style.bpm * 1.6), bpm + 5); $("vBpm").textContent = bpm; };
  $("vAuto").onclick = () => {
    const lv = +$("vLevel").value || 2, base = cur.src === "rot" ? V.bars(cur.text, style.meter, style.sub).slice(0, 4).flat().join(" ") : cur.text;
    const text = V.vary(base, style.meter, style.sub, lv, Date.now());
    cur = { id: null, name: "Biến tấu " + ["", "nhẹ", "vừa", "nhiều"][lv] + " từ " + cur.name.replace(/^Biến tấu \S+ từ /, ""), src: "auto", text };
    draw(); toast("Khung của điệu giữ nguyên, phần còn lại đã đổi. Chơi đạt 85% thì mẫu được giữ lại.");
  };
  $("vRot").onclick = () => {
    const list = V.lib(style.id).filter(v => (vp().best[style.id + ":" + v.id] || {}).best >= 85).concat(mine());
    const pool = list.length >= 2 ? list : V.lib(style.id);
    const r = V.rotation(pool, style.meter, style.sub, Date.now());
    cur = { id: null, name: "Xoay vòng: " + r.names.join(" → "), src: "rot", text: r.text };
    draw(); toast(list.length >= 2 ? "16 ô nhịp, đổi kiểu mỗi 4 ô." : "Chưa đủ mẫu đã qua, Cú lấy ngẫu nhiên trong thư viện.");
  };
  $("vSave").onclick = () => {
    const name = $("vName").value.trim() || "Mẫu của tôi " + (mine().length + 1);
    if (cur.src === "mine") { const v = mine().find(x => x.id === cur.id); if (v) { v.name = name; v.text = cur.text; cur.name = name; save(); draw(); toast("Đã cập nhật " + name + "."); return; } }
    keep(name); draw(); toast("Đã lưu " + name + " vào thư viện " + style.name + ".");
  };
  $("vDel").onclick = () => {
    const b = $("vDel");
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Chạm lần nữa để xoá"; setTimeout(() => { b.dataset.sure = ""; b.textContent = "🗑 Xoá mẫu"; }, 3000); return; }
    b.dataset.sure = ""; b.textContent = "🗑 Xoá mẫu";
    vp().mine[style.id] = mine().filter(x => x.id !== cur.id); save(); load(V.lib(style.id)[0], "lib");
  };
  $("vCopy").onclick = () => { const one = V.bars(cur.text, style.meter, style.sub)[0].join(" "); cur = { id: null, name: "Mẫu soạn", src: "edit", text: V.toBars(one, style.meter, style.sub, 4) }; draw(); };

  return { setStyle, detail, focus, load: (text, name) => load({ id: null, name: name || "Mẫu soạn", text }, "edit"),
    get cur() { return cur; }, get bpm() { return bpm; }, set bpm(v) { bpm = v; }, get last() { return last; }, go, paint, set tool(t) { tool = t; } };
})();
