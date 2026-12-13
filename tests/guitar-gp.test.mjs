// Guitar AI Tutor 0.13: a Guitar Pro file (read by the vendored alphaTab) turned into the tab player's text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const T = require("../app/games/guitar/core/tabscore.js");
globalThis.GTabScore = T;
const I = require("../app/games/guitar/core/gpimport.js");
const at = require("../app/vendor/alphatab/alphaTab.min.js");
const settings = new at.Settings();
const load = bytes => at.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(bytes), settings);
const fromTex = tex => { const imp = new at.importer.AlphaTexImporter(); imp.initFromString(tex, settings); return load(new at.exporter.Gp7Exporter().export(imp.readScore(), settings)); };

test("0.13: the shipped sample .gp opens: a guitar track to practise and a bass track to hear", () => {
  const sc = load(readFileSync(new URL("../app/games/guitar/data/bai-mau.gp", import.meta.url)));
  const tr = I.tracks(sc);
  assert.deepEqual(tr.map(t => [t.name, t.strings, t.playable]), [["Guitar", 6, true], ["Bass", 4, false]]);
  const r = I.toTab(sc, 0);
  assert.equal(r.meter, 2); assert.equal(r.sub, 2); assert.equal(r.bpm, 66); assert.equal(r.bars, 8);
  const p = T.parse(r.text, { sub: r.sub });
  assert.equal(p.notes.length, r.notes);
  assert.deepEqual(p.sections.map(s => s.name), ["Câu 1", "Câu 2", "Câu 3", "Câu 4"]);
  assert.deepEqual(p.chords.map(c => c.name), ["Am", "Em", "Am"]);
  assert.ok(p.notes.some(n => n.tech === "su"), "slide kept");
  assert.ok(p.notes.some(n => n.tech === "h"), "hammer-on kept");
  assert.ok(p.notes.some(n => n.vib), "vibrato kept");
  assert.equal(p.notes[0].midi, 45); /* open A string */
  assert.equal(I.toTab(sc, 1), null, "a 4-string bass is not sent to the 6-string tab player");
});

test("0.13: bars picked, sixteenths and triplets, bends, pull-offs, a drop-D tuning", () => {
  const sc = fromTex(`\\tempo 90 \\tuning E4 B3 G3 D3 A2 D2
    \\ts 4 4 0.6.16 2.6.16 3.6.16 5.6.16 7.1{b (0 4)}.4 5.1.8 3.1{h}.8 2.1.4 |
    \\ts 4 4 5.2.8{tu 3} 7.2.8{tu 3} 5.2.8{tu 3} 7.3.2 0.6.4 |
    \\ts 4 4 5.1.4 7.1.4 5.1.4 3.1.4`);
  const r1 = I.toTab(sc, 0, { from: 1, to: 1 });
  assert.equal(r1.sub, 4); assert.equal(r1.bars, 1); assert.equal(r1.bpm, 90);
  const p1 = T.parse(r1.text, { sub: r1.sub });
  assert.match(r1.text, /Lên dây: D A D G B E/);
  assert.equal(p1.notes[0].midi, 38, "low D");
  assert.equal(p1.notes.find(n => n.bend).bend, 2);
  assert.equal(p1.notes.find(n => n.string === 1 && n.fret === 2).tech, "p", "3 -> 2 on the same string is a pull-off");
  const r2 = I.toTab(sc, 0, { from: 2, to: 2 });
  assert.equal(r2.sub % 3, 0, "triplets need a step of a third of a beat");
  const p2 = T.parse(r2.text, { sub: r2.sub });
  assert.deepEqual(p2.notes.slice(0, 3).map(n => Math.round(n.beat * 3) / 3), [0, 1 / 3, 2 / 3]);
  const all = I.toTab(sc, 0);
  assert.equal(all.bars, 3);
});

test("0.13: the tuning line of the tab text", () => {
  const sc = T.parse("Lên dây: D A D G B E\ne|-0-|\nB|-0-|\nG|-0-|\nD|-0-|\nA|-0-|\nE|-0-|", { sub: 1 });
  assert.deepEqual(sc.notes.map(n => n.midi), [64, 59, 55, 50, 45, 38]);
  assert.equal(T.readTuning("E A D G B"), null);
  assert.equal(T.tuningLine(T.readTuning("Eb Ab Db Gb Bb Eb")), "Lên dây: Eb Ab C# F# Bb Eb");
});
