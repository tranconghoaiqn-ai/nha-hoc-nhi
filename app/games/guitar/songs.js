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
  function drawList() {
    fillFilters();
    const items = GSongbook.filter(DB.items, { q: $("q").value, kind: $("fKind").value, style: $("fStyle").value, status: $("fStatus").value });
    const box = $("list"); box.textContent = "";
    for (const i of items) {
      const r = el("button", "item"); r.dataset.id = i.id;
      const left = el("div", "it-main");
      left.append(el("b", null, (i.kind === "lesson" ? "📘 " : "🎵 ") + i.title));
      const meta = el("div", "small muted");
      const sp = i.kind === "song" && i.plan ? GCoach.songPlan(i, DB.prog, []) : null;
      meta.textContent = [i.styles.join(", "), i.links.length ? i.links.length + " link" : "", i.sheet ? "có lời + hợp âm" : "", sp ? "lộ trình " + sp.done + "/" + sp.total : ""].filter(Boolean).join(" · ");
      left.append(meta);
      r.append(left, el("span", "badge " + i.status, statusName(i.status)));
      r.onclick = () => open(i.id);
      box.append(r);
    }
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
  /* tag many songs with their style at once */
  function drawTags() {
    const box = $("tagList"); box.textContent = "";
    const todo = DB.items.filter(i => i.kind === "song" && !i.styles.length);
    if (!todo.length) box.append(el("p", "small", "Mọi bài hát đều đã có điệu."));
    for (const i of todo) {
      const r = el("div", "q-row"); r.append(el("b", null, i.title));
      const ch = el("div", "chips");
      for (const n of GSongbook.STYLE_NAMES.slice(0, 7)) { const b = el("button", "chip", n); b.onclick = () => { i.styles = [n]; save(); r.remove(); $("tagBtn").textContent = "🏷 Gán điệu nhanh (" + DB.items.filter(x => x.kind === "song" && !x.styles.length).length + ")"; }; ch.append(b); }
      r.append(ch); box.append(r);
    }
  }
  $("tagBtn").onclick = () => { $("tagBox").hidden = false; drawTags(); };
  $("tagClose").onclick = () => { $("tagBox").hidden = true; drawList(); };
  ["q", "fKind", "fStyle", "fStatus"].forEach(id => $(id).addEventListener("input", drawList));
  $("addBtn").onclick = () => { const i = GSongbook.item({ title: "Bài mới" }); DB.items.push(i); save(); open(i.id); $("sTitle").select(); };

  /* ---------- one item ---------- */
  function open(id) {
    cur = find(id); if (!cur) return;
    $("songList").hidden = true; $("songView").hidden = false; window.scrollTo(0, 0);
    $("sTitle").value = cur.title; $("sKind").value = cur.kind; $("sStatus").value = cur.status; $("sNotes").value = cur.notes; $("sSheet").value = cur.sheet; $("sBpm").value = cur.bpm || "";
    $("sSheet").hidden = !!cur.sheet; $("editSheet").textContent = cur.sheet ? "✎ Sửa" : "✓ Xong";
    drawStyles(); drawLinks(); drawSheet(); drawPlan(); Yt.close(); if (typeof TabUi !== "undefined") TabUi.open();
  }
  function back() { stopScroll(); Yt.close(); cur = null; $("songView").hidden = true; $("songList").hidden = false; drawList(); }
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
  function mark(id, v = true) { cur.plan = Object.assign({}, cur.plan, { [id]: v, at: Date.now() }); }
  function drawPlan() {
    const box = $("sPlan"); box.textContent = "";
    $("sPlanCard").hidden = cur.kind !== "song";
    if (cur.kind !== "song") return;
    const sp = GCoach.songPlan(cur, DB.prog, DB.items);
    $("sPlanHead").textContent = "🦉 Lộ trình của Cú · " + sp.done + "/" + sp.total;
    sp.steps.forEach((st, k) => {
      const r = el("div", "step" + (st.done ? " done" : "") + (sp.next === st ? " next" : ""));
      const tick = el("button", "tick", st.done ? "✓" : String(k + 1));
      tick.setAttribute("aria-label", st.done ? "Bỏ đánh dấu" : "Đánh dấu xong");
      const manual = ["watch", "changes", "slow", "full"].includes(st.id);
      tick.disabled = !manual;
      tick.onclick = () => {
        mark(st.id, !st.done);
        if (st.id === "full" && !st.done && (cur.status === "want" || cur.status === "can")) { cur.status = "ok"; $("sStatus").value = "ok"; toast("Cú chuyển bài sang \"Tạm ổn\". Giỏi lắm!"); }
        save(); drawPlan(); Today.draw();
      };
      const t = el("div", "step-main"); t.append(el("b", null, st.title), el("div", "small muted", st.why));
      const act = el("div", "row");
      if (st.id === "style") act.append(btn("Chọn điệu ↓", () => $("sStyles").scrollIntoView({ block: "center" })));
      if (st.id === "watch") { const yt = cur.links.map(GSongbook.youtubeId).find(Boolean); if (yt) act.append(btn("▶ Xem tại đây", () => { mark("watch"); save(); Yt.open(yt); drawPlan(); })); }
      if (st.id === "rhythm") act.append(btn("🎯 Luyện", () => Practice.openLevel(st.area, st.n)));
      if (st.id === "sheet" && !st.done) act.append(btn("✎ Dán lời", () => { $("sSheet").hidden = false; $("editSheet").textContent = "✓ Xong"; $("sSheet").focus(); }));
      if (st.id === "changes") act.append(btn("🥁 Metronome 60", () => { Object.assign(DB.set.metro, { bpm: 60, sub: 1, style: "" }); save(); Metro.fill(); Tabs.show("metro"); }));
      if (st.id === "full" && sp.style) act.append(btn(cur.perf ? "🎤 Biểu diễn lại (" + "⭐".repeat(cur.perf.stars) + " " + cur.perf.best + "%)" : "🎤 Biểu diễn 8 ô nhịp", perform));
      if (st.id === "slow") { const yt = cur.links.map(GSongbook.youtubeId).find(Boolean); if (yt) act.append(btn("▶ Mở video, chọn 0.75×", () => Yt.open(yt))); }
      if (act.children.length) t.append(act);
      r.append(tick, t); box.append(r);
    });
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
    const sheet = GMusic.parseSheet(cur.sheet), key = GMusic.keyOf(GMusic.chordsOf(sheet));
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
    if (!cur.sheet) box.append(el("p", "small muted", "Chưa có lời. Bấm ✎ Sửa để dán lời có hợp âm."));
  }
  const bump = (k, d, lo, hi) => () => { if (!cur) return; cur[k] = Math.max(lo, Math.min(hi, (cur[k] || 0) + d)); save(); drawSheet(); };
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
  return { drawList, open, back, importXlsx, get cur() { return cur; }, drawSheet, drawPlan, perform };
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
