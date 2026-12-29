"use strict";
/* 🎼 The tab player: the song's tab as a strip that runs past a fixed line, the notes lit on a guitar neck at the
   same moment, the chord now and the next one with a countdown, and the card of the current câu (name, how to
   play it, progress, time). Everything is drawn from one clock (the audio clock, less the output delay, so what is
   seen matches what is heard), 60 times a second on canvases. Slides glide along the string with a trail,
   hammer-ons and pull-offs are arcs, bends are arrows, vibrato is a wave. While nothing plays, drag the strip to
   look through the tab. Also used during a graded take (TabUi), when it colours each note by the result. */
const TabPlayer = (() => {
  const COL = { 1: "#d9480f", 2: "#1971c2", 3: "#2b8a3e", 4: "#e67700", 5: "#9c36b5", 6: "#a61e4d" };
  let sc = null, bpm = 70, speed = 1, cursor = 0, playing = null, raf = 0, results = null, lastChord = "", loopSec = false;
  const visual = () => { const c = GAudio.context(); return c.currentTime - (c.outputLatency || 0) - (c.baseLatency || 0); };

  function setScore(score, tempo) {
    sc = score && score.notes.length ? score : null; bpm = tempo || bpm; results = null; lastChord = ""; lowCache.clear();
    if (playing) stop();
    waitOff(); if ($("tpWaitInfo")) $("tpWaitInfo").hidden = true;
    cursor = 0; $("tpStage").hidden = !sc; if (sc) { fit(); draw(cursor); }
  }
  const setBpm = b => { bpm = b; };
  /* canvases at the device's pixel density */
  function fit() {
    for (const id of ["tpTab", "tpNeck"]) {
      const cv = $(id), r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      const w = Math.max(280, Math.round(r.width || cv.parentElement.clientWidth || 600)), h = id === "tpTab" ? 168 : 132;
      if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.height = h + "px"; }
      cv.getContext("2d").setTransform(d, 0, 0, d, 0, 0);
    }
  }
  window.addEventListener("resize", () => { if (sc) { fit(); draw(cursor); } });

  /* ---------- the tab strip ---------- */
  function drawTab(b) {
    const cv = $("tpTab"), g = cv.getContext("2d"), W = cv.width / (window.devicePixelRatio || 1), H = 168;
    const top = 34, gap = 15, ppb = Math.max(70, Math.min(130, W / 7)) * (sc.sub > 2 ? 1.4 : 1), head = Math.round(W * 0.24);
    const X = beat => head + (beat - b) * ppb, Y = s => top + (s - 1) * gap;
    g.clearRect(0, 0, W, H);
    g.fillStyle = "#1f2a44"; g.fillRect(0, 0, W, H);
    /* bars */
    g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1;
    for (let k = Math.floor((b - head / ppb) / sc.meter) * sc.meter; k <= sc.beats; k += sc.meter) {
      if (k < 0) continue; const x = X(k); if (x > W + 5) break;
      g.beginPath(); g.moveTo(x, Y(1)); g.lineTo(x, Y(6)); g.stroke();
      g.fillStyle = "rgba(255,255,255,.35)"; g.font = "600 10px system-ui"; g.fillText(String(k / sc.meter + 1), x + 3, Y(1) - 6);
    }
    for (let s = 1; s <= 6; s++) { g.strokeStyle = COL[s] + "99"; g.lineWidth = 1 + (s - 1) * 0.25; g.beginPath(); g.moveTo(0, Y(s)); g.lineTo(W, Y(s)); g.stroke(); }
    /* chords and section names above */
    g.font = "700 13px system-ui";
    for (const c of sc.chords) { const x = X(c.beat); if (x < -60 || x > W) continue; g.fillStyle = "#ffd43b"; g.fillText(c.name, x - 4, 14); }
    g.font = "600 10px system-ui";
    for (const s of sc.sections) { const x = X(s.beat); if (x < -80 || x > W) continue; g.fillStyle = "rgba(255,255,255,.55)"; g.fillText(s.name, x - 4, 26); }
    /* links between notes: slides, hammer-ons, pull-offs */
    for (const n of sc.notes) {
      if (n.from == null) continue; const p = sc.notes[n.from], x1 = X(p.beat), x2 = X(n.beat); if (x2 < -20 || x1 > W + 20) continue;
      g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.fillStyle = "#fff"; g.font = "600 10px system-ui";
      if (n.tech === "su" || n.tech === "sd") { g.beginPath(); g.moveTo(x1 + 9, Y(n.string) + (n.tech === "su" ? 5 : -5)); g.lineTo(x2 - 9, Y(n.string) + (n.tech === "su" ? -5 : 5)); g.stroke(); }
      else { g.beginPath(); g.moveTo(x1 + 4, Y(n.string) - 9); g.quadraticCurveTo((x1 + x2) / 2, Y(n.string) - 20, x2 - 4, Y(n.string) - 9); g.stroke(); g.fillText(n.tech, (x1 + x2) / 2 - 3, Y(n.string) - 19); }
    }
    /* notes */
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const n of sc.notes) {
      const x = X(n.beat), y = Y(n.string); if (x < -30 || x > W + 30) continue;
      const now = b >= n.beat - 0.02 && b < n.beat + Math.max(0.25, n.dur) - 0.02, past = b >= n.beat + Math.max(0.25, n.dur);
      const res = results && results[n.i];
      g.fillStyle = now ? COL[n.string] : res === 2 ? "#2f9e44" : res === 1 ? "#f08c00" : res === 0 ? "#e03131" : past ? "#3b4566" : "#fff";
      const w = n.dead ? 16 : String(n.fret).length > 1 ? 22 : 17;
      g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y - 8.5, w, 17, 5) : g.rect(x - w / 2, y - 8.5, w, 17); g.fill();
      if (now) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = now || past || res != null ? "#fff" : "#1f2a44"; g.font = "700 12px system-ui";
      g.fillText(n.dead ? "x" : String(n.fret), x, y + 0.5);
      if (n.bend) { g.strokeStyle = "#ffd43b"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + w / 2 + 2, y); g.quadraticCurveTo(x + w / 2 + 12, y, x + w / 2 + 12, y - 12); g.stroke(); g.fillStyle = "#ffd43b"; g.font = "600 9px system-ui"; g.fillText(n.bend === 1 ? "½" : n.bend === 2 ? "1" : String(n.bend / 2), x + w / 2 + 12, y - 17); }
      if (n.vib) { g.strokeStyle = "#ffd43b"; g.lineWidth = 1.4; g.beginPath(); for (let k = 0; k <= 18; k++) g.lineTo(x + w / 2 + 3 + k * 1.4, y - 12 + Math.sin(k / 1.6) * 2.5); g.stroke(); }
      /* under the strip: note name, right-hand finger */
      if (n === lowestOf(n.col)) {
        g.font = "600 10px system-ui"; g.fillStyle = now ? "#ffd43b" : "rgba(255,255,255,.75)";
        const ns = sc.notes.filter(m => m.col === n.col);
        g.fillText(ns.map(m => m.name).join(" "), x, Y(6) + 18);
        g.fillStyle = "rgba(255,255,255,.5)"; g.fillText(ns.map(m => m.rh || "").filter(Boolean).join("+"), x, Y(6) + 31);
      }
    }
    g.textAlign = "start"; g.textBaseline = "alphabetic";
    /* the line notes are played on */
    g.fillStyle = "#ffd43b"; g.fillRect(head - 1.5, top - 12, 3, gap * 5 + 24);
    g.fillStyle = "rgba(255,212,59,.12)"; g.fillRect(head - 14, top - 12, 28, gap * 5 + 24);
    /* string names on the left */
    g.font = "700 10px system-ui";
    for (let s = 1; s <= 6; s++) { g.fillStyle = COL[s]; g.beginPath(); g.arc(9, Y(s), 7, 0, 7); g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(s), 9, Y(s) + 0.5); }
    g.textAlign = "start"; g.textBaseline = "alphabetic";
  }
  const lowCache = new Map();
  function lowestOf(col) { if (!lowCache.has(col)) lowCache.set(col, sc.notes.filter(m => m.col === col).sort((a, b) => b.string - a.string)[0]); return lowCache.get(col); }

  /* ---------- the neck ---------- */
  function drawNeck(b) {
    const cv = $("tpNeck"), g = cv.getContext("2d"), W = cv.width / (window.devicePixelRatio || 1), H = 132;
    const FR = 15, left = 34, right = W - 10, top = 18, gap = 18;
    const pos = f => left + (right - left) * (1 - Math.pow(2, -f / 12)) / (1 - Math.pow(2, -FR / 12));
    const mid = f => f === 0 ? left - 13 : (pos(f - 1) + pos(f)) / 2, Y = s => top + (s - 1) * gap;
    g.clearRect(0, 0, W, H);
    g.fillStyle = "#3b2a1e"; g.fillRect(left, top - 9, right - left, gap * 5 + 18);
    g.fillStyle = "#e9e3d5"; g.fillRect(left - 4, top - 9, 4, gap * 5 + 18);
    g.strokeStyle = "#b9b2a3"; g.lineWidth = 1.5;
    for (let f = 1; f <= FR; f++) { g.beginPath(); g.moveTo(pos(f), top - 9); g.lineTo(pos(f), top + gap * 5 + 9); g.stroke(); }
    g.fillStyle = "#d9cfbd";
    for (const f of [3, 5, 7, 9, 15]) { g.beginPath(); g.arc(mid(f), top + gap * 2.5, 4, 0, 7); g.fill(); }
    for (const y of [top + gap * 1.5, top + gap * 3.5]) { g.beginPath(); g.arc(mid(12), y, 4, 0, 7); g.fill(); }
    g.font = "600 10px system-ui"; g.fillStyle = "#6f6a60"; g.textAlign = "center";
    for (const f of [3, 5, 7, 9, 12, 15]) g.fillText(String(f), mid(f), H - 4);
    for (let s = 1; s <= 6; s++) { g.strokeStyle = COL[s]; g.lineWidth = 0.8 + s * 0.35; g.beginPath(); g.moveTo(left - 4, Y(s)); g.lineTo(right, Y(s)); g.stroke(); }
    /* notes sounding now, and the next ones faintly (half a beat ahead) */
    g.textBaseline = "middle";
    for (const n of sc.notes) {
      if (n.dead) continue;
      const start = n.beat, end = n.beat + Math.max(0.25, n.dur);
      const soon = b >= start - 0.5 && b < start, on = b >= start && b < end;
      if (!soon && !on) continue;
      let x = mid(n.fret);
      /* a slide into this note: the dot travels along the string from the note before, leaving a trail */
      const into = sc.notes.find(m => m.from === n.i && (m.tech === "su" || m.tech === "sd"));
      if (on && into) {
        const glide = Math.min(0.5, (into.beat - n.beat) * 0.6), t0 = into.beat - glide;
        if (b >= t0) {
          const k = Math.min(1, (b - t0) / glide), x2 = mid(into.fret), xn = x + (x2 - x) * k;
          const gr = g.createLinearGradient(x, 0, xn, 0); gr.addColorStop(0, COL[n.string] + "00"); gr.addColorStop(1, COL[n.string]);
          g.strokeStyle = gr; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(x, Y(n.string)); g.lineTo(xn, Y(n.string)); g.stroke(); g.lineCap = "butt";
          x = xn;
        }
      }
      g.globalAlpha = on ? 1 : 0.35;
      g.fillStyle = COL[n.string]; g.beginPath(); g.arc(x, Y(n.string), on ? 9 : 7, 0, 7); g.fill();
      if (on) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = "#fff"; g.font = "700 10px system-ui"; g.fillText(n.lh && n.lh !== "0" ? n.lh : "", x, Y(n.string) + 0.5);
      g.globalAlpha = 1;
    }
    g.textAlign = "start"; g.textBaseline = "alphabetic";
  }

  /* ---------- the chord box and the câu card ---------- */
  const mmss = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  function drawCards(b) {
    const ch = GTabScore.chordAt(sc, Math.max(0, b));
    $("tpChord").hidden = !sc.chords.length;
    if (sc.chords.length) {
      const name = ch.cur ? ch.cur.name : "–";
      if (name !== lastChord) { lastChord = name; $("tpChordName").textContent = name; const box = $("tpChordShape"); box.textContent = ""; const s = ch.cur && Diagram.svg(ch.cur.name, GTabScore.chordShape(sc, sc.chords.indexOf(ch.cur))); if (s) box.append(s); }
      $("tpNext").textContent = ch.next ? "Tiếp theo: " + ch.next.name : "";
      $("tpNextBar").style.width = ch.next && ch.span ? Math.round(100 * (1 - Math.max(0, ch.left) / ch.span)) + "%" : "0%";
    }
    const sec = GTabScore.sectionAt(sc, Math.max(0, b));
    if (sec) {
      $("tpSecName").textContent = sec.name.toUpperCase();
      $("tpSecNote").textContent = sec.note || "";
      const k = sc.sections.indexOf(sec), nx = sc.sections[k + 1];
      $("tpSecNext").textContent = nx ? "Tiếp theo: " + nx.name : "Câu cuối";
      $("tpSecBar").style.width = Math.round(100 * Math.min(1, Math.max(0, (b - sec.beat) / (sec.end - sec.beat)))) + "%";
    }
    const spb = 60 / (bpm * speed);
    $("tpTime").textContent = mmss(Math.max(0, b) * spb) + " / " + mmss(sc.beats * spb);
  }

  function draw(b) { if (!sc) return; drawTab(b); drawNeck(b); drawCards(b); }

  /* ---------- playing ---------- */
  function play(from = null, to = null) {
    if (!sc) return;
    stop();
    const sec = loopSec ? GTabScore.sectionAt(sc, cursor) : null;
    const a = from != null ? from : sec ? sec.beat : cursor >= sc.beats - 0.01 ? 0 : cursor, z = to != null ? to : sec ? sec.end : sc.beats;
    const c = GAudio.context(), beat = 60 / (bpm * speed), t0 = c.currentTime + 0.25 + sc.meter * beat;
    for (let k = 0; k < sc.meter; k++) GAudio.click(c.currentTime + 0.25 + k * beat, k === 0 ? 2 : 1, DB.set.metro.vol * 0.6);
    const voice = GAudio.playScore(sc, { t0, beat, from: a, to: z, vol: DB.set.metro.vol });
    const band = $("tpBack").checked ? GAudio.backing(GBacking.events({ meter: sc.meter, from: a, to: z, chordAt: x => (GTabScore.chordAt(sc, x).cur || {}).name }), { t0, beat, from: a, vol: DB.set.metro.vol }) : null;
    playing = { voice, band, t0, beat, from: a, to: z, lastBeat: -1 };
    $("tpPlay").textContent = "⏸ Dừng";
    const tick = () => {
      if (!playing) return;
      const b = a + (visual() - t0) / beat;
      if (b >= z + 0.4) { if (loopSec && sec) { play(a, z); return; } cursor = 0; stop(); draw(Math.min(b, z)); return; }
      cursor = Math.max(a, b); draw(b);
      /* the visual metronome: a dot that flashes on each beat, bigger on the first of the bar */
      const bi = Math.floor(b + 0.02);
      if (bi !== playing.lastBeat && b >= a) { playing.lastBeat = bi; const d = $("tpBeat"); d.className = "tp-beat on" + (bi % sc.meter === 0 ? " one" : ""); d.textContent = String(bi % sc.meter + 1); setTimeout(() => { d.className = "tp-beat"; }, 120); }
      raf = requestAnimationFrame(tick);
    };
    tick();
  }
  function stop() {
    if (playing) { playing.voice.stop(); if (playing.band) playing.band.stop(); playing = null; }
    cancelAnimationFrame(raf); if ($("tpPlay")) $("tpPlay").textContent = "▶ Nghe và xem";
  }
  /* a graded take: TabUi runs the microphone; we draw from its clock (seconds from the first count-in click) */
  function follow(t, plan) { if (!sc) return; if (t < 0) { draw(cursor); return; } const b = plan.from + t / plan.beat - plan.countIn; cursor = Math.max(0, b); draw(b); }
  function showResults(plan, rows) {
    results = {};
    for (const r of rows) { const e = plan.expected[r.slot]; if (!e) continue; results[e.note] = !r.hit ? 0 : r.ok ? 2 : 1; }
    /* legato notes take the colour of the note they come from */
    for (const n of sc.notes) if (n.from != null && results[n.from] != null) results[n.i] = results[n.from];
    cursor = plan.from; draw(cursor);
  }

  /* ---------- wait mode: the strip stops on each note until its pitch is heard ---------- */
  let waiting = null;
  function waitSteps(from, to) {
    const cols = new Map();
    for (const n of sc.notes) {
      if (n.dead || n.beat < from - 1e-9 || n.beat >= to - 1e-9) continue;
      if (!cols.has(n.col)) cols.set(n.col, []);
      cols.get(n.col).push(n);
    }
    return [...cols.entries()].sort((a, b) => a[0] - b[0]).map(([col, ns]) => ({ col, beat: ns[0].beat, notes: ns, wrong: 0 }));
  }
  const where = n => "dây " + n.string + " phím " + n.fret + " (" + n.name + ")";
  function waitText() {
    const w = waiting; if (!w) return "";
    const st = w.steps[w.k]; if (!st) return "";
    return "Nốt " + (w.k + 1) + "/" + w.steps.length + ": đàn " + st.notes.map(where).join(" + ") + (st.heard != null ? " · vừa nghe " + GTabScore.name(st.heard) + ", chưa đúng" : "");
  }
  /* from/to in beats; onDone({score, steps, miss}) */
  function wait({ from = 0, to = null, onDone = null, mic = true } = {}) {
    if (!sc) return null;
    stop(); waitOff();
    const z = to == null ? sc.beats : to, steps = waitSteps(from, z);
    if (!steps.length) return null;
    results = {};
    waiting = { steps, k: 0, first: 0, miss: 0, onDone, last: null, same: 0, armed: true, low: 1, acc: null, raf: 0 };
    cursor = steps[0].beat; draw(cursor);
    $("tpWait").textContent = "⏹ Thôi chờ"; $("tpWaitInfo").hidden = false; $("tpWaitInfo").textContent = waitText();
    if (mic) listenLoop();
    return waiting;
  }
  async function listenLoop() {
    const w = waiting;
    if (!(await Mic.ensure())) { waitOff(); return; }
    const loop = () => {
      if (waiting !== w) return;
      const buf = GAudio.samples(), r = buf && GPitch.detect(buf, GAudio.sampleRate);
      feed(r ? Math.round(GPitch.midiOf(r.freq)) : null, buf ? GPitch.rms(buf) : 0);
      w.raf = requestAnimationFrame(loop);
    };
    w.raf = requestAnimationFrame(loop);
  }
  /* one reading: a midi note (null = no clear pitch) and the loudness. A new note counts once it holds for 3 readings
     after a fresh pluck (louder again) or a change of pitch (hammer-on, pull-off, slide). Octave slips of the pitch
     reader on low strings are let through. */
  function feed(midi, level = 0.05) {
    const w = waiting; if (!w) return null;
    if (midi == null) { w.same = 0; w.last = null; w.armed = true; return null; }
    if (level < w.low) w.low = level;
    if (!w.armed && ((level > 0.01 && level > w.low * 1.8) || midi !== w.acc)) w.armed = true;
    w.same = midi === w.last ? w.same + 1 : 1; w.last = midi;
    if (w.same < 3 || !w.armed) return null;
    w.armed = false; w.low = level; w.acc = midi;
    const st = w.steps[w.k];
    const ok = st.notes.some(n => n.midi === midi || Math.abs(n.midi - midi) === 12 || (n.bend && midi === n.midi + n.bend)) /* a bend: its fret or the pitch it reaches */;
    if (ok) {
      st.notes.forEach(n => { results[n.i] = st.wrong ? 1 : 2; });
      if (!st.wrong) w.first++;
      delete st.heard; w.k++;
      if (w.k >= w.steps.length) {
        const res = { score: Math.round(100 * w.first / w.steps.length), steps: w.steps.length, miss: w.miss };
        const done = w.onDone; waitOff(); draw(cursor);
        $("tpWaitInfo").hidden = false; $("tpWaitInfo").textContent = "Xong: " + res.score + "% nốt đúng ngay lần đầu" + (res.miss ? ", " + res.miss + " lần sai" : "") + ".";
        if (done) done(res);
        return true;
      }
      cursor = w.steps[w.k].beat;
    } else {
      st.wrong++; w.miss++; st.heard = midi;
      st.notes.forEach(n => { results[n.i] = 0; });
    }
    draw(cursor); $("tpWaitInfo").textContent = waitText();
    return ok;
  }
  function waitOff() {
    if (waiting) cancelAnimationFrame(waiting.raf);
    waiting = null;
    if ($("tpWait")) $("tpWait").textContent = "⏸ Chờ tôi đàn";
  }
  $("tpWait").onclick = () => {
    if (waiting) { waitOff(); $("tpWaitInfo").hidden = true; return; }
    const sec = loopSec ? GTabScore.sectionAt(sc, cursor) : null;
    wait({ from: sec ? sec.beat : 0, to: sec ? sec.end : null, onDone: r => { $("tabResult").textContent = "Chờ từng nốt: " + r.score + "% đúng ngay lần đầu." + (r.score >= 85 ? " Sẵn sàng đàn theo nhịp ở 60%." : " Đàn lại vài lần nữa cho quen tay."); } });
  };

  /* drag the strip to look through the tab while nothing plays */
  let drag = null;
  $("tpTab").addEventListener("pointerdown", e => { if (playing || !sc) return; drag = { x: e.clientX, c: cursor }; $("tpTab").setPointerCapture(e.pointerId); });
  $("tpTab").addEventListener("pointermove", e => { if (!drag) return; const W = $("tpTab").clientWidth, ppb = Math.max(70, Math.min(130, W / 7)); cursor = Math.max(0, Math.min(sc.beats, drag.c - (e.clientX - drag.x) / ppb)); draw(cursor); });
  $("tpTab").addEventListener("pointerup", () => { drag = null; });
  $("tpPlay").onclick = () => { waitOff(); $("tpWaitInfo").hidden = true; if (playing) { stop(); return; } play(); };
  $("tpSpeed").onchange = e => { speed = +e.target.value || 1; DB.set.tabSpeed = speed; save(); if (playing) play(cursor); else draw(cursor); };
  $("tpLoop").onchange = e => { loopSec = e.target.checked; };
  $("tpBack").checked = !!DB.set.tabBacking;
  $("tpBack").onchange = e => { DB.set.tabBacking = e.target.checked; save(); if (playing) play(cursor); };
  /* full screen (landscape on a phone or tablet) */
  $("tpFull").onclick = async () => {
    const st = $("tpStage");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else { await st.requestFullscreen(); try { await screen.orientation.lock("landscape"); } catch (e) {} }
    } catch (e) { toast("Máy này không cho toàn màn hình: xoay ngang máy là đủ."); }
  };
  document.addEventListener("fullscreenchange", () => { $("tpFull").textContent = document.fullscreenElement ? "✕ Thu nhỏ" : "⛶ Toàn màn hình"; if (sc) setTimeout(() => { fit(); draw(cursor); }, 80); });
  $("tpStart").onclick = () => { stop(); cursor = 0; results = null; draw(0); };
  if (DB.set.tabSpeed) { speed = DB.set.tabSpeed; $("tpSpeed").value = String(speed); }

  return {
    setScore, setBpm, play, stop, follow, showResults, draw: () => draw(cursor), wait, feed, waitOff,
    get waiting() { return waiting; }, setSpeed(v) { speed = v; $("tpSpeed").value = String(v); if (!playing) draw(cursor); },
    get speed() { return speed; }, get playing() { return !!playing; }, get cursor() { return cursor; }, get score() { return sc; },
    get loop() { return loopSec; }, set cursorAt(b) { cursor = b; draw(b); }
  };
})();
