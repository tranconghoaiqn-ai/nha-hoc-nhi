"use strict";
/* 🎸 Tiếng đàn của tôi (Cài đặt): pluck each open string once; the sound is kept in this browser (IndexedDB, never
   sent anywhere) and, when switched on, tabs, intros and backing play with it (GAudio.setOwn, GSample.pick). */
const OwnSound = (() => {
  const S = GSample, SECS = 3;
  let have = {}, busy = false;
  /* ---------- storage: one record per string ---------- */
  function db() {
    return new Promise((ok, no) => {
      const r = indexedDB.open("guitarAiTutor-sound", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("strings");
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((ok, no) => { const t = d.transaction("strings", mode), st = t.objectStore("strings"), r = fn(st); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); });
  }
  async function load() {
    try {
      const keys = await tx("readonly", st => st.getAllKeys()), vals = await tx("readonly", st => st.getAll());
      have = {}; (keys || []).forEach((k, i) => { const v = vals[i]; have[k] = { data: new Float32Array(v.data), sr: v.sr, midi: v.midi, cents: v.cents }; });
    } catch (e) { have = {}; }
    use(); draw();
  }
  const use = () => GAudio.setOwn(DB.set.ownSound && Object.keys(have).length ? have : null);
  const info = t => { $("ownInfo").textContent = t; };

  /* ---------- record one string ---------- */
  async function record(string) {
    if (busy) return;
    if (!(await Mic.ensure())) return;
    if (typeof MediaRecorder === "undefined") { info("Trình duyệt này không thu âm được."); return; }
    busy = true; draw();
    try {
      const rec = new MediaRecorder(GAudio.stream), parts = [];
      rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
      const done = new Promise(r => { rec.onstop = r; });
      rec.start();
      info("🎸 Gảy dây " + string + " (" + S.NAME[string] + ") buông một lần, mạnh vừa, để ngân...");
      await new Promise(r => setTimeout(r, SECS * 1000));
      rec.stop(); await done;
      const sr = 44100, ab = await new OfflineAudioContext(1, 1, sr).decodeAudioData(await new Blob(parts, { type: rec.mimeType }).arrayBuffer());
      const raw = ab.getChannelData(0), data = S.cut(raw, sr);
      if (!data) { info("Chưa nghe thấy tiếng dây " + string + ". Gảy mạnh hơn, hoặc để máy gần đàn hơn, rồi thu lại."); return; }
      const seg = data.subarray(Math.round(sr * 0.15), Math.round(sr * 0.6)), p = GPitch.detect(seg, sr, { minF: 60, maxF: 700 });
      if (!p) { info("Tiếng dây " + string + " chưa rõ cao độ (lẫn tiếng ồn?). Thu lại trong phòng yên."); return; }
      const midi = 69 + 12 * Math.log2(p.freq / 440), ck = S.check(string, midi);
      if (!ck.ok) { info("Nghe ra nốt " + GTabScore.name(Math.round(midi)) + (Math.abs(ck.cents) < 300 ? " (lệch " + ck.cents + " cent)" : "") + ", không phải dây " + string + " buông. Gảy đúng dây " + S.NAME[string] + "; đàn lệch nhiều thì lên dây ở tab 🎚 Lên dây trước."); return; }
      await tx("readwrite", st => st.put({ data: data.buffer, sr, midi, cents: ck.cents }, String(string)));
      have[string] = { data, sr, midi, cents: ck.cents };
      if (!DB.set.ownSound) { DB.set.ownSound = true; save(); }
      use();
      info("✓ Đã thu dây " + string + (Math.abs(ck.cents) > 15 ? " (đàn đang lệch " + ck.cents + " cent; app vẫn tự chỉnh cho đúng cao độ)" : "") + ". " + (6 - Object.keys(have).length ? "Còn " + (6 - Object.keys(have).length) + " dây." : "Đủ 6 dây: bấm 🔊 Nghe thử."));
    } catch (e) { info("Thu không được: " + ((e && e.message) || e)); }
    finally { busy = false; draw(); }
  }

  function draw() {
    const box = $("ownStrings"); if (!box) return; box.textContent = "";
    [6, 5, 4, 3, 2, 1].forEach(s => {
      const b = el("button", "btn small" + (have[s] ? " on" : ""), (have[s] ? "✓ " : "🎙 ") + "Dây " + s);
      b.title = S.NAME[s]; b.disabled = busy; b.onclick = () => record(s); box.append(b);
    });
    const n = Object.keys(have).length;
    $("ownOn").checked = !!DB.set.ownSound; $("ownOn").disabled = !n;
    $("ownTry").disabled = !n; $("ownClear").hidden = !n;
    if (!busy && !$("ownInfo").textContent) info(n ? "Đã thu " + n + "/6 dây." + (n < 6 ? " Dây chưa thu thì app mượn dây thấp hơn gần nhất." : "") : "Chưa thu dây nào: app đang dùng tiếng đàn giả lập.");
  }
  $("ownOn").onchange = e => { DB.set.ownSound = e.target.checked; save(); use(); };
  $("ownTry").onclick = () => {
    const sc = GTabScore.parse(GTabScore.SAMPLE, { sub: 2 }), c = GAudio.context();
    GAudio.playScore(sc, { t0: c.currentTime + 0.1, beat: 0.45, to: 8 });
  };
  $("ownClear").onclick = async () => {
    try { await tx("readwrite", st => st.clear()); } catch (e) {}
    have = {}; DB.set.ownSound = false; save(); use(); info("Đã xoá tiếng đàn đã thu."); draw();
  };
  if (typeof indexedDB !== "undefined") load();
  return { load, draw, record, get have() { return have; } };
})();
