// Cú must not be fooled: a move that is not the one asked for, or not held, does not count.
import test from "node:test";
import assert from "node:assert/strict";
import { PoseCore as P, KNContent as C } from "./helpers.mjs";
import { pose, stand, ASPECT } from "./ky-nang-poses.mjs";

const base = P.calibrate([stand(), stand(), stand()], ASPECT);
const A = (spec, o) => P.angles(P.fromAngles(spec, Object.assign({ aspect: ASPECT, T: 0.22 }, o)), ASPECT);
const ids = Object.keys(C.POSES);
/* how different two poses are for the arms (mean degrees) */
const gap = (a, b) => ["aL", "fL", "aR", "fR"].reduce((s, k) => s + P.diff(C.POSES[a][k], C.POSES[b][k]), 0) / 4;

test("dance: the right pose scores full marks", () => {
  for (const id of ids) assert.ok(P.poseScore(A(C.POSES[id]), id, C.POSES).score > 0.95, id);
});
test("dance: doing a clearly different pose earns no star (score under 0.35)", () => {
  const bad = [];
  for (const want of ids) for (const did of ids) {
    if (did === want || gap(want, did) < 25) continue;
    const s = P.poseScore(A(C.POSES[did]), want, C.POSES).score;
    if (s >= 0.35) bad.push(`${did} as ${want}: ${s.toFixed(2)}`);
  }
  assert.deepEqual(bad, []);
});
test("dance: 'Flap!' (wings) is not given for standing still, arms straight out, or one arm only", () => {
  const w = ang => P.poseScore(ang, "wings", C.POSES).score;
  assert.ok(w(A(C.POSES.stand)) < 0.2);
  assert.ok(w(A(C.POSES.out)) < 0.2);
  assert.ok(w(A({ aL: 45, fL: 45, aR: 8, fR: 8 })) < 0.35, "one wing only");
  assert.ok(w(A({ aL: 55, fL: 55, aR: 38, fR: 38 })) > 0.75, "a bit off is still fine");
});
test("dance: an arm Cú cannot see counts as wrong", () => {
  const ang = A(C.POSES.out); delete ang.aR; delete ang.fR;
  assert.ok(P.strict(ang, C.POSES.out).score < 0.6);
});
test("dance: one lucky frame does not count, a pose held 0.3 s does", () => {
  const s = P.sustain(300); let t = 0;
  s.push(t, 0.1); s.push(t += 50, 1); s.push(t += 50, 0.1); s.push(t += 50, 0.1); s.push(t += 50, 0.1); s.push(t += 50, 0.1); s.push(t += 50, 0.1);
  assert.ok(s.best < 0.2);
  for (let i = 0; i < 8; i++) s.push(t += 50, 0.9);
  assert.ok(s.best >= 0.89);
});
test("Cú bảo: no move is mistaken for another one", () => {
  const dets = [...new Set(C.MOVES.map(m => m.det))], family = new Set(["oneLeg", "leftLeg", "rightLeg"]), bad = [];
  for (const a of dets) for (const b of dets) {
    if (a === b || (family.has(a) && family.has(b))) continue;
    if (P.detect(pose(a), b, base)) bad.push(a + " seen as " + b);
  }
  assert.deepEqual(bad, []);
});
test("Cú bảo: hands on the head is not 'hands up', hands on the tummy is not 'clap'", () => {
  assert.ok(!P.detect(pose("head"), "handsUp", base));
  assert.ok(!P.detect(pose("tummy"), "clap", base));
});
