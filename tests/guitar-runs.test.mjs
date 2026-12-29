// Guitar AI Tutor 0.26: Chạy ngón, the runs a soloist practises: arpeggios, chord loops, the pentatonic boxes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const d = "../app/games/guitar/core/";
globalThis.GMusic = require(d + "music.js"); globalThis.GTheory = require(d + "theory.js");
const R = require(d + "runs.js"), M = globalThis.GMusic;
globalThis.GRuns = R;
const C = require(d + "coach.js");
const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
const midi = sf => { const [s, f] = sf.split(":").map(Number); return OPEN[s] + f; };

test("0.26: an arpeggio is the chord's own notes in its open shape, from the root up and back", () => {
  for (const c of ["Am", "C", "G", "E7", "Dm", "F"]) {
    const a = R.arp(c), pcs = R.tones(c);
    assert.ok(a.length >= 4, c);
    assert.ok(a.every(sf => pcs.includes(M.mod(midi(sf)))), c + " only chord tones");
    assert.equal(M.mod(midi(a[0])), M.parse(c).root, c + " starts on the root");
    for (let i = 1; i < a.length; i++) assert.ok(midi(a[i]) > midi(a[i - 1]), c + " goes up");
    assert.ok(a.every(sf => +sf.split(":")[1] <= 3), c + " stays in the open position");
  }
  assert.deepEqual(R.arp("Am"), ["5:0", "5:3", "4:2", "3:2", "2:1", "1:0"]);
});

test("0.26: a chord loop has one bar of 8 eighths per chord, each on that chord's notes, starting near the note before", () => {
  const ch = ["Am", "Dm", "E7", "Am"], n = R.loop(ch);
  assert.equal(n.length, 32);
  ch.forEach((c, b) => assert.ok(n.slice(b * 8, b * 8 + 8).every(sf => R.tones(c).includes(M.mod(midi(sf)))), c));
  for (let b = 1; b < 4; b++) assert.ok(Math.abs(midi(n[b * 8]) - midi(n[b * 8 - 1])) <= 5, "bar " + b + " starts near the last note");
  /* E7 under the loop: G#, never G */
  assert.ok(n.slice(16, 24).some(sf => M.mod(midi(sf)) === 8));
});

test("0.26: five pentatonic boxes of A minor, the harmonic minor with G#, groups of 3", () => {
  const box = n => R.level(n).notes;
  const L = R.LEVELS.map(l => l.id);
  for (let k = 1; k <= 5; k++) {
    const b = box(L.indexOf("penta-" + k) + 1), up = b.slice(0, 12);
    assert.equal(b.length, 23, "box " + k);
    assert.ok(up.every(sf => [9, 0, 2, 4, 7].includes(M.mod(midi(sf)))), "box " + k + " A C D E G");
  }
  const h = box(L.indexOf("harm") + 1);
  assert.ok(h.some(sf => M.mod(midi(sf)) === 8) && !h.some(sf => M.mod(midi(sf)) === 7), "G# instead of G");
  const g = R.level(L.indexOf("grp3") + 1);
  assert.equal(g.sub, 3); assert.deepEqual(g.notes.slice(0, 6), ["6:5", "6:8", "5:5", "6:8", "5:5", "5:7"]);
});

test("0.26: the song's loop comes from the song's chords as held; levels open in order; a soloist is sent to Chạy ngón", () => {
  const last = R.LEVELS.length;
  const s = R.level(last, { title: "Bài thử", chords: ["Am", "Am", "G", "F", "Bb", "E7", "Am"] });
  assert.deepEqual(s.chords, ["Am", "G", "F", "Bb"]);
  assert.match(s.name, /Bài thử: Am – G – F – Bb/);
  assert.deepEqual(R.level(last).chords, ["Am", "G", "F", "E"]);
  const prog = C.newProg();
  const ex = C.exercise(prog, "run", 1);
  assert.equal(ex.melodic, true); assert.equal(ex.sub, 2); assert.equal(ex.kind, "scale");
  assert.equal(C.state(prog, "run", 6), "open", "every arpeggio is open");
  assert.equal(C.state(prog, "run", 7), "lock");
  const loop = R.LEVELS.findIndex(l => l.loop) + 1;
  C.record(prog, "run", loop - 1, { score: 95, pass: true, bpm: 60, rows: [], lean: 0, extra: 0 });
  assert.equal(C.state(prog, "run", loop), "open");
  prog.dir = "solo"; prog.placed = true;
  C.record(prog, "scale", 1, { score: 95, pass: true, bpm: 60, rows: [], lean: 0, extra: 0 });
  C.record(prog, "scale", 2, { score: 95, pass: true, bpm: 70, rows: [], lean: 0, extra: 0 });
  assert.ok(C.todayPlan(prog, []).some(x => x.area === "run"), "today's plan has a run");
});

test("0.27: the solo lessons are real tabs: techniques and phrases parse, every bar full, licks land on chord tones", () => {
  const T = globalThis.GTabScore || require("../app/games/guitar/core/tabscore.js");
  const tabs = R.tabs();
  assert.equal(tabs.length, 2);
  const [tech, licks] = tabs.map(t => ({ t, sc: T.parse(t.tab, { sub: 2 }) }));
  assert.equal(tech.sc.sections.length, 4); assert.equal(licks.sc.sections.length, 4);
  assert.equal(tech.sc.beats, 32); assert.equal(licks.sc.beats, 32);
  const kinds = new Set(tech.sc.notes.filter(n => n.tech).map(n => n.tech));
  for (const k of ["h", "p", "su", "sd"]) assert.ok(kinds.has(k), k);
  assert.ok(tech.sc.notes.some(n => n.bend === 2) && tech.sc.notes.some(n => n.vib));
  /* a bend is graded on time only; legato notes are not plucks */
  const p = T.plan(tech.sc, 70);
  assert.ok(p.expected.some(e => e.midi == null));
  assert.ok(p.expected.length < tech.sc.notes.length);
  /* every note on beat 1 of a bar is a tone of that bar's chord (E7 gets G#) */
  const pcs = { Am: [9, 0, 4], Dm: [2, 5, 9], E7: [4, 8, 11, 2] };
  for (const n of licks.sc.notes) if (Math.abs(n.beat % 4) < 1e-9) {
    const ch = T.chordAt(licks.sc, n.beat).cur.name;
    assert.ok(pcs[ch].includes((n.midi + (n.bend || 0)) % 12), ch + " " + n.string + ":" + n.fret);
  }
  /* each câu has its chord written at its start */
  for (const s of licks.sc.sections) assert.ok(T.chordAt(licks.sc, s.beat).cur, s.name);
});
