"use strict";
/* Settings: which input, A4, the measured delays, backup and restore. */
const Setup = (() => {
  async function drawInputs() {
    const s = $("inputSel"), list = await GAudio.inputs(); s.textContent = "";
    s.append(new Option("Mặc định của máy", ""));
    list.forEach((d, i) => { if (d.deviceId && d.deviceId !== "default") s.append(new Option(d.label || "Đường vào " + (i + 1), d.deviceId)); });
    s.value = [...s.options].some(o => o.value === DB.set.input) ? DB.set.input : "";
    $("inputNow").textContent = GAudio.running() ? "Đang nghe: " + (GAudio.trackLabel() || "micro") : list.some(d => d.label) ? "" : "Bật micro một lần (ở Công cụ, Lên dây) để thấy tên các đường vào.";
  }
  $("inputSel").onchange = async e => {
    DB.set.input = e.target.value; save();
    if (GAudio.running()) { GAudio.stop(); await GAudio.start(DB.set.input); }
    drawInputs(); drawLat();
  };
  $("a4").value = DB.set.a4;
  $("a4").onchange = e => { const v = Math.round(+e.target.value); if (v >= 415 && v <= 466) { DB.set.a4 = v; save(); } else e.target.value = DB.set.a4; };
  function drawLat() {
    const box = $("latList"); box.textContent = "";
    const ent = Object.entries(DB.set.lat);
    if (!ent.length) { box.textContent = "Chưa đo. Bấm Đo 16 click ở mục Hiệu chỉnh độ trễ."; return; }
    for (const [k, v] of ent) {
      const r = el("div", "row");
      r.append(el("span", null, (v.label || (k === "default" ? "Micro mặc định" : "Đường vào khác")) + ": " + v.ms + " ms ± " + v.spread + " ms · " + new Date(v.at).toLocaleDateString("vi-VN") + (v.hear ? " · đã kiểm tra thu âm" : "") + (k === Mic.latKey() ? " (đang dùng)" : "")));
      const x = el("button", "btn small", "Bỏ"); x.onclick = () => { delete DB.set.lat[k]; save(); drawLat(); };
      r.append(x); box.append(r);
    }
  }
  $("exportBtn").onclick = () => {
    const a = el("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(DB, null, 1)], { type: "application/json" }));
    a.download = "guitar-ai-tutor-" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $("importFile").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!d || !Array.isArray(d.items)) throw 0; DB = loadDb(d); save(); Metro.fill(); Songs.drawList(); drawLat(); toast("Đã khôi phục " + DB.items.length + " mục."); }
    catch (x) { toast("Tệp này không phải bản sao lưu của Guitar AI Tutor."); }
    e.target.value = "";
  };
  $("wipeBtn").onclick = () => {
    if ($("wipeBtn").dataset.sure !== "1") { $("wipeBtn").dataset.sure = "1"; $("wipeBtn").textContent = "Chạm lần nữa: xoá hết"; setTimeout(() => { $("wipeBtn").dataset.sure = ""; $("wipeBtn").textContent = "Xoá hết dữ liệu"; }, 3000); return; }
    DB = DEFAULTS(); save(); location.reload();
  };
  $("reseedBtn").onclick = () => { const n = seedBook(true) + (DB.seededSolo = "", seedSolo()); save(); Songs.drawList(); toast(n ? "Đã thêm " + n + " mục từ sổ mẫu." : "Sổ bài đã có đủ các mục mẫu."); };
  $("ver").textContent = "Guitar AI Tutor " + VERSION;
  Tabs.on("setup", () => { drawInputs(); drawLat(); });
  /* a sound card (or pickup cable) plugged in: offer to listen through it. Its own delay is measured once. */
  const CARD = /usb|irig|focusrite|scarlett|interface|behringer|audient|m-?track|guitar|instrument|line/i;
  let known = null;
  async function plugged() {
    const list = await GAudio.inputs(), ids = new Set(list.map(d => d.deviceId));
    if (known) {
      const fresh = list.find(d => !known.has(d.deviceId) && d.deviceId && d.deviceId !== "default" && CARD.test(d.label || ""));
      if (fresh && fresh.deviceId !== DB.set.input) notice("Đã cắm " + fresh.label + ". Nghe đàn qua đường này sẽ sạch và nhạy hơn micro.", "Dùng đường này", async () => {
        DB.set.input = fresh.deviceId; save();
        if (GAudio.running()) { GAudio.stop(); await GAudio.start(DB.set.input); }
        drawInputs(); drawLat();
        toast(DB.set.lat[Mic.latKey()] ? "Đã chuyển đường vào." : "Đã chuyển. Làm Kiểm tra thu âm ở ngay bên dưới cho đường vào này.");
      });
    }
    known = ids;
  }
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) { navigator.mediaDevices.addEventListener("devicechange", plugged); plugged(); }
  Mic.onChange(() => { if (Tabs.current() === "setup") drawInputs(); });
  return { plugged, drawLat, drawInputs };
})();
