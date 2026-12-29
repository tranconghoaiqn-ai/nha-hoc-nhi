// What a child learnt inside the games, carried between two devices (core/play-data.js): each "device" is a small storage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PlayData } from "./helpers.mjs";

const dev = (init = {}) => { const m = new Map(Object.entries(init).map(([k, v]) => [k, JSON.stringify(v)])); return { get: k => m.has(k) ? m.get(k) : null, set: (k, v) => { m.set(k, v); return true; }, json: k => JSON.parse(m.get(k)) }; };
const SUDOKU = "sudokuNhi.v1", XQ = "coTuongNhi.v1", KN = "kyNang.v1", KANA = "kana-nhi-v1";
const cp = o => JSON.parse(JSON.stringify(o));

test("a second device gets the child's lessons, and what both did since adds up", () => {
  const a = dev({ [XQ]: { kids: { c1: { stars: 5, lessons: { l1: { stars: 3 } }, cpu: { 1: { w: 2, l: 1 } }, days: { "2026-12-20": 600 } } } } }), b = dev();
  let cloud = PlayData.round(a, ["c1"], null, null).play;
  const got = PlayData.round(b, ["c1"], cloud, null);
  assert.deepEqual(got.changed, ["co-tuong"]);
  assert.deepEqual(b.json(XQ).kids.c1, a.json(XQ).kids.c1);
  const base = cp(cloud);
  /* both play: a wins one more, b wins two more and learns a lesson */
  let d = a.json(XQ); d.kids.c1.cpu[1].w = 3; a.set(XQ, JSON.stringify(d));
  d = b.json(XQ); d.kids.c1.cpu[1].w = 4; d.kids.c1.lessons.l2 = { stars: 1 }; b.set(XQ, JSON.stringify(d));
  cloud = PlayData.round(a, ["c1"], cloud, base).play;
  cloud = PlayData.round(b, ["c1"], cloud, base).play;
  assert.equal(b.json(XQ).kids.c1.cpu[1].w, 5);
  PlayData.round(a, ["c1"], cloud, cloud);
  assert.equal(a.json(XQ).kids.c1.lessons.l2.stars, 1);
  /* nothing new: nothing changes, nothing is counted twice */
  const again = PlayData.round(b, ["c1"], cloud, cloud);
  assert.deepEqual(again.changed, []); assert.deepEqual(again.play, cloud);
});

test("a lost race: reading the newer row again does not count this device's games twice", () => {
  const base = { "co-tuong": { c1: { cpu: { 1: { w: 2 } } } } }, row1 = { "co-tuong": { c1: { cpu: { 1: { w: 3 } }, days: { d1: 60 } } } }, row2 = { "co-tuong": { c1: { cpu: { 1: { w: 4 } }, days: { d1: 90 } } } };
  const a = dev({ [XQ]: { kids: { c1: { cpu: { 1: { w: 3 } } } } } });
  PlayData.round(a, ["c1"], row1, base);                                  // 2 +1 here +1 there
  assert.equal(a.json(XQ).kids.c1.cpu[1].w, 4);
  assert.equal(PlayData.round(a, ["c1"], row2, row1).play["co-tuong"].c1.cpu[1].w, 5);
});

test("a game on screen is left alone and the cloud's copy goes back as it was", () => {
  const a = dev({ [SUDOKU]: { kids: { c1: { stars: 1 } } } }), cloud = { sudoku: { c1: { stars: 9 } } };
  const r = PlayData.round(a, ["c1"], cloud, null, g => g === "sudoku");
  assert.deepEqual(r.held, ["sudoku"]); assert.deepEqual(r.play, cloud); assert.equal(a.json(SUDOKU).kids.c1.stars, 1);
});

test("best time is the shorter one; an unfinished game follows the side that changed it, also when it is over", () => {
  assert.equal(PlayData.mergeKid({ best: { a: 90 } }, { best: { a: 70 } }, { best: { a: 95 } }, "sudoku").best.a, 70);
  const cur = { at: 5, lv: 2, moves: ["a", "b"] };
  assert.deepEqual(PlayData.mergeKid({ cur }, { cur: { at: 9 } }, { cur }, "co-tuong").cur, { at: 9 });
  assert.deepEqual(PlayData.mergeKid({ cur: { at: 9 } }, { cur }, { cur }, "co-tuong").cur, { at: 9 });
});

test("drawings stay on their device; other children's records are not sent", () => {
  const a = dev({ [KN]: { kids: { c1: { stars: 2, gallery: ["data:x"] }, old: { stars: 7 } } } });
  const r = PlayData.round(a, ["c1"], { "ky-nang": { c1: { stars: 4 } } }, null);
  assert.ok(!JSON.stringify(r.play).includes("data:x")); assert.equal(r.play["ky-nang"].old, undefined);
  assert.deepEqual(a.json(KN).kids.c1, { stars: 4, gallery: ["data:x"] });
});

test("Kana Nhí: profiles are found by child, keep their own id, and a renamed child keeps the record", () => {
  const prof = { id: "p1", childId: "tmp", name: "Bin", chars: { a: { stars: 2, box: 3, due: 10, last: 10, strokeErr: {} } }, days: {}, log: [] };
  const a = dev({ [KANA]: { v: 1, profiles: [prof], cur: "p1" } });
  PlayData.rename(a, { tmp: "c1" });
  assert.equal(a.json(KANA).profiles[0].childId, "c1");
  PlayData.round(a, ["c1"], { "kana-nhi": { c1: { childId: "c1", name: "Bin", chars: { a: { stars: 1, box: 1, due: 30, last: 20, strokeErr: {} }, i: { stars: 1 } }, days: {}, log: [] } } }, null);
  const p = a.json(KANA).profiles; assert.equal(p.length, 1); assert.equal(p[0].id, "p1");
  assert.equal(p[0].chars.i.stars, 1); assert.equal(p[0].chars.a.box, 1, "the later practice decides when the letter comes back");
});

test("the record stays small enough for the cloud row; the backup brings progress back without lowering it", () => {
  const log = Array.from({ length: 300 }, (_, i) => ({ t: i, x: "y".repeat(50) }));
  const small = PlayData.fit({ "kana-nhi": { c1: { log }, c2: { log } }, sudoku: { c1: { stars: 1 } } }, 12000);
  assert.ok(JSON.stringify(small).length <= 12000); assert.equal(small.sudoku.c1.stars, 1);
  const a = dev({ [SUDOKU]: { kids: { c1: { stars: 6 } } } }), file = PlayData.backup(a, ["c1"]);
  const b = dev({ [SUDOKU]: { kids: { c1: { stars: 8, levels: { a: 1 } } } } });
  PlayData.restore(b, ["c1"], file); assert.equal(b.json(SUDOKU).kids.c1.stars, 8);
  const c = dev(); PlayData.restore(c, ["c1"], file); assert.equal(c.json(SUDOKU).kids.c1.stars, 6);
});
