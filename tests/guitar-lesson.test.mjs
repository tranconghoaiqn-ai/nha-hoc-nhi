// Guitar AI Tutor 0.16: Cú dạy từng câu, the path over a tab's câu.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const T = require("../app/games/guitar/core/tabscore.js");
const L = require("../app/games/guitar/core/lesson.js");

test("0.16: units: each câu, a join after every two, the whole tab", () => {
  assert.deepEqual(L.units(4).map(u => u.kind + u.a + u.b), ["cau00", "cau11", "join01", "cau22", "cau33", "join23", "all03"]);
  assert.deepEqual(L.units(3).map(u => u.kind), ["cau", "cau", "join", "cau", "all"]);
  assert.deepEqual(L.units(1).map(u => u.kind), ["cau"]);
});

test("0.16: steps go up at 85%, stay under it, go back a speed under 50% at 80/100%", () => {
  const secs = T.parse(T.SAMPLE).sections, st = L.fresh();
  let s = L.step(st, secs);
  assert.equal(s.stage, "listen"); assert.equal(s.name, "Câu 1"); assert.equal(s.from, 0); assert.equal(s.to, 4);
  assert.equal(L.advance(st, secs, 0).move, "up");
  assert.equal(L.step(st, secs).stage, "wait");
  assert.equal(L.advance(st, secs, 70).move, "stay");
  assert.equal(L.advance(st, secs, 90).move, "up");
  assert.equal(L.step(st, secs).stage, "s60");
  L.advance(st, secs, 100);
  assert.equal(L.step(st, secs).speed, 0.8);
  const d = L.advance(st, secs, 30);
  assert.equal(d.move, "down"); assert.equal(L.step(st, secs).stage, "s60");
  L.advance(st, secs, 90); L.advance(st, secs, 90);
  const up = L.advance(st, secs, 95);
  assert.match(up.text, /sang Câu 2/);
  assert.equal(L.step(st, secs).name, "Câu 2");
  /* to the join */
  for (let k = 0; k < 5; k++) L.advance(st, secs, 100);
  s = L.step(st, secs);
  assert.equal(s.unit.kind, "join"); assert.equal(s.stage, "s80"); assert.equal(s.from, 0); assert.equal(s.to, 8);
  assert.ok(L.progress(st, secs) > 30);
  L.goto(st, 6);
  s = L.step(st, secs); assert.equal(s.name, "Cả bài"); assert.equal(s.to, secs[3].end);
  assert.equal(L.advance(st, secs, 90).move, "done");
  assert.equal(L.step(st, secs), null); assert.equal(L.progress(st, secs), 100);
});
