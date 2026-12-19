// Guitar AI Tutor 0.22: the notes a transcription model heard become a tab the app can play and grade.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { GTranscribe as T } from "./helpers.mjs";
const require = createRequire(import.meta.url);
const TS = require("../app/games/guitar/core/tabscore.js");

const note = (t, midi, amp = 0.8, dur = 0.3) => ({ startTimeSeconds: t, durationSeconds: dur, pitchMidi: midi, amplitude: amp });

test("0.22: heard notes -> a tab on the song's grid, with the bass under the melody and every note playable", () => {
  const b = 60 / 80 / 4; /* a 16th at 80 BPM */
  const heard = [
    note(1.0, 45), note(1.0, 64), note(1.0 + 2 * b + 0.01, 60), note(1.0 + 4 * b - 0.012, 57), note(1.0 + 6 * b, 60),
    note(1.0 + 8 * b, 40), note(1.0 + 8 * b, 67), note(1.0 + 12 * b, 64),
    note(1.3, 52, 0.05),          /* too quiet: dropped */
    note(1.4, 30), note(1.5, 99), /* out of the guitar's range */
    note(1.6, 62, 0.8, 0.02),     /* a click */
  ];
  const r = T.toTab(heard, { bpm: 80, meter: 4, sub: 4 });
  assert.equal(r.kept, 8); assert.equal(r.n, 8); assert.equal(r.bars, 1);
  const sc = TS.fromCols(r.doc.cols, r.doc);
  assert.equal(TS.parse(r.text, { sub: 4 }).notes.length, 8, "the text holds the same notes");
  const pitches = sc.notes.map(n => TS.OPEN[n.string] + n.fret);
  assert.deepEqual(pitches.sort((a, b) => a - b), [40, 45, 57, 60, 60, 64, 64, 67]);
  assert.ok(sc.notes.every(n => n.fret >= 0 && n.fret <= 15));
  /* the first column holds A bass and E on top together */
  const first = sc.notes.filter(n => n.beat === sc.notes[0].beat).map(n => TS.OPEN[n.string] + n.fret).sort();
  assert.deepEqual(first, [45, 64]);
  /* the 2nd note lands half a beat later, the 3rd a beat later */
  const beats = [...new Set(sc.notes.map(n => n.beat))].sort((a, b) => a - b);
  assert.deepEqual(beats.slice(0, 4), [0, 0.5, 1, 1.5]);
});

test("0.22: a crowd of notes is thinned to 3 (top and bottom kept); nothing heard gives no tab", () => {
  const cols = T.quantize([note(0, 40), note(0, 52), note(0, 55), note(0, 59), note(0, 64, 0.9)], 80);
  assert.equal(cols[0].length, 3); assert.equal(cols[0][0], 64); assert.equal(cols[0][2], 40);
  assert.equal(T.toTab([], {}).text, "");
  assert.equal(T.toTab([note(0, 20)], {}).n, 0);
});

test("0.22: overtones and strings still ringing are not taken for new notes", () => {
  const heard = [note(0, 48, 0.74), note(0, 60, 0.3), note(0.5, 55, 0.74), note(0.5, 48, 0.64), note(1, 60, 0.75), note(1, 72, 0.29), note(1, 91, 0.29)];
  heard[0].durationSeconds = 0.4;
  assert.deepEqual(T.clean(heard).map(n => n.pitchMidi), [48, 55, 60]);
  /* the same note picked again, as loud, is kept */
  assert.deepEqual(T.clean([note(0, 64, 0.7), note(0.4, 64, 0.72)]).map(n => n.pitchMidi), [64, 64]);
});
