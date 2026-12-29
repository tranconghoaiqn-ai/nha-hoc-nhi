"use strict";
/* Luyện (graded practice), the placement test and the "Hôm nay" page with Cú's plan.
   One take = a count-in bar, then the pattern for 4 bars (or a scale, one note per beat). Clicks are scheduled on the
   audio clock; strums are found in the input's loudness (worklet), this input's measured delay is taken away, and
   each slot of the pattern is matched to the nearest strum (GPatterns.grade). Scales also check the note heard. */
const P = GPatterns, C = GCoach, prog = () => DB.prog;

/* "Nghe lại": the last take is recorded (in this browser only, never saved or sent) so the learner can hear it */
const Takes = (() => {
  let rec = null, chunks = [], url = null;
  function start() {
    try { const st = GAudio.stream; if (!st || !window.MediaRecorder) return; chunks = []; rec = new MediaRecorder(st); rec.ondataavailable = e => chunks.push(e.data); rec.start(); } catch (e) { rec = null; }
  }
  function stop() {
    if (!rec) return; const r = rec; rec = null;
    r.onstop = () => { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob(chunks, { type: r.mimeType || "audio/webm" })); document.querySelectorAll(".take-play").forEach(b => b.hidden = false); };
    try { r.stop(); } catch (e) {}
  }
  function play() { if (!url) return; const a = new Audio(url); a.play().catch(() => {}); }
  document.addEventListener("click", e => { if (e.target.closest(".take-play")) play(); });
  return { start, stop, play, get has() { return !!url; } };
})();

const Runner = (() => {
  let busy = false, stopFlag = false;
  const api = { inject: null, tap: false };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function planOf(ex, bpm) {
    if (ex.planFn) return ex.planFn(bpm);
    return ex.melodic ? P.melodyPlan({ notes: ex.notes, bpm, sub: ex.sub || 1 }) : P.takePlan({ slots: ex.slots, meter: ex.meter, sub: ex.sub, bpm, bars: ex.bars || 4 });
  }
  /* onTick(t) gets the time inside the take (s, from the first count-in click) while it plays */
  api.run = async (ex, bpm, onTick = () => {}) => {
    if (busy) return null;
    const plan = planOf(ex, bpm);
    if (api.inject) { busy = true; onTick(0); await sleep(30); const x = api.inject(plan) || []; busy = false; onTick(-1);
      return { plan, res: P.grade(plan, x.hits || x, { readings: x.readings || (ex.melodic ? [] : null) }), seconds: plan.end }; }
    if (api.tap && ex.area === "doc") return tapRun(ex, plan, onTick);
    if (!(await Mic.ensure())) return null;
    if (!GAudio.worklet) { toast("Trình duyệt này không chấm được (thiếu AudioWorklet)."); return null; }
    if (Metro.on) Metro.stop();
    busy = true; stopFlag = false;
    try { await Calib.first(); } catch (e) {}
    if (stopFlag) { busy = false; return null; }
    const c = GAudio.context(), t0 = c.currentTime + 0.6, vol = Math.min(DB.set.metro.vol, 0.45);
    for (const k of plan.clicks) GAudio.click(t0 + k.t, k.accent ? 2 : 1, k.count ? DB.set.metro.vol : vol);
    const frames = [], off = GAudio.onFrames(f => frames.push(...f)), raw = [];
    Takes.start();
    const lat = (Mic.latency() || 0) / 1000;
    await new Promise(done => {
      const tick = () => {
        const now = c.currentTime - t0;
        if (stopFlag || now > plan.end + 0.35) return done();
        onTick(now);
        if (ex.melodic) {
          const buf = GAudio.samples(), r = buf && GPitch.detect(buf, GAudio.sampleRate);
          raw.push({ t: now - 0.045 - lat, midi: r && r.clarity > 0.85 ? Math.round(GPitch.midiOf(r.freq, DB.set.a4)) : null });
        }
        requestAnimationFrame(tick);
      };
      tick();
    });
    off(); busy = false; onTick(-1); Takes.stop();
    if (stopFlag) return null;
    const hits = dropClicks(GRhythm.onsets(frames, Mic.hear()).map(t => t - t0 - lat), plan, Mic.inputIsMic());
    return { plan, res: P.grade(plan, hits, { readings: ex.melodic ? P.steady(raw) : null }), seconds: plan.end, frames, clock: t0 + lat };
  };
  /* tapping instead of playing (Đọc tiết tấu, or no guitar at hand): the tap pad or the space bar, no microphone.
     A tap is timed on the audio clock, less the output delay, so it lines up with the click as heard. */
  async function tapRun(ex, plan, onTick) {
    const c = GAudio.context(); if (c.state === "suspended") { try { await c.resume(); } catch (e) {} }
    if (Metro.on) Metro.stop();
    busy = true; stopFlag = false;
    const t0 = c.currentTime + 0.6, vol = Math.min(DB.set.metro.vol, 0.45), taps = [], pad = $("pTapPad");
    for (const k of plan.clicks) GAudio.click(t0 + k.t, k.accent ? 2 : 1, k.count ? DB.set.metro.vol : vol);
    const out = (c.outputLatency || 0) + (c.baseLatency || 0);
    const tap = () => { taps.push(c.currentTime - t0 - out); if (pad) { pad.classList.add("hit"); setTimeout(() => pad.classList.remove("hit"), 90); } };
    const down = e => { e.preventDefault(); tap(); };
    const key = e => { if (e.code === "Space" && !e.repeat) { e.preventDefault(); tap(); } };
    if (pad) { pad.hidden = false; pad.addEventListener("pointerdown", down); }
    document.addEventListener("keydown", key);
    await new Promise(done => { const tick = () => { const now = c.currentTime - t0; if (stopFlag || now > plan.end + 0.35) return done(); onTick(now); requestAnimationFrame(tick); }; tick(); });
    if (pad) { pad.hidden = true; pad.removeEventListener("pointerdown", down); }
    document.removeEventListener("keydown", key);
    busy = false; onTick(-1);
    if (stopFlag) return null;
    api.lastTaps = taps;
    return { plan, res: P.grade(plan, taps), seconds: plan.end, tapped: true };
  }
  /* a click heard through the speaker lands right on its own time (delay already taken off); where no stroke is due
     at that moment it can only be the click, so it is dropped instead of counted as an extra stroke */
  function dropClicks(hits, plan, mic) {
    if (!mic) return hits;
    return hits.filter(h => { const c = plan.clicks.find(k => Math.abs(k.t - h) < 0.025); return !c || plan.expected.some(e => Math.abs(e.t - c.t) < 0.03); });
  }
  api.dropClicks = dropClicks;
  api.stop = () => { stopFlag = true; };
  api.planOf = planOf;
  Object.defineProperty(api, "busy", { get: () => busy });
  return api;
})();

/* "Nghe mẫu": the app plays the pattern over a loop of chords (one chord a bar), the way it sounds in a song, with
   the clicks: B = the chord's bass, a string number = that string of the chord, ↓ = the chord's strings from the
   bass up, ↑ = the top strings back down. Scales and bass walks play their own notes. */
const Demo = (() => {
  const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
  const LOOPS = { ballad: ["C", "G", "Am", "F"], slowrock: ["C", "Am", "F", "G"], bolero: ["Am", "Dm", "E7", "Am"], valse: ["C", "Am", "Dm", "G7"],
    bossa: ["Am7", "Dm7", "G7", "Cmaj7"], rumba: ["Am", "Dm", "G", "C"], fox: ["C", "A7", "Dm", "G7"], disco: ["Am", "F", "G", "Am"],
    chacha: ["Am", "Dm", "E7", "Am"], tango: ["Am", "E7", "E7", "Am"], blues: ["A7", "D7", "A7", "E7"] };
  const loopOf = id => LOOPS[id] || LOOPS.ballad;
  function notesOf(name) {
    const v = GIntro.voicing(name) || GIntro.voicing("Am");
    const at = s => v.frets[s] != null ? OPEN[s] + v.frets[s] : null;
    const below = [6, 5, 4, 3, 2, 1].filter(s => s <= v.low && v.frets[s] != null);
    return { bass: at(v.low), str: s => at(s) != null ? at(s) : at(v.low), down: below.map(at), up: [1, 2, 3, 4].filter(s => s <= v.low).map(at).filter(m => m != null) };
  }
  function play(ex, plan, chords = null) {
    const c = GAudio.context(), t0 = c.currentTime + 0.3, vol = DB.set.metro.vol;
    const loop = chords || (ex.style ? loopOf(ex.style.id) : P.style(ex.area) ? loopOf(ex.area) : ["Am"]);
    const per = loop.map(notesOf);
    for (const k of plan.clicks) GAudio.click(t0 + k.t, k.accent ? 2 : 1, vol * 0.5);
    for (const e of plan.expected) {
      const t = t0 + e.t, tok = e.tok;
      if (e.midi != null) { GAudio.pluck(t, e.midi, vol); continue; }
      const n = per[(e.bar != null ? e.bar : 0) % per.length];
      if (/^[ĐS]/.test(tok)) { GAudio.thump(t, vol); continue; }
      if (tok[0] === "B") GAudio.pluck(t, n.bass, vol);
      (tok.match(/[1-6]/g) || []).map(Number).forEach(sn => GAudio.pluck(t, n.str(sn), vol * 0.8));
      if (/^[XLP]/.test(tok)) {
        const order = tok[0] === "L" ? n.up : n.down, short = tok[0] === "P" ? 0.15 : 0.7;
        order.forEach((m, i) => GAudio.pluck(t + i * 0.012, m, vol * (tok[0] === "L" ? 0.5 : 0.7), short));
      }
    }
    return plan.end;
  }
  return { play, loopOf, LOOPS };
})();

/* ---------- how a pattern looks (0.20) ----------
   Strums are arrows (↓ down, ↑ up, ✕ muted hit), picked notes are dots on six strings with the finger of the right
   hand (p thumb on the bass strings, i m a on strings 3 2 1), and every slot has its count above ("1 & 2 &", or
   "1 · ·" when a beat splits in three). The letters stay the notation underneath; the learner reads the picture. */
const PatView = (() => {
  const FINGER = { 6: "p", 5: "p", 4: "p", 3: "i", 2: "m", 1: "a" };
  const isPickTok = t => /^B?[1-6]*$/.test(t) && t !== "" && !/^[XLĐDPS]/.test(t);
  function count(k, sub) {
    const beat = Math.floor(k / sub) + 1, off = k % sub;
    return off === 0 ? String(beat) : sub === 2 ? "&" : sub === 4 ? ["", "e", "&", "a"][off] : "·";
  }
  function staff(tok) {
    const y = s => 4 + (s - 1) * 7;
    let svg = '<svg viewBox="0 0 30 42" class="pv-staff" aria-hidden="true">';
    for (let s = 1; s <= 6; s++) svg += '<line x1="0" x2="30" y1="' + y(s) + '" y2="' + y(s) + '"/>';
    const dots = [];
    if (tok[0] === "B") dots.push([5, "p", "bass"]);
    for (const ch of tok.replace(/^B/, "")) dots.push([+ch, FINGER[ch], ""]);
    for (const [s, f, c] of dots) svg += '<circle cx="15" cy="' + y(s) + '" r="6.2" class="pv-dot ' + (c || "f-" + f) + '"/><text x="15" y="' + (y(s) + 3) + '">' + f + "</text>";
    return svg + "</svg>";
  }
  const STRUM = { X: ["↓", "down", "quạt xuống"], L: ["↑", "up", "quạt lên"], "Đ": ["✕", "mute", "chặn"], D: ["✕", "mute", "chặn"], P: ["↓", "palm", "palm mute"], S: ["✕", "slap", "slap"] };
  /* fill one slot element: the count, then the picture */
  function face(elm, tok, k, sub) {
    elm.textContent = "";
    elm.classList.add("pv");
    elm.append(el("small", "pv-count", count(k, sub)));
    const g = el("span", "pv-g");
    const u = tok.toUpperCase();
    if (tok === "-") { g.textContent = "·"; g.classList.add("pv-rest"); elm.title = "nghỉ"; }
    else if (STRUM[u[0]] && !/^[1-6]/.test(u)) {
      const [ch, cls, name] = STRUM[u[0]];
      g.textContent = ch; g.classList.add("pv-" + cls); elm.title = name;
      if (u[0] === "P" || u[0] === "S") g.append(el("sub", null, u[0]));
    } else if (isPickTok(u)) { g.innerHTML = staff(u); elm.title = u[0] === "B" ? "bass (ngón cái)" : "dây " + u.replace(/^B/, "").split("").join(", "); }
    else g.textContent = tok;
    elm.append(g);
    return elm;
  }
  const LEGEND = "↓ quạt xuống · ↑ quạt lên · ✕ chặn (P palm, S slap) · · nghỉ · chấm trên dây = rải: p ngón cái (bass), i trỏ, m giữa, a áp út. Hàng số trên cùng là cách đếm.";
  return { face, count, LEGEND, staff };
})();

/* the pattern as a row of slots; while playing, the current slot lights; afterwards each slot is coloured by its worst take */
function drawSlots(box, ex, rows) {
  box.textContent = "";
  const toks = ex.melodic ? ex.notes : ex.slots, per = ex.melodic ? 4 * (ex.sub || 1) : ex.meter * ex.sub;
  const pic = !ex.melodic && !ex.read;
  const mk = typeof TeachUi !== "undefined" ? TeachUi.marks(ex) : null;
  box.classList.toggle("pv-row", pic);
  const worst = {};
  if (rows) for (const r of rows) { const v = !r.hit ? 0 : r.ok ? 2 : 1; worst[r.slot] = Math.min(worst[r.slot] ?? 2, v); }
  toks.forEach((t, i) => {
    const s = el("span", "slot" + (t === "-" ? " rest" : "") + (i % per === 0 ? " bar" : "") + (!ex.melodic && i % ex.sub === 0 ? " beat" : ""), ex.melodic ? t.replace(":", "·") : t);
    /* 0.29: under each note its left-hand finger and pick stroke */
    if (mk && mk[i]) { s.classList.add("has-mark"); s.append(el("small", "mk", mk[i])); s.title = "ngón " + mk[i]; }
    if (pic) PatView.face(s, t, i % per, ex.sub);
    if (rows && worst[i] != null) s.classList.add(["miss", "off", "good"][worst[i]]);
    if (rows && rows.some(r => r.slot === i && r.wrongDir)) { s.classList.add("wrongdir"); s.title = (s.title ? s.title + " · " : "") + "nghe như quạt ngược chiều"; }
    box.append(s);
  });
}
/* 0.21: down or up? After the learner has taught the app how their own down and up strums sound (a short
   calibration take), each X / L of a take is read; strokes that sounded the other way are shown, not scored. */
const DirCheck = (() => {
  const prog0 = () => DB.prog;
  const model = () => prog0().strumModel || null;
  const hasStrums = ex => !ex.melodic && ex.slots && ex.slots.some(t => t === "X" || t === "L");
  /* after a graded take: returns a sentence, or "" */
  function after(ex, out) {
    if (!hasStrums(ex) || !out || !out.frames) return "";
    const m = model();
    if (!m || !m.ok) return "";
    const r = GStrum.check(out.res.rows, out.frames, m, out.clock || 0);
    if (!r.read) return " Chiều quạt: chưa nghe rõ.";
    const bars = [...new Set(out.res.rows.filter(x => x.wrongDir).map(x => x.slot != null ? Math.floor(x.slot / (ex.meter * ex.sub)) + 1 : null).filter(Boolean))];
    return r.wrong ? " Chiều quạt: " + r.wrong + "/" + r.read + " cú nghe như quạt ngược (ô viền tím). Tay đi như con lắc: xuống ở phách, lên ở nửa phách." : " Chiều quạt: " + r.read + " cú đều đúng chiều.";
  }
  /* the calibration: 4 bars of down, up at 60 BPM; samples add up over a few takes */
  async function calibrate(onTick) {
    const ex = Object.assign({ melodic: false, slots: P.parse(GStrum.CALIB.text) }, GStrum.CALIB);
    const plan = Runner.planOf(ex, ex.bpm), out = await Runner.run(ex, ex.bpm, t => onTick && onTick(plan, t));
    if (!out || !out.frames) return null;
    const got = GStrum.samples(out.res.rows, out.frames, out.clock || 0);
    const p = prog0(); p.strumCal = (p.strumCal || []).concat(got.map(s => ({ dir: s.dir, f: s.f.map(x => Math.round(x * 1000) / 1000) }))).slice(-48);
    p.strumModel = GStrum.train(p.strumCal); save();
    return { got: got.length, model: p.strumModel };
  }
  function reset() { delete prog0().strumCal; delete prog0().strumModel; save(); }
  function status() {
    const m = model(), n = (prog0().strumCal || []).length;
    if (m && m.ok) return "🧭 App đã học chiều quạt của anh/chị (" + m.n + " cú, tự kiểm đúng " + Math.round(m.acc * 100) + "%): sau mỗi lần chơi, cú quạt ngược chiều có viền tím.";
    if (n) return "🧭 Chưa phân biệt chắc được xuống và lên (" + n + " cú" + (m && m.acc != null ? ", tự kiểm " + Math.round(m.acc * 100) + "%" : "") + "). Dạy thêm một lần nữa, quạt rõ: xuống từ dây 6, lên chỉ 3–4 dây trên.";
    return "🧭 Muốn app nghe cả chiều quạt (xuống hay lên)? Dạy app một lần: 4 ô nhịp quạt xuống, lên theo click, chậm.";
  }
  return { after, calibrate, reset, status, hasStrums };
})();

function lightSlot(box, ex, plan, t) {
  const kids = box.children; if (!kids.length) return;
  let k = -1;
  if (t >= 0) { const e = plan.expected.filter(x => x.t <= t + 0.02).pop(); if (e && t - e.t < 0.25) k = e.slot; }
  for (let i = 0; i < kids.length; i++) kids[i].classList.toggle("now", i === k);
}

const Practice = (() => {
  let area = "ballad", level = 1, ex = null, bpm = 0, last = null;
  const ICON = { lock: "🔒", open: "○", pass: "✓", solid: "★" };
  const areas = () => P.STYLES.map(s => ({ id: s.id, name: s.name })).concat({ id: "scale", name: "Âm giai và thế tay" }, { id: "run", name: "Arpeggio và chạy ngón" }, { id: "tech", name: "Kỹ thuật" }, { id: "chord", name: "Hợp âm sạch" }, { id: "doc", name: "Đọc tiết tấu" }).concat(DB.prog.kid ? [{ id: "nhi", name: "Người mới" }] : []);
  function drawAreas() {
    const box = $("pAreas"); box.textContent = "";
    const mk = t => { const c = el("div", "chips"); box.append(el("h4", null, t), c); return c; };
    const styles = mk("Điệu đệm"), solo = mk("Solo: âm giai, arpeggio"), skills = mk("Kỹ năng tay");
    $("pPickName").textContent = (areas().find(a => a.id === area) || {}).name || "";
    for (const a of areas()) {
      const L = C.levelsOf(a.id), n = L.filter(m => C.passed(prog(), a.id, m)).length;
      const b = el("button", "chip" + (a.id === area ? " on" : ""), a.name + (n ? " · " + n + "/" + L.length : ""));
      b.onclick = () => { area = a.id; level = firstOpen(a.id); drawAreas(); drawLevels(); pick(level); $("pPick").open = false; };
      (P.style(a.id) ? styles : a.id === "scale" || a.id === "run" ? solo : skills).append(b);
    }
  }
  const firstOpen = a => C.levelsOf(a).find(m => C.state(prog(), a, m) === "open") || C.levelsOf(a).find(m => C.state(prog(), a, m) !== "lock") || 1;
  function drawLevels() {
    const box = $("pLevels"); box.textContent = "";
    for (const m of C.levelsOf(area)) {
      const st = C.state(prog(), area, m), r = prog().levels[C.key(area, m)];
      const b = el("button", "lv " + st + (m === level ? " on" : ""));
      b.append(el("b", null, ICON[st] + " " + m), el("span", null, C.levelName(area, m)), el("small", "muted", r && r.best ? "tốt nhất " + r.best + "%" + (r.bpm ? " · " + r.bpm + " BPM" : "") : st === "lock" ? lockWhy(m) : ""));
      b.setAttribute("aria-label", "Cấp " + m + ": " + C.levelName(area, m) + (st === "lock" ? ", đang khoá" : st === "open" ? "" : ", đã qua")); b.title = C.levelName(area, m);
      b.onclick = () => pick(m);
      box.append(b);
    }
  }
  function lockWhy(m) { const need = area === "scale" || area === "doc" || area === "run" ? [m - 1] : { 2: [1], 4: [3], 5: [2, 4] }[m] || []; return "qua cấp " + need.join(", ") + " trước"; }
  function pick(m) {
    level = m; ex = C.exercise(prog(), area, m); bpm = ex.bpm; last = null; cancelAuto(); nextRow([]);
    if (!DB.prog.kid && (DB.set.lastEx || []).join() !== area + "," + m) { DB.set.lastEx = [area, m]; save(); }
    $("pHelp").open = !(prog().log || []).length;
    drawLevels();
    const st = C.state(prog(), area, m);
    $("pName").textContent = ex.name;
    $("pLock").hidden = st !== "lock";
    $("pRun").hidden = st === "lock";
    $("pEditRow").hidden = ex.melodic || area === "tech" || area === "doc";
    drawRead(null);
    $("pShape").hidden = area !== "chord"; if (area === "chord") Diagram.draw($("pShape"), ex.chord);
    $("pPattern").value = ex.melodic ? "" : ex.text;
    $("pHow").textContent = area === "doc" ? ex.about + " Gảy (hoặc gõ) đúng mỗi nốt, dấu lặng thì im. Số dưới nốt là cách đếm." : area === "chord" ? "Bấm thế, gảy từng dây từ dây trầm nhất lên, mỗi click một dây. App nghe dây nào rè hoặc tắt." : ex.melodic ? (ex.about ? ex.about + " " : "") + (ex.sub > 1 ? ex.sub + " nốt mỗi click" : "Mỗi click một nốt") + ", dây:ngăn (6·5 = dây 6 ngăn 5). Chấm cả đúng lúc và đúng nốt." + (area === "run" ? " Luyến, vuốt, nhấn dây và câu solo mẫu trên nền đệm có trong Sổ bài: \"Kỹ thuật solo\" và \"Câu solo mẫu La thứ\"." : "") :
      PatView.LEGEND + " " + ex.meter + " phách, mỗi phách " + ex.sub + " ô." + (P.style(area) ? " 🔊 Nghe mẫu đàn trên vòng " + Demo.loopOf(area).join(" – ") + "." : "");
    $("pResult").textContent = ""; $("pComment").textContent = ""; $("pDetail").textContent = "";
    drawSlots($("pSlots"), ex, null); drawBpm(); drawTeach();
    if (!ex.melodic) $("pSlots").style.setProperty("--cols", ex.meter * ex.sub > 8 ? ex.meter * ex.sub / 2 : ex.meter * ex.sub);
    if (typeof VaryUi !== "undefined") VaryUi.setStyle(P.style(area) ? area : null);
    $("pSeg").querySelector("[data-seg=vary]").hidden = !P.style(area);
    if (!P.style(area) && PSeg.cur === "vary") PSeg.show("level");
    drawDir();
  }
  function drawTeach() {
    if (typeof TeachUi === "undefined") return;
    TeachUi.draw($("pTeach"), ex, { prog: prog(), key: C.key(area, level), passed: C.passed(prog(), area, level),
      setBpm: b => { bpm = Math.min(b, C.passed(prog(), area, level) ? Math.round(ex.bpm * 1.6) : ex.bpm); drawBpm(); $("pGo").scrollIntoView({ block: "center", behavior: "smooth" }); },
      listen: () => $("pListen").click() });
  }
  function drawDir() {
    const on = !!ex && DirCheck.hasStrums(ex) && !DB.prog.kid;
    $("pDirRow").hidden = !on; if (!on) return;
    $("pDirInfo").textContent = DirCheck.status();
    $("pDirReset").hidden = !(DB.prog.strumCal || []).length;
    $("pDirGo").textContent = DB.prog.strumModel && DB.prog.strumModel.ok ? "🧭 Dạy thêm" : "🧭 Dạy app nghe chiều quạt";
  }
  $("pDirGo").onclick = async () => {
    if (Runner.busy) { Runner.stop(); return; }
    $("pDirGo").textContent = "⏹ Dừng"; $("pDirInfo").textContent = "Đếm vào 1 ô nhịp, rồi quạt: xuống ở phách 1, lên ở phách 2, xuống ở phách 3, lên ở phách 4 (4 ô nhịp).";
    const calEx = Object.assign({ melodic: false, slots: P.parse(GStrum.CALIB.text) }, GStrum.CALIB);
    drawSlots($("pSlots"), calEx, null);
    const r = await DirCheck.calibrate((plan, t) => lightSlot($("pSlots"), calEx, plan, t));
    drawSlots($("pSlots"), ex, null); drawDir();
    if (r) toast(r.got ? "Đã nghe " + r.got + " cú quạt." + (r.model.ok ? " App đã phân biệt được xuống và lên." : " Chưa đủ chắc, dạy thêm một lần.") : "Chưa nghe được cú quạt nào: kiểm tra micro ở Cài đặt, Kiểm tra thu âm.");
  };
  $("pDirReset").onclick = () => { DirCheck.reset(); drawDir(); };
  function drawBpm() {
    $("pBpm").textContent = bpm;
    const r = prog().levels[C.key(area, level)];
    $("pSlow").textContent = (bpm < ex.bpm ? "Tập chậm (cấp cần " + ex.bpm + " BPM): không tính qua cấp" : bpm > ex.bpm ? "Vượt tốc độ cấp (" + ex.bpm + " BPM)" : "Đúng tốc độ của cấp") + (r && r.bpm ? " · nhanh nhất đã qua: " + r.bpm + " BPM" : "");
  }
  $("pMinus").onclick = () => { bpm = Math.max(30, bpm - 5); drawBpm(); };
  /* above the level's tempo only once the level is passed: a speed ladder, the best tempo is kept */
  $("pPlus").onclick = () => { const cap = C.passed(prog(), area, level) ? Math.round(ex.bpm * 1.6) : ex.bpm; bpm = Math.min(cap, bpm + 5); drawBpm(); };
  $("pPattern").onchange = e => {
    const L = P.LEVELS[level - 1], err = P.check(e.target.value, ex.meter, ex.sub);
    if (err) { toast(err); e.target.value = ex.text; return; }
    const c = prog().custom[area] || (prog().custom[area] = {});
    c[L.kind] = P.parse(e.target.value).join(" "); save(); pick(level); toast("Đã lưu mẫu của anh/chị cho " + ex.name + ".");
  };
  $("pReset").onclick = () => { const c = prog().custom[area]; if (c) delete c[P.LEVELS[level - 1].kind]; save(); pick(level); };
  $("pUnlock").onclick = async () => {
    const b = $("pUnlock");
    let hubPin = null; try { hubPin = inFrame && window.parent.Pin && window.parent.Pin.ask; } catch (e) {}
    if (hubPin) { if (!(await window.parent.Pin.ask("Mở khoá cấp luyện đàn"))) return; b.dataset.sure = "1"; }
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Chạm lần nữa để mở"; setTimeout(() => { b.dataset.sure = ""; b.textContent = "🔓 Mở khoá tay (phụ huynh)"; }, 3000); return; }
    b.dataset.sure = ""; b.textContent = "🔓 Mở khoá tay (phụ huynh)";
    for (const m of (area === "scale" || area === "doc" || area === "run" ? [level - 1] : { 2: [1], 4: [3], 5: [2, 4] }[level] || [])) {
      const r = prog().levels[C.key(area, m)] || (prog().levels[C.key(area, m)] = { best: 0, tries: 0, passes: [], at: Date.now() });
      if (!r.passes.length) { r.passes.push(C.dayKey()); r.manual = true; }
    }
    save(); drawAreas(); pick(level);
  };
  /* what to do next, as buttons right under the score: one main choice, one or two others */
  function nextRow(list) {
    const box = $("pNext"); box.textContent = ""; box.hidden = !list.length;
    list.forEach(([t, f], i) => { const b = el("button", "btn" + (i ? "" : " primary"), t); b.onclick = () => { cancelAuto(); f(); }; box.append(b); });
  }
  const again = (d = 0) => () => { bpm = Math.max(30, bpm + d); drawBpm(); go(); };
  function offer(res) {
    const out = [], nx = C.levelsOf(area).find(m => m > level && C.state(prog(), area, m) === "open");
    if (typeof Cu !== "undefined" && Cu.sess && Cu.sess.i < Cu.sess.steps.length && res.pass) out.push(["✓ Xong bước này, bước tiếp ▶", () => Cu.next(true)]);
    if (bpm < ex.bpm) { if (res.score >= 85) out.push(["▶ Lên " + Math.min(ex.bpm, bpm + 5) + " BPM", again(Math.min(5, ex.bpm - bpm))]); else out.push(["↻ Chơi lại", again()]); }
    else if (res.pass) { if (nx) out.push(["▶ Cấp " + nx + ": " + C.levelName(area, nx), () => { pick(nx); reveal("pCard", { block: "start" }); }]); out.push(["↻ Chơi lại", again()]); }
    else if (res.score < 70 && bpm > 40) { out.push(["🐢 Chậm lại còn " + Math.max(30, bpm - 10) + " BPM", again(-10)]); out.push(["↻ Chơi lại", again()]); }
    else out.push(["↻ Chơi lại", again()]);
    nextRow(out);
  }
  /* "Tự chơi lại": both hands stay on the guitar; the next take starts by itself until the level is passed */
  let autoT = 0;
  function cancelAuto() { if (!autoT) return; clearInterval(autoT); autoT = 0; $("pGo").textContent = "▶ Bắt đầu"; }
  function autoAgain() {
    let n = 5; cancelAuto();
    const tick = () => {
      if (!$("pAuto").checked || Tabs.current() !== "luyen" || PSeg.cur !== "level" || Runner.busy) return cancelAuto();
      if (n <= 0) { cancelAuto(); go(); return; }
      $("pGo").textContent = "⏹ Tự chơi lại sau " + n-- + " giây";
    };
    autoT = setInterval(tick, 1000); tick();
  }
  $("pAuto").onchange = () => { if (!$("pAuto").checked) cancelAuto(); };
  /* the space bar starts and stops a take (a laptop on the music stand); tapping exercises keep it for tapping */
  document.addEventListener("keydown", e => {
    if (e.code !== "Space" || e.repeat || Runner.tap || Tabs.current() !== "luyen" || PSeg.cur !== "level" || $("pRun").hidden) return;
    if (/^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY)$/.test(e.target.tagName) || document.querySelector(".sv:not([hidden])")) return;
    e.preventDefault(); $("pGo").click();
  });
  async function go() {
    if (autoT) { cancelAuto(); return; }
    if (Runner.busy) { Runner.stop(); return; }
    nextRow([]);
    $("pGo").textContent = "⏹ Dừng"; $("pResult").textContent = "Đếm vào 1 ô nhịp..."; $("pComment").textContent = "";
    const plan = planCache(), out = await Runner.run(ex, bpm, t => { lightSlot($("pSlots"), ex, plan, t); lightRead(plan, t); });
    $("pGo").textContent = "▶ Bắt đầu";
    if (!out) { $("pResult").textContent = ""; return; }
    finish(out);
  }
  const planCache = () => Runner.planOf(ex, bpm);
  /* Đọc tiết tấu: the exercise on a staff; during a take the note being played lights up, after it each note
     shows green (on time), amber (off) or red (missed) */
  function drawRead(rows) {
    const box = $("pRead"); box.hidden = area !== "doc"; $("pSlots").hidden = area === "doc"; Runner.tap = area === "doc" && !!DB.set.tapInput;
    $("pTapOn").checked = !!DB.set.tapInput;
    if (area !== "doc" || !ex || !ex.read) return;
    $("pReadSvg").innerHTML = GRead.svg(ex.read);
    if (!rows) return;
    const at = {}; for (const r of rows) at[r.slot] = !r.hit ? "miss" : r.ok ? "good" : "off";
    $("pReadSvg").querySelectorAll(".tok").forEach(g => { const k = at[+g.dataset.at]; if (k) g.classList.add(k); });
  }
  function lightRead(plan, t) {
    if (area !== "doc") return;
    const e = t >= 0 ? plan.expected.filter(x => x.t <= t + 0.02).pop() : null, k = e && t - e.t < 0.3 ? e.slot : -1;
    $("pReadSvg").querySelectorAll(".tok").forEach(g => g.classList.toggle("now", +g.dataset.at === k));
  }
  $("pReadNew").onclick = () => { const r = prog().read || (prog().read = {}); r[level] = (Date.now() % 100000) + 1; save(); pick(level); };
  $("pTapOn").onchange = e => { DB.set.tapInput = e.target.checked; save(); Runner.tap = area === "doc" && e.target.checked; };
  function finish({ plan, res, seconds }) {
    last = res; res.bpm = bpm;
    const counted = bpm >= ex.bpm;
    const r = C.record(prog(), area, level, res, { counted, seconds });
    if (typeof TeachUi !== "undefined") TeachUi.record(prog(), C.key(area, level), ex, bpm, res);
    save();
    drawSlots($("pSlots"), ex, res.rows); drawRead(res.rows);
    const dirNote = DirCheck.after(ex, arguments[0]);
    if (dirNote) drawSlots($("pSlots"), ex, res.rows);
    $("pResult").textContent = "⭐".repeat(res.stars) + " " + res.score + "% · trúng " + res.ok + "/" + res.n + (res.avg != null ? " · lệch TB " + res.avg + " ms" : "") + (counted ? "" : " · tập chậm") + dirNote;
    $("pComment").textContent = "🦉 " + C.comment(res, ex) + (r.firstPass ? " Đã qua cấp! Hôm khác qua lần nữa là vững." : r.solidNow ? " Cấp này đã vững ★." : "") +
      (r.unlocked.length ? " Mở: " + r.unlocked.map(k => { const [a, m] = k.split(":"); return (areas().find(x => x.id === a) || { name: a }).name + " cấp " + m; }).join(", ") + "." : "");
    if (typeof Check !== "undefined") { const h = Check.hint(res); if (h) $("pComment").append(" ", h); }
    if (typeof GTeach !== "undefined" && /^(scale|run)$/.test(area)) { const h = GTeach.after(ex, res); if (h) $("pComment").append(" ", h); }
    if (!Runner.tap) Drift.after(res);
    if (typeof VaryUi !== "undefined" && plan) VaryUi.detail($("pDetail"), plan, res, ex, P.style(area) ? b => VaryUi.focus(ex, b, bpm) : null);
    offer(res); if ($("pAuto").checked && !res.pass) autoAgain();
    drawAreas(); drawLevels(); drawBpm(); drawTeach(); Today.draw(); Hub.sendSummary(); if (typeof Cu !== "undefined") Cu.draw();
  }
  $("pGo").onclick = go;
  $("pListen").onclick = () => { const plan = planCache(); Demo.play(ex, plan); };
  if (DB.prog.kid) area = "nhi";
  /* open where the learner stopped last time */
  else if (DB.set.lastEx && areas().some(a => a.id === DB.set.lastEx[0])) area = DB.set.lastEx[0];
  function openLevel(a, m) { area = a; Tabs.show("luyen"); PSeg.show("level"); $("pPick").open = false; drawAreas(); pick(m); window.scrollTo(0, 0); }
  Tabs.on("luyen", () => { drawAreas(); if (!ex) pick(DB.set.lastEx && DB.set.lastEx[0] === area && C.levelsOf(area).includes(DB.set.lastEx[1]) ? DB.set.lastEx[1] : firstOpen(area)); else drawLevels(); });
  return { openLevel, go, get last() { return last; }, get ex() { return ex; }, pick };
})();

/* "Một phút đổi thế": one strum on each chord, switching back and forth; the strums are counted for 60 s */
const Changes = (() => {
  const PAIRS = [["Em", "Am"], ["C", "G"], ["G", "D"], ["Am", "F"], ["C", "F"], ["Am", "Dm"], ["D", "A"], ["Bm", "G"]];
  const api = { inject: null, PAIRS, pair: PAIRS[0], busy: false };
  let stopFlag = false;
  api.run = async (pair, secs = 60, onTick = () => {}) => {
    if (api.busy) { stopFlag = true; return null; }
    if (api.inject) { const n = api.inject(pair); const r = C.changes(prog(), pair, n); save(); return { count: n, best: r.best }; }
    if (!(await Mic.ensure())) return null;
    if (!GAudio.worklet) { toast("Trình duyệt này không đếm được (thiếu AudioWorklet)."); return null; }
    api.busy = true; stopFlag = false;
    const c = GAudio.context(), t0 = c.currentTime + 3, frames = [], off = GAudio.onFrames(f => frames.push(...f));
    [0, 1, 2].forEach(i => GAudio.click(c.currentTime + i, i === 2 ? 2 : 1, DB.set.metro.vol));
    let count = 0;
    await new Promise(done => {
      const tick = () => {
        const now = c.currentTime - t0;
        if (stopFlag || now >= secs) return done();
        count = GRhythm.onsets(frames.filter(f => f.t >= t0), { ...Mic.hear(), refractory: 0.35 }).length;
        onTick(now, count);
        setTimeout(tick, 200);
      };
      tick();
    });
    off(); api.busy = false;
    if (stopFlag) { onTick(-1, 0); return null; }
    count = GRhythm.onsets(frames.filter(f => f.t >= t0 && f.t <= t0 + secs), { ...Mic.hear(), refractory: 0.35 }).length;
    C.changes(prog(), pair, count); C.addTime(prog(), secs); save();
    onTick(-1, count);
    return { count, best: prog().changes[pair.join("-")].best };
  };
  function draw() {
    const box = $("chPairs"); box.textContent = "";
    for (const p of PAIRS) {
      const r = (prog().changes || {})[p.join("-")];
      const b = el("button", "chip" + (p === api.pair ? " on" : ""), p.join(" ↔ ") + (r ? " · " + r.best : ""));
      b.onclick = () => { api.pair = p; draw(); }; box.append(b);
    }
  }
  $("chGo").onclick = async () => {
    $("chGo").textContent = "⏹ Dừng";
    const out = await api.run(api.pair, 60, (t, n) => { $("chInfo").textContent = t < 0 ? "" : t < 0.01 ? "Chuẩn bị..." : Math.ceil(60 - t) + " giây · " + n + " lần đổi"; });
    $("chGo").textContent = "▶ 60 giây";
    if (out) { $("chInfo").textContent = "🦉 " + out.count + " lần đổi trong 1 phút" + (out.count >= 30 ? ": đạt mốc 30, rất tốt!" : " (mốc là 30). Đổi thế trong đầu trước, ngón nhấc lên cùng lúc.") + " Kỷ lục cặp này: " + out.best + "."; draw(); Today.draw(); }
  };
  Tabs.on("luyen", draw);
  return api;
})();

/* placement: the learner's direction and 5 questions, then 4 short graded takes (each can be skipped) */
const Place = (() => {
  const TASKS = [
    { id: "tune", name: "Lên dây đủ 6 dây", special: "tune" },
    { id: "time", name: "Giữ nhịp: quạt xuống mỗi click", ex: () => ({ melodic: false, name: "Giữ nhịp 80", slots: P.parse("X X X X"), meter: 4, sub: 1, bpm: 80, bars: 4, text: "X X X X" }) },
    { id: "strum", name: "Quạt Ballad (72 BPM)", ex: () => C.exercise(prog(), "ballad", 4) },
    { id: "pick", name: "Rải Slow rock (60 BPM)", ex: () => C.exercise(prog(), "slowrock", 2) },
    { id: "scale", name: "Pentatonic La thứ (70 BPM)", ex: () => C.exercise(prog(), "scale", 2) },
    { id: "change", name: "Một phút đổi thế C ↔ F (có hợp âm chặn)", special: "change" },
    { id: "songs", name: "Bài nào anh/chị đã đệm được?", special: "songs" }
  ];
  let step = 0, answers = {}, scores = {}, dir = null;
  function open() { step = 0; answers = {}; scores = {}; dir = prog().dir; $("placeBox").hidden = false; draw(); $("placeBox").scrollIntoView({ block: "start" }); }
  function close() { $("placeBox").hidden = true; Runner.stop(); }
  function draw() {
    const box = $("placeBody"); box.textContent = "";
    $("placeStep").textContent = "Bước " + (step + 1) + "/" + (TASKS.length + 2);
    if (step === 0) {
      box.append(el("p", null, "Anh/chị muốn chơi đàn để làm gì nhiều nhất?"));
      const ch = el("div", "chips");
      for (const d of C.DIRS) { const b = el("button", "chip" + (dir === d.id ? " on" : ""), d.name); b.title = d.about; b.onclick = () => { dir = d.id; draw(); }; ch.append(b); }
      box.append(ch, el("p", null, "Tự đánh giá (app chưa nghe được những phần này):"));
      for (const q of C.QUESTIONS) {
        const row = el("div", "q-row"); row.append(el("span", null, q.q));
        const ch2 = el("div", "chips");
        ["Chưa", "Tạm được", "Vững"].forEach((t, i) => { const b = el("button", "chip" + (answers[q.id] === i ? " on" : ""), t); b.onclick = () => { answers[q.id] = i; draw(); }; ch2.append(b); });
        row.append(ch2); box.append(row);
      }
      const nx = el("button", "btn primary", "Tiếp ▶"); nx.disabled = !dir; nx.onclick = () => { step = 1; draw(); };
      box.append(nx);
      return;
    }
    if (step <= TASKS.length && TASKS[step - 1].special) {
      const T = TASKS[step - 1], row = el("div", "row"), info = el("p", "small");
      box.append(el("h3", null, T.name));
      const next = el("button", "btn", "Tiếp ▶"); next.onclick = () => { step++; draw(); };
      if (T.special === "tune") {
        box.append(el("p", "small muted", "Mở Lên dây, bật micro, gảy từng dây tới khi đủ 6 dấu ✓. Xong quay lại thẻ Hôm nay, bài kiểm tra vẫn ở đây."));
        const go = el("button", "btn primary", "🎚 Mở Lên dây"); go.onclick = () => Tabs.show("tuner");
        const v = C.skillV(prog(), "tune"); if (v != null) { info.textContent = "Đã ghi: lên dây " + v + "/100."; scores.tune = v; }
        row.append(go, next);
      } else if (T.special === "change") {
        box.append(el("p", "small muted", "Mỗi lần đổi gảy xuống một cái: C, F, C, F... trong 60 giây. Mốc tốt là 30 lần."));
        const go = el("button", "btn primary", "▶ 60 giây");
        go.onclick = async () => {
          go.disabled = true;
          const out = await Changes.run(["C", "F"], 60, (t, n) => { if (t >= 0) info.textContent = Math.ceil(60 - t) + " giây · " + n + " lần"; });
          go.disabled = false;
          if (out) { scores.change = Math.min(100, Math.round(out.count / 30 * 100)); info.textContent = out.count + " lần đổi/phút."; go.textContent = "↻ Làm lại"; }
        };
        row.append(go, next);
      } else {
        box.append(el("p", "small muted", "Chạm các bài đã đệm trọn được, Cú chuyển sang \"Tạm ổn\" và không xếp vào bài mới nữa."));
        const list = el("div", "chips");
        DB.items.filter(i => i.kind === "song" && (i.status === "want" || i.status === "can")).forEach(i => {
          const b = el("button", "chip", i.title), was = i.status;
          b.onclick = () => { i.status = b.classList.toggle("on") ? "ok" : was; save(); };
          list.append(b);
        });
        box.append(list); row.append(next);
      }
      box.append(row, info);
      return;
    }
    if (step <= TASKS.length) {
      const T = TASKS[step - 1], ex = T.ex();
      box.append(el("h3", null, T.name), el("p", "small muted", ex.melodic ? "Một nốt mỗi click: " + ex.notes.join(" ").replace(/:/g, "·") : "Mẫu: " + ex.text + " · đếm vào 1 ô nhịp rồi chơi 4 ô nhịp."));
      const slots = el("div", "slots"); drawSlots(slots, ex, null); box.append(slots);
      const info = el("p", "small"), row = el("div", "row");
      const go = el("button", "btn primary", "▶ Chơi"), skip = el("button", "btn", "Bỏ qua");
      go.onclick = async () => {
        go.disabled = true; info.textContent = "Đếm vào...";
        const plan = Runner.planOf(ex, ex.bpm), out = await Runner.run(ex, ex.bpm, t => lightSlot(slots, ex, plan, t));
        go.disabled = false;
        if (!out) { info.textContent = ""; return; }
        drawSlots(slots, ex, out.res.rows);
        scores[T.id] = Math.max(scores[T.id] || 0, out.res.score);
        C.addTime(prog(), out.seconds);
        info.textContent = out.res.score + "% · " + C.comment(out.res, ex);
        go.textContent = "↻ Chơi lại"; skip.textContent = "Tiếp ▶";
      };
      skip.onclick = () => { step++; draw(); };
      row.append(go, skip); box.append(row, info);
      return;
    }
    C.place(prog(), scores, answers); prog().dir = dir; save();
    box.append(el("h3", null, "🦉 Cú đã ghi nhận"));
    const ul = el("ul");
    for (const s of C.SKILLS) { const v = C.skillV(prog(), s.id); if (v != null) ul.append(el("li", null, s.name + ": " + v + "/100")); }
    box.append(ul, el("p", null, "Các cấp anh/chị đã chơi vững được mở sẵn. Kế hoạch hôm nay ở ngay bên dưới."));
    const ok = el("button", "btn primary", "Xong"); ok.onclick = () => { close(); Today.draw(); };
    box.append(ok); Today.draw();
  }
  $("placeClose").onclick = close;
  return { open, close, get step() { return step; }, next: () => { step++; draw(); } };
})();

/* Hôm nay: Cú's plan, the learner's direction, skills, streak */
const Today = (() => {
  function draw() {
    const p = prog(), plan = C.todayPlan(p, DB.items);
    const box = $("tPlan"); box.textContent = "";
    if (!plan.length) box.append(el("p", "muted", "Hôm nay đã ổn. Chọn một bài trong Sổ bài để đệm cho vui."));
    const act = x => x.type === "stage" ? Cu.go(x.go) : x.type === "placement" ? Place.open() : x.type === "song" ? (Tabs.show("songs"), Songs.open(x.itemId)) : Practice.openLevel(x.area, x.n);
    /* one next step on top; a newcomer may put the placement off and simply start playing */
    const first = plan[0], place = !!first && first.type === "placement";
    $("tNextTitle").textContent = first ? first.title : "Hôm nay đã ổn 🎉"; $("tNextWhy").textContent = first ? first.why : "Chọn một bài trong Sổ bài để đệm cho vui.";
    $("tNext").textContent = first ? (place ? "🧭 Bắt đầu kiểm tra" : "▶ Tập ngay") : "📒 Mở Sổ bài"; $("tNext").onclick = () => first ? act(first) : Tabs.show("songs");
    $("sessBtn").textContent = place ? "Để sau, tập luôn 15 phút" : "⏱ Buổi tập 15 phút";
    plan.forEach((x, i) => {
      const r = el("div", "plan-row");
      const t = el("div"); t.append(el("b", null, (i + 1) + ". " + x.title), el("div", "small muted", x.why));
      const b = el("button", "btn small", x.type === "placement" ? "Bắt đầu" : x.type === "song" ? "Mở bài" : x.type === "stage" ? "Tập ▶" : "Luyện");
      b.onclick = () => act(x);
      r.append(t, b); box.append(r);
    });
    const d = $("tDirs"); d.textContent = "";
    for (const k of C.DIRS) { const b = el("button", "chip" + (p.dir === k.id ? " on" : ""), k.name); b.title = k.about; b.onclick = () => { p.dir = k.id; save(); draw(); }; d.append(b); }
    $("dirSum").textContent = p.kid ? "" : (C.DIRS.find(k => k.id === p.dir) || {}).name || "";
    const sk = $("tSkills"); sk.textContent = "";
    $("tDirs").hidden = !!p.kid; $("tDirs").previousElementSibling.hidden = !!p.kid;
    /* a child sees the 7 skills of the beginners' path */
    for (const s of p.kid ? C.SKILLS.filter(k => ["tune", "time", "scale", "clean", "change", "strum", "pick"].includes(k.id)) : C.SKILLS) {
      const v = C.skillV(p, s.id), row = el("div", "skill");
      const bar = el("div", "bar"), fill = el("i"); fill.style.width = (v || 0) + "%"; bar.append(fill);
      row.append(el("span", null, s.name + (s.self ? " ✍" : "")), bar, el("small", "muted", v == null ? "chưa đo" : v + (C.stale(p, s.id) ? " · cần ôn" : "")));
      sk.append(row);
    }
    const today = p.days[C.dayKey()] || 0;
    $("tStreak").textContent = "🔥 " + C.streak(p) + " ngày liên tiếp · hôm nay " + Math.round(today / 60) + " phút";
    $("tPlaceBtn").hidden = !!p.kid;
    $("tPlaceBtn").textContent = p.placed ? "↻ Kiểm tra lại trình độ" : "🧭 Kiểm tra trình độ";
  }
  $("tPlaceBtn").onclick = () => Place.open();
  Tabs.on("today", draw);
  return { draw };
})();
Today.draw();
