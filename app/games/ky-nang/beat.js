"use strict";
/* Sân Kỹ Năng: the music for Nhảy cùng Cú, made in the browser (Web Audio), so there is no song with a copyright.
   Kick on 1 and 3, clap on 2 and 4, hi-hat on the eighths, a bass line and a little bell tune on a major pentatonic
   scale. Beat.start(bpm, root) starts it; Beat.pos() = beats since the first beat (negative in the count-in). */
const Beat = (() => {
  let ac = null, master = null, timer = 0, bpm = 100, root = 0, t0 = 0, p0 = 0, next = 0, n = 0, on = false, noise = null, mute = false;
  const SCALE = [0, 2, 4, 7, 9, 12];
  const TUNE = [0, 2, 4, 2, 5, 4, 2, 0, 4, 5, 3, 2, 4, 2, 1, 0];
  const BASS = [0, 0, 5, 5, 3, 3, 4, 4];
  function ctx() {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination); }
    if (ac.state === "suspended") ac.resume();
    if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return ac;
  }
  const f = semi => 220 * Math.pow(2, (semi + root) / 12);
  function env(g, t, a, d, v) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function osc(type, freq, t, d, v, sweep) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (sweep) o.frequency.exponentialRampToValueAtTime(sweep, t + d);
    env(g, t, 0.005, d, v); o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.05);
  }
  function hiss(t, d, v, hp) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; fl.type = "highpass"; fl.frequency.value = hp;
    env(g, t, 0.002, d, v); s.connect(fl).connect(g).connect(master); s.start(t); s.stop(t + d + 0.05);
  }
  /* one eighth note */
  function eighth(i, t, countIn) {
    const beat = i >> 1, off = i & 1;
    if (countIn) { if (!off) osc("sine", beat % 4 === 0 ? 1320 : 990, t, 0.08, 0.3); return; }
    hiss(t, 0.03, 0.06, 8000);
    if (!off && beat % 2 === 0) osc("sine", 110, t, 0.22, 0.9, 40);
    if (!off && beat % 2 === 1) hiss(t, 0.12, 0.35, 1500);
    if (!off) osc("triangle", f(BASS[(beat >> 1) % BASS.length] - 24 + 12), t, 0.3, 0.35);
    const tn = TUNE[i % TUNE.length]; if (i % 2 === 0 || i % 8 === 3) osc("sine", f(SCALE[tn] + 12), t, 0.35, 0.12);
  }
  /* starts the music: `count` beats of count-in clicks, then the groove. Returns the audio time of beat 0. */
  function start(b, r = 0, count = 4) {
    stop(); bpm = b; root = r; on = true; n = -count * 2;
    /* the screen's clock: performance.now(), so the dance goes on even when the sound cannot start */
    p0 = performance.now() / 1000 + 0.15 + count * 60 / bpm;
    if (!ctx()) return 0;
    t0 = ac.currentTime + 0.15 + count * 60 / bpm; next = ac.currentTime + 0.15;
    const sched = () => {
      if (!on) return;
      while (next < ac.currentTime + 0.25) { if (!mute) eighth(((n % 32) + 32) % 32, next, n < 0); next += 30 / bpm; n++; }
      timer = setTimeout(sched, 50);
    };
    sched();
    return t0;
  }
  function stop() { on = false; clearTimeout(timer); }
  /* beats since beat 0; the music was put on the same time line when it started */
  const pos = () => on ? (performance.now() / 1000 - p0) * bpm / 60 : -99;
  return { start, stop, pos, get bpm() { return bpm; }, get on() { return on; }, set mute(v) { mute = !!v; } };
})();
