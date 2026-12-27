// Guitar AI Tutor 0.20: Cú does not decide a song's style from its chords, and automatic variations keep the
// strumming hand a pendulum (down on the beat, up on the "and").
import test from "node:test";
import assert from "node:assert/strict";
import { GSheet as S, GVary as V, GCoach as C } from "./helpers.mjs";

test("0.20: a style from chords is only a weak hint, and gives no tempo", () => {
  const minor = S.analyse("[Am]a [C]b [G]c [Em]d [Am]e");
  assert.equal(minor.style, null, "a minor song is not called Slow rock any more");
  assert.equal(minor.bpm, null);
  const hint = S.analyse("[C]a [G]b [Am]c [F]d");
  assert.equal(hint.style.name, "Ballad"); assert.equal(hint.style.sure, false); assert.equal(hint.bpm, null);
  const page = S.analyse("[C]a [G]b", { style: "Valse" });
  assert.equal(page.style.sure, true); assert.equal(page.bpm, 120, "a style the page names brings its usual tempo");
  /* the plan asks to choose the style by ear, and says the chords alone cannot tell */
  const plan = C.songPlan({ id: "x", title: "x", kind: "song", links: [], styles: [], sheet: "[C]a [G]b [Am]c [F]d" }, C.newProg(), []);
  assert.match(plan.steps[0].why, /hợp âm không nói được/);
});

test("0.20: automatic variations never turn the strumming hand round", () => {
  for (const base of ["X - X L - L X L", "X L X L X L X L", "X - L X - L X L", "B - X L Đ - X L"])
    for (let seed = 1; seed < 300; seed++) for (const lv of [1, 2, 3]) {
      const t = V.vary(base, 4, 2, lv, seed).split(" "), b = base.split(" ");
      /* a down stroke on an "and", or an up stroke on a beat, only where the style itself has one */
      t.forEach((x, k) => {
        assert.ok(!(x === "X" && k % 2 && b[k % 8] !== "X"), base + " " + lv + " #" + seed + ": down on an and");
        assert.ok(!(x === "L" && k % 2 === 0 && b[k % 8] !== "L"), base + " " + lv + " #" + seed + ": up on a beat");
      });
    }
});

test("0.21: how long a chord lasts comes from the words sung on it (a guess), a chord-only line is one bar", () => {
  const a = S.analyse("Phiên khúc:\n[Am]Chiều nay mưa rơi trên [Em]phố vắng em ơi\n[F]Ai về [G]đâu\n[C]Mình em đứng [E7]đây chờ người trong mưa lạnh lùng\nĐiệp khúc:\n[Am] [Dm] [E7] [Am]");
  const [v, c] = a.sections;
  assert.deepEqual(v.syl, [5, 4, 2, 1, 3, 7]);
  assert.deepEqual(v.ends, [false, true, false, true, false, true]);
  /* 0.25: by sung line: a short line is 2 bars, a long one 4, shared out evenly (was [2, 2, 1, 1, 1, 3]) */
  assert.deepEqual(S.barsOf(v), [1, 1, 1, 1, 2, 2], "a long line gets more bars, shared evenly");
  assert.deepEqual(S.barsOf(c), [1, 1, 1, 1]);
  assert.ok(S.barsOf(v).every(n => n >= 1 && n <= 4));
});
