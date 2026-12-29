"use strict";
/* The song book: list with search and filters, import from the learner's Excel file, and one song's page
   (links with an in-app YouTube player that loops A-B and slows down, notes, lyrics with chords, key/capo). */
const Songs = (() => {
  let cur = null, scrollT = 0, fontPx = 19;
  const find = id => DB.items.find(i => i.id === id);
  function fillFilters() {
    const st = $("fStyle"); st.textContent = ""; st.append(new Option("Mọi điệu", ""));
    const used = new Set(DB.items.flatMap(i => i.styles));
    for (const n of GSongbook.STYLE_NAMES.filter(n => used.has(n))) st.append(new Option(n, n));
    const ss = $("fStatus"); if (!ss.options.length) { ss.append(new Option("Mọi trạng thái", "")); for (const s of GSongbook.STATUS) ss.append(new Option(s.name, s.id)); }
    const s2 = $("sStatus"); if (!s2.options.length) for (const s of GSongbook.STATUS) s2.append(new Option(s.name, s.id));
  }
  const statusName = id => (GSongbook.STATUS.find(s => s.id === id) || {}).name || "";
  let shown = 40; /* a long book opens in parts */
  function row(i) {
    const r = el("button", "item"); r.dataset.id = i.id;
    const left = el("div", "it-main");
    left.append(el("b", null, (i.kind === "lesson" ? "📘 " : "🎵 ") + i.title));
    const meta = el("div", "small muted");
    const sp = i.kind === "song" && i.plan ? GCoach.songPlan(i, DB.prog, []) : null;
    const lv = i.kind === "song" ? GCoach.songLevel(i) : null;
    meta.textContent = [i.styles.join(", ") || (i.tag && i.tag.style ? "Cú đoán " + i.tag.style : ""), lv ? "độ khó " + lv + "/5" : "", i.ai ? "🦉 có gợi ý" : "", i.links.length ? i.links.length + " link" : "", i.sheet ? "có lời + hợp âm" : "", sp ? "lộ trình " + sp.done + "/" + sp.total : "", i.kind === "song" && typeof GStart !== "undefined" && (i.sheet || i.tab) ? "🚀 A→Z " + GStart.steps(i, { an: GCoach.songInfo(i), st: GCoach.songStyle(i) }).done + "/6" : "", i.src ? "từ " + i.src.site : ""].filter(Boolean).join(" · ");
    left.append(meta);
    r.append(left, el("span", "badge " + i.status, statusName(i.status)));
    r.onclick = () => open(i.id);
    return r;
  }
  /* the songs being worked on come first, so carrying on takes one tap */
  function drawLearning() {
    const box = $("learning"); box.textContent = "";
    const now = $("q").value ? [] : DB.items.filter(i => i.kind === "song" && i.plan && i.plan.at && i.status !== "known").sort((a, b) => b.plan.at - a.plan.at).slice(0, 3);
    if (now.length) box.append(el("h3", null, "Đang học"), ...now.map(row));
  }
  function drawList() {
    fillFilters(); drawLearning();
    if (DB.set.songSort != null && $("fSort").value !== DB.set.songSort) $("fSort").value = DB.set.songSort;
    const items = GCoach.sortSongs(GSongbook.filter(DB.items, { q: $("q").value, kind: $("fKind").value, style: $("fStyle").value, status: $("fStatus").value }), DB.prog, $("fSort").value);
    const box = $("list"); box.textContent = "";
    for (const i of items.slice(0, shown)) box.append(row(i));
    $("listMore").hidden = items.length <= shown; $("listMore").textContent = "Xem thêm " + (items.length - shown) + " bài";
    const c = GSongbook.counts(DB.items);
    $("count").textContent = items.length + "/" + DB.items.length + " · " + c.songs + " bài hát, " + c.lessons + " bài học";
    $("empty").hidden = DB.items.length > 0;
    const untagged = DB.items.filter(i => i.kind === "song" && !i.styles.length).length;
    $("tagBtn").textContent = "🏷 Gán điệu nhanh" + (untagged ? " (" + untagged + ")" : ""); $("tagBtn").hidden = !untagged && $("tagBox").hidden;
  }
  async function importXlsx(bytes) {
    const book = await GXlsx.read(bytes);
    const r = GSongbook.merge(DB.items, GSongbook.fromWorkbook(book));
    DB.items = r.items; save(); drawList();
    toast("Đã nhập: " + r.added + " mục mới" + (r.updated ? ", cập nhật " + r.updated + " mục" : "") + ".");
    return r;
  }
  $("xlsxFile").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { await importXlsx(new Uint8Array(await f.arrayBuffer())); } catch (x) { toast("Không đọc được file này. Cần file Excel .xlsx."); }
    e.target.value = "";
  };
  /* 0.25: one song from a file (GSongbook.toFile): a song of the same name gets the file's tab, tempo and links (its
     own lyrics and progress stay, the old tab can be taken back); otherwise it is a new song */
  function importSong(obj) {
    const x = GSongbook.fromFile(obj); if (!x) return null;
    let i = DB.items.find(it => it.kind === x.kind && GSongbook.key(it.title) === GSongbook.key(x.title)), fresh = !i;
    if (fresh) { i = GSongbook.item(Object.assign({}, x, { from: "file" })); DB.items.push(i); }
    else {
      if (x.tab && i.tab && i.tab.trim() && i.tab !== x.tab) i.tabPrev = i.tab;
      for (const k of ["tab", "tabSub", "tabBpm", "bpm", "accomp", "chordLen"]) if (x[k] != null) i[k] = x[k];
      if (x.tab) { delete i.tabDoc; delete i.tabArr; delete i.tabGen; }
      if (!i.sheet && x.sheet) i.sheet = x.sheet;
      i.links = [...new Set(i.links.concat(x.links || []))];
      if (x.styles && x.styles.length) i.styles = [...new Set(i.styles.concat(x.styles))];
      if (x.notes && !i.notes.includes(x.notes)) i.notes = i.notes ? i.notes + "\n" + x.notes : x.notes;
    }
    /* a song opened from a file is one the learner means to practise: it joins today's plan */
    if (i.status === "known") i.status = "can";
    i.plan = Object.assign({}, i.plan, { at: Date.now() });
    save(); open(i.id);
    toast((fresh ? "Đã mở bài \"" : "Đã cập nhật bài \"") + i.title + "\" từ tệp" + (x.tab ? ", có tab để tập" : "") + (!i.sheet ? ". Bài chưa có lời: bấm 📋 Dán cả trang nếu muốn xem lời." : "."));
    if (x.tab) SongPane.show("tab");
    return { item: i, fresh };
  }
  $("songFile").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    let r = null; try { r = importSong(JSON.parse(await f.text())); } catch (x) { r = null; }
    if (!r) toast("Tệp này không phải tệp bài của Guitar AI Tutor.");
    e.target.value = "";
  };
  $("saveSongFile").onclick = () => {
    if (!cur) return;
    const a = el("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(GSongbook.toFile(cur), null, 1)], { type: "application/json" }));
    a.download = (GSongbook.fold(cur.title).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bai") + ".bai.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("Đã lưu tệp bài. Tệp có lời bài hát nên chỉ giữ trên máy mình.");
  };
  /* tag many songs with their style at once */
  function drawTags() {
    const box = $("tagList"); box.textContent = "";
    const todo = DB.items.filter(i => i.kind === "song" && !i.styles.length);
    if (!todo.length) box.append(el("p", "small", "Mọi bài hát đều đã có điệu."));
    for (const i of todo) {
      const r = el("div", "q-row"); r.append(el("b", null, i.title));
      const ch = el("div", "chips");
      for (const n of GSongbook.STYLE_NAMES.filter(n => GPatterns.byName(n))) { const b = el("button", "chip", n); b.onclick = () => { i.styles = [n]; save(); r.remove(); $("tagBtn").textContent = "🏷 Gán điệu nhanh (" + DB.items.filter(x => x.kind === "song" && !x.styles.length).length + ")"; }; ch.append(b); }
      r.append(ch); box.append(r);
    }
  }
  $("tagBtn").onclick = () => { $("tagBox").hidden = false; drawTags(); };
  $("tagClose").onclick = () => { $("tagBox").hidden = true; drawList(); };
  ["q", "fKind", "fStyle", "fStatus"].forEach(id => $(id).addEventListener("input", () => { shown = 40; drawList(); }));
  $("listMore").onclick = () => { shown += 60; drawList(); };
  $("fSort").addEventListener("input", () => { DB.set.songSort = $("fSort").value; save(); drawList(); });
  $("addBtn").onclick = () => { const i = GSongbook.item({ title: "Bài mới" }); DB.items.push(i); save(); open(i.id); $("sTitle").select(); };

  /* ---------- one item ---------- */
  function open(id) {
    cur = find(id); if (!cur) return;
    if (DB.set.lastSong !== cur.id) { DB.set.lastSong = cur.id; save(); }
    /* 0.26: the song's chords as held, for "Vòng của bài đang tập" in Chạy ngón */
    { const sheet = GMusic.parseSheet(cur.sheet || cur.chart || ""), ch = GMusic.chordsOf(sheet), k = GMusic.keyOf(ch);
      if (ch.length) { DB.prog.runSong = { title: cur.title, chords: ch.slice(0, 24).map(c => GMusic.shown(c, cur.shift || 0, cur.capo || 0, k)) }; save(); } }
    $("songList").hidden = true; $("songView").hidden = false; window.scrollTo(0, 0);
    $("sTitle").value = cur.title; $("sKind").value = cur.kind; $("sStatus").value = cur.status; $("sNotes").value = cur.notes; $("sSheet").value = cur.sheet; $("sBpm").value = cur.bpm || "";
    $("sSheet").hidden = !!cur.sheet; $("editSheet").textContent = cur.sheet ? "✎ Sửa" : "✓ Xong";
    $("pasteBox").hidden = true; $("alongCard").hidden = true; if (typeof ShapeUi !== "undefined") ShapeUi.close();
    /* 0.20: the less used parts stay folded; Cú's tab makers are open only while the song has no tab */
    $("tabMake").open = $("tabSrc").open = !(cur.tab || "").trim(); $("sMore").open = false;
    if (typeof ArrangeUi !== "undefined") ArrangeUi.renew(cur);
    /* a song opens on its path, a lesson on its video; style and status fold up once the style is known */
    SongPane.show(cur.kind === "song" ? "learn" : "more"); $("sMeta").open = cur.kind === "song" && !cur.styles.length;
    $("songTabs").querySelector("[data-pane=learn]").hidden = cur.kind !== "song";
    drawStyles(); drawLinks(); drawSheet(); drawPlan(); Yt.close(); if (typeof SongAi !== "undefined") SongAi.draw(); if (typeof TabUi !== "undefined") TabUi.open(); if (typeof IntroUi !== "undefined") IntroUi.open(); if (typeof ScoreUi !== "undefined") ScoreUi.drawSong(); if (typeof ArrangeUi !== "undefined") ArrangeUi.open(); if (typeof StartUi !== "undefined") StartUi.open(); if (typeof RecUi !== "undefined") RecUi.open();
  }
  function back() { stopScroll(); if (typeof ShapeUi !== "undefined") ShapeUi.close(); Yt.close(); cur = null; $("songView").hidden = true; $("songList").hidden = false; drawList(); }
  $("backBtn").onclick = back;
  $("delBtn").onclick = () => {
    if (!cur) return;
    if ($("delBtn").dataset.sure !== cur.id) { $("delBtn").dataset.sure = cur.id; $("delBtn").textContent = "Chạm lần nữa để xoá"; setTimeout(() => { $("delBtn").dataset.sure = ""; $("delBtn").textContent = "🗑 Xoá"; }, 3000); return; }
    DB.items = DB.items.filter(i => i !== cur); save(); $("delBtn").dataset.sure = ""; $("delBtn").textContent = "🗑 Xoá"; back(); toast("Đã xoá.");
  };
  const edit = (id, k, f = v => v) => $(id).addEventListener("input", e => { if (cur) { cur[k] = f(e.target.value); save(); if (k === "sheet") drawSheet(); } });
  edit("sTitle", "title"); edit("sKind", "kind"); edit("sStatus", "status"); edit("sNotes", "notes"); edit("sSheet", "sheet");
  ["sKind", "sStatus", "sSheet"].forEach(id => $(id).addEventListener("change", () => cur && drawPlan()));

  /* Cú's path for this song: each step says why; steps the app can check tick themselves, the rest the learner ticks */
  /* one path on the song page: getting the sheet and the style are part 1 (🚀 A→Z), the rest is part 2 */
  const practiceSteps = sp => sp.steps.filter(s => s.id !== "sheet" && s.id !== "style");
  function mark(id, v = true) { cur.plan = Object.assign({}, cur.plan, { [id]: v, at: Date.now() }); }
  function drawPlan() {
    const box = $("sPlan"); box.textContent = "";
    $("sMetaSum").textContent = (cur.styles.join(", ") || "Chưa chọn điệu") + " · " + statusName(cur.status) + " (đổi)";
    if (cur.kind !== "song") { $("sInfoCard").hidden = true; return; }
    const sp = GCoach.songPlan(cur, DB.prog, DB.items), prac = practiceSteps(sp);
    $("sPlanHead").textContent = "2. Tập bài · " + prac.filter(s => s.done).length + "/" + prac.length;
    drawInfo(sp);
    prac.forEach((st, k) => {
      const r = el("div", "step" + (st.done ? " done" : "") + (prac.find(x => !x.done) === st ? " next" : ""));
      const tick = el("button", "tick", st.done ? "✓" : String(k + 1));
      tick.setAttribute("aria-label", st.done ? "Bỏ đánh dấu" : "Đánh dấu xong");
      const manual = ["watch", "hard", "changes", "slow", "full"].includes(st.id);
      tick.disabled = !manual;
      tick.onclick = () => {
        mark(st.id, !st.done);
        if (st.id === "full" && !st.done && (cur.status === "want" || cur.status === "can")) { cur.status = "ok"; $("sStatus").value = "ok"; toast("Cú chuyển bài sang \"Tạm ổn\". Giỏi lắm!"); }
        save(); drawPlan(); Today.draw();
      };
      const t = el("div", "step-main"); t.append(el("b", null, st.title), el("div", "small muted", st.why));
      const act = el("div", "row");
      if (st.id === "style") { if (st.guess) act.append(btn("✓ Chốt " + st.guess, () => { cur.styles = cur.styles.concat(st.guess); save(); drawStyles(); drawPlan(); })); act.append(btn("Chọn điệu", () => reveal("sStyles", { block: "center" }))); }
      if (st.id === "hard") { if (st.capo) act.append(btn("Kẹp capo " + st.capo, () => { cur.capo = st.capo; save(); drawSheet(); toast("Bảng lời đã đổi sang thế bấm với capo ngăn " + st.capo + "."); })); if (st.drill) act.append(btn("🎯 Tập thế " + GCoach.CHORDS[st.drill.n - 1], () => Practice.openLevel("chord", st.drill.n))); }
      if ((st.id === "hard" || st.id === "changes") && typeof ShapeUi !== "undefined") act.append(btn("🎙 Kiểm thế bấm", () => { if (!ShapeUi.open(cur)) toast("Chưa đọc được hợp âm của bài."); }));
      if (st.id === "along") act.append(btn("🎼 Đệm theo bảng", () => Along.open(0, st.bpm)));
      if (st.id === "intro") { act.append(btn("🎙 Chép intro từ bản thu", () => { $("tabMake").open = true; reveal("recGen", { behavior: "smooth", block: "center" }); })); act.append(btn("✨ Soạn đoạn dạo", () => { $("tabMake").open = true; reveal("introGen", { behavior: "smooth", block: "center" }); })); }
      if (st.id === "watch") { const yt = cur.links.map(GSongbook.youtubeId).find(Boolean); if (yt) act.append(btn("▶ Xem tại đây", () => { mark("watch"); save(); Yt.open(yt); drawPlan(); })); }
      if (st.id === "rhythm") act.append(btn("🎯 Luyện", () => Practice.openLevel(st.area, st.n)));
      if (st.id === "sheet" && !st.done) act.append(btn("📋 Dán cả trang", openPaste));
      if (st.id === "changes") act.append(btn("🥁 Metronome 60", () => { Object.assign(DB.set.metro, { bpm: 60, sub: 1, style: "" }); save(); Metro.fill(); Tabs.show("metro"); }));
      if (st.id === "full" && sp.style) act.append(btn(cur.perf ? "🎤 Biểu diễn lại (" + "⭐".repeat(cur.perf.stars) + " " + cur.perf.best + "%)" : "🎤 Biểu diễn 8 ô nhịp", perform));
      if (st.id === "slow") { const yt = cur.links.map(GSongbook.youtubeId).find(Boolean); if (yt) act.append(btn("▶ Mở video, chọn 0.75×", () => Yt.open(yt))); }
      if (act.children.length) t.append(act);
      r.append(tick, t); box.append(r);
    });
    if (typeof StartUi !== "undefined") StartUi.draw();
    if (sp.related.length) {
      const rel = el("div", "small"); rel.append(el("span", "muted", "Bài học cùng điệu: "));
      sp.related.forEach(i => { const b = el("button", "chip", i.title); b.onclick = () => open(i.id); rel.append(b); });
      box.append(rel);
    }
  }
  /* Biểu diễn: the song's style pattern for 8 bars at the song's tempo, scored; 2 stars = the song is played through */
  async function perform() {
    const st = GCoach.songStyle(cur); if (!st) return;
    const n = DB.prog.dir === "finger" ? 2 : 4, ex = Object.assign(GCoach.exercise(DB.prog, st.id, n), { bars: 8 });
    const bpm = cur.bpm || ex.bpm, item = cur;
    toast("Đếm vào 1 ô nhịp, rồi đệm " + st.name + " 8 ô nhịp ở " + bpm + " BPM.");
    const out = await Runner.run(ex, bpm); if (!out) return;
    const r = out.res;
    item.perf = { best: Math.max(r.score, (item.perf || {}).best || 0), stars: Math.max(r.stars, (item.perf || {}).stars || 0), at: Date.now() };
    GCoach.addTime(DB.prog, out.seconds);
    if (r.stars >= 2) { item.plan = Object.assign({}, item.plan, { full: true, at: Date.now() }); if (item.status === "want" || item.status === "can") item.status = "ok"; }
    save(); if (cur === item) { $("sStatus").value = item.status; drawPlan(); }
    toast("⭐".repeat(r.stars) + " " + r.score + "% · " + GCoach.comment(r, ex));
    return r;
  }
  const btn = (t, f) => { const b = el("button", "btn small", t); b.onclick = f; return b; };
  /* ---------- Cú's analysis of the song ---------- */
  function drawInfo(sp) {
    const an = sp.info, box = $("sInfo"); box.textContent = "";
    $("sInfoCard").hidden = !an; if (!an) return;
    const row = (k, v) => { const r = el("div", "info-row"); r.append(el("span", "muted", k), typeof v === "string" ? el("b", null, v) : v); box.append(r); return r; };
    row("Giọng", an.keyName + (an.key && an.key.from === "page" ? " (trang ghi)" : " (Cú đoán từ hợp âm)"));
    const st = sp.style;
    row("Điệu", st ? st.name + (an.style && an.style.from === "page" ? " (trang ghi)" : "") : "chưa rõ" + (an.style ? " · gợi ý yếu từ hợp âm: " + an.style.name + " (" + an.style.why + ")" : "") + ". Nghe bản mẫu rồi chọn điệu bên trên, hoặc mở video và bấm 🎧 Cú nghe điệu.");
    row("Tempo", sp.bpm ? sp.bpm + " BPM" + (cur.bpm ? "" : " (gợi ý, sửa ở ô Tempo bên dưới)") : "–");
    const chords = el("span", "chips");
    an.chords.forEach(c => { const b = el("button", "chip" + (an.hard.includes(c) ? " hard" : ""), c + " ×" + an.count[c]); b.title = an.hard.includes(c) ? "thế khó" : ""; b.onclick = () => showShape(c); chords.append(b); });
    row("Hợp âm", chords);
    const shape = el("div", "shape-row"); shape.id = "infoShape"; box.append(shape);
    if (an.hard.length) {
      const capo = an.capo.fret && an.capo.hard < an.hard.length;
      const r = row("Thế khó", an.hard.join(", ") + (capo ? " · capo ngăn " + an.capo.fret + " thì bấm thế " + an.capo.shapeKey + ", còn " + an.capo.hard + " thế khó" : ""));
      if (capo) { const b = btn(cur.capo === an.capo.fret ? "✓ Đang kẹp capo " + an.capo.fret : "Kẹp capo " + an.capo.fret, () => { cur.capo = cur.capo === an.capo.fret ? 0 : an.capo.fret; save(); drawSheet(); drawPlan(); }); r.append(b); }
    }
    if (an.changes.length) row("Đổi thế khó nhất", an.changes.map(x => x.pair.join(" ↔ ")).join(", "));
    const ask = btn("🦉 Hỏi Cú cách tập bài này", async () => {
      ask.disabled = true; adv.textContent = "🦉 Cú đang xem bài...";
      const r = await Hub.ask("Tư vấn cách tập bài này: nên đệm điệu gì, rải hay quạt cho từng đoạn, tempo bắt đầu và tempo đích, tập hợp âm hay đổi thế nào trước, capo có nên dùng, intro nên lấy vòng nào. Theo thứ tự các bước.", GCoach.songBrief(DB.prog, cur, an));
      adv.textContent = r ? "🦉 " + r.text : "🦉 Cú AI chưa dùng được ở đây (cần đăng nhập tài khoản gia đình và bật Cú AI). Lộ trình 🚀 ở trên đã theo phân tích này.";
      ask.disabled = false;
    }), adv = el("p", "ai-note");
    for (const [i, sec] of an.sections.entries()) {
      const r = row(sec.name, sec.loop.join(" – ") + (sec.chords.length > sec.loop.length ? " …" : ""));
      if (st) r.append(btn("🎼 Đệm đoạn này", () => Along.open(i)));
    }
    box.append(ask, adv);
  }
  function showShape(c) { if (typeof Diagram === "undefined") return; const box = $("infoShape"); Diagram.draw(box, GMusic.shown(c, cur.shift || 0, cur.capo || 0, null)); }

  /* ---------- paste a whole page ---------- */
  function openPaste() { $("pasteBox").hidden = false; $("pasteText").value = ""; reveal("pasteBox", { block: "center" }); $("pasteText").focus(); }
  $("pasteBtn").onclick = () => { if ($("pasteBox").hidden) openPaste(); else $("pasteBox").hidden = true; };
  $("pasteCancel").onclick = () => { $("pasteBox").hidden = true; };
  $("pasteClip").onclick = async () => {
    try { $("pasteText").value = await navigator.clipboard.readText(); } catch (e) { toast("Trình duyệt không cho đọc bộ nhớ. Bấm vào ô rồi Ctrl+V."); $("pasteText").focus(); }
  };
  $("bmLink").href = GSheet.BOOKMARKLET;
  $("bmLink").onclick = e => { e.preventDefault(); toast("Kéo nút này lên thanh dấu trang, đừng bấm ở đây."); };
  function applyPaste(raw) {
    if (!cur) return null;
    const r = GSheet.clean(raw);
    if (!GMusic.chordsOf(GMusic.parseSheet(r.text)).length) { toast("Không thấy hợp âm trong đoạn đã dán."); return null; }
    cur.sheet = r.text; cur.info = Object.assign({}, r.meta);
    if (r.title && (!cur.title || cur.title === "Bài mới")) cur.title = r.title.replace(new RegExp("\\s*[-–]\\s*" + (r.meta.author || "@@").replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"), "");
    if (r.meta.style && !GCoach.songStyle(cur)) cur.styles = cur.styles.concat(r.meta.style);
    if (r.meta.bpm && !cur.bpm) cur.bpm = r.meta.bpm;
    if (r.meta.capo) cur.notes = (cur.notes ? cur.notes + "\n" : "") + "Trang bài ghi capo ngăn " + r.meta.capo + " (hợp âm trên trang là thế bấm).";
    cur.capo = 0; cur.shift = 0;
    save(); open(cur.id);
    const an = GCoach.songInfo(cur);
    toast("Đã tách " + an.total + " hợp âm" + (r.dropped ? ", bỏ " + r.dropped + " dòng thừa" : "") + ". Giọng " + an.keyName + (an.style ? ", điệu " + an.style.name : "") + ".");
    return r;
  }
  $("pasteGo").onclick = () => applyPaste($("pasteText").value);

  function drawStyles() {
    const box = $("sStyles"); box.textContent = "";
    for (const n of GSongbook.STYLE_NAMES) {
      const b = el("button", "chip" + (cur.styles.includes(n) ? " on" : ""), n);
      b.onclick = () => { cur.styles = cur.styles.includes(n) ? cur.styles.filter(x => x !== n) : cur.styles.concat(n); save(); drawStyles(); };
      box.append(b);
    }
  }
  function drawLinks() {
    const box = $("sLinks"); box.textContent = "";
    cur.links.forEach((u, k) => {
      const row = el("div", "link-row"), yt = GSongbook.youtubeId(u);
      const a = el("a", null, GSongbook.site(u) + " ↗"); a.href = u; a.target = "_blank"; a.rel = "noopener";
      row.append(el("span", "small muted url", u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)), a);
      if (yt) { const p = el("button", "btn small", "▶ Xem tại đây"); p.onclick = () => Yt.open(yt); row.prepend(p); }
      const x = el("button", "btn small danger", "✕"); x.setAttribute("aria-label", "Bỏ link");
      x.onclick = () => { cur.links.splice(k, 1); save(); drawLinks(); };
      row.append(x); box.append(row);
    });
    if (!cur.links.length) box.append(el("p", "small muted", "Chưa có link."));
  }
  $("addLink").onclick = () => {
    const u = $("newLink").value.trim(); if (!/^https?:\/\//i.test(u)) { toast("Link phải bắt đầu bằng http."); return; }
    if (!cur.links.includes(u)) cur.links.push(u); save(); $("newLink").value = ""; drawLinks();
  };
  $("editSheet").onclick = () => { const h = !$("sSheet").hidden; $("sSheet").hidden = h; $("editSheet").textContent = h ? "✎ Sửa" : "✓ Xong"; if (!h) $("sSheet").focus(); };

  /* lyrics with chords above the words; key shift and capo change only what is shown, the text stays as typed */
  function drawSheet() {
    const box = $("sheet"); box.textContent = ""; box.style.fontSize = fontPx + "px";
    const sheet = GMusic.parseSheet(cur.sheet || cur.chart || ""), key = GMusic.keyOf(GMusic.chordsOf(sheet));
    const shift = cur.shift || 0, capo = cur.capo || 0;
    if (key) {
      const sounding = { root: GMusic.mod(key.root + shift), minor: key.minor }, shape = { root: GMusic.mod(sounding.root - capo), minor: key.minor };
      $("keyName").textContent = GMusic.keyName(sounding) + (shift ? " (gốc " + GMusic.keyName(key) + ")" : "");
      $("shapeInfo").textContent = capo ? "bấm thế " + GMusic.keyName(shape) : "";
    } else { $("keyName").textContent = "–"; $("shapeInfo").textContent = ""; }
    $("capoName").textContent = capo;
    for (const line of sheet) {
      const ln = el("div", "ln");
      if (!line.length) ln.classList.add("gap");
      for (const s of line) {
        const seg = el("span", "seg");
        seg.append(el("i", "ch", s.chord ? GMusic.shown(s.chord, shift, capo, key) : " "), el("span", "w", s.text || " "));
        ln.append(seg);
      }
      box.append(ln);
    }
    if (!cur.sheet) box.append(el("p", "small muted", cur.chart ? "Đây là hợp âm Cú dựng, chưa có lời. Dán trang bài (📋) hoặc bấm ✎ Sửa để có lời." : "Chưa có lời. Bấm ✎ Sửa để dán lời có hợp âm."));
  }
  const bump = (k, d, lo, hi) => () => { if (!cur) return; cur[k] = Math.max(lo, Math.min(hi, (cur[k] || 0) + d)); save(); drawSheet(); if (typeof IntroUi !== "undefined") IntroUi.open(); };
  $("keyDown").onclick = bump("shift", -1, -11, 11); $("keyUp").onclick = bump("shift", 1, -11, 11);
  $("capoDown").onclick = bump("capo", -1, 0, 9); $("capoUp").onclick = bump("capo", 1, 0, 9);
  $("fontDown").onclick = () => { fontPx = Math.max(13, fontPx - 2); drawSheet(); };
  $("fontUp").onclick = () => { fontPx = Math.min(34, fontPx + 2); drawSheet(); };
  function stopScroll() { clearInterval(scrollT); scrollT = 0; $("scroll").value = 0; $("beatScroll").checked = false; }
  $("scroll").oninput = e => { clearInterval(scrollT); const v = +e.target.value; $("beatScroll").checked = false; scrollT = v ? setInterval(() => window.scrollBy(0, 1), 140 / v) : 0; };
  /* scroll with the music: one line of the sheet every 2 bars at the song's tempo */
  $("beatScroll").onchange = e => {
    clearInterval(scrollT); scrollT = 0; $("scroll").value = 0;
    if (!e.target.checked || !cur) return;
    const st = GCoach.songStyle(cur), bpm = cur.bpm || (st ? st.bpm : 80), meter = st ? st.meter : 4;
    const line = ($("sheet").querySelector(".ln") || {}).offsetHeight || 60, secs = 2 * meter * 60 / bpm;
    scrollT = setInterval(() => window.scrollBy(0, 1), Math.max(8, secs * 1000 / line));
  };
  $("sBpm").onchange = e => { if (!cur) return; const v = Math.round(+e.target.value); cur.bpm = v >= 40 && v <= 220 ? v : undefined; if (!cur.bpm) e.target.value = ""; save(); };

  Tabs.on("songs", () => { if (!cur) drawList(); });
  drawList();
  return { drawList, open, back, importXlsx, importSong, get cur() { return cur; }, drawSheet, drawPlan, practiceSteps, openPaste, perform, applyPaste };
})();

/* "Đệm theo bảng hợp âm": a section's chords, each as long as the words sung on it (a guess), or one or two bars, lit in time with the clicks while the learner plays
   the song's style; the take is scored like any pattern and read bar by bar */
const Along = (() => {
  let sec = 0, bpm = 60, item = null, an = null;
  const st = () => GCoach.songStyle(item), modeOf = () => String(item.chordLen || "lyric"); /* kept with the song: Cú's arrangement uses it too */
  /* bars of each chord: from the words sung on it (a guess, GSheet.barsOf), or 1 or 2 each */
  const sung = () => (an.sections[sec].syl || []).some(n => n > 0);
  function lens(chords) {
    const mode = modeOf();
    if (mode === "lyric" && sung()) return GSheet.barsOf(an.sections[sec]).slice(0, chords.length);
    return chords.map(() => mode === "2" ? 2 : 1);
  }
  function exOf() {
    const s = st(), n = DB.prog.dir === "finger" ? 2 : 4, base = GCoach.exercise(DB.prog, s.id, n);
    const chords = an.sections[sec].chords.slice(0, 16), len = lens(chords);
    let bars = 0; const keep = [];
    for (let i = 0; i < chords.length && bars + len[i] <= 32; i++) { bars += len[i]; keep.push(i); }
    return Object.assign({}, base, { bars, chords: keep.map(i => chords[i]), lens: keep.map(i => len[i]), name: "Đệm " + an.sections[sec].name });
  }
  /* which chord is under bar b (0-based) */
  function chordAt(ex, b) { let s = 0; for (let i = 0; i < ex.lens.length; i++) { s += ex.lens[i]; if (b < s) return i; } return -1; }
  function open(i = 0, atBpm) {
    item = Songs.cur; if (!item || !st()) { toast("Chốt điệu của bài trước."); return; }
    an = GCoach.songInfo(item); if (!an || !an.sections.length) { toast("Dán lời có hợp âm trước."); return; }
    sec = Math.min(i, an.sections.length - 1);
    bpm = atBpm || Math.max(40, Math.round((item.bpm || an.bpm || st().bpm) * 0.8 / 5) * 5);
    $("alongCard").hidden = false; draw(); reveal("alongCard", { behavior: "smooth", block: "start" });
  }
  function draw() {
    const s = st(), ex = exOf(), mode = modeOf();
    const how = mode === "lyric" && sung() ? "mỗi hợp âm dài theo số chữ hát trên nó (ước lượng, số nhỏ là số ô nhịp; nghe bản mẫu thấy khác thì chọn 1 hoặc 2 ô)" : mode === "lyric" ? "bảng không có lời nên mỗi hợp âm 1 ô nhịp" : "mỗi hợp âm " + mode + " ô nhịp";
    $("alongHow").textContent = "Điệu " + s.name + " (" + ex.text + "), " + how + ". Đếm vào 1 ô nhịp rồi đệm theo ô đang sáng." + (item.capo ? " Đang kẹp capo " + item.capo + ": bảng ghi thế bấm." : "");
    const secs = $("alongSecs"); secs.textContent = "";
    an.sections.forEach((x, i) => { const b = el("button", "chip" + (i === sec ? " on" : ""), x.name); b.onclick = () => { sec = i; draw(); }; secs.append(b); });
    const g = $("alongGrid"); g.textContent = "";
    ex.chords.forEach((c, i) => {
      const cell = el("span", "along-chord", GMusic.shown(c, item.shift || 0, item.capo || 0, null));
      cell.style.minWidth = (64 * Math.min(ex.lens[i], 3)) + "px";
      if (ex.lens[i] > 1) cell.append(el("sup", "along-len", "×" + ex.lens[i]));
      g.append(cell);
    });
    $("alongBpm").textContent = bpm; $("alongLen").value = mode;
    $("alongResult").textContent = item.along ? "Tốt nhất " + item.along.best + "% ở " + item.along.bpm + " BPM." : ""; $("alongDetail").textContent = "";
  }
  function light(plan, t, ex) {
    const kids = $("alongGrid").children, bar = t < 0 ? -1 : Math.floor(t / plan.bar) - 1, k = bar < 0 ? -1 : chordAt(ex, bar);
    for (let i = 0; i < kids.length; i++) kids[i].classList.toggle("now", i === k);
  }
  async function go() {
    if (Runner.busy) { Runner.stop(); return; }
    const ex = exOf(), plan = Runner.planOf(ex, bpm), it = item;
    $("alongGo").textContent = "⏹ Dừng"; $("alongResult").textContent = "Đếm vào 1 ô nhịp..."; $("alongDetail").textContent = "";
    const out = await Runner.run(ex, bpm, t => light(plan, t, ex));
    $("alongGo").textContent = "▶ Bắt đầu";
    if (!out) { $("alongResult").textContent = ""; return; }
    const r = out.res; r.bpm = bpm;
    GCoach.addTime(DB.prog, out.seconds);
    const songBpm = it.bpm || an.bpm || st().bpm;
    if (!it.along || r.score > it.along.best || (r.score >= 85 && bpm > it.along.bpm)) it.along = { best: Math.max(r.score, (it.along || {}).best || 0), bpm: Math.max(bpm, (it.along || {}).bpm || 0), at: Date.now() };
    if (r.stars >= 2 && bpm >= songBpm && sec === an.sections.length - 1) it.plan = Object.assign({}, it.plan, { full: true, at: Date.now() });
    save();
    $("alongResult").textContent = "⭐".repeat(r.stars) + " " + r.score + "% ở " + bpm + " BPM" + (r.pass && bpm < songBpm ? ". Đạt rồi, thử " + Math.min(songBpm, bpm + 5) + " BPM." : r.pass ? ". Đã đúng tempo bài!" : ".");
    const d = VaryUi.detail($("alongDetail"), out.plan, r, ex, null);
    if (d.focus != null) $("alongDetail").append(el("p", "small", "Ô nhịp " + (d.focus + 1) + " là hợp âm " + ex.chords[Math.max(0, chordAt(ex, d.focus))] + ": tập đổi sang thế này trước nửa phách."));
    if (Songs.cur === it) Songs.drawPlan();
    return r;
  }
  $("alongGo").onclick = go;
  $("alongClose").onclick = () => { if (Runner.busy) Runner.stop(); $("alongCard").hidden = true; };
  $("alongMinus").onclick = () => { bpm = Math.max(30, bpm - 5); $("alongBpm").textContent = bpm; };
  $("alongPlus").onclick = () => { bpm = Math.min(220, bpm + 5); $("alongBpm").textContent = bpm; };
  $("alongLen").onchange = e => { if (!item) return; item.chordLen = e.target.value; save(); draw(); };
  return { open, go, get bpm() { return bpm; } };
})();

/* YouTube inside the page: speed and an A-B loop for the hard bar. Needs the network (the player comes from YouTube). */
const Yt = (() => {
  let player = null, A = null, B = null, poll = 0, apiP = null;
  function api() {
    if (window.YT && YT.Player) return Promise.resolve();
    if (!apiP) apiP = new Promise((res, rej) => {
      window.onYouTubeIframeAPIReady = res;
      const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; s.onerror = rej; document.head.append(s);
      setTimeout(() => rej(new Error("timeout")), 12000);
    }).catch(e => { apiP = null; throw e; });
    return apiP;
  }
  async function open(id) {
    $("yt").hidden = false; A = B = null; info();
    try { await api(); } catch (e) { $("yt").hidden = true; toast("Không tải được YouTube (cần mạng). Mở link ↗ thay thế."); return; }
    if (player) { player.loadVideoById(id); return; }
    $("ytBox").textContent = ""; const d = el("div"); d.id = "ytPlayer"; $("ytBox").append(d);
    player = new YT.Player("ytPlayer", { videoId: id, playerVars: { playsinline: 1, rel: 0 } });
    clearInterval(poll);
    poll = setInterval(() => { if (player && player.getCurrentTime && $("loopOn").checked && A != null && B != null && B > A && player.getCurrentTime() >= B) player.seekTo(A, true); }, 150);
  }
  function close() { clearInterval(poll); poll = 0; if (player && player.destroy) player.destroy(); player = null; $("yt").hidden = true; $("ytBox").textContent = ""; $("loopOn").checked = false; }
  const t = () => player && player.getCurrentTime ? player.getCurrentTime() : null;
  const fmt = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  function info() { $("abInfo").textContent = (A != null ? "A " + fmt(A) : "") + (B != null ? " · B " + fmt(B) : ""); }
  $("ptA").onclick = () => { A = t(); info(); };
  $("ptB").onclick = () => { B = t(); if (A != null && B > A) $("loopOn").checked = true; info(); };
  document.querySelectorAll("[data-rate]").forEach(b => b.onclick = () => {
    if (player && player.setPlaybackRate) player.setPlaybackRate(+b.dataset.rate);
    document.querySelectorAll("[data-rate]").forEach(x => x.classList.toggle("on", x === b));
  });
  return { open, close };
})();
