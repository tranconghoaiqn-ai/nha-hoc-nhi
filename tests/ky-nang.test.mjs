// Sân Kỹ Năng: body maths (angles, matching a dance pose, Simon Says moves seen from pretend children), the content
// (every move has a detector and English words, every dance pose exists, recipes are safe), and Cú's rules for one child.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PoseCore as P, KNContent as C, KNCourse as Co } from "./helpers.mjs";
import { pose, stand, ASPECT } from "./ky-nang-poses.mjs";

const base = P.calibrate([stand(), stand(), stand()], ASPECT);

test("segment angles come back from a pose built from them, at any picture shape", () => {
  for (const aspect of [1, 4 / 3, 16 / 9]) {
    for (const name of Object.keys(C.POSES)) {
      const want = C.POSES[name], got = P.angles(P.fromAngles(want, { aspect }), aspect);
      for (const s of Object.keys(want)) assert.ok(P.diff(got[s], want[s]) < 0.5, name + " " + s + " " + got[s]);
      assert.ok(P.match(got, want).score > 0.99);
    }
  }
});
test("matching: the same pose scores 1, a different one low, and the tip names the arm to raise", () => {
  const up = P.angles(P.fromAngles(C.POSES.up)), down = P.angles(P.fromAngles(C.POSES.stand));
  assert.ok(P.match(down, C.POSES.up).score < 0.1);
  const half = P.angles(P.fromAngles({ aL: 165, fL: 172, aR: 90, fR: 90 }));
  const m = P.match(half, C.POSES.up);
  assert.ok(m.score > 0.4 && m.score < 0.9);
  assert.ok(m.worst === "aR" || m.worst === "fR");
  assert.match(P.tip(m.worst, m.off), /bên phải màn hình giơ cao hơn/);
  assert.ok(P.match(up, C.POSES.up).score > 0.999);
});
test("whole body: seen when head and feet are in the picture, not when the feet are cut off", () => {
  assert.ok(P.wholeBody(stand()));
  const cut = P.fromAngles({}, { cy: 0.85, aspect: ASPECT }); assert.ok(!P.wholeBody(cut));
});
test("every Simon Says move is seen on a child doing it, and not on a child standing still", () => {
  const dets = [...new Set(C.MOVES.map(m => m.det))];
  for (const d of dets) {
    assert.ok(P.detect(pose(d), d, base), d + " not seen");
    assert.ok(!P.detect(stand(), d, base), d + " seen on a child standing still");
  }
  assert.ok(!P.detect(pose("rightUp"), "leftUp", base) && !P.detect(pose("leftLeg"), "rightLeg", base), "left and right are not mixed up");
});
test("holding a move: counted after 300 ms, 'jump three times' needs three jumps", () => {
  const h = P.holder("handsUp", base); let t = 0;
  assert.equal(h.push(pose("handsUp"), t), false); t += 100;
  assert.equal(h.push(pose("handsUp"), t), false); t += 150;
  assert.equal(h.push(pose("handsUp"), t), false); t += 60;
  assert.equal(h.push(pose("handsUp"), t), true);
  const j = P.holder("jump", base, { hold: 60, count: 3 }); t = 0; let done = false;
  for (let k = 0; k < 3; k++) { for (let i = 0; i < 4; i++) { done = j.push(pose("jump"), t += 40); } for (let i = 0; i < 5; i++) j.push(stand(), t += 40); }
  assert.ok(done || j.times === 3); assert.equal(j.times, 3);
});
test("waving a hand above the shoulder turns the page; a still raised hand does not", () => {
  const w = P.waver(); let t = 0, hit = false;
  for (let i = 0; i < 4 && !hit; i++) for (const x of [-0.6, 0.6]) { const lm = stand(); const wr = Object.assign({}, lm[P.I.wrR]); lm[P.I.wrR] = Object.assign(wr, { x: 0.5 + x * 0.22 / ASPECT, y: 0.2 }); hit = hit || w.push(lm, t += 200, ASPECT); }
  assert.ok(hit);
  const w2 = P.waver(); let t2 = 0, hit2 = false;
  for (let i = 0; i < 12; i++) hit2 = hit2 || w2.push(pose("handsUp"), t2 += 150, ASPECT);
  assert.ok(!hit2);
});
test("content: moves have detectors and known words; levels use known moves; dance poses exist; words are complete", () => {
  for (const m of C.MOVES) { assert.ok(P.DETECT[m.det], m.id); for (const w of m.words) assert.ok(C.WORDS[w], m.id + " " + w); }
  for (const L of C.SIMON) for (const id of L.moves) assert.ok(C.move(id), L.lv + " " + id);
  for (const d of C.DANCES) { assert.equal(d.phrases.length, 4); for (const p of d.phrases) { assert.equal(p.moves.reduce((a, m) => a + m.beats, 0), 8); for (const m of p.moves) { assert.ok(C.POSES[m.pose], m.pose); for (const w of m.words) assert.ok(C.WORDS[w], w); } } }
  for (const [k, w] of Object.entries(C.WORDS)) assert.ok(w.en && w.vi && w.emoji && w.topic, k);
});
test("recipes: hand washing first, steps with a knife are for a grown-up, every word known, the pretend kitchen asks for each ingredient", () => {
  for (const r of C.RECIPES) {
    assert.equal(r.steps[0].words.includes("wash"), true, r.id);
    for (const s of r.steps) { if (/knife|Cut /i.test(s.en)) assert.ok(s.grown, r.id + ": " + s.en); for (const w of s.words) assert.ok(C.WORDS[w], r.id + " " + w); }
    for (const i of r.ing) assert.ok(C.WORDS[i.w], i.w);
    for (const t of r.tools) assert.ok(C.WORDS[t], t);
    const p = C.pretend(r, () => 0.3);
    assert.equal(p.asks.length, r.ing.length); assert.equal(p.tiles.length, r.ing.length + 2);
    assert.match(p.asks[0].en, /^Put the .+ in the (bowl|cup|plate)\.$/);
  }
});
test("a Simon Says round: right length, no move twice in a row, the first one always 'Cú says', level 1 has no tricks", () => {
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const L of C.SIMON) for (let k = 0; k < 20; k++) {
    const r = C.simonRound(L.lv, rnd);
    assert.equal(r.length, L.n); assert.ok(r[0].says);
    for (let i = 1; i < r.length; i++) assert.notEqual(r[i].move, r[i - 1].move);
    assert.equal(r.filter(x => !x.says).length, Math.round(L.n * L.trick));
  }
});
test("Cú's rules: stars, opening levels and dances, words learned on two days, the hub summary and the AI brief (no name)", () => {
  const k = Co.newKid("Bin"), day = 864e5, t0 = Date.UTC(2026, 11, 9, 3);
  assert.equal(Co.recommend(k, t0).kind, "simon");
  assert.ok(Co.simonOpen(k, 1) && !Co.simonOpen(k, 2));
  const res = ids => ids.map(([move, ok]) => ({ move, says: true, ok }));
  let r = Co.simonDone(k, 1, res([["handsUp", 1], ["nose", 1], ["head", 1], ["clap", 1], ["jump", 0], ["tummy", 1]]), t0);
  assert.equal(r.stars, 2); assert.equal(r.opened, 2); assert.ok(Co.simonOpen(k, 2));
  assert.equal(k.stars, 2);
  assert.equal(Co.learned(k, "nose"), false, "one day is not enough");
  Co.simonDone(k, 1, res([["nose", 1]]), t0 + day);
  assert.equal(Co.learned(k, "nose"), true);
  assert.deepEqual(Co.simonWeak(k), ["jump"]);
  /* the dance: phrases need a star each before the whole dance, the next dance needs 2 stars on the whole one */
  assert.ok(Co.danceOpen(k, "animals") && !Co.danceOpen(k, "robot") && !Co.fullOpen(k, "animals"));
  for (let i = 0; i < 4; i++) Co.danceDone(k, "animals", i, 0.65, ["bird"], t0);
  assert.ok(Co.fullOpen(k, "animals"));
  assert.equal(Co.danceDone(k, "animals", "full", 0.8, [], t0).stars, 3);
  assert.ok(Co.danceOpen(k, "robot"));
  assert.equal(Co.danceDone(k, "robot", 0, null, [], t0).stars, 0, "no camera: played, no stars");
  /* the kitchen */
  assert.equal(Co.recommend(k, t0).kind, "cook");
  assert.equal(Co.pretendDone(k, "fruit-salad", [{ w: "banana", ok: true }, { w: "apple", ok: false }], t0).stars, 1);
  assert.equal(Co.cooked(k, "fruit-salad", ["banana"], t0).first, true);
  assert.equal(Co.cooked(k, "fruit-salad", [], t0).first, false);
  Co.addTime(k, 300, t0);
  const s = Co.summary("cBin", k, t0);
  assert.equal(s.minutesToday, 5); assert.equal(s.total, Co.TOTAL); assert.equal(s.total, 5 + 15 + 5 + 3 + 5 + 2 + 4 + 1 + 3 + 4 + 6 + 1 + 5 + 3 + 1 + 3);
  assert.ok(s.done >= 1 + 5 + 1); assert.match(s.label, /Thuộc \d+ từ tiếng Anh · 1 món đã nấu/);
  const ctx = Co.context(k, t0);
  assert.equal(ctx.game, "ky-nang"); assert.ok(ctx.wordsLearned.includes("nose")); assert.ok(!JSON.stringify(ctx).includes("Bin"));
});
