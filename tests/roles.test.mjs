// What the role review found (a parent, a child of 4, a child of 8): old numbers, a deleted child, faster levels.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { Family, Sensei, CATALOG } from "./helpers.mjs";
const require = createRequire(import.meta.url);
const PlayData = require("../app/js/core/play-data.js"), S = require("../app/games/sudoku/sudoku-core.js"), Course = require("../app/games/kit/course.js");
const DAY = 864e5;

test("a summary of another day is not shown as today's", () => {
  const f = Family.newFamily(), now = new Date(2026, 5, 10, 12).getTime(), c = Family.addChild(f, { name: "Bin", games: ["sudoku"] });
  const put = at => Family.putSummary(f, "sudoku", { childId: c.id, name: "Bin", minutesToday: 9, minutesWeek: 30, streak: 4, done: 1, total: 10, label: "x", next: "", weak: [] }, at);
  put(now); assert.equal(Family.summary(f, "sudoku", c.id, now).minutesToday, 9);
  put(now - DAY); let s = Family.summary(f, "sudoku", c.id, now); assert.deepEqual([s.minutesToday, s.minutesWeek, s.streak], [0, 30, 4]);
  put(now - 2 * DAY); s = Family.summary(f, "sudoku", c.id, now); assert.deepEqual([s.minutesToday, s.streak], [0, 0]);
  put(now - 8 * DAY); assert.equal(Family.summary(f, "sudoku", c.id, now).minutesWeek, 0);
  assert.equal(f.summaries.sudoku[c.id].minutesToday, 9, "the record itself is not changed");
});
test("a restored file keeps this device's PIN", () => {
  const f = Family.newFamily(); f.pin = { salt: "a", hash: "file" }; Family.addChild(f, { name: "Bin" });
  const d = JSON.parse(JSON.stringify(f));
  assert.equal(Family.fromBackup(JSON.parse(JSON.stringify(d)), { salt: "b", hash: "here" }).pin.hash, "here");
  assert.equal(Family.fromBackup(d, null).pin.hash, "file");
});
test("a deleted child leaves nothing in the games; the others stay", () => {
  const box = new Map([["sudokuNhi.v1", JSON.stringify({ kids: { a: { stars: 1 }, b: { stars: 2 } }, pics: { a: false } })], ["kana-nhi-v1", JSON.stringify({ v: 1, cur: "p1", profiles: [{ id: "p1", childId: "a" }, { id: "p2", childId: "b" }] })]]);
  PlayData.drop({ get: k => box.get(k) || null, set: (k, v) => { box.set(k, v); } }, "a");
  assert.deepEqual(JSON.parse(box.get("sudokuNhi.v1")), { kids: { b: { stars: 2 } }, pics: {} });
  assert.deepEqual(JSON.parse(box.get("kana-nhi-v1")), { v: 1, cur: null, profiles: [{ id: "p2", childId: "b" }] });
});
test("Cú suggests a game for the child's age first", () => {
  const f = Family.newFamily(), c = Family.addChild(f, { name: "Bo", age: 4, games: ["co-tuong", "ky-nang"] });
  assert.equal(Sensei.pick(Sensei.context(f, c, CATALOG.GAMES)).id, "ky-nang");
});
test("no waiting for a child who can: one clean Sudoku passes the level; from 7 the first computer level is open", () => {
  const k = S.newKid(); S.win(k, "4a", { hints: 1 }); assert.equal(S.unlocked(k), 0); S.win(k, "4a"); assert.equal(S.unlocked(k), 1);
  const C = Course.create({ stages: [{ id: "s1", title: "", icon: "", lessons: [{ id: "l1", title: "l1", ex: [{}] }] }], levels: [{ id: 1, name: "Gà" }, { id: 2, name: "Vịt" }], game: "x" });
  const y = C.newKid(); assert.equal(C.cpuOpen(y, 1), false); y.age = 8; assert.equal(C.cpuOpen(y, 1), true); assert.equal(C.cpuOpen(y, 2), false);
  assert.equal(C.recommend(y).kind, "lesson", "Cú still starts with the lessons");
});
