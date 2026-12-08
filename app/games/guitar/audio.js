"use strict";
/* Sound in and out. In: the chosen input (phone/tablet microphone, or the guitar's pickup through a USB sound card),
   with echo cancelling, noise suppression and auto gain OFF (they eat a guitar's attack). Out: metronome clicks
   scheduled on the audio clock, never with setTimeout, so beats stay even. */
const GAudio = (() => {
  let ctx = null, stream = null, src = null, analyser = null, worklet = null, sink = null, frameFns = [], deviceId = "";
  function context() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const running = () => !!stream;
  async function start(id = "") {
    const c = context();
    if (stream && id === deviceId) return true;
    stop();
    const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
    if (id) audio.deviceId = { exact: id };
    try { stream = await navigator.mediaDevices.getUserMedia({ audio }); }
    catch (e) { if (id) { stream = await navigator.mediaDevices.getUserMedia({ audio: Object.assign({}, audio, { deviceId: undefined }) }); id = ""; } else throw e; }
    deviceId = id;
    src = c.createMediaStreamSource(stream);
    analyser = c.createAnalyser(); analyser.fftSize = 4096; analyser.smoothingTimeConstant = 0;
    src.connect(analyser);
    try {
      await c.audioWorklet.addModule(new URL("worklet.js", document.baseURI).href);
      worklet = new AudioWorkletNode(c, "guitar-energy");
      worklet.port.onmessage = e => { const a = e.data, fr = []; for (let i = 0; i < a.length; i += 2) fr.push({ t: a[i], e: a[i + 1] }); frameFns.forEach(f => f(fr)); };
      sink = c.createGain(); sink.gain.value = 0;
      src.connect(worklet); worklet.connect(sink); sink.connect(c.destination);
    } catch (e) { worklet = null; }
    return true;
  }
  function stop() {
    if (stream) stream.getTracks().forEach(t => t.stop());
    [src, analyser, worklet, sink].forEach(n => { try { n && n.disconnect(); } catch (e) {} });
    stream = src = analyser = worklet = sink = null;
  }
  let tbuf = null;
  function samples() { if (!analyser) return null; if (!tbuf || tbuf.length !== analyser.fftSize) tbuf = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(tbuf); return tbuf; }
  const onFrames = f => { frameFns.push(f); return () => { frameFns = frameFns.filter(x => x !== f); }; };
  async function inputs() {
    try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "audioinput"); } catch (e) { return []; }
  }
  const trackLabel = () => stream ? (stream.getAudioTracks()[0] || {}).label || "" : "";

  /* one click: a short sine burst. accent > beat > subdivision by pitch and loudness */
  function click(t, kind = 1, vol = 0.7) {
    const c = context(), o = c.createOscillator(), g = c.createGain();
    o.frequency.value = kind === 2 ? 1760 : kind === 1 ? 1175 : 880;
    const v = vol * (kind === 0 ? 0.45 : 1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.05);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.06);
  }

  /* metronome: get = () => current settings {bpm, meter, sub, accent, vol}; onBar(bar) may return a new bpm */
  function metronome(get, { onBar } = {}) {
    let timer = 0, next = 0, step = 0, bar = 0, bpm = 0;
    const clicks = [];
    function schedule() {
      const c = context(), s = get();
      while (next < c.currentTime + 0.12) {
        const per = s.sub || 1, beatIdx = Math.floor(step / per) % s.meter, onBeat = step % per === 0;
        if (step > 0 && step % (per * s.meter) === 0) { bar++; const nb = onBar && onBar(bar); if (nb) bpm = nb; }
        const kind = onBeat ? (beatIdx === 0 && s.accent ? 2 : 1) : 0;
        click(next, kind, s.vol);
        clicks.push({ t: next, beat: beatIdx, onBeat, bar }); if (clicks.length > 256) clicks.shift();
        next += 60 / (bpm || s.bpm) / per; step++;
      }
    }
    return {
      start(b) { const c = context(); clearInterval(timer); clicks.length = 0; step = 0; bar = 0; bpm = b || 0; next = c.currentTime + 0.12; schedule(); timer = setInterval(schedule, 25); },
      stop() { clearInterval(timer); timer = 0; },
      get on() { return !!timer; }, get bar() { return bar; }, get bpm() { return bpm; }, set bpm(v) { bpm = v; },
      clicks, now: () => context().currentTime
    };
  }
  return { context, start, stop, running, samples, onFrames, inputs, trackLabel, click, metronome, get worklet() { return !!worklet; }, get sampleRate() { return ctx ? ctx.sampleRate : 48000; }, get deviceId() { return deviceId; } };
})();
