// Guitar AI Tutor 0.29: scales and arpeggios teach how to play them: fingers, pick strokes, lesson, where misses gather.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const d = "../app/games/guitar/core/";
globalThis.GMusic = require(d + "music.js"); globalThis.GTheory = require(d + "theory.js");
globalThis.GRuns = require(d + "runs.js"); globalThis.GPatterns = require(d + "patterns.js");
const C = require(d + "coach.js"), T = require(d + "teach.js");
const all = () => { const p = C.newProg(), out = []; for (const a of ["scale", "run"]) for (const n of C.levelsOf(a)) out.push(C.exercise(p, a, n)); return out; };

test("0.29: every scale and arpeggio level has a finger 0-4 and a pick stroke for each note, and its lesson", () => {
  for (const ex of all()) {
    assert.ok(ex.id, ex.name);
    const f = T.fingers(ex), p = T.picks(ex), L = T.lesson(ex);
    assert.equal(f.fingers.length, ex.notes.length);
    assert.ok(f.fingers.every(x => Number.isInteger(x) && x >= 0 && x <= 4), ex.name + " " + f.fingers.join(""));
    assert.ok(ex.notes.every((t, i) => (+t.split(":")[1] === 0) === (f.fingers[i] === 0)), ex.name + ": open strings only are finger 0");
    assert.ok(p.every(x => x === "d" || x === "u"));
    for (const k of ["goal", "left", "right"]) assert.ok(L[k] && L[k].length > 40, ex.name + " " + k);
    assert.ok(L.mistakes.length >= 2 && L.stageNo >= 1 && L.stageNo <= T.STAGES.length);
    /* in a box two places on one string never share a finger, and a box is held without shifting */
    const seen = {};
    ex.notes.forEach((t, i) => { const [s, fr] = t.split(":").map(Number); if (!fr) return; const k = s + ":" + f.fingers[i]; if (seen[k] != null && !ex.chords) assert.equal(seen[k], fr, ex.name + ": string " + s + " finger " + f.fingers[i]); seen[k] = fr; });
    if (!ex.chords) assert.equal(f.shift.filter(Boolean).length, 0, ex.name + " shifts");
  }
});

test("0.29: one finger per fret, the classic fingerings", () => {
  const p = C.newProg();
  const fx = (a, n) => { const ex = C.exercise(p, a, n), f = T.fingers(ex).fingers; return Object.fromEntries(ex.notes.map((t, i) => [t, f[i]])); };
  const spider = fx("scale", 1); assert.deepEqual([spider["6:1"], spider["6:2"], spider["6:3"], spider["6:4"]], [1, 2, 3, 4]);
  const pen = fx("scale", 2); assert.deepEqual([pen["6:5"], pen["6:8"], pen["5:7"], pen["2:8"]], [1, 4, 3, 4]);
  /* an arpeggio follows the chord shape: Am x02210 is held 2-3-1 */
  const am = fx("run", 1); assert.deepEqual([am["4:2"], am["3:2"], am["2:1"]], [2, 3, 1]);
  /* a 5-fret box: the hand sits where the fewest places reach out */
  const c4 = fx("scale", 10); assert.deepEqual([c4["4:9"], c4["4:10"], c4["4:12"]], [1, 2, 3]);
});

test("0.29: scales are picked strictly alternate, arpeggios economy (same direction across strings)", () => {
  const p = C.newProg();
  const sc = C.exercise(p, "scale", 2), ps = T.picks(sc);
  assert.ok(ps.every((x, i) => x === (i % 2 ? "u" : "d")));
  const ar = C.exercise(p, "run", 1), pa = T.picks(ar);
  assert.equal(T.pickMode(ar), "eco");
  /* Am: 5:0 5:3 4:2 3:2 2:1 1:0 ... going up the strings keeps the down stroke */
  assert.deepEqual(pa.slice(1, 6), ["u", "d", "d", "d", "d"]);
  /* and coming back down the strings keeps the up stroke */
  assert.deepEqual(pa.slice(6, 10), ["u", "u", "u", "u"]);
});

test("0.29: the program's stages run in order through the levels, and a take says where the misses gather", () => {
  const st = id => T.stageOf({ id });
  assert.equal(st("chromatic"), "hand"); assert.equal(st("arp-Am"), "arp"); assert.equal(st("loop-1"), "loop"); assert.equal(st("song"), "use");
  const p = C.newProg(), ex = C.exercise(p, "scale", 2), n = ex.notes.length;
  const notes = ex.notes, change = i => i > 0 && notes[i].split(":")[0] !== notes[i - 1].split(":")[0];
  const rows = notes.map((t, i) => ({ i, slot: i, hit: true, ok: !change(i), note: true }));
  assert.match(T.after(ex, { rows, n }), /đổi dây/);
  const up = notes.map((t, i) => ({ i, slot: i, hit: true, ok: i % 2 === 0, note: true }));
  assert.match(T.after(ex, { rows: up, n }), /gảy lên/);
  const fine = notes.map((t, i) => ({ i, slot: i, hit: true, ok: i !== 3, note: true }));
  assert.equal(T.after(ex, { rows: fine, n }), "");
  const wrong = notes.map((t, i) => ({ i, slot: i, hit: true, ok: i > 4, note: i > 4 }));
  assert.match(T.after(ex, { rows: wrong, n }), /sai cao độ/);
});
