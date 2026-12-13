// Guitar AI Tutor 0.18: the backing band's events, chord voicings, and moving a written tab by frets.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.GMusic = require("../app/games/guitar/core/music.js");
const B = require("../app/games/guitar/core/backing.js");
globalThis.GTabScore = require("../app/games/guitar/core/tabscore.js");
const E = require("../app/games/guitar/core/tabedit.js");

test("0.18: voicings: bass on the root (or the slash bass), chord tones above", () => {
  assert.deepEqual(B.voice("Am"), { bass: 45, fifth: 40, notes: [52, 57, 60] });
  assert.deepEqual(B.voice("G7").notes.map(m => m % 12).sort((a, b) => a - b), [2, 5, 7, 11]);
  assert.equal(B.voice("C/E").bass % 12, 4);
  assert.deepEqual(B.tones("dim"), [0, 3, 6]); assert.deepEqual(B.tones("maj7"), [0, 4, 7, 11]); assert.deepEqual(B.tones("sus4"), [0, 5, 7]);
  assert.equal(B.voice("xyz"), null);
});

test("0.18: events per meter follow the chords; no chord = drums only", () => {
  const ch = b => b < 4 ? "Am" : "E7";
  const e4 = B.events({ meter: 4, from: 0, to: 8, chordAt: ch });
  assert.equal(e4.filter(e => e.kind === "kick").length, 4);
  assert.equal(e4.filter(e => e.kind === "bass")[2].midi % 12, 4); /* bar 2: E */
  assert.ok(e4.filter(e => e.kind === "strum").some(e => e.up));
  const e3 = B.events({ meter: 3, from: 0, to: 3, chordAt: () => "C" });
  assert.deepEqual(e3.map(e => e.kind), ["kick", "bass", "strum", "strum"]);
  assert.ok(B.events({ meter: 2, from: 0, to: 4, chordAt: () => null }).every(e => e.kind === "kick" || e.kind === "hat"));
  assert.ok(B.events({ meter: 4, from: 2, to: 4, chordAt: ch }).every(e => e.beat >= 2));
});

test("0.18: a written tab moved by frets, chords follow; open strings cannot go down", () => {
  const d = E.blank({ meter: 2, sub: 2, bars: 1 });
  E.setNote(d, 0, 1, 5); E.setNote(d, 1, 2, 7); E.setChord(d, 0, "Am");
  assert.equal(E.shiftFrets(d, 2), null);
  assert.deepEqual([E.noteAt(d, 0, 1).fret, E.noteAt(d, 1, 2).fret, d.chords[0].name], [7, 9, "Bm"]);
  E.setNote(d, 2, 3, 0);
  assert.match(E.shiftFrets(d, -1), /dây buông/);
});
