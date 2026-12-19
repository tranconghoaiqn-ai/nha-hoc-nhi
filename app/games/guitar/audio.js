"use strict";
/* Sound in and out. In: the chosen input (phone/tablet microphone, or the guitar's pickup through a USB sound card),
   with echo cancelling, noise suppression and auto gain OFF (they eat a guitar's attack). Out: metronome clicks
   scheduled on the audio clock, never with setTimeout, so beats stay even. */
const GAudio = (() => {
  let ctx = null, stream = null, src = null, analyser = null, longA = null, worklet = null, sink = null, frameFns = [], deviceId = "";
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
    /* a third of a second for listening to several strings at once (GPoly) */
    longA = c.createAnalyser(); longA.fftSize = 16384; longA.smoothingTimeConstant = 0; src.connect(longA);
    try {
      await c.audioWorklet.addModule(new URL("worklet.js", document.baseURI).href);
      worklet = new AudioWorkletNode(c, "guitar-energy");
      worklet.port.onmessage = e => { const a = e.data, fr = []; for (let i = 0; i < a.length; i += 5) fr.push({ t: a[i], e: a[i + 1], h: a[i + 2], l: a[i + 3], b: a[i + 4] }); frameFns.forEach(f => f(fr)); };
      sink = c.createGain(); sink.gain.value = 0;
      src.connect(worklet); worklet.connect(sink); sink.connect(c.destination);
    } catch (e) { worklet = null; }
    return true;
  }
  function stop() {
    if (stream) stream.getTracks().forEach(t => t.stop());
    [src, analyser, longA, worklet, sink].forEach(n => { try { n && n.disconnect(); } catch (e) {} });
    stream = src = analyser = longA = worklet = sink = null;
  }
  let tbuf = null, lbuf = null;
  function samplesLong() { if (!longA) return null; if (!lbuf) lbuf = new Float32Array(longA.fftSize); longA.getFloatTimeDomainData(lbuf); return lbuf; }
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

  /* a plucked string for the demo: a bright wave through a closing low-pass, fading out */
  function pluck(t, midi, vol = 0.5, dur = 0.9) {
    const c = context(), o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = "sawtooth"; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    f.type = "lowpass"; f.frequency.setValueAtTime(4000, t); f.frequency.exponentialRampToValueAtTime(600, t + 0.3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.35, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(f); f.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  /* a muted hit (chặn, slap): a short burst of noise */
  let noiseBuf = null;
  function thump(t, vol = 0.6, dur = 0.06, dest = null) {
    const c = context();
    if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 0.2, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = noiseBuf; f.type = "bandpass"; f.frequency.value = 900;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(f); f.connect(g); g.connect(dest || c.destination); n.start(t); n.stop(t + dur + 0.02);
  }


  /* ---------- a plucked string that slides, hammers, pulls off, bends and shakes (Karplus-Strong) ----------
     One buffer per pitch, made once: noise through a delay line that averages itself, so it rings and dulls like a
     string. A note joined to the next by a technique keeps the same sound and only its speed (pitch) changes:
     a hammer-on or pull-off steps, a slide walks the frets in between, a bend glides, a vibrato wobbles. */
  const ksCache = new Map();
  /* 🎸 the learner's own guitar: { string: { data: Float32Array, sr, midi (as heard) } }; null = the made-up string */
  let own = null;
  function setOwn(map) { own = map && Object.keys(map).length ? map : null; ksCache.clear(); }
  function ksBuffer(midi) {
    const c = context(), sr = c.sampleRate, key = midi + "@" + sr;
    if (ksCache.has(key)) return ksCache.get(key);
    const p = own && GSample.pick(midi, own);
    if (p) {
      const o = own[p.string];
      if (!o.buf) { o.buf = c.createBuffer(1, o.data.length, o.sr); o.buf.getChannelData(0).set(o.data); }
      const out = { buf: o.buf, fix: p.rate, own: true };
      ksCache.set(key, out); return out;
    }
    const k = GSynth.string(midi, sr), buf = c.createBuffer(1, k.data.length, sr);
    buf.getChannelData(0).set(GSynth.clean(k.data) ? k.data : new Float32Array(k.data.length));
    const out = { buf, fix: k.fix };
    ksCache.set(key, out); return out;
  }
  /* play a GTabScore from beat `from` to `to`, the first of them at audio time t0, `beat` seconds a beat.
     Returns { stop() }. */
  function playScore(sc, { t0, beat, from = 0, to = null, vol = 0.6 }) {
    const c = context(), end = to == null ? sc.beats : to, nodes = [], master = c.createGain();
    master.gain.value = vol * 0.3; master.connect(body());
    const at = b => t0 + (b - from) * beat;
    const inRange = n => n.beat >= from - 1e-9 && n.beat < end - 1e-9;
    const nextOf = i => sc.notes.find(m => m.from === i);
    for (const s of sc.notes) {
      if (!s.pick || !inRange(s)) continue;
      if (s.dead) { thump(at(s.beat), 1.2, 0.06, master); continue; }
      const chain = [s]; let n = nextOf(s.i);
      while (n && inRange(n)) { chain.push(n); n = nextOf(n.i); }
      const last = chain[chain.length - 1];
      const cut = sc.notes.find(m => m.pick && m.string === s.string && m.beat > last.beat);
      const ks = ksBuffer(s.midi), src = c.createBufferSource(), g = c.createGain();
      src.buffer = ks.buf;
      const rate = m => ks.fix * Math.pow(2, (m - s.midi) / 12), t = at(s.beat);
      src.playbackRate.setValueAtTime(rate(s.midi), t);
      let level = 1;
      chain.forEach((m, k) => {
        const tm = at(m.beat);
        if (k) {
          const p = chain[k - 1];
          if (m.tech === "su" || m.tech === "sd") {
            const steps = Math.abs(m.fret - p.fret), glide = Math.min(0.16, (m.beat - p.beat) * beat * 0.6), dir = Math.sign(m.fret - p.fret);
            for (let j = 1; j <= steps; j++) src.playbackRate.setValueAtTime(rate(p.midi + dir * j), tm - glide + glide * j / steps);
          } else {
            src.playbackRate.setValueAtTime(rate(m.midi), tm);
            level = m.tech === "h" ? 0.85 : 0.7; g.gain.setValueAtTime(level, tm);
          }
        }
        if (m.bend) { src.playbackRate.setValueAtTime(rate(m.midi), tm + 0.04); src.playbackRate.linearRampToValueAtTime(rate(m.midi + m.bend), tm + 0.04 + Math.min(0.2, m.dur * beat * 0.5)); }
        if (m.vib) {
          const lfo = c.createOscillator(), dg = c.createGain();
          lfo.frequency.value = 5.5; dg.gain.value = rate(m.midi + (m.bend || 0)) * 0.009;
          lfo.connect(dg); dg.connect(src.playbackRate); lfo.start(tm + 0.12); lfo.stop(tm + Math.max(0.3, m.dur * beat) + 0.6); nodes.push(lfo);
        }
      });
      const stopAt = cut ? Math.min(at(cut.beat), at(last.beat) + 2.2) : at(last.beat) + Math.max(0.8, last.dur * beat + 0.6);
      g.gain.setValueAtTime(1, t); g.gain.setValueAtTime(level, Math.max(t, stopAt - 0.03)); g.gain.linearRampToValueAtTime(0.0001, stopAt);
      src.connect(g); g.connect(master); src.start(t); src.stop(stopAt + 0.02); nodes.push(src);
    }
    return { stop() { nodes.forEach(n => { try { n.stop(); } catch (e) {} }); try { master.gain.setTargetAtTime(0, c.currentTime, 0.02); } catch (e) {} }, end: at(end) };
  }

  /* the guitar body: a resonance around 100 and 200 Hz, a softer top; everything the tab player plays goes through it */
  let bodyIn = null;
  function body() {
    const c = context(); if (bodyIn && bodyIn.context === c) return bodyIn;
    const a = c.createBiquadFilter(), b = c.createBiquadFilter(), h = c.createBiquadFilter();
    a.type = "peaking"; a.frequency.value = 105; a.Q.value = 1.4; a.gain.value = 5;
    b.type = "peaking"; b.frequency.value = 220; b.Q.value = 1.2; b.gain.value = 3;
    h.type = "highshelf"; h.frequency.value = 3800; h.gain.value = -5;
    /* a limiter last: several ringing strings add up, and without it the sum clips (a harsh, buzzing sound) */
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.knee.value = 8; lim.ratio.value = 10; lim.attack.value = 0.003; lim.release.value = 0.25;
    a.connect(b); b.connect(h); h.connect(lim); lim.connect(c.destination); bodyIn = a; return a;
  }
  /* 🥁 the backing band (GBacking events): kick, hi-hat, bass and soft strums */
  function backing(evs, { t0, beat, from = 0, vol = 0.5 }) {
    const c = context(), nodes = [], out = c.createGain(); out.gain.value = vol * 0.3; out.connect(body());
    const at = b => t0 + (b - from) * beat;
    if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 0.2, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const str = (t, midi, v, len) => { const ks = ksBuffer(midi), s = c.createBufferSource(), g = c.createGain(); s.buffer = ks.buf; s.playbackRate.value = ks.fix; g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + len, 0.05); s.connect(g); g.connect(out); s.start(t); s.stop(t + len + 0.4); nodes.push(s); };
    for (const e of evs) {
      const t = at(e.beat); if (t < c.currentTime) continue;
      if (e.kind === "kick") { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.3); nodes.push(o); }
      else if (e.kind === "hat") { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = noiseBuf; f.type = "highpass"; f.frequency.value = 7000; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + 0.07); nodes.push(n); }
      else if (e.kind === "bass") str(t, e.midi, 0.9, beat * 0.9);
      else if (e.kind === "strum") { const ms = e.up ? e.midis.slice().reverse() : e.midis; ms.forEach((m, k) => str(t + k * 0.012, m, e.up ? 0.18 : 0.3, beat * 0.45)); }
    }
    return { stop() { nodes.forEach(n => { try { n.stop(); } catch (e) {} }); try { out.gain.setTargetAtTime(0, c.currentTime, 0.02); } catch (e) {} } };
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
  return { context, start, stop, running, samples, samplesLong, onFrames, inputs, trackLabel, click, pluck, thump, metronome, playScore, ksBuffer, setOwn, get own() { return own; }, backing, body, get worklet() { return !!worklet; }, get stream() { return stream; }, get sampleRate() { return ctx ? ctx.sampleRate : 48000; }, get deviceId() { return deviceId; } };
})();
