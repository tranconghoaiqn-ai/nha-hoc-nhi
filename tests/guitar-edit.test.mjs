// Guitar AI Tutor 0.15: the tab editor's model (notes, techniques, bars, câu, chords, undo), its checks and exports.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const T = require("../app/games/guitar/core/tabscore.js");
globalThis.GTabScore = T;
const E = require("../app/games/guitar/core/tabedit.js");
const I = require("../app/games/guitar/core/gpimport.js");
const at = require("../app/vendor/alphatab/alphaTab.min.js");
const settings = new at.Settings();

test("0.15: write notes, techniques, a câu and chords; the text plays back the same notes", () => {
  const d = E.blank({ meter: 4, sub: 2, bars: 2 });
  E.setNote(d, 0, 5, 0); E.setNote(d, 1, 3, 2); E.setNote(d, 2, 3, 4);
  assert.equal(E.setTech(d, 2, 3, "h"), null);
  E.setNote(d, 3, 1, 5); E.setNote(d, 4, 1, 7); assert.equal(E.setTech(d, 4, 1, "s"), null);
  assert.equal(E.noteAt(d, 4, 1).tech, "su");
  E.setNote(d, 5, 2, 8); E.setTech(d, 5, 2, "bend"); E.setTech(d, 5, 2, "vib");
  E.setNote(d, 6, 4, 0); E.setTech(d, 6, 4, "dead");
  assert.match(E.setTech(d, 3, 1, "h"), /nốt trước/);
  E.setNote(d, 8, 2, 1); E.setNote(d, 9, 2, 3);
  assert.match(E.setTech(d, 9, 2, "p"), /thấp hơn/);
  E.setSection(d, 0, "Câu 1", "rải Am"); E.setChord(d, 0, "Am"); E.setChord(d, 8, "Em");
  const txt = E.toText(d), sc = T.parse(txt, { sub: 2 });
  assert.equal(sc.notes.length, 9);
  assert.deepEqual(sc.notes.filter(n => n.tech).map(n => n.tech), ["h", "su"]);
  const b = sc.notes.find(n => n.string === 2 && n.fret === 8);
  assert.equal(b.bend, 1); assert.ok(b.vib);
  assert.ok(sc.notes.some(n => n.dead));
  assert.deepEqual(sc.chords.map(c => c.name), ["Am", "Em"]);
  assert.deepEqual(sc.sections.map(s => s.name), ["Câu 1"]);
  const back = E.fromText(txt, 2);
  assert.equal(back.cols.flat().length, 9);
  assert.deepEqual(back.sections.map(s => s.name), ["Câu 1"]);
});

test("0.15: bars insert, delete, copy and paste; undo by snapshots; checks", () => {
  const d = E.blank({ meter: 2, sub: 2, bars: 2 });
  E.setNote(d, 0, 1, 3); E.setChord(d, 0, "C"); E.setNote(d, 4, 1, 5); E.setChord(d, 4, "G");
  const s0 = E.snap(d);
  E.insertBar(d, 1);
  assert.equal(E.bars(d), 3); assert.equal(d.chords[1].col, 8); assert.equal(E.noteAt(d, 8, 1).fret, 5);
  const clip = E.copyBar(d, 0); assert.equal(E.pasteBar(d, 1, clip), null);
  assert.equal(E.noteAt(d, 4, 1).fret, 3); assert.deepEqual(d.chords.map(c => [c.name, c.col]), [["C", 0], ["C", 4], ["G", 8]]);
  E.deleteBar(d, 0); assert.equal(E.bars(d), 2); assert.deepEqual(d.chords.map(c => c.col), [0, 4]);
  const r = E.restore(s0); assert.equal(E.bars(r), 2); assert.equal(r.chords.length, 2);
  /* checks */
  const c = E.blank({ meter: 4, sub: 2, bars: 1 });
  assert.equal(E.check(c).issues[0].kind, "empty");
  E.setNote(c, 0, 1, 2); E.setNote(c, 0, 6, 9);
  E.setNote(c, 1, 2, 1); E.setNote(c, 2, 2, 12);
  const k = E.check(c).issues.map(x => x.kind);
  assert.ok(k.includes("reach")); assert.ok(k.includes("jump"));
});

test("0.15: export to alphaTex (→ Guitar Pro) and MIDI keeps notes, techniques, tuning and chords", () => {
  const d = E.fromText(T.SAMPLE, 2);
  d.open = Object.assign({}, d.open, { 6: 38 });
  const tex = E.toTex(d, { title: "Bài mẫu", bpm: 66 });
  const imp = new at.importer.AlphaTexImporter(); imp.initFromString(tex, settings);
  const bytes = new at.exporter.Gp7Exporter().export(imp.readScore(), settings);
  const sc = at.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(bytes), settings);
  const r = I.toTab(sc, 0);
  const p = T.parse(r.text, { sub: r.sub }), o = T.parse(T.SAMPLE, { sub: 2 });
  assert.equal(r.bpm, 66); assert.match(r.text, /Lên dây: D A D G B E/);
  assert.equal(p.notes.length, o.notes.length);
  assert.deepEqual(p.notes.map(n => n.string + ":" + n.fret), o.notes.map(n => n.string + ":" + n.fret));
  assert.deepEqual(p.notes.filter(n => n.tech).map(n => n.tech), o.notes.filter(n => n.tech).map(n => n.tech));
  assert.deepEqual(p.chords.map(c => c.name), ["Am", "Em", "Am"]);
  assert.deepEqual(p.sections.map(s => s.name), ["Câu 1", "Câu 2", "Câu 3", "Câu 4"]);
  const mid = E.toMidi(d, 66);
  assert.equal(String.fromCharCode(...mid.slice(0, 4)), "MThd");
  const ons = []; for (let i = 0; i < mid.length - 2; i++) if (mid[i] === 0x90) ons.push(mid[i + 1]);
  assert.equal(ons.length, o.notes.filter(n => !n.dead).length);
  assert.equal(ons[0], 45);
  /* where a heard pitch can be played: nearest the hand first */
  assert.deepEqual(E.placesOf(E.blank(), 64, 5)[0], { string: 2, fret: 5 });
  assert.deepEqual(E.placesOf(E.blank(), 64, 0)[0], { string: 1, fret: 0 });
});
