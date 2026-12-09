// Sân Kỹ Năng, đợt 3: content (words known, tracing score, tunes) and Cú's rules for the hunt, self care, drawing,
// feelings, experiments and music.
import { test } from "node:test";
import assert from "node:assert/strict";
import { KNContent as C, KNContent3 as C3, KNCourse as Co } from "./helpers.mjs";

const known = w => assert.ok(C.WORDS[w], "unknown word " + w);

test("wave 3 content: every word known, one right feeling per scene, experiments complete", () => {
  for (const L of C3.HUNT) L.items.forEach(known);
  for (const c of C3.CARE) for (const s of c.steps) s.words.forEach(known);
  for (const [w] of C3.PALETTE) known(w);
  for (const s of C3.SHAPES) known(s.word);
  for (const d of C3.DRAW) d.words.forEach(known);
  C3.FEELS.forEach(known);
  for (const f of C3.FEEL_SCENES) { assert.ok(C3.FEELS.includes(f.answer), f.id); f.words.forEach(known); }
  for (const e of C3.SCI) { e.words.forEach(known); assert.ok(e.why && e.need); if (e.kind === "sort") e.items.forEach(([w, r]) => { known(w); assert.ok(e.options.includes(r)); }); if (e.kind === "pick") assert.ok(e.options.includes(e.answer)); }
  for (const [w] of C3.NOTES) known(w);
  const r = C3.huntRound(3); assert.equal(r.length, 5); assert.equal(new Set(r.map(x => x.w)).size, 5);
  assert.ok(C3.huntRound(1).every(x => /^Find something /.test(x.en)));
});

test("tracing: the shape itself scores near 1, a scribble in a corner scores low", () => {
  for (const s of C3.SHAPES) {
    const good = C3.traceScore(s.id, C3.along(s.path, 0.01));
    assert.ok(good.cover > 0.95 && good.score > 0.9, s.id + " " + JSON.stringify(good));
    const bad = C3.traceScore(s.id, [[0.02, 0.02], [0.05, 0.03], [0.03, 0.06]]);
    assert.ok(bad.score < 0.4, s.id + " bad " + bad.score);
  }
});

test("tunes stay in range and have the right length", () => {
  for (const L of C3.MLEVELS) for (let i = 0; i < 50; i++) { const t = C3.tune(L.n, Math.random, L.span); assert.equal(t.length, L.n); assert.ok(t.every(x => x >= 0 && x < L.span)); }
});

test("Cú's rules for wave 3", () => {
  const k = Co.newKid("Su"), t0 = Date.UTC(2026, 11, 9, 3), day = 864e5;
  assert.ok(Co.huntOpen(k, 1) && !Co.huntOpen(k, 2));
  assert.equal(Co.huntDone(k, 1, [1, 1, 1, 1, 0].map((ok, i) => ({ w: ["red", "blue", "green", "pink", "white"][i], ok: !!ok })), t0).opened, 2);
  let st = k.stars;
  let r = Co.careDone(k, "hands", t0); assert.ok(r.first); assert.equal(k.stars, st + 3);
  assert.ok(Co.careDone(k, "hands", t0).again);
  r = Co.careDone(k, "hands", t0 + day); assert.equal(r.streak, 2); assert.equal(k.stars, st + 4);
  assert.equal(Co.shapeDone(k, "circle", 0.85, t0).stars, 3);
  assert.equal(Co.artSave(k, "data:image/jpeg;base64,AAAA", "Draw a red apple.", t0).first, true);
  assert.equal(Co.artSave(k, "javascript:alert(1)", "", t0).saved, false);
  for (let i = 0; i < 8; i++) Co.artSave(k, "data:image/jpeg;base64,BB", "", t0);
  assert.equal(k.gallery.length, 6);
  assert.equal(Co.feelDone(k, [{ id: "gift", ok: true }, { id: "dark", ok: true }], t0).stars, 3);
  assert.ok(Co.feelToday(k, "happy", t0).ok); assert.ok(!Co.feelToday(k, "hungry", t0).ok);
  st = k.stars; assert.ok(Co.sciDone(k, "float", { guess: { leaf: "float" } }, t0).first); assert.equal(k.stars, st + 3);
  assert.ok(!Co.sciDone(k, "float", null, t0).first);
  assert.equal(Co.echoDone(k, 1, [1, 1, 1, 1, 1].map(ok => ({ ok: !!ok })), t0).opened, 2);
  assert.equal(Co.clapDone(k, 0.75, t0).stars, 2); assert.equal(Co.clapDone(k, null, t0).stars, 0);
  const ctx = Co.context(k, t0);
  assert.equal(ctx.feelToday, "happy"); assert.equal(ctx.drawings, 6); assert.deepEqual(ctx.experiments, ["float"]); assert.ok(!JSON.stringify(ctx).includes("data:image"));
  assert.ok(Co.summary("cSu", k, t0).done >= 1 + 1 + 1 + 1 + 1 + 1 + 1);
});
