// Guitar AI Tutor cores: the pitch of a plucked string, chords / key / capo, tap tempo, the speed trainer,
// finding strums in a loudness stream, and the delay calibration.
import { test } from "node:test";
import assert from "node:assert/strict";
import { GPitch, GMusic, GRhythm } from "./helpers.mjs";

/* a plucked string: harmonics that fade, a little noise; deterministic */
function pluck(freq, { sr = 48000, n = 4096, noise = 0.02, seed = 7 } = {}) {
  const b = new Float32Array(n); let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5);
  for (let i = 0; i < n; i++) {
    const t = i / sr; let v = 0;
    for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * freq * h * t + h) * (0.6 / h) * Math.exp(-t * (2 + h));
    b[i] = v * 0.5 + noise * rnd();
  }
  return b;
}
const cents = (f, ref) => 1200 * Math.log2(f / ref);

test("every open string of standard tuning is found within 1 cent, at 48 and 44.1 kHz", () => {
  for (const sr of [48000, 44100]) for (const m of GPitch.tuning("std").midi) {
    const f = GPitch.freqOf(m), r = GPitch.detect(pluck(f, { sr }), sr);
    assert.ok(r, "no reading for " + GPitch.label(m));
    assert.ok(Math.abs(cents(r.freq, f)) < 1, GPitch.label(m) + " at " + sr + ": " + r.freq);
    assert.ok(r.clarity > 0.8);
  }
});
test("a string 12 cents sharp reads +12 on the right string; one 30 cents flat reads -30", () => {
  const t = GPitch.tuning("std");
  let s = GPitch.nearestString(GPitch.detect(pluck(110 * Math.pow(2, 12 / 1200)), 48000).freq, t);
  assert.equal(s.index, 1); assert.ok(Math.abs(s.cents - 12) < 1.5, s.cents);
  s = GPitch.nearestString(GPitch.detect(pluck(196 * Math.pow(2, -30 / 1200)), 48000).freq, t);
  assert.equal(s.index, 3); assert.ok(Math.abs(s.cents + 30) < 1.5, s.cents);
});
test("silence and plain noise give no note", () => {
  assert.equal(GPitch.detect(new Float32Array(4096), 48000), null);
  assert.equal(GPitch.detect(pluck(110, { noise: 0 }).map(() => 0.0001), 48000), null);
  let s = 3; const noise = new Float32Array(4096).map(() => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 0.3);
  const r = GPitch.detect(noise, 48000); assert.ok(!r || r.clarity < 0.8);
});
test("note names, solfa and A4 = 432", () => {
  assert.deepEqual(GPitch.note(440), { midi: 69, name: "A", solfa: "La", octave: 4, cents: 0 });
  assert.equal(GPitch.note(82.41).name + GPitch.note(82.41).octave, "E2");
  assert.equal(GPitch.note(432, 432).name, "A");
  assert.equal(GPitch.tuning("dropd").midi[0], 38);
  const sm = GPitch.smoother(5); [100, 101, 300, 102, 103].forEach(f => sm(f)); assert.equal(sm(104), 103);
});

test("chords read, change key and keep their bass", () => {
  assert.deepEqual(GMusic.parse("F#m7/C#"), { root: 6, q: "m7", bass: 1 });
  assert.equal(GMusic.parse("Hello"), null);
  assert.equal(GMusic.transpose("Am", 2), "Bm");
  assert.equal(GMusic.transpose("C/E", 3), "Eb/G");
  assert.equal(GMusic.transpose("Fmaj7", -5), "Cmaj7");
  assert.equal(GMusic.transpose("B♭", 2), "C");
  assert.ok(GMusic.isMinor(GMusic.parse("Dm7")) && !GMusic.isMinor(GMusic.parse("Dmaj7")));
});
test("a sheet with [chords] in the words: segments, key, shifted and capo shapes", () => {
  const sh = GMusic.parseSheet("[Dm] Gượng cười lên đi lấp [C] che bao niềm [Dm] đau\n\n[Gm]Là vì [A7]rồi [x] thôi");
  assert.equal(sh.length, 3);
  assert.deepEqual(sh[0].map(s => s.chord), ["Dm", "C", "Dm"]);
  assert.equal(sh[0][1].text, " che bao niềm ");
  assert.deepEqual(sh[1], []);
  assert.equal(sh[2].map(s => s.text).join(""), "Là vì rồi [x] thôi");
  const key = GMusic.keyOf(GMusic.chordsOf(sh));
  assert.deepEqual(key, { root: 2, minor: true });
  assert.equal(GMusic.keyName(key), "Dm");
  assert.equal(GMusic.shown("Dm", 2, 0, key), "Em");
  /* Cỏ dại: song in C sounding, capo 6 -> hold the shapes of F#... the sheet already gives shapes; here: Em sounding with capo 2 = Dm shapes */
  assert.equal(GMusic.shown("Dm", 2, 2, key), "Dm");
  assert.equal(GMusic.shown("A7", 0, 3, key), "F#7");
  assert.equal(GMusic.shown("Gm", 1, 0, key), "Abm", "Dm moved up = Ebm: its iv is spelled Abm");
});
test("the chords of a key, progressions and the capo table", () => {
  assert.deepEqual(GMusic.keyChart(0, false).map(r => r.chord), ["C", "Dm", "Em", "F", "G", "Am", "Bdim"]);
  assert.deepEqual(GMusic.keyChart(9, true).map(r => r.chord), ["Am", "Bdim", "C", "Dm", "Em", "F", "G", "E7"]);
  assert.deepEqual(GMusic.keyChart(5, false).map(r => r.chord).slice(0, 4), ["F", "Gm", "Am", "Bb"]);
  assert.deepEqual(GMusic.progressions(9, true)[0].chords, ["Am", "Dm", "E7", "Am"]);
  const t = GMusic.capoTable({ root: 4, minor: false });
  assert.equal(t[0].shapeKey, "E"); assert.ok(t[0].easy);
  assert.equal(t[2].shapeKey, "D"); assert.equal(t[4].shapeKey, "C"); assert.ok(!t[1].easy);
});

test("tap tempo: median of the last taps; a long pause starts again", () => {
  assert.equal(GRhythm.tapTempo([0, 500]), null);
  assert.equal(GRhythm.tapTempo([0, 500, 1000, 1510, 2000]), 120);
  assert.equal(GRhythm.tapTempo([0, 500, 1000, 5000, 5750, 6500]), 80);
});
test("speed trainer climbs by step every N bars and stops at the target", () => {
  const c = { start: 60, target: 80, step: 5, bars: 4 };
  assert.deepEqual([0, 3, 4, 8, 15, 16, 40].map(b => GRhythm.trainerBpm(c, b)), [60, 60, 65, 70, 75, 80, 80]);
});
/* loudness frames every ~2.7 ms with a strum at each given time (fast rise, slow decay) */
function frames(hits, { dur = 4, step = 128 / 48000, noise = 0.003 } = {}) {
  const out = []; let s = 11;
  for (let t = 0; t < dur; t += step) {
    let e = noise * (1 + ((s = (s * 16807) % 2147483647) / 2147483647));
    for (const h of hits) if (t >= h) e += 0.3 * Math.exp(-(t - h) * 6);
    out.push({ t, e });
  }
  return out;
}
test("onsets: one per strum, even when the last one is still ringing", () => {
  const hits = [0.5, 1.0, 1.25, 2.0, 2.33, 3.1];
  const got = GRhythm.onsets(frames(hits));
  assert.equal(got.length, hits.length, JSON.stringify(got));
  got.forEach((t, i) => assert.ok(Math.abs(t - hits[i]) < 0.006, t + " vs " + hits[i]));
});
test("calibration: median delay and spread; too few matches is not ok", () => {
  const clicks = Array.from({ length: 16 }, (_, i) => 1 + i * 0.6667);
  const lat = [0.121, 0.118, 0.125, 0.12, 0.119, 0.122, 0.3, 0.121, 0.12, 0.118, 0.123, 0.12, 0.121, 0.119, 0.12, 0.122];
  const r = GRhythm.calibrate(clicks, clicks.map((c, i) => c + lat[i]));
  assert.equal(r.ok, true); assert.equal(r.n, 16); assert.ok(Math.abs(r.latency - 120) <= 1, r.latency); assert.ok(r.spread <= 2, r.spread);
  assert.equal(GRhythm.calibrate(clicks, [1.1, 3.0]).ok, false);
  /* end to end: frames -> onsets -> calibrate */
  const r2 = GRhythm.calibrate(clicks.slice(0, 5).concat([4.0, 4.6]).filter(c => c < 3.9), GRhythm.onsets(frames(clicks.filter(c => c < 3.9).map(c => c + 0.08))), { min: 4 });
  assert.equal(r2.ok, true); assert.ok(Math.abs(r2.latency - 80) <= 3, r2.latency);
});
test("scoring hits: average distance, share within 60 ms, early or late", () => {
  assert.deepEqual(GRhythm.score([-10, 20, -30, 80, 0]), { n: 5, avg: 28, within: 80, lean: 0 });
  assert.equal(GRhythm.score([]), null);
  assert.deepEqual(GRhythm.nearestBeat(1.52, 0, 0.5), { beat: 3, dev: 20 });
  assert.equal(GRhythm.style("slowrock").sub, 3);
});

/* a faint phone microphone hearing an acoustic guitar: low level, room hum, and a "bite" track (fast change) that
   jumps at each strum while the hum stays smooth */
function faint(hits, { dur = 12, step = 0.00267, gain = 0.004, hum = 0.0016, clicks = [] } = {}) {
  const out = []; let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < dur; t += step) {
    let e = hum * (0.8 + 0.4 * rnd()), h = hum * 0.15 * (0.8 + 0.4 * rnd());
    for (const x of hits) if (t >= x) { const a = Math.exp(-(t - x) * 5); e += gain * a; h += gain * 0.9 * Math.exp(-(t - x) * 40) + gain * 0.05 * a; }
    for (const c of clicks) if (t >= c && t < c + 0.01) { e += gain * 0.3; h += gain * 0.3; }
    out.push({ t, e, h });
  }
  return out;
}
test("faint microphone: the old fixed floor hears nothing, the bite with an automatic floor hears every strum", () => {
  const clicks = Array.from({ length: 12 }, (_, i) => 2 + i * 0.75), hits = clicks.map(c => c + 0.14);
  const fr = faint(hits);
  assert.equal(GRhythm.onsets(fr, { floor: 0.015 }).length, 0);
  const got = GRhythm.onsets(fr, { key: "h", floor: "auto" });
  assert.equal(got.length, 12, JSON.stringify(got));
  assert.ok(GRhythm.noise(fr, "h") < 0.001);
});
test("recording check: picks a way of listening and measures the delay, even with the click leaking in", () => {
  const clicks = Array.from({ length: 12 }, (_, i) => 3 + i * 0.75), hits = clicks.map((c, i) => c + 0.15 + (i % 3 - 1) * 0.008);
  const quiet = faint([], { dur: 2 });
  const r = GRhythm.tune(faint(hits, { dur: 13, clicks: clicks.map(c => c + 0.05) }), clicks, { quiet });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(r.heard >= 11, r.heard); assert.ok(Math.abs(r.latency - 150) <= 12, r.latency); assert.ok(["h", "e"].includes(r.key));
  /* nothing played: not ok */
  assert.equal(GRhythm.tune(faint([], { dur: 13 }), clicks, { quiet }).ok, false);
});
test("tempo of heard music: a steady 96 BPM pulse is found", () => {
  const beats = Array.from({ length: 30 }, (_, i) => 0.3 + i * 60 / 96);
  const b = GRhythm.tempo(faint(beats, { dur: 19, step: 0.005 }));
  assert.ok(Math.abs(b - 96) <= 1, b);
  assert.equal(GRhythm.tempo([]), null);
});

test("rhythm reading: every level fills 4 bars of 4 beats, has its own figure, and becomes slots and counts", async () => {
  const { GRead, GCoach } = await import("./helpers.mjs");
  GRead.LEVELS.forEach((L, i) => {
    const bars = GRead.make(i + 1, { seed: 42 });
    assert.equal(bars.length, 4);
    bars.forEach(b => assert.equal(b.reduce((a, k) => a + GRead.D[k.replace(/^r/, "")], 0), 16, L.name + ": " + b.join(" ")));
    const sl = GRead.slots(bars); assert.equal(sl.length, 64);
    assert.equal(sl.filter(x => x === "X").length, GRead.notes(bars).filter(n => !n.rest).length);
    assert.match(bars.map(b => b.join(" ")).join(" | "), new RegExp("(^| )" + L.feature + "( |$)"));
  });
  assert.deepEqual(GRead.notes([["e", "q", "e", "h"]]).map(n => n.count), ["1", "và", "và", "3"]);
  assert.match(GRead.svg(GRead.make(8, { seed: 3 })), /^<svg[\s\S]*data-at="0"[\s\S]*<\/svg>$/);
  /* in the coach: area "doc", 8 levels one after another, the exercise is a 4/4 grid of 16ths */
  const prog = GCoach.newProg(), ex = GCoach.exercise(prog, "doc", 6);
  assert.equal(ex.meter * ex.sub * 4, ex.slots.length); assert.equal(GCoach.levelsOf("doc").length, 8);
  assert.equal(GCoach.state(prog, "doc", 1), "open"); assert.equal(GCoach.state(prog, "doc", 2), "lock");
  assert.match(GCoach.levelName("doc", 6), /Đảo phách/);
});
