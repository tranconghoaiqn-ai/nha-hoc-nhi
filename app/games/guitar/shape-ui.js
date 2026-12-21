"use strict";
/* 🎙 Kiểm thế bấm: the shapes of this song (as shown, with its capo), one by one. The learner strums and lets it ring;
   GPoly.check compares what is heard with the notes of that shape. A shape is ticked after two clean strums. The
   microphone cannot tell which finger is wrong, only which notes are missing or do not belong: said so on the card. */
const ShapeUi = (() => {
  const NEED = 2;
  let item = null, list = [], at = 0, good = [], raf = 0, prev = 0, last = 0, ms = 0, busyUntil = 0;
  /* the song's chords as shapes, most used first come as the sheet has them; only those with a playable shape */
  function shapesOf(it) {
    const an = GCoach.songInfo(it); if (!an) return [];
    const names = an.chords.map(c => GMusic.shown(c, it.shift || 0, it.capo || 0, an.key));
    return [...new Set(names)].filter(n => GIntro.voicing(n)).slice(0, 16);
  }
  /* midi of every string the shape sounds, in the tuning in use, with the capo */
  function notesOf(name, capo) {
    const v = GIntro.voicing(name), open = GPitch.tuning(DB.set.tuning).midi;
    return v ? [6, 5, 4, 3, 2, 1].filter(s => v.frets[s] != null).map(s => ({ string: s, midi: open[6 - s] + v.frets[s] + (capo || 0) })) : [];
  }
  function say(t, cls) { const n = $("shInfo"); n.textContent = t; n.className = "small " + (cls || "muted"); }
  function draw() {
    const lb = $("shList"); lb.textContent = "";
    list.forEach((c, i) => { const b = el("button", "chip" + (i === at ? " on" : ""), (good[i] >= NEED ? "✓ " : "") + c); b.onclick = () => { at = i; draw(); say(hint()); }; lb.append(b); });
    const pic = $("shPic"); pic.textContent = "";
    const d = list[at] && Diagram.svg(list[at]); if (d) pic.append(d); else if (list[at]) pic.append(el("b", null, list[at]));
    $("shMic").textContent = raf ? "⏹ Dừng" : "🎙 Bắt đầu kiểm";
  }
  const hint = () => "Bấm " + list[at] + (item && item.capo ? " (capo ngăn " + item.capo + ")" : "") + ", quạt chậm một cái rồi để ngân.";
  /* one strum heard: r = GPoly.check(...) */
  function take(r) {
    if (!r || !list.length) return null;
    if (r.ok) {
      good[at] = (good[at] || 0) + 1;
      if (good[at] >= NEED) {
        const was = list[at], next = list.findIndex((c, i) => (good[i] || 0) < NEED);
        if (next < 0) { finish(); return r; }
        at = next; draw(); say("✓ " + was + " đúng. Tiếp: " + hint(), "ok"); return r;
      }
      say("✓ Đúng rồi. Quạt lại " + list[at] + " một lần nữa cho chắc.", "ok");
    } else {
      const parts = [];
      if (r.missing.length) parts.push("chưa nghe rõ nốt " + r.missing.map(m => GPoly.NAMES[m.pc] + " (dây " + m.strings.join(", ") + ")").join(", "));
      if (r.extra.length) parts.push("có nốt lạ " + r.extra.map(p => GPoly.NAMES[p]).join(", "));
      say("Cú nghe chưa khớp " + list[at] + ": " + (parts.join("; ") || "tiếng chưa rõ") + ". Kiểm từng dây: bấm sát phím, ngón không chạm dây bên cạnh, rồi quạt lại.", "bad");
    }
    draw(); return r;
  }
  function finish() {
    stop();
    item.plan = Object.assign({}, item.plan, { hard: true, shapes: list.slice(), at: Date.now() }); save();
    draw(); say("🎉 Micro đã nghe đúng cả " + list.length + " thế bấm của bài. Bước tiếp: đổi hợp âm cho kịp nhịp.", "ok");
    if (Songs.cur === item) Songs.drawPlan();
  }
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (Songs.cur !== item || Tabs.current() !== "songs") { stop(); return; }
    if (ts - last < 45) return; last = ts;
    const b = GAudio.samples(); if (!b) return;
    const level = GPitch.rms(b);
    if (level > 0.015 && level > prev * 2 && ts > busyUntil) { busyUntil = ts + 900; ms = setTimeout(hear, 480); }
    prev = level * 0.6 + prev * 0.4;
  }
  function hear() {
    const b = GAudio.samplesLong(); if (!b || !raf || !list[at]) return;
    const sr = GAudio.sampleRate;
    take(GPoly.check(b.subarray(Math.max(0, b.length - Math.round(sr * 0.34))), sr, notesOf(list[at], item.capo), { a4: DB.set.a4 || 440 }));
  }
  async function start() {
    if (!(await Mic.ensure())) return;
    prev = 1; busyUntil = 0; raf = requestAnimationFrame(loop); draw(); say(hint());
  }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; clearTimeout(ms); if (!Grade.active() && !Tuner.running) Mic.off(); } }
  function open(it) {
    stop(); item = it; list = shapesOf(it); at = 0; good = [];
    $("shapeCard").hidden = !list.length; if (!list.length) return false;
    draw(); say(hint()); $("shapeCard").scrollIntoView({ block: "center" }); return true;
  }
  function close() { stop(); $("shapeCard").hidden = true; draw(); }
  $("shMic").onclick = () => { if (raf) { stop(); draw(); say(hint()); } else start(); };
  $("shHear").onclick = () => { if (list[at]) Diagram.strum(list[at]); };
  $("shClose").onclick = close;
  return { open, close, take, notesOf, get list() { return list; }, get at() { return at; }, get running() { return !!raf; } };
})();
