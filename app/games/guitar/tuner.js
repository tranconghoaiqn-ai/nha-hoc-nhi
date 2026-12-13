"use strict";
/* Tuner: the nearest string of the chosen tuning (or the one the learner tapped), a needle in cents, and which way
   to turn. A string held within 5 cents for 1 second is ticked. */
const Tuner = (() => {
  const smooth = GPitch.smoother(5);
  let startAt = Date.now(), lock = -1, raf = 0, last = 0, holdFrom = 0, holdIdx = -1, done = new Set(), reading = null;
  const tun = () => GPitch.tuning(DB.set.tuning);
  function drawStrings() {
    const box = $("strings"); box.textContent = "";
    tun().midi.forEach((m, i) => {
      const b = el("button", "str" + (i === lock ? " lock" : "") + (done.has(i) ? " done" : ""));
      b.dataset.i = i;
      /* children get an animal for each string: big and low (elephant) to small and high (bird) */
      b.append(el("small", null, (DB.prog.kid ? ["🐘", "🐻", "🐶", "🐱", "🐰", "🐦"][i] + " " : "") + "Dây " + (6 - i)), el("b", null, GPitch.label(m)), el("span", "tick", done.has(i) ? "✓" : ""));
      b.onclick = () => { lock = lock === i ? -1 : i; drawStrings(); };
      box.append(b);
    });
  }
  function fillTunings() {
    const s = $("tuning"); s.textContent = "";
    for (const t of GPitch.TUNINGS) { const o = el("option", null, t.name); o.value = t.id; s.append(o); }
    s.value = DB.set.tuning;
    s.onchange = () => { DB.set.tuning = s.value; save(); done.clear(); lock = -1; drawStrings(); };
  }
  function show(f) {
    const a4 = DB.set.a4 || 440;
    if (f == null) { $("tnNeedle").style.left = "50%"; $("tnNeedle").className = "needle idle"; return; }
    const t = tun(), n = GPitch.note(f, a4);
    const s = lock >= 0 ? { index: lock, target: t.midi[lock], cents: Math.round((GPitch.midiOf(f, a4) - t.midi[lock]) * 1000) / 10 } : GPitch.nearestString(f, t, a4);
    reading = { freq: f, note: n, string: s };
    $("tnNote").textContent = n.name + n.octave;
    $("tnSolfa").textContent = n.solfa;
    $("tnHz").textContent = f.toFixed(1) + " Hz";
    const c = Math.max(-50, Math.min(50, s.cents)), ok = Math.abs(s.cents) <= 5;
    $("tnNeedle").style.left = (50 + c) + "%";
    $("tnNeedle").className = "needle" + (ok ? " ok" : Math.abs(s.cents) <= 15 ? " near" : "");
    const semis = Math.round(s.cents / 100), name = "dây " + (6 - s.index) + " (" + GPitch.label(s.target) + ")";
    $("tnHint").textContent = ok ? "✓ Đúng " + name
      : Math.abs(semis) >= 1 ? (semis < 0 ? "Thấp hơn " : "Cao hơn ") + Math.abs(semis) + " nửa cung so với " + name
      : s.cents < 0 ? "Thấp " + Math.abs(Math.round(s.cents)) + " cent: căng " + name + " lên" : "Cao " + Math.round(s.cents) + " cent: chùng " + name + " xuống";
    document.querySelectorAll("#strings .str").forEach(b => b.classList.toggle("on", +b.dataset.i === s.index));
    /* held in tune for one second -> ticked */
    const now = performance.now();
    if (ok && holdIdx === s.index) { if (now - holdFrom > 1000 && !done.has(s.index)) { done.add(s.index); drawStrings(); if (done.size === t.midi.length) { DB.stats.tuned++; GCoach.tuned(DB.prog, (Date.now() - startAt) / 1000); save(); toast("Đã lên đủ 6 dây 👍"); } } }
    else { holdIdx = ok ? s.index : -1; holdFrom = now; }
  }
  /* ---------- 0.17: all six strings at once, chords and strum direction ---------- */
  let mode = "one", polyAt = 0, prevLevel = 0, strumAt = 0, arrows = [], heard = null;
  function drawPoly(r) {
    const box = $("polyBox"); box.textContent = "";
    const t = tun();
    r.slice().reverse().forEach((x, k) => {
      const i = r.length - 1 - k, row = el("div", "poly-row" + (x.cents == null ? " off" : Math.abs(x.cents) <= 5 ? " ok" : Math.abs(x.cents) <= 15 ? " near" : ""));
      const bar = el("div", "poly-bar"), nd = el("i"); nd.style.left = (50 + Math.max(-50, Math.min(50, x.cents || 0))) + "%"; bar.append(nd);
      row.append(el("b", null, "Dây " + (6 - i) + " " + GPitch.label(t.midi[i])), bar,
        el("span", null, x.cents == null ? "chưa nghe" : Math.abs(x.cents) <= 5 ? "✓ đúng" : (x.cents < 0 ? "thấp " + Math.round(-x.cents) + " ↑ căng" : "cao " + Math.round(x.cents) + " ↓ chùng")));
      box.append(row);
    });
  }
  function polyStep(ts, level) {
    if (mode === "all" && ts - polyAt > 250 && level > 0.008) {
      polyAt = ts;
      const b = GAudio.samplesLong(); if (b) { const r = GPoly.strings(b, GAudio.sampleRate, tun().midi, { a4: DB.set.a4 || 440 }); drawPoly(r); reading = { poly: r }; }
    }
    /* a strum: the level jumps; look 200 ms later, when the strum and a little ring are in the long buffer */
    if (level > 0.02 && level > prevLevel * 2.2 && ts - strumAt > 180) { strumAt = ts; setTimeout(hearStrum, 200); }
    prevLevel = level * 0.6 + prevLevel * 0.4;
  }
  function hearStrum() {
    const b = GAudio.samplesLong(); if (!b) return;
    const sr = GAudio.sampleRate, tail = b.subarray(Math.max(0, b.length - Math.round(sr * 0.3)));
    const c = GPoly.chord(GPoly.chroma(tail, sr)), d = GPoly.strum(tail, sr);
    heard = { chord: c, strum: d };
    if (c && c.score > 0.75) $("hearChord").textContent = c.name;
    if (d && d.dir) { arrows.push(d.dir === "down" ? "↓" : "↑"); if (arrows.length > 12) arrows.shift(); $("hearStrum").textContent = arrows.join(" "); }
    $("hearInfo").textContent = c ? "Độ chắc hợp âm " + Math.round(c.score * 100) + "%" + (d && d.dir ? " · quạt " + (d.dir === "down" ? "xuống" : "lên") : "") : "";
  }
  document.querySelectorAll("#tnMode .chip").forEach(b => b.onclick = () => {
    mode = b.dataset.mode; document.querySelectorAll("#tnMode .chip").forEach(x => x.classList.toggle("on", x === b));
    $("polyBox").hidden = mode !== "all"; $("polyBox").textContent = mode === "all" ? "Quạt cả 6 dây buông, để ngân..." : "";
    $("tnHint").textContent = mode === "all" ? "Quạt đều cả 6 dây buông rồi để ngân: mỗi dây có kim riêng." : "Gảy một dây...";
  });
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (ts - last < 45) return; last = ts;
    const buf = GAudio.samples(); if (!buf) return;
    const level = GPitch.rms(buf);
    $("lvl").style.width = Math.min(100, level * 400) + "%";
    polyStep(ts, level);
    if (mode === "all") return;
    const r = GPitch.detect(buf, GAudio.sampleRate);
    const f = smooth(r && r.clarity > 0.8 ? r.freq : null);
    if (f != null) show(f); else if (level < 0.004) show(null);
  }
  async function toggle() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; if (!Grade.active()) Mic.off(); $("micBtn").textContent = "🎙 Bật micro"; return; }
    if (!(await Mic.ensure())) return;
    startAt = Date.now(); done.clear(); drawStrings();
    $("micBtn").textContent = "⏹ Tắt micro";
    $("tnHint").textContent = "Gảy một dây...";
    raf = requestAnimationFrame(loop);
  }
  $("micBtn").onclick = toggle;
  fillTunings(); drawStrings();
  return { toggle, get running() { return !!raf; }, get reading() { return reading; }, get done() { return [...done]; }, show, drawPoly, hearStrum, get heard() { return heard; }, get mode() { return mode; } };
})();
