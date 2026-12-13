import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.GPatterns = require("../app/games/guitar/core/patterns.js");
globalThis.GVary = require("../app/games/guitar/core/vary.js");
const S = require("../app/games/guitar/core/songstart.js");

test("the chord page's style word maps to the app's styles", () => {
  assert.equal(S.styleOf("Disco").name, "Disco");
  assert.equal(S.styleOf("Slow").name, "Slow rock");
  assert.equal(S.styleOf("Habanera").name, "Tango");
  assert.equal(S.styleOf("Boston").name, "Valse");
  assert.equal(S.styleOf("Blues").name, "Blues");
  assert.equal(S.styleOf(""), null);
  assert.equal(S.styleOf("xyz"), null);
});

test("accompaniment: picked verse, strummed chorus, from the style's own variations, steady per song, varies by song", () => {
  const disco = GPatterns.style("disco"), ballad = GPatterns.style("ballad");
  const a = S.accomp(disco, { level: 2, title: "Con điên" });
  assert.equal(a.style, "Disco");
  assert.ok(!/[XL]/.test(a.verse.text.replace(/B/g, "")), a.verse.text);
  assert.match(a.chorus.text, /[XL]/);
  assert.deepEqual(S.accomp(disco, { level: 2, title: "Con điên" }), a);
  const b = S.accomp(ballad, { level: 1, title: "Hạ trắng" });
  assert.ok(b.verse.lvl <= 1 && b.chorus.lvl <= 1);
  assert.notEqual(b.verse.text + b.chorus.text, a.verse.text + a.chorus.text);
  const pairs = new Set(["Bài 1", "Bài 2", "Bài 3", "Bài 4", "Bài 5", "Bài 6"].map(t => { const x = S.accomp(ballad, { level: 3, title: t }); return x.verse.text + "|" + x.chorus.text; }));
  assert.ok(pairs.size >= 2, "different songs of one style should not all get the same pair");
});

test("the A-Z path: next step follows what the song has", () => {
  const item = { title: "X", sheet: "", links: [], styles: [] };
  let p = S.steps(item, {});
  assert.equal(p.next.id, "sheet"); assert.equal(p.done, 0); assert.equal(p.total, 6);
  item.sheet = "[C]la [G]la"; item.accomp = { why: "w" };
  p = S.steps(item, { an: { chords: ["C", "G"], hard: [], capo: { fret: 0 } }, st: GPatterns.style("disco") });
  assert.equal(p.next.id, "tab"); assert.equal(p.done, 4);
  item.tab = "e|--0--|"; item.tabLesson = { u: 2, fin: true };
  assert.equal(S.steps(item, { an: { chords: ["C"], hard: [] }, st: GPatterns.style("disco") }).next, null);
});
