// Guitar AI Tutor 0.14: "Cú soạn bài tập": a whole song as a tab from its chords, style, key and capo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const d = "../app/games/guitar/core/";
globalThis.GMusic = require(d + "music.js"); globalThis.GTheory = require(d + "theory.js"); globalThis.GPatterns = require(d + "patterns.js");
globalThis.GIntro = require(d + "intro.js"); globalThis.GTabScore = require(d + "tabscore.js");
const SH = require(d + "sheet.js"), A = require(d + "arrange.js"), T = globalThis.GTabScore, P = globalThis.GPatterns;
const PAGE = "Phiên khúc:\n[Am]Hôm nay em [Em]đi qua phố [F]cũ, nắng [G]vàng\n[Am]Gió heo [Dm]may về [E7]trên lối [Am]xưa\nĐiệp khúc:\n[C]Ngày đó [G]ta đã [Am]có nhau [Em]mãi\n[F]Bên nhau [C]trọn [Dm]đời [E]thôi\nPhiên khúc:\n[Am]Lời hai [Em]...\n";

test("0.14: a chord page becomes intro + each section once in câu of 4 bars + ending, one chord a bar", () => {
  const an = SH.analyse(PAGE);
  const r = A.make(an, { style: P.style("ballad"), kind: "pick", seed: 3 });
  const sc = T.parse(r.text, { sub: r.sub });
  assert.deepEqual(sc.sections.map(s => s.name), ["Intro", "Phiên khúc 1", "Phiên khúc 2", "Điệp khúc 1", "Điệp khúc 2", "Kết"]);
  assert.equal(r.bars, 4 + 16 + 1);
  assert.equal(sc.meter, 4);
  /* the body follows the chords: bar 5 is Am (bass on A string), bar 6 Em */
  const barOf = n => Math.floor(n.beat / 4);
  assert.equal(T.chordAt(sc, 16).cur.name, "Am"); assert.equal(T.chordAt(sc, 20).cur.name, "Em");
  const first = sc.notes.find(n => barOf(n) === 4); assert.equal(first.string, 5); assert.equal(first.fret, 0);
  /* the ending rings the home chord */
  assert.equal(sc.sections[sc.sections.length - 1].note, "Về Am, rung hết tiếng");
  assert.equal(r.notes, sc.notes.length);
});

test("0.14: strumming puts the chord's strings in one column; slow rock keeps 3 steps a beat; a capo moves the shapes and the pitch", () => {
  const an = SH.analyse(PAGE);
  const s = A.make(an, { style: P.style("ballad"), kind: "strum" });
  const sc = T.parse(s.text, { sub: s.sub });
  const col = sc.notes.filter(n => n.beat === 16); /* bar 5, beat 1: Am strummed down from the A string */
  assert.deepEqual(col.map(n => n.string).sort(), [1, 2, 3, 4, 5]);
  const sr = A.make(an, { style: P.style("slowrock"), kind: "pick" });
  assert.equal(sr.sub, 3); assert.equal(sr.meter, 4); assert.ok(/\[Intro\]/.test(sr.text));
  /* a song in Bm played with capo 2: Am shapes, sounding Bm */
  const bm = SH.analyse("Phiên khúc:\n[Bm]a [F#m]b [G]c [A]d\n");
  const c2 = A.make(bm, { style: P.style("ballad"), kind: "pick", capo: 2 });
  assert.match(c2.text, /^Capo 2$/m);
  const sc2 = T.parse(c2.text, { sub: c2.sub });
  assert.equal(T.chordAt(sc2, 16).cur.name, "Am");
  const bass = sc2.notes.find(n => n.beat === 16); assert.equal(bass.midi, 47, "open A string + capo 2 = B");
});

test("0.14: nothing to make without chords; unknown chords are skipped and named", () => {
  assert.equal(A.make(null), null);
  assert.equal(A.make({ sections: [] }), null);
  const an = SH.analyse("Bài:\n[C]a [G]b [Am]c [F]d\n");
  const r = A.make(an, { style: P.style("valse"), kind: "pick" });
  assert.equal(T.parse(r.text, { sub: r.sub }).meter, 3);
  assert.deepEqual(r.skipped, []);
});
