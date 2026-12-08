// The learning path shared by the board games: stars, opening lessons and computer levels, review, Cú's suggestion,
// the level that follows the child, and the summary sent to the hub.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Course, XQLessons, XQAI } from "./helpers.mjs";
const C = Course.create({ stages: XQLessons.STAGES, levels: XQAI.LEVELS, game: "Cờ tướng" });
const DAY = 864e5;
const finish = (k, L, opt, now) => L.ex.forEach((_, i) => C.solve(k, L.id, i, opt, now));

test("stars, lessons open in order, level 1 opens after stage 1", () => {
  const k = C.newKid("Bin"), now = Date.now();
  assert.ok(C.open(k, C.lessons[0].id) && !C.open(k, C.lessons[1].id));
  assert.equal(C.solve(k, C.lessons[0].id, 0, {}, now), 3);
  assert.equal(C.solve(k, C.lessons[0].id, 1, { mistakes: 1 }, now), 2);
  assert.ok(C.done(k, C.lessons[0].id) && C.open(k, C.lessons[1].id));
  assert.equal(C.lessonStars(k, C.lessons[0].id), 3);
  assert.ok(!C.cpuOpen(k, 1));
  for (const L of C.stages[0].lessons) finish(k, L, {}, now);
  assert.ok(C.cpuOpen(k, 1) && !C.cpuOpen(k, 2));
});
test("Cú's suggestion: next lesson, a game after two lessons today, a review two days later", () => {
  const k = C.newKid(), t0 = Date.now() - 10 * DAY;
  assert.equal(C.recommend(k, t0).kind, "lesson");
  for (const L of C.stages[0].lessons) finish(k, L, {}, t0);
  const r = C.recommend(k, t0);
  assert.equal(r.kind, "cpu"); assert.equal(r.level, 1);
  assert.equal(C.recommend(k, t0 + DAY).kind, "lesson");
  finish(k, C.stages[1].lessons[0], { mistakes: 3, hints: 2 }, t0 + DAY);
  assert.equal(C.recommend(k, t0 + 2 * DAY).kind, "lesson");
  const rv = C.recommend(k, t0 + 3 * DAY + 1000);
  assert.equal(rv.kind, "review"); assert.equal(rv.id, C.stages[1].lessons[0].id);
  assert.deepEqual(C.weak(k), [C.stages[1].lessons[0].title]);
});
test("the computer level follows the child: 2 wins up, 3 losses down; unlocks by winning", () => {
  const k = C.newKid(), now = Date.now();
  for (const L of C.stages[0].lessons) finish(k, L, {}, now);
  C.recordGame(k, 1, "win"); assert.ok(C.cpuOpen(k, 2));
  assert.deepEqual([C.recordGame(k, 1, "win").why, C.advise(k).level], ["up", 2]);
  C.recordGame(k, 2, "loss"); C.recordGame(k, 2, "loss");
  assert.equal(C.advise(k).why, "same");
  assert.deepEqual([C.recordGame(k, 2, "loss").why, C.advise(k).level], ["down", 1]);
});
test("summary for the hub: lessons + levels beaten, next step, weak lessons", () => {
  const k = C.newKid("Na"), now = Date.now();
  finish(k, C.lessons[0], {}, now); C.addTime(k, 120, now);
  const s = C.summary("c1", k, now);
  assert.equal(s.childId, "c1"); assert.equal(s.done, 1); assert.equal(s.total, C.lessons.length + 8);
  assert.match(s.label, /^Học 1\/15 bài/); assert.match(s.next, /^Bài /); assert.equal(s.minutesToday, 2); assert.equal(s.streak, 1);
  assert.ok(!JSON.stringify(C.context(k, now)).includes("Na"));
});
