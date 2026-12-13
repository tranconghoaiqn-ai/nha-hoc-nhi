// Guitar AI Tutor 0.14.1: the style of music heard, from where the hits fall in the bar (not only the tempo).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const R = require("../app/games/guitar/core/rhythm.js");
const P = require("../app/games/guitar/core/patterns.js");

/* loudness readings every 2.7 ms of a band playing the accents of `acc` (per slot of the bar) at `bpm` */
function band(bpm, meter, acc, secs = 15) {
  const per = acc.length, slot = 60 / bpm * meter / per, hits = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0.3, k = 0; t < secs; t += slot, k++) if (acc[k % per] > 0.05) hits.push([t + (rnd() - 0.5) * 0.01, acc[k % per]]);
  const out = [];
  for (let t = 0; t < secs; t += 0.0027) { let v = 0; for (const [h, a] of hits) if (t >= h && t - h < 0.3) v += a * Math.exp(-(t - h) * 25); out.push({ t, h: v, e: v }); }
  return out;
}
const CASES = [
  ["disco", 124, 4, [1, .8, 1, .8, 1, .8, 1, .8]],
  ["fox", 120, 4, [1, 0, .9, 0, 1, 0, .9, 0]],
  ["valse", 150, 3, [1, 0, .5, 0, .5, 0]],
  ["slowrock", 60, 4, [1, .5, .5, .9, .5, .5, .9, .5, .5, .9, .5, .5]],
  ["rumba", 100, 4, [1, 0, 0, 1, 0, 0, 1, 0]],
  ["bolero", 66, 4, [1, 0, .7, .8, .9, 0, .7, .3]],
  ["ballad", 72, 4, [1, .3, .5, .5, .8, .3, .6, .5]]
];
for (const [id, bpm, meter, acc] of CASES) test("0.14.1: a band playing " + id + " at " + bpm + " BPM is heard as " + id, () => {
  const g = R.styleGuess(band(bpm, meter, acc));
  assert.ok(g, "heard");
  assert.equal(g.ranked[0].id, id, JSON.stringify(g.ranked.slice(0, 3)));
  assert.ok(Math.abs(g.bpm - bpm) <= 2, "tempo " + g.bpm);
  assert.equal(g.meter, meter);
  assert.ok(P.style(id), "a style the app can practise");
});
test("0.14.1: nothing heard, nothing guessed", () => {
  assert.equal(R.styleGuess([]), null);
  assert.equal(R.groove([{ t: 0, h: 0 }], 100), null);
});
