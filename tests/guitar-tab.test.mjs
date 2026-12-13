// Guitar AI Tutor 0.12: the tab as a score (techniques, câu, chords, fingers), the take to grade, back to text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const T = require("../app/games/guitar/core/tabscore.js");

const block = rows => rows.join("\n");

test("0.12: techniques are read: slide, hammer-on, pull-off, bend, vibrato, muted note", () => {
  const sc = T.parse(block([
    "e|--5/7--7b9--5~--x--|",
    "B|--3h5--5p3---------|",
    "G|--------------------|",
    "D|--------------------|",
    "A|--------------------|",
    "E|--------------------|"]));
  const on = s => sc.notes.filter(n => n.string === s);
  const e = on(1), b = on(2);
  assert.deepEqual(e.map(n => [n.fret, n.pick, n.tech || null]), [[5, true, null], [7, false, "su"], [7, true, null], [5, true, null], [null, true, null]]);
  assert.equal(e[2].bend, 2); assert.equal(e[3].vib, true); assert.equal(e[4].dead, true);
  assert.equal(e[1].from, e[0].i);
  assert.deepEqual(b.map(n => [n.fret, n.tech || null]), [[3, null], [5, "h"], [5, null], [3, "p"]]);
  assert.equal(b[1].midi, 64); assert.equal(b[1].name, "Mi");
});

test("0.12: the sample: meter, câu with notes, chords at their columns, finger hints, plan without legato notes", () => {
  const sc = T.parse(T.SAMPLE);
  assert.equal(sc.meter, 2); assert.equal(sc.notes.length, 28); assert.equal(sc.beats, 14);
  assert.deepEqual(sc.sections.map(s => [s.name, s.beat, s.end]), [["Câu 1", 0, 4], ["Câu 2", 4, 8], ["Câu 3", 8, 12], ["Câu 4", 12, 14]]);
  assert.match(sc.sections[1].note, /vuốt 5→7/);
  assert.deepEqual(sc.chords.map(c => [c.name, c.beat]), [["Am", 0], ["Em", 6], ["Am", 10]]);
  assert.equal(T.chordAt(sc, 5).next.name, "Em"); assert.equal(T.sectionAt(sc, 9.5).name, "Câu 3");
  assert.deepEqual(sc.notes.slice(0, 4).map(n => n.rh), ["p", "i", "m", "i"]);
  assert.ok(sc.notes.every(n => n.lh !== undefined));
  const p = T.plan(sc, 60);
  assert.equal(p.expected.length, 25);
  assert.equal(p.countIn, 2); assert.equal(p.expected[0].t, 2);
  assert.ok(p.expected.every(e => sc.notes[e.note].pick));
  const one = T.plan(sc, 60, { from: 4, to: 8 });
  assert.equal(one.expected.length, 7); assert.equal(one.expected[0].t, 2);
});

test("0.12: toText and parse agree (round trip)", () => {
  const cols = [[{ string: 5, fret: 0 }], [{ string: 3, fret: 2 }], [{ string: 3, fret: 4, tech: "h" }], [], [{ string: 1, fret: 12, vib: true }, { string: 6, fret: 0 }]];
  const txt = T.toText(cols, { meter: 4, sub: 2, sections: [{ name: "Câu 1", note: "thử", col: 0 }], chords: [{ name: "Am", col: 0 }, { name: "E", col: 4 }] });
  const sc = T.parse(txt);
  assert.equal(sc.meter, 4); assert.equal(sc.notes.length, 5);
  assert.deepEqual(sc.notes.map(n => [n.col, n.string, n.fret]), [[0, 5, 0], [1, 3, 2], [2, 3, 4], [3, 1, 12], [3, 6, 0]]);
  assert.equal(sc.notes[2].tech, "h"); assert.equal(sc.notes[3].vib, true);
  assert.deepEqual(sc.chords.map(c => [c.name, c.col]), [["Am", 0], ["E", 3]]);
  assert.equal(sc.sections[0].note, "thử");
});

test("0.12: old plain tabs still read as before (one step per column)", () => {
  const sc = T.parse(block(["e|-----0-----|", "B|---1---1---|", "G|-0-------0-|", "D|-----------|", "A|3----------|", "E|-----------|"]), { sub: 2 });
  assert.equal(sc.cols, 6);
  assert.deepEqual(T.plan(sc, 70).expected.map(e => e.tok), ["5:3", "3:0", "2:1", "1:0", "2:1", "3:0"]);
  assert.equal(sc.sections[0].name, "Câu 1");
});
