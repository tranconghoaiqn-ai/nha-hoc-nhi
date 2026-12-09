import test from "node:test";
import assert from "node:assert/strict";
import { PoseCore as P } from "./helpers.mjs";
import { stand, ASPECT } from "./ky-nang-poses.mjs";

const I = P.I;
const shift = (lm, dx, dy = 0, k = 1) => lm.map(p => ({ ...p, x: 0.5 + (p.x - 0.5) * k + dx, y: 0.5 + (p.y - 0.5) * k + dy }));

test("frameHint: a child standing in the middle is ok", () => {
  const h = P.frameHint(stand(), ASPECT);
  assert.equal(h.ok, true); assert.equal(h.key, "ok");
});
test("frameHint: nobody, no shoulders", () => {
  assert.equal(P.frameHint(null).key, "none");
  const lm = stand(); lm[I.shL] = { ...lm[I.shL], visibility: 0.1 };
  assert.equal(P.frameHint(lm).key, "none");
});
test("frameHint: feet cut off -> step back; portrait -> turn the device too", () => {
  const lm = shift(stand(), 0, 0.35);
  const h = P.frameHint(lm, ASPECT); assert.equal(h.ok, false); assert.equal(h.key, "back");
  assert.match(P.frameHint(lm, 0.75).vi, /Xoay máy nằm ngang/);
});
test("frameHint: small and far -> come closer (still ok)", () => {
  const h = P.frameHint(shift(stand(), 0, 0, 0.35), ASPECT);
  assert.equal(h.ok, true); assert.equal(h.key, "near");
});
test("frameHint: off to one side of the picture -> step back into the middle", () => {
  assert.equal(P.frameHint(shift(stand(), -0.3), ASPECT).key, "right");
  assert.equal(P.frameHint(shift(stand(), 0.3), ASPECT).key, "left");
});
