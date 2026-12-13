"use strict";
/* ✏️ Soạn tab: write your own exercise. Tap a cell of the tab grid, then a fret (pad or the neck below) or play the
   note on the guitar (🎙: the pitch heard is put on the string nearest the hand). Techniques, bars, câu, chords,
   undo/redo, checks a learner can act on, listen from the cursor, save into the song, try it with grading, lock a
   version, export to Guitar Pro (.gp), MIDI, or the printable score (staff + tab, alphaTab) for print / PDF.

   The song keeps the editor's doc next to the text (item.tabDoc) because the tab text has no way to write rests;
   the player reads the doc while the text is unchanged. A draft is kept while editing (item.tabDraft). */
const EditUi = (() => {
  const E = GTabEdit, MAXV = 10, FRETS = 15;
  let item = null, d = null, cur = { c: 0, s: 1 }, undo = [], redo = [], clip = null, playing = null, digit = null, listen = null;
  const song = () => Songs.cur;

  /* ---------- open / close ---------- */
  function open() {
    item = song(); if (!item) return;
    const st = GCoach.songStyle(item);
    if (item.tabDraft) d = E.restore(item.tabDraft);
    else if (item.tabDoc && item.tabDoc.text === (item.tab || "")) d = E.restore(JSON.stringify(item.tabDoc.doc));
    else if ((item.tab || "").trim()) d = E.fromText(item.tab, item.tabSub || 2);
    else d = E.blank({ meter: st ? st.meter : 4, sub: 2, bars: 4 });
    ensureBars();
    cur = { c: 0, s: 1 }; undo = []; redo = [];
    $("edTitle").textContent = "✏️ Soạn tab: " + (item.title || "Bài mới");
    $("edBpm").value = item.tabBpm || 70; $("edMeter").value = d.meter; $("edSub").value = d.sub;
    $("edView").hidden = false; document.body.classList.add("sv-open");
    draw(); check(false); drawVersions();
    info(item.tabDraft ? "Đang soạn tiếp bản nháp chưa lưu." : "Chạm một ô trên tab rồi chọn phím (hoặc bấm trên cần đàn bên dưới).");
  }
  function close() { stopPlay(); hearOff(); $("edView").hidden = true; document.body.classList.remove("sv-open"); if (item && Songs.cur === item) TabUi.open(); }
  function info(t) { $("edInfo").textContent = t; }
  function ensureBars() { const per = d.meter * d.sub; if (d.cols.length < per) d.cols = d.cols.concat(Array.from({ length: per - d.cols.length }, () => [])); }

  /* every change: an undo copy first, then the draft is kept */
  function act(fn) {
    undo.push(E.snap(d)); if (undo.length > 50) undo.shift(); redo = [];
    const err = fn();
    if (err) { undo.pop(); toast(err); return false; }
    keep(); draw(); return true;
  }
  function keep() { if (!item) return; item.tabDraft = E.snap(d); save(); }
  function back(from, to) { if (!from.length) return; to.push(E.snap(d)); d = E.restore(from.pop()); keep(); draw(); }

  /* ---------- the grid ---------- */
  const cell = n => !n ? "" : (n.tech === "h" ? "h" : n.tech === "p" ? "p" : n.tech === "su" ? "/" : n.tech === "sd" ? "\\" : "") + (n.dead ? "x" : n.fret) + (n.bend ? "b" : "") + (n.vib ? "~" : "");
  function draw() {
    const g = $("edGrid"), per = d.meter * d.sub, bars = E.bars(d); g.textContent = "";
    for (let b = 0; b < bars; b++) {
      const bar = el("div", "ed-bar"), head = el("div", "ed-head");
      const sec = d.sections.filter(s => E.barOf(d, s.col) === b);
      head.append(el("b", null, String(b + 1)));
      sec.forEach(s => head.append(el("span", "ed-sec", "[" + s.name + "]")));
      bar.append(head);
      const ch = el("div", "ed-row ed-chords");
      for (let k = 0; k < per; k++) { const c = b * per + k, x = d.chords.find(y => y.col === c); const sp = el("span", "ed-cell" + (c === cur.c ? " ed-col" : ""), x ? x.name : ""); sp.dataset.c = c; sp.dataset.s = 0; ch.append(sp); }
      bar.append(ch);
      for (let s = 1; s <= 6; s++) {
        const row = el("div", "ed-row");
        row.append(el("i", "ed-str", "eBGDAE"[s - 1]));
        for (let k = 0; k < per; k++) {
          const c = b * per + k, n = E.noteAt(d, c, s);
          const sp = el("span", "ed-cell" + (k % d.sub === 0 ? " ed-beat" : "") + (c === cur.c ? " ed-col" : "") + (c === cur.c && s === cur.s ? " on" : "") + (n ? " has" : ""), cell(n));
          sp.dataset.c = c; sp.dataset.s = s; row.append(sp);
        }
        bar.append(row);
      }
      g.append(bar);
    }
    const on = g.querySelector(".ed-cell.on"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "nearest" });
    drawNeck();
    const n = E.noteAt(d, cur.c, cur.s);
    $("edPos").textContent = "Ô nhịp " + (E.barOf(d, cur.c) + 1) + ", phách " + (Math.floor((cur.c % (d.meter * d.sub)) / d.sub) + 1) + (d.sub > 1 ? "." + (cur.c % d.sub + 1) : "") + ", dây " + cur.s + (n ? " · nốt " + GTabScore.name(d.open[cur.s] + (n.fret || 0) + (d.capo || 0)) : "");
    $("edUndo").disabled = !undo.length; $("edRedo").disabled = !redo.length;
  }
  $("edGrid").addEventListener("click", e => {
    const t = e.target.closest(".ed-cell"); if (!t) return;
    cur = { c: +t.dataset.c, s: +t.dataset.s || cur.s }; digit = null;
    if (+t.dataset.s === 0) { $("edChord").focus(); const x = d.chords.find(y => y.col === cur.c); $("edChord").value = x ? x.name : ""; }
    draw();
  });

  /* the neck: 6 strings × frets 0-15; the notes of the cursor's column are lit */
  function drawNeck() {
    const nk = $("edNeck"); nk.textContent = "";
    for (let s = 1; s <= 6; s++) {
      const row = el("div", "ed-nrow");
      for (let f = 0; f <= FRETS; f++) {
        const n = E.noteAt(d, cur.c, s), b = el("button", "ed-fret" + (n && !n.dead && n.fret === f ? " on" : "") + (s === cur.s ? " str" : "") + ([3, 5, 7, 9, 12, 15].includes(f) ? " dot" : ""), f ? String(f) : "0");
        b.dataset.s = s; b.dataset.f = f; b.setAttribute("aria-label", "Dây " + s + " phím " + f); row.append(b);
      }
      nk.append(row);
    }
  }
  $("edNeck").addEventListener("click", e => { const b = e.target.closest(".ed-fret"); if (!b) return; cur.s = +b.dataset.s; put(+b.dataset.f); });

  /* ---------- entering ---------- */
  function put(fret, { sound = true } = {}) {
    if (fret > 24) return;
    act(() => { E.setNote(d, cur.c, cur.s, fret); });
    if (sound) pluck(cur.s, fret);
    if ($("edAuto").checked) move(1, 0, true);
  }
  function pluck(s, f) { try { GAudio.pluck(GAudio.context().currentTime + 0.01, d.open[s] + f + (d.capo || 0), 0.5, 0.8); } catch (e) {} }
  function move(dc, ds, quiet) {
    cur.c = Math.max(0, cur.c + dc); cur.s = Math.min(6, Math.max(1, cur.s + ds));
    if (cur.c >= d.cols.length) { const per = d.meter * d.sub; for (let k = 0; k < per; k++) d.cols.push([]); keep(); }
    digit = null; if (!quiet) draw(); else draw();
  }
  function del() { if (E.noteAt(d, cur.c, cur.s)) act(() => { E.clearNote(d, cur.c, cur.s); }); }
  function tech(t) { act(() => E.setTech(d, cur.c, cur.s, t)); }

  /* the pad */
  const pad = $("edPad");
  for (let f = 0; f <= FRETS; f++) { const b = el("button", "btn small ed-k", String(f)); b.onclick = () => put(f); pad.append(b); }
  [["edDel", "⌫", del]].forEach(([id, t, fn]) => { const b = el("button", "btn small ed-k", t); b.id = id; b.title = "Xoá nốt"; b.onclick = fn; pad.append(b); });
  const TECH = [["h", "h luyến"], ["p", "p láy"], ["s", "/ vuốt"], ["bend", "b nhấn"], ["vib", "~ rung"], ["dead", "x chặn"], ["none", "bỏ kỹ thuật"]];
  TECH.forEach(([t, name]) => { const b = el("button", "btn small", name); b.dataset.tech = t; b.onclick = () => tech(t); $("edTech").append(b); });

  /* desktop keys: digits (two in a row = 10-24), arrows, Backspace, h p s b v x */
  document.addEventListener("keydown", e => {
    if ($("edView").hidden || /INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ""))) return;
    const k = e.key;
    if (/^\d$/.test(k)) {
      if (digit && Date.now() - digit.at < 700 && digit.c === cur.c && digit.s === cur.s && +(digit.v + k) <= 24) { act(() => { E.setNote(d, cur.c, cur.s, +(digit.v + k)); }); pluck(cur.s, +(digit.v + k)); digit = null; }
      else { const c0 = cur.c; put(+k, {}); if (!$("edAuto").checked) digit = { v: k, at: Date.now(), c: c0, s: cur.s }; }
      e.preventDefault(); return;
    }
    const map = { ArrowLeft: () => move(-1, 0), ArrowRight: () => move(1, 0), ArrowUp: () => move(0, -1), ArrowDown: () => move(0, 1), Backspace: del, Delete: del,
      h: () => tech("h"), p: () => tech("p"), s: () => tech("s"), b: () => tech("bend"), v: () => tech("vib"), x: () => tech("dead") };
    if (e.ctrlKey || e.metaKey) { if (k === "z") { back(undo, redo); e.preventDefault(); } else if (k === "y") { back(redo, undo); e.preventDefault(); } return; }
    if (map[k]) { map[k](); e.preventDefault(); }
  });

  /* ---------- bars, câu, chords, meter ---------- */
  const barNow = () => E.barOf(d, cur.c);
  $("edBarAdd").onclick = () => act(() => { E.insertBar(d, barNow() + 1); cur.c = (barNow() + 1) * d.meter * d.sub; });
  $("edBarDel").onclick = () => act(() => { E.deleteBar(d, barNow()); cur.c = Math.min(cur.c, d.cols.length - 1); });
  $("edBarCopy").onclick = () => { clip = E.copyBar(d, barNow()); toast("Đã chép ô nhịp " + (barNow() + 1) + ". Đến ô nhịp khác rồi bấm Dán."); };
  $("edBarPaste").onclick = () => { if (!clip) { toast("Chép một ô nhịp trước."); return; } act(() => E.pasteBar(d, barNow(), clip)); };
  $("edSecSet").onclick = () => { const n = $("edSec").value.trim(); act(() => { E.setSection(d, barNow() * d.meter * d.sub, n || null, $("edSecNote").value.trim()); }); toast(n ? "Câu \"" + n + "\" bắt đầu ở ô nhịp " + (barNow() + 1) + "." : "Đã bỏ tên câu ở ô nhịp này."); };
  $("edChordSet").onclick = () => { const n = $("edChord").value.trim(); if (n && !/^[A-G][#b]?[a-zA-Z0-9#b+°ø()/]*$/.test(n)) { toast("Tên hợp âm chưa đúng (ví dụ Am, G7, C/E)."); return; } act(() => { E.setChord(d, cur.c, n || null); }); };
  $("edChord").addEventListener("keydown", e => { if (e.key === "Enter") $("edChordSet").click(); });
  $("edSec").addEventListener("keydown", e => { if (e.key === "Enter") $("edSecSet").click(); });
  $("edMeter").onchange = () => change("meter", +$("edMeter").value);
  $("edSub").onchange = () => change("sub", +$("edSub").value);
  function change(k, v) {
    if (d.cols.some(c => c.length)) { toast("Đổi " + (k === "meter" ? "nhịp" : "số nốt mỗi phách") + " khi tab còn trống. Tab đã có nốt: giữ như cũ."); $("edMeter").value = d.meter; $("edSub").value = d.sub; return; }
    act(() => { d[k] = v; d.cols = Array.from({ length: d.meter * d.sub * 4 }, () => []); d.sections = []; d.chords = []; cur.c = 0; });
  }
  $("edUp").onclick = () => act(() => E.shiftFrets(d, 1));
  $("edDown").onclick = () => act(() => E.shiftFrets(d, -1));
  $("edUndo").onclick = () => back(undo, redo);
  $("edRedo").onclick = () => back(redo, undo);
  $("edClose").onclick = close;

  /* ---------- checks ---------- */
  function check(show = true) {
    const r = E.check(d), box = $("edIssues"); box.textContent = "";
    r.issues.slice(0, 8).forEach(x => { const b = el("button", "chip warn", x.text); b.onclick = () => { cur.c = x.col; draw(); }; box.append(b); });
    if (show) info(r.issues.length ? r.issues.length + " chỗ nên xem lại (chạm để đến chỗ đó)." : "✓ Không thấy chỗ nào khó tay: " + r.notes + " nốt, " + r.bars + " ô nhịp.");
    return r;
  }
  $("edCheck").onclick = () => check(true);

  /* ---------- listen ---------- */
  const scoreOf = () => { const t = E.trimmed(d); return GTabScore.fromCols(t.cols, t); };
  function stopPlay() { if (playing) { playing.stop(); playing = null; } $("edGrid").querySelectorAll(".ed-cell.play").forEach(x => x.classList.remove("play")); $("edPlay").textContent = "🔊 Nghe"; $("edPlayHere").hidden = false; }
  function play(from = 0) {
    if (playing) { stopPlay(); return; }
    const sc = scoreOf(); if (!sc.notes.length) { toast("Chưa có nốt để nghe."); return; }
    const bpm = +$("edBpm").value || 70, beat = 60 / bpm, c = GAudio.context(), t0 = c.currentTime + 0.15;
    if (c.state === "suspended") c.resume();
    playing = GAudio.playScore(sc, { t0, beat, from });
    $("edPlay").textContent = "⏹ Dừng"; $("edPlayHere").hidden = true;
    const p = playing, tick = () => {
      if (playing !== p) return;
      const b = from + (c.currentTime - t0) / beat;
      if (b >= sc.beats) { stopPlay(); return; }
      const col = Math.max(0, Math.floor(b * d.sub + 1e-6));
      $("edGrid").querySelectorAll(".ed-cell.play").forEach(x => x.classList.remove("play"));
      $("edGrid").querySelectorAll('.ed-cell[data-c="' + col + '"]').forEach(x => x.classList.add("play"));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  $("edPlay").onclick = () => play(0);
  $("edPlayHere").onclick = () => play(cur.c / d.sub);

  /* ---------- play to enter: the pitch heard goes on the string nearest the hand ---------- */
  function enter(midi) {
    const near = E.handAt(d, cur.c), at = E.placesOf(d, midi, near)[0];
    if (!at) { info("Nốt " + GTabScore.name(midi) + " ngoài phím 0-15."); return null; }
    cur.s = at.string;
    act(() => { E.setNote(d, cur.c, at.string, at.fret); });
    info("🎙 Nghe được " + GTabScore.name(midi) + ": dây " + at.string + " phím " + at.fret + ". Chạm ô khác để đổi dây nếu muốn.");
    move(1, 0, true);
    return at;
  }
  async function hearOn() {
    if (!(await Mic.ensure())) return;
    let last = null, same = 0, done = null, quiet = 0;
    const loop = () => {
      if (!listen) return;
      const buf = GAudio.samples(), r = buf && GPitch.detect(buf, GAudio.sampleRate);
      if (!r) { quiet++; if (quiet > 3) { done = null; same = 0; last = null; } }
      else {
        quiet = 0;
        const m = Math.round(GPitch.midiOf(r.freq));
        same = m === last ? same + 1 : 1; last = m;
        if (same >= 3 && m !== done) { done = m; enter(m); }
      }
      listen.raf = requestAnimationFrame(loop);
    };
    listen = { raf: requestAnimationFrame(loop) };
    $("edHear").textContent = "⏹ Thôi nghe"; $("edHear").classList.add("on");
    info("🎙 Đàn từng nốt, chậm, để tắt tiếng giữa hai nốt giống nhau. Mỗi nốt nghe được đi vào ô đang chọn rồi sang ô kế.");
  }
  function hearOff() { if (listen) { cancelAnimationFrame(listen.raf); listen = null; } $("edHear").textContent = "🎙 Đàn để nhập"; $("edHear").classList.remove("on"); }
  $("edHear").onclick = () => listen ? hearOff() : hearOn();

  /* ---------- save, try, lock ---------- */
  function store() {
    if (!item) return false;
    const r = E.check(d);
    if (!r.notes) { toast("Tab chưa có nốt nào."); return false; }
    const text = E.toText(d);
    if (item.tab && item.tab.trim() && item.tab !== text && !item.tabDoc) item.tabPrev = item.tab;
    item.tab = text; item.tabSub = d.sub; item.tabBpm = Math.max(30, Math.min(200, +$("edBpm").value || 70));
    item.tabDoc = { doc: JSON.parse(E.snap(E.trimmed(d))), text };
    delete item.tabDraft; delete item.tabArr; delete item.tabGen;
    save(); return true;
  }
  $("edSave").onclick = () => { if (store()) { toast("Đã lưu vào bài: " + E.check(d).bars + " ô nhịp."); TabUi.open(); } };
  $("edTry").onclick = () => { if (!store()) return; close(); setTimeout(() => { $("tpStage").scrollIntoView({ block: "start" }); $("tabGo").click(); }, 60); };
  $("edLock").onclick = () => {
    const r = check(true);
    if (!store()) return;
    const list = item.tabVersions || (item.tabVersions = []);
    const name = "Bản " + ((list[0] && +list[0].name.replace(/\D/g, "") || 0) + 1);
    list.unshift({ name, at: Date.now(), text: item.tab, doc: item.tabDoc.doc, bpm: item.tabBpm, sub: d.sub });
    if (list.length > MAXV) list.length = MAXV;
    save(); drawVersions();
    toast("🔒 Đã chốt " + name + (r.issues.length ? " (còn " + r.issues.length + " chỗ nên xem lại)" : "") + ". Bản cũ vẫn giữ trong danh sách.");
  };
  function drawVersions() {
    const box = $("edVers"); box.textContent = "";
    const list = item && item.tabVersions || [];
    list.forEach(v => {
      const b = el("button", "chip", v.name + " · " + new Date(v.at).toLocaleDateString("vi-VN"));
      b.title = "Mở lại bản này để soạn tiếp (có thể hoàn tác)";
      b.onclick = () => act(() => { d = E.restore(JSON.stringify(v.doc)); ensureBars(); cur = { c: 0, s: 1 }; $("edBpm").value = v.bpm || 70; });
      box.append(b);
    });
    $("edVersRow").hidden = !list.length;
  }

  /* ---------- export ---------- */
  const fileBase = () => (item && item.title || "tab").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 60) || "tab";
  function download(bytes, name, type) {
    const a = el("a"); a.href = URL.createObjectURL(new Blob([bytes], { type })); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function gpBytes() {
    const at = await ScoreUi.lib(), s = new at.Settings(), imp = new at.importer.AlphaTexImporter();
    imp.initFromString(E.toTex(d, { title: item && item.title, bpm: +$("edBpm").value || 70 }), s);
    return new at.exporter.Gp7Exporter().export(imp.readScore(), s);
  }
  $("edGp").onclick = async () => {
    if (!E.check(d).notes) { toast("Tab chưa có nốt nào."); return; }
    info("Đang tạo file Guitar Pro...");
    try { download(await gpBytes(), fileBase() + ".gp", "application/octet-stream"); info("Đã xuất " + fileBase() + ".gp (mở được bằng Guitar Pro 7/8, TuxGuitar, MuseScore)."); }
    catch (e) { info("Chưa xuất được file Guitar Pro" + (e && e.message ? ": " + e.message : "") + "."); }
  };
  $("edMidi").onclick = () => { if (!E.check(d).notes) { toast("Tab chưa có nốt nào."); return; } download(E.toMidi(d, +$("edBpm").value || 70), fileBase() + ".mid", "audio/midi"); info("Đã xuất " + fileBase() + ".mid."); };
  $("edPrint").onclick = async () => {
    if (!E.check(d).notes) { toast("Tab chưa có nốt nào."); return; }
    try { const b = await gpBytes(); stopPlay(); await ScoreUi.openBytes(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), fileBase() + ".gp", null); toast("Bản khuông nhạc + tab: bấm 🖨 In / PDF ở trên để in hoặc lưu PDF."); }
    catch (e) { info("Chưa mở được bản in" + (e && e.message ? ": " + e.message : "") + "."); }
  };

  $("tabEdit").onclick = open;
  return { open, close, enter, play, put, move, tech, check, store, get doc() { return d; }, get cursor() { return cur; }, set cursor(c) { cur = c; draw(); } };
})();
