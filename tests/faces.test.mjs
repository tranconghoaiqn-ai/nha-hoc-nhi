// Face matching rules (no camera here: descriptors are made-up 128-number vectors).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Faces } from "./helpers.mjs";

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
const unit = v => { const n = Math.hypot(...v); return v.map(x => x / n); };
const face = () => unit(Array.from({ length: 128 }, rnd));
/* the same face, a bit different (another frame): distance about `d` */
const near = (v, d) => { const n = unit(Array.from({ length: 128 }, rnd)); return v.map((x, i) => x + n[i] * d); };

const bin = face(), na = face();
const enrolled = { bin: [bin, near(bin, 0.2)], na: [na, near(na, 0.2)] };

test("a face close to one child, far from the others, is that child", () => {
  assert.equal(Faces.decide(near(bin, 0.25), enrolled).id, "bin");
  assert.equal(Faces.decide(near(na, 0.3), enrolled).id, "na");
});
test("a stranger is nobody, and is never turned into a new child", () => {
  const r = Faces.decide(face(), enrolled);
  assert.equal(r.id, null); assert.equal(r.why, "unknown");
});
test("two children who look alike: when the best is not clearly better, the owl is unsure", () => {
  const twin = near(bin, 0.12);
  const r = Faces.decide(near(bin, 0.1), { bin: [bin], twin: [twin] });
  assert.equal(r.id, null); assert.equal(r.why, "unsure");
});
test("nobody enrolled", () => assert.equal(Faces.decide(bin, {}).why, "nobody-enrolled"));

test("a name only after 3 of the last 4 frames agree; a frame naming someone else must leave the window first", () => {
  const v = Faces.Vote();
  assert.equal(v.push({ id: "bin" }).state, "almost");
  assert.equal(v.push(null).state, "looking");
  assert.equal(v.push({ id: "bin" }).state, "almost");
  assert.deepEqual(v.push({ id: "bin" }), { state: "known", id: "bin" });
  const w = Faces.Vote();
  w.push({ id: "bin" }); w.push({ id: "na" }); w.push({ id: "bin" });
  assert.notEqual(w.push({ id: "bin" }).state, "known", "a frame that named someone else is still in the window");
  assert.notEqual(w.push({ id: "bin" }).state, "known");
  assert.equal(w.push({ id: "bin" }).state, "known", "once it has left the last 4 frames");
});
test("a face that keeps not matching becomes a stranger after 8 frames", () => {
  const v = Faces.Vote(); let s;
  for (let i = 0; i < 8; i++) s = v.push({ id: null, why: "unknown" });
  assert.equal(s.state, "stranger");
});

test("enrolment: shots of one face are consistent; a swap in the middle is caught", () => {
  assert.ok(Faces.consistent([bin, near(bin, 0.2), near(bin, 0.25)]));
  assert.equal(Faces.consistent([bin, near(bin, 0.2), na]), false);
});
test("enrolment: a face already on another child's profile is reported (one child, one profile)", () => {
  assert.equal(Faces.duplicateOf([near(bin, 0.2), near(bin, 0.22)], enrolled, "new"), "bin");
  assert.equal(Faces.duplicateOf([near(bin, 0.2)], enrolled, "bin"), null, "re-enrolling the same child is fine");
  assert.equal(Faces.duplicateOf([face()], enrolled, "new"), null);
});
test("kept samples: newest 12, rounded, plain arrays", () => {
  const m = Faces.merge(Array.from({ length: 10 }, () => face()), [new Float32Array(bin), near(bin, 0.1), near(bin, 0.1)]);
  assert.equal(m.length, Faces.KEEP); assert.ok(Array.isArray(m[11]) && Faces.valid(m[11]));
  assert.ok(Faces.distance(m[9], bin) < 1e-4);
});
