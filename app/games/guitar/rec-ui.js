"use strict";
/* 🎙 Chép intro gốc từ bản thu: the microphone hears the song's video (or the learner opens a recording of their
   own), Basic Pitch (vendor/basic-pitch, Apache 2.0, loaded on first use and then kept offline) hears the notes on
   this device, and GTranscribe writes them as a tab on the song's grid. The sound never leaves the device. The tab
   is a machine's hearing: the learner listens, then fixes wrong notes in ✏️ Soạn tab. Nothing is downloaded from
   YouTube: the video plays in its own player and the microphone listens, as for 🎧 tempo. */
const RecUi = (() => {
  const VENDOR = new URL("../../vendor/basic-pitch/", location.href).href;
  const SR = 22050, MAXS = 30;
  const cur = () => Songs.cur;
  let libP = null, model = null, busy = false, kept = null; /* kept: the notes last heard, to write them again at another tempo */

  function lib() {
    if (window.BasicPitchLib) return Promise.resolve(window.BasicPitchLib);
    if (!libP) libP = new Promise((ok, no) => {
      const s = document.createElement("script"); s.src = VENDOR + "basic-pitch.min.js";
      s.onload = () => ok(window.BasicPitchLib); s.onerror = () => { libP = null; s.remove(); no(new Error("lib")); };
      document.head.append(s);
    });
    return libP;
  }
  const info = t => { $("recInfo").textContent = t; };

  /* any recording -> mono samples at 22050 Hz (what the model wants), at most MAXS seconds */
  async function decode(buf) {
    const ab = await new OfflineAudioContext(1, 1, SR).decodeAudioData(buf);
    const n = Math.min(ab.length, MAXS * SR), out = new Float32Array(n);
    for (let c = 0; c < ab.numberOfChannels; c++) { const d = ab.getChannelData(c); for (let i = 0; i < n; i++) out[i] += d[i] / ab.numberOfChannels; }
    return out;
  }

  /* samples at 22050 Hz -> the notes heard */
  async function hear(samples, onPct = () => {}) {
    const L = await lib();
    if (!model) model = new L.BasicPitch(VENDOR + "model/model.json");
    const frames = [], onsets = [], contours = [];
    await model.evaluateModel(samples, (f, o, c) => { frames.push(...f); onsets.push(...o); contours.push(...c); }, onPct);
    return L.noteFramesToTime(L.addPitchBendsToNoteEvents(contours, L.outputToNotesPoly(frames, onsets, 0.5, 0.3, 5)));
  }

  function bpmOf(item) { const st = GCoach.songStyle(item), an = GCoach.songInfo(item); return +$("recBpm").value || item.bpm || (an && an.bpm) || (st && st.bpm) || 80; }

  /* the notes -> the song's tab (the old tab kept for ↶) */
  function apply(item, notes, bpm) {
    const st = GCoach.songStyle(item), meter = st ? st.meter : 4;
    const r = GTranscribe.toTab(notes, { bpm, meter, sub: 4, maxBars: 8 });
    if (!r.n) return r;
    if (item.tab && item.tab.trim() && !item.tabGen && !item.tabRec) item.tabPrev = item.tab;
    item.tab = r.text; item.tabSub = 4; item.tabBpm = Math.round(bpm);
    item.tabDoc = { doc: r.doc, text: r.text };
    item.tabRec = { n: r.n, bars: r.bars, bpm: Math.round(bpm), at: Date.now() };
    delete item.tabGen; delete item.tabArr;
    save(); if (Songs.cur === item) { TabUi.open(); Songs.drawPlan(); }
    return r;
  }
  /* the tempo typed, else the one heard in the notes, else the song's */
  function tempoOf(item, notes) {
    const typed = +$("recBpm").value; if (typed >= 40 && typed <= 200) return { bpm: typed, from: "typed" };
    const h = GTranscribe.tempo(notes, { near: bpmOf(item) });
    return h ? { bpm: h, from: "heard" } : { bpm: bpmOf(item), from: "song" };
  }
  function write(item, notes) {
    const t = tempoOf(item, notes), r = apply(item, notes, t.bpm);
    info(said(r, Math.round(t.bpm), t.from)); draw();
    return r;
  }
  function said(r, bpm, from) {
    if (!r.n) return "Chưa nghe ra nốt đàn nào rõ. Tăng loa, để máy gần loa hơn, chọn đoạn chỉ có tiếng đàn (ít tiếng hát, trống), rồi thử lại.";
    return "🦉 Đã chép " + r.n + " nốt thành " + r.bars + " ô nhịp ở " + bpm + " BPM" + (from === "heard" ? " (tempo Cú tự dò từ bản thu)" : from === "song" ? " (chưa dò được tempo, tạm lấy tempo của bài)" : "") + " (máy nghe được " + r.heard + " nốt, bỏ " + (r.heard - r.kept) + " nốt quá nhỏ hoặc ngoài tầm đàn" + (r.dropped ? ", " + r.dropped + " nốt không bấm cùng lúc được" : "") +
      "). Đây là máy chép theo tai, chưa chắc đúng hết: bấm ▶ nghe ở trình chơi tab, so với bản gốc; nốt sai thì sửa ở ✏️ Soạn tab. Tempo sai thì nốt lệch ô: gõ tempo đúng vào ô Tempo, tab tự viết lại, không cần thu lại.";
  }
  async function run(item, getSamples) {
    if (busy || !item) return null;
    busy = true; $("recGo").disabled = true;
    try {
      const samples = await getSamples(); if (!samples) return null;
      info("🦉 Đang tải bộ nghe nốt (lần đầu khoảng 2 MB)...");
      let notes;
      try { notes = await hear(samples, p => info("🦉 Đang nghe nốt... " + Math.round(p * 100) + "%")); }
      catch (e) { info(e && e.message === "lib" ? "Không tải được bộ nghe nốt (cần mạng lần đầu)." : "Bộ nghe nốt bị lỗi trên trình duyệt này: " + ((e && e.message) || e)); return null; }
      kept = { id: item.id, notes };
      return write(item, notes);
    } finally { busy = false; $("recGo").disabled = false; }
  }

  /* the microphone hears the video (or the room) for a few seconds */
  async function record(secs) {
    if (!(await Mic.ensure())) return null;
    if (typeof MediaRecorder === "undefined") { info("Trình duyệt này không thu âm được: chọn tệp ghi âm thay thế."); return null; }
    const item = cur(), yt = item.links.map(GSongbook.youtubeId).find(Boolean);
    if (yt && $("yt").hidden) Yt.open(yt);
    const rec = new MediaRecorder(GAudio.stream), parts = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    const done = new Promise(r => { rec.onstop = r; });
    rec.start();
    for (let s = secs; s > 0; s--) { info("🎙 Bật video ở đoạn intro (▶), loa vừa đủ nghe. Còn " + s + " giây..."); await new Promise(r => setTimeout(r, 1000)); }
    rec.stop(); await done;
    return decode(await new Blob(parts, { type: rec.mimeType }).arrayBuffer());
  }

  function draw() {
    const item = cur(); if (!item) return;
    $("recUndo").hidden = !(item.tabRec && item.tabPrev);
  }
  function open() { if (!busy) info(""); $("recBpm").value = ""; draw(); }
  $("recGo").onclick = () => { const item = cur(); run(item, () => record(+$("recSecs").value || 15)); };
  $("recBpm").onchange = () => { const i = cur(); if (i && !busy && kept && kept.id === i.id && i.tabRec) write(i, kept.notes); };
  $("recFile").onchange = e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
    run(cur(), async () => { info("🦉 Đang đọc tệp " + f.name + "..."); try { return await decode(await f.arrayBuffer()); } catch (er) { info("Không đọc được tệp này (thử mp3, m4a, wav)."); return null; } });
  };
  $("recUndo").onclick = () => {
    const i = cur(); if (!i || !i.tabPrev) return;
    i.tab = i.tabPrev; delete i.tabPrev; delete i.tabRec; delete i.tabDoc; save(); TabUi.open(); draw(); info("Đã lấy lại tab cũ.");
  };
  $("sTab").addEventListener("input", () => { const i = cur(); if (i && i.tabRec) { delete i.tabRec; save(); draw(); } });
  return { open, draw, hear, apply, write, decode, run, get busy() { return busy; } };
})();
