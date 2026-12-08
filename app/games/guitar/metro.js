"use strict";
/* Metronome (styles, tap tempo, speed trainer), the beat checker (each strum against the nearest click, after taking
   away this input's measured delay) and the delay calibration. */
const M = () => DB.set.metro, TR = () => DB.set.trainer;
const Metro = (() => {
  const met = GAudio.metronome(() => M(), { onBar });
  let raf = 0, taps = [];
  function onBar(bar) {
    if (!TR().on) return null;
    const b = GRhythm.trainerBpm(TR(), bar);
    setTimeout(() => { M().bpm = b; drawBpm(); info(); }, 0);
    return b;
  }
  function drawBpm() { $("bpm").textContent = M().bpm; $("bpmRange").value = M().bpm; }
  function setBpm(b) { M().bpm = GRhythm.clampBpm(b); if (met.on) met.bpm = M().bpm; save(); drawBpm(); }
  function drawDots() {
    const box = $("dots"); box.textContent = "";
    for (let i = 0; i < M().meter; i++) box.append(el("i", i === 0 && M().accent ? "acc" : ""));
  }
  function fill() {
    drawBpm(); drawDots();
    $("meter").value = M().meter === 4 && M().sub === 3 ? "12" : M().meter; $("sub").value = M().sub; $("accent").checked = M().accent; $("vol").value = M().vol;
    $("trOn").checked = TR().on; $("trStart").value = TR().start; $("trTarget").value = TR().target; $("trStep").value = TR().step; $("trBars").value = TR().bars;
    const box = $("styles"); box.textContent = "";
    for (const s of GRhythm.STYLES) {
      const b = el("button", "chip" + (M().style === s.id ? " on" : ""), s.name + " · " + s.bpm);
      b.dataset.style = s.id;
      b.onclick = () => { Object.assign(M(), { style: s.id, meter: s.meter, sub: s.sub, bpm: s.bpm }); save(); fill(); if (met.on) restart(); };
      box.append(b);
    }
    info();
  }
  function info() {
    $("trInfo").textContent = TR().on ? (met.on ? "Ô nhịp " + (met.bar + 1) + " · " : "") + "Từ " + TR().start + " đến " + TR().target + " BPM, +" + TR().step + " sau mỗi " + TR().bars + " ô nhịp" : "";
  }
  function frame() {
    raf = requestAnimationFrame(frame);
    const now = met.now(), past = met.clicks.filter(c => c.onBeat && c.t <= now);
    const cur = past[past.length - 1];
    document.querySelectorAll("#dots i").forEach((d, i) => d.classList.toggle("on", !!cur && cur.beat === i && now - cur.t < 0.18));
  }
  function start() {
    if (TR().on) M().bpm = TR().start;
    drawBpm();
    met.start(M().bpm); $("metroBtn").textContent = "⏹ Dừng"; $("metroBtn").classList.add("on");
    if (!raf) raf = requestAnimationFrame(frame);
    Grade.reset(); info();
  }
  function stop() { met.stop(); $("metroBtn").textContent = "▶ Chạy"; $("metroBtn").classList.remove("on"); cancelAnimationFrame(raf); raf = 0; document.querySelectorAll("#dots i").forEach(d => d.classList.remove("on")); Grade.finish(); }
  function restart() { stop(); start(); }
  $("metroBtn").onclick = () => met.on ? stop() : start();
  document.querySelectorAll("[data-bpm]").forEach(b => b.onclick = () => setBpm(M().bpm + +b.dataset.bpm));
  $("bpmRange").oninput = e => setBpm(+e.target.value);
  $("tapBtn").onclick = () => { taps.push(performance.now()); const b = GRhythm.tapTempo(taps); if (b) setBpm(b); };
  $("meter").onchange = e => { const v = +e.target.value; if (v === 12) Object.assign(M(), { meter: 4, sub: 3 }); else M().meter = v; M().style = ""; save(); fill(); if (met.on) restart(); };
  $("sub").onchange = e => { M().sub = +e.target.value; M().style = ""; save(); fill(); };
  $("accent").onchange = e => { M().accent = e.target.checked; save(); drawDots(); };
  $("vol").oninput = e => { M().vol = +e.target.value; save(); };
  for (const [id, k] of [["trStart", "start"], ["trTarget", "target"], ["trStep", "step"], ["trBars", "bars"]])
    $(id).onchange = e => { const v = Math.round(+e.target.value); if (v > 0) TR()[k] = k === "step" || k === "bars" ? v : GRhythm.clampBpm(v); save(); fill(); };
  $("trOn").onchange = e => { TR().on = e.target.checked; save(); info(); };
  document.addEventListener("keydown", e => { if (e.code === "Space" && Tabs.current() === "metro" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); met.on ? stop() : start(); } });
  fill();
  return { start, stop, met, get on() { return met.on; }, fill };
})();

/* the beat checker: strums from the input, minus this input's delay, against the nearest scheduled click */
const Grade = (() => {
  let on = false, off = null, devs = [], tail = [];
  const active = () => on;
  function reset() { devs = []; tail = []; draw(); }
  function take(frames) {
    if (!Metro.on) return;
    tail = tail.concat(frames).filter(f => f.t > frames[frames.length - 1].t - 0.3);
    const lat = (Mic.latency() || 0) / 1000;
    const from = tail[0].t + 0.05, hits = GRhythm.onsets(tail).filter(t => t >= from && t > (take.last || 0));
    for (const t of hits) {
      take.last = t;
      const at = t - lat, cs = Metro.met.clicks;
      let best = null; for (const c of cs) if (!best || Math.abs(c.t - at) < Math.abs(best.t - at)) best = c;
      if (!best) continue;
      const per = 60 / (Metro.met.bpm || M().bpm) / (M().sub || 1);
      const dev = Math.round((at - best.t) * 1000);
      if (Math.abs(dev) > per * 500) continue;
      devs.push(dev); if (devs.length > 200) devs.shift();
    }
    if (hits.length) draw();
  }
  function draw() {
    const box = $("hits"); box.querySelectorAll("b").forEach(b => b.remove());
    devs.slice(-24).forEach((d, i) => {
      const b = el("b", Math.abs(d) <= 30 ? "good" : Math.abs(d) <= 60 ? "ok" : "bad");
      b.style.left = (i * 4.1 + 1) + "%";
      const h = Math.min(50, Math.abs(d) / 2);
      b.style.height = Math.max(2, h) + "%"; b.style.top = d < 0 ? (50 - h) + "%" : "50%";
      b.title = (d > 0 ? "+" : "") + d + " ms";
      box.append(b);
    });
    const s = GRhythm.score(devs);
    const calib = Mic.latency() == null ? " · Chưa đo độ trễ (mục bên dưới), kết quả có thể lệch đều." : "";
    $("gradeInfo").textContent = s ? s.n + " cú · lệch trung bình " + s.avg + " ms · " + s.within + "% trong 60 ms · " + (Math.abs(s.lean) < 10 ? "đều" : s.lean < 0 ? "hay sớm " + -s.lean + " ms" : "hay trễ " + s.lean + " ms") + calib
      : on ? "Đang nghe... chạy metronome và gảy theo click." + calib : "Bật rồi chạy metronome, gảy dây theo click.";
  }
  function finish() {
    const s = GRhythm.score(devs);
    if (on && s && s.n >= 8) { DB.stats.grades.push({ at: Date.now(), bpm: M().bpm, sub: M().sub, ...s }); if (DB.stats.grades.length > 100) DB.stats.grades.shift(); save(); }
  }
  $("gradeOn").onchange = async e => {
    if (e.target.checked) {
      if (!(await Mic.ensure())) { e.target.checked = false; return; }
      on = true; take.last = 0; off = GAudio.onFrames(take); reset();
      if (!GAudio.worklet) toast("Trình duyệt này không chấm nhịp được (thiếu AudioWorklet).");
    } else { finish(); on = false; if (off) off(); off = null; if (!Tuner.running) Mic.off(); draw(); }
  };
  return { active, reset, finish, take, get devs() { return devs; } };
})();

/* calibration: 16 clicks at 90 BPM; the first onset after each click (within 60 ms before .. 450 ms after) */
const Calib = (() => {
  let busy = false;
  async function run() {
    if (busy) return;
    if (!(await Mic.ensure())) return;
    if (!GAudio.worklet) { toast("Trình duyệt này không đo được (thiếu AudioWorklet)."); return; }
    if (Metro.on) Metro.stop();
    busy = true; $("calBtn").disabled = true;
    const mode = document.querySelector("input[name=calMode]:checked").value;
    const c = GAudio.context(), t0 = c.currentTime + 1.0, per = 60 / 90, N = 16, clicks = [];
    for (let i = 0; i < N; i++) { const t = t0 + i * per; clicks.push(t); GAudio.click(t, i % 4 === 0 ? 2 : 1, mode === "auto" ? 1 : M().vol); }
    const frames = [], stop = GAudio.onFrames(f => frames.push(...f));
    const end = t0 + N * per + 0.6;
    await new Promise(r => { const tick = () => { $("calState").textContent = c.currentTime < t0 ? "Chuẩn bị..." : "Đang đo " + Math.min(N, Math.floor((c.currentTime - t0) / per) + 1) + "/" + N; c.currentTime >= end ? r() : setTimeout(tick, 100); }; tick(); });
    stop();
    const res = GRhythm.calibrate(clicks, GRhythm.onsets(frames, mode === "auto" ? { floor: 0.004 } : {}));
    busy = false; $("calBtn").disabled = false; $("calState").textContent = "";
    show(res, mode);
    return res;
  }
  function show(res, mode) {
    if (!res.ok) { $("calInfo").textContent = "Chỉ nghe được " + res.n + "/16 click. " + (mode === "auto" ? "Tăng âm lượng loa, bỏ tai nghe, để máy gần nơi yên tĩnh." : "Gảy mạnh hơn, đúng lúc nghe click."); return res; }
    DB.set.lat[Mic.latKey()] = { ms: res.latency, spread: res.spread, n: res.n, mode, at: Date.now(), label: GAudio.trackLabel() };
    save(); Setup.drawLat();
    $("calInfo").textContent = "Độ trễ " + res.latency + " ms · các lần đo lệch nhau khoảng " + res.spread + " ms (" + res.n + "/16 click). " +
      (res.spread <= 30 ? "✓ Đủ chính xác để chấm nhịp (dưới 30 ms)." : "✗ Còn dao động hơn 30 ms: đo lại ở nơi yên tĩnh, hoặc thử dây cắm pickup.");
    return res;
  }
  $("calBtn").onclick = run;
  return { run, show };
})();
