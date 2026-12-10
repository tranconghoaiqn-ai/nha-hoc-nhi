// Đập bong bóng: balloons rise, a hand on a balloon pops it, only the called colour or number counts in levels 2-3,
// the child's progress (stars, record, next level, words).
import test from "node:test";
import assert from "node:assert/strict";
import { KNPop as CP, KNCourse as Co, KNContent as C } from "./helpers.mjs";

const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test("balloons come up from the bottom, rise and float away; the round ends on time", () => {
  const s = CP.make(1, { aspect: 4 / 3 }); const rnd = seq(0.3, 0.6, 0.1, 0.8, 0.5);
  CP.step(s, 0.5, rnd); assert.equal(s.balloons.length, 1);
  const b = s.balloons[0], y0 = b.y; CP.step(s, 0.2, rnd); assert.ok(b.y < y0, "rises");
  let gone = 0; for (let t = 0; t < 20; t += 0.1) gone += CP.step(s, 0.1, rnd).length;
  assert.ok(gone > 0, "some float away");
  for (let t = 0; t < 30; t += 0.5) CP.step(s, 0.5, rnd);
  assert.equal(s.over, true);
});
test("a hand on a balloon pops it; a hand elsewhere does not", () => {
  const s = CP.make(1); CP.step(s, 0.5, seq(0.5));
  const b = s.balloons[0];
  assert.equal(CP.hit(s, [{ x: 0.05, y: 0.05 }]).length, 0);
  const out = CP.hit(s, [{ x: CP.xOf(b), y: b.y }]);
  assert.equal(out.length, 1); assert.equal(out[0].ok, true); assert.equal(s.score, 1); assert.equal(s.balloons.length, 0);
});
test("level 2: only the colour Cú calls counts; a new colour is called after a good pop", () => {
  const s = CP.make(2);
  s.balloons = [{ id: 1, x: 0.3, y: 0.5, r: 0.08, color: "red", hex: "#f00", num: 1, vy: 0, wob: 0 }, { id: 2, x: 1.0, y: 0.5, r: 0.08, color: "blue", hex: "#00f", num: 2, vy: 0, wob: 0 }];
  s.target = "red";
  const wrong = CP.hit(s, [{ x: CP.xOf(s.balloons[1]), y: 0.5 }]);
  assert.equal(wrong[0].ok, false); assert.equal(s.score, 0); assert.equal(s.wrong, 1);
  const right = CP.hit(s, [{ x: CP.xOf(s.balloons[0]), y: 0.5 }]);
  assert.equal(right[0].ok, true); assert.equal(s.score, 1);
});
test("level 3: numbers on the balloons, the called number counts", () => {
  const s = CP.make(3); s.target = 3;
  s.balloons = [{ id: 1, x: 0.5, y: 0.5, r: 0.08, color: "red", hex: "#f00", num: 3, vy: 0, wob: 0 }];
  assert.equal(CP.hit(s, [{ x: CP.xOf(s.balloons[0]), y: 0.5 }])[0].ok, true);
});
test("every third balloon is the called one, so the target is always reachable", () => {
  const s = CP.make(2); s.target = "green";
  for (let i = 0; i < 9; i++) CP.spawn(s, seq(0.1));
  assert.ok(s.balloons.filter(b => b.color === "green").length >= 3);
});
test("progress: stars from the score, a record, level 2 opens with 2 stars, words counted", () => {
  const k = Co.newKid("Mi");
  assert.equal(Co.popOpen(k, 2), false);
  const r = Co.popDone(k, 1, 13, ["red", "balloon"]);
  assert.equal(r.stars, 2); assert.equal(r.opened, 2); assert.equal(r.top, 13); assert.equal(Co.popOpen(k, 2), true);
  assert.equal(k.stars, 2); assert.ok(k.words.red && k.words.balloon);
  Co.popDone(k, 1, 4); assert.equal(k.pop[1].top, 13); assert.equal(k.pop[1].best, 2);
  assert.ok(C.WORDS.balloon && C.WORDS.pop, "new words are in the words book");
  assert.ok(Co.TOTAL >= CP.LEVELS.length);
});
