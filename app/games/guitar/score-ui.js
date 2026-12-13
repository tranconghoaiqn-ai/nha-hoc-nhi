"use strict";
/* Bản nhạc: open a Guitar Pro (.gp .gp3 .gp4 .gp5 .gpx), MusicXML (.xml .musicxml .mxl), MIDI or Capella file with alphaTab
   (MPL-2.0, vendor/alphatab, fetched the first time and then kept offline by the hub's service worker), see it as
   tab and/or staff, play it with every track (mute, solo, volume per track), loop the bars picked, and send the
   picked bars of a guitar track to the tab player to play along and be graded.

   The file itself stays on this device (IndexedDB "guitarAiTutor-files"); the song keeps only its name and the
   track picked. alphaTab's "♪ alphaTab.net" line under the score must stay visible (their licence terms). */
const ScoreUi = (() => {
  const VENDOR = new URL("../../vendor/alphatab/", location.href).href;
  const MAX = 20 * 1024 * 1024;
  const VIEWS = { both: 1, tab: 3, staff: 2 };
  let api = null, libP = null, item = null, track = 0, sel = null, score = null, fileName = "", ready = false, bytesNow = null;

  /* ---------- the file store ---------- */
  const Files = (() => {
    let dbp = null;
    const db = () => dbp || (dbp = new Promise((ok, no) => {
      const r = indexedDB.open("guitarAiTutor-files", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("scores");
      r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); };
    }));
    const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction("scores", mode), q = fn(t.objectStore("scores")); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); };
    return { put: (k, v) => tx("readwrite", s => s.put(v, k)), get: k => tx("readonly", s => s.get(k)), del: k => tx("readwrite", s => s.delete(k)) };
  })();

  /* ---------- alphaTab, loaded on first use ---------- */
  function lib() {
    if (window.alphaTab) return Promise.resolve(window.alphaTab);
    if (!libP) libP = new Promise((ok, no) => {
      const s = document.createElement("script"); s.src = VENDOR + "alphaTab.min.js";
      s.onload = () => ok(window.alphaTab); s.onerror = () => { libP = null; s.remove(); no(new Error("Không tải được thư viện đọc bản nhạc.")); };
      document.head.append(s);
    });
    return libP;
  }
  function info(t) { $("svInfo").textContent = t; }

  async function make() {
    if (api) return api;
    const at = await lib();
    api = new at.AlphaTabApi($("svScore"), {
      core: { fontDirectory: VENDOR + "font/", scriptFile: VENDOR + "alphaTab.min.js", useWorkers: true, engine: "svg" },
      display: { staveProfile: VIEWS[DB.set.scoreView || "both"], scale: 0.9 },
      player: { playerMode: 2, soundFont: VENDOR + "soundfont/sonivox.sf2", scrollElement: $("svBody"), enableCursor: true, enableUserInteraction: true, scrollOffsetY: -40 }
    });
    api.scoreLoaded.on(s => { score = s; loaded(); });
    api.renderStarted.on(() => info("Đang vẽ bản nhạc..."));
    api.renderFinished.on(() => { info(summary()); });
    api.soundFontLoad.on(e => { if (e.total) $("svPlay").textContent = "⏳ " + Math.round(e.loaded / e.total * 100) + "%"; });
    api.playerReady.on(() => { ready = true; playBtn(false); });
    api.playerStateChanged.on(e => playBtn(e.state === 1));
    api.error.on(e => { info("Không đọc được file này" + (e && e.message ? " (" + e.message + ")" : "") + ". Thử xuất lại từ Guitar Pro sang .gp5 hoặc MusicXML."); });
    api.beatMouseDown.on(b => { sel = { a: barOf(b), b: barOf(b) }; drawSel(); });
    api.beatMouseMove.on(b => { if (sel && b) { sel.b = barOf(b); } });
    api.beatMouseUp.on(b => { if (sel && b) sel.b = barOf(b); drawSel(); });
    api.playerFinished.on(() => playBtn(false));
    return api;
  }
  const barOf = b => b && b.voice && b.voice.bar ? b.voice.bar.index + 1 : 1;
  function playBtn(on) { $("svPlay").textContent = !ready ? "⏳ Đang tải tiếng" : on ? "⏸ Tạm dừng" : "▶ Nghe"; }
  function range() { if (!sel) return null; const a = Math.min(sel.a, sel.b), b = Math.max(sel.a, sel.b); return { from: a, to: b }; }
  function drawSel() {
    const r = range();
    $("svSel").textContent = r ? (r.from === r.to ? "Đã chọn ô nhịp " + r.from : "Đã chọn ô nhịp " + r.from + "–" + r.to) : "Chưa chọn: tập cả track. Chạm một nốt rồi kéo để chọn đoạn.";
    $("svClear").hidden = !r;
  }
  function summary() {
    if (!score) return "";
    const t = score.tracks[track];
    return [score.title, score.artist].filter(Boolean).join(" · ") + (score.title || score.artist ? " · " : "") + score.masterBars.length + " ô nhịp · " + Math.round(score.tempo) + " BPM · đang xem: " + (t ? t.name : "");
  }

  /* ---------- tracks: pick one to see, mute, solo, volume ---------- */
  function loaded() {
    const list = GScoreImport.tracks(score);
    const keep = item && item.score && item.score.track;
    track = keep != null && list[keep] ? keep : (list.find(t => t.playable) || list[0] || { i: 0 }).i;
    sel = null; drawSel(); drawTracks();
    api.renderTracks([score.tracks[track]]);
    /* a song made from the file's name takes the title written in the file */
    if (item && score.title && (item.title === "Bài mới" || item.title === fileName.replace(/\.[^.]+$/, ""))) { item.title = score.title + (score.artist ? " – " + score.artist : ""); if (Songs.cur === item) $("sTitle").value = item.title; }
    if (item) { item.score = { name: fileName, track, at: Date.now() }; if (!item.tabBpm && score.tempo) item.tabBpm = Math.round(score.tempo); save(); if (Songs.cur === item) drawSong(); }
  }
  function drawTracks() {
    const box = $("svTracks"); box.textContent = "";
    GScoreImport.tracks(score).forEach(t => {
      const tr = score.tracks[t.i], row = el("div", "sv-track" + (t.i === track ? " on" : ""));
      const pick = el("button", "chip" + (t.i === track ? " on" : ""), (t.perc ? "🥁 " : t.playable ? "🎸 " : "🎵 ") + t.name);
      pick.title = t.playable ? "Xem và tập track này" : "Xem track này (chỉ tập được track guitar 6 dây)";
      pick.onclick = () => { track = t.i; sel = null; drawSel(); drawTracks(); api.renderTracks([tr]); if (item) { item.score.track = track; save(); } };
      const mute = el("button", "btn tiny" + (tr.playbackInfo.isMute ? " on" : ""), "M"); mute.title = "Tắt tiếng track";
      mute.onclick = () => { tr.playbackInfo.isMute = !tr.playbackInfo.isMute; api.changeTrackMute([tr], tr.playbackInfo.isMute); drawTracks(); };
      const solo = el("button", "btn tiny" + (tr.playbackInfo.isSolo ? " on" : ""), "S"); solo.title = "Chỉ nghe track này";
      solo.onclick = () => { tr.playbackInfo.isSolo = !tr.playbackInfo.isSolo; api.changeTrackSolo([tr], tr.playbackInfo.isSolo); drawTracks(); };
      const vol = el("input"); vol.type = "range"; vol.min = "0"; vol.max = "2"; vol.step = "0.1"; vol.value = String(tr._vol != null ? tr._vol : 1); vol.setAttribute("aria-label", "Âm lượng " + t.name);
      vol.oninput = () => { tr._vol = +vol.value; api.changeTrackVolume([tr], +vol.value); };
      row.append(pick, mute, solo, vol); box.append(row);
    });
  }

  /* ---------- open ---------- */
  function show() { $("scoreView").hidden = false; document.body.classList.add("sv-open"); }
  function close() { if (api) { try { api.stop(); } catch (e) {} } $("scoreView").hidden = true; document.body.classList.remove("sv-open"); }
  async function openBytes(bytes, name, forItem) {
    if (bytes.byteLength > MAX) { toast("File lớn quá (trên 20 MB)."); return false; }
    item = forItem || null; fileName = name || "bản nhạc"; score = null; bytesNow = bytes;
    show(); info("Đang tải thư viện đọc bản nhạc (lần đầu khoảng 3 MB)...");
    $("svTitle").textContent = fileName; $("svTracks").textContent = "";
    try { await make(); } catch (e) { info(e.message); return false; }
    $("svSpeed").value = "1"; api.playbackSpeed = 1; api.isLooping = $("svLoop").checked;
    api.load(new Uint8Array(bytes));
    if (item) Files.put(item.id, { name: fileName, bytes, at: Date.now() }).catch(() => toast("Không lưu được file trên máy này: lần sau phải mở lại file."));
    return true;
  }
  async function openFile(file, forItem) {
    if (!file) return;
    let target = forItem;
    if (!target) { target = GSongbook.item({ title: file.name.replace(/\.[^.]+$/, "") }); DB.items.push(target); save(); Songs.open(target.id); }
    const buf = await file.arrayBuffer();
    return openBytes(buf, file.name, target);
  }
  async function openSaved(it) {
    const rec = await Files.get(it.id).catch(() => null);
    if (!rec) { toast("File không còn trên máy này. Mở lại file nhé."); $("svFile").click(); return false; }
    return openBytes(rec.bytes, rec.name, it);
  }
  async function sample(forItem) {
    const r = await fetch("data/bai-mau.gp"); if (!r.ok) { toast("Không tải được bài mẫu."); return false; }
    return openBytes(await r.arrayBuffer(), "bai-mau.gp", forItem);
  }

  /* ---------- picked bars of the guitar track -> the tab player ---------- */
  function practice() {
    if (!score) return null;
    const t = GScoreImport.tracks(score)[track];
    if (!t || !t.playable) { toast("Chọn một track guitar 6 dây để tập (track này chỉ để nghe)."); return null; }
    let r0 = range() || { from: 1, to: score.masterBars.length };
    if (r0.to - r0.from + 1 > 32) { r0 = { from: r0.from, to: r0.from + 31 }; toast("Lấy 32 ô nhịp đầu của đoạn chọn: tập từng đoạn ngắn sẽ dễ hơn."); }
    const r = GScoreImport.toTab(score, track, r0);
    if (!r) { toast("Đoạn này không có nốt nào để tập."); return null; }
    let it = item;
    if (!it) { it = GSongbook.item({ title: score.title || fileName }); DB.items.push(it); }
    if (it.tab && it.tab.trim()) it.tabPrev = it.tab;
    it.tab = r.text; it.tabBpm = Math.max(30, Math.min(200, r.bpm)); it.tabSub = r.sub; delete it.tabGen;
    it.score = Object.assign(it.score || { name: fileName }, { track, bars: [r.from, r.to] });
    save(); close();
    if (Songs.cur !== it) { Tabs.show("songs"); Songs.open(it.id); } else { TabUi.open(); if (typeof IntroUi !== "undefined") IntroUi.open(); drawSong(); }
    setTimeout(() => $("tpStage").scrollIntoView({ block: "start" }), 50);
    toast("Đã đưa ô nhịp " + r.from + "–" + r.to + " (" + r.notes + " nốt) vào trình chơi tab. Bấm ▶ để nghe, 🎯 để chơi và chấm.");
    return r;
  }

  /* ---------- controls ---------- */
  $("svClose").onclick = close;
  $("svPlay").onclick = () => { if (api && ready) api.playPause(); };
  $("svStop").onclick = () => { if (api) api.stop(); };
  $("svSpeed").onchange = () => { if (api) api.playbackSpeed = +$("svSpeed").value; };
  $("svLoop").onchange = () => { if (api) api.isLooping = $("svLoop").checked; };
  $("svView").value = DB.set.scoreView || "both";
  $("svView").onchange = () => { DB.set.scoreView = $("svView").value; save(); if (api) { api.settings.display.staveProfile = VIEWS[DB.set.scoreView]; api.updateSettings(); api.render(); } };
  $("svClear").onclick = () => { sel = null; drawSel(); if (api) { api.playbackRange = null; try { api.clearPlaybackRangeHighlight(); } catch (e) {} } };
  $("svPractice").onclick = practice;
  $("svFile").onchange = e => { const f = e.target.files[0]; e.target.value = ""; openFile(f, $("svFile").dataset.forSong === "1" ? Songs.cur : null); };
  $("tabOpenFile").onclick = () => { const i = Songs.cur; if (i && i.score) openSaved(i); else { $("svFile").dataset.forSong = "1"; $("svFile").click(); } };
  $("tabNewFile").onclick = () => { $("svFile").dataset.forSong = "1"; $("svFile").click(); };
  $("addFileBtn").onclick = () => { $("svFile").dataset.forSong = ""; $("svFile").click(); };
  $("svSample").onclick = () => sample(item);
  $("svPrint").onclick = () => { if (api && score) api.print(); else toast("Mở bản nhạc trước."); };

  /* the song view: the button says which file is kept */
  function drawSong() {
    const i = Songs.cur; if (!i) return;
    $("tabOpenFile").textContent = i.score ? "🎼 Bản nhạc: " + i.score.name : "📂 Mở file Guitar Pro / MusicXML / MIDI";
    $("tabNewFile").hidden = !i.score;
  }
  return { openBytes, openFile, openSaved, sample, practice, close, drawSong, Files, lib,
    get api() { return api; }, get score() { return score; }, get track() { return track; }, set track(t) { track = t; },
    select(a, b) { sel = { a, b }; drawSel(); } };
})();
