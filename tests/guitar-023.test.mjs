// Guitar AI Tutor 0.23: rests kept in tab text, chord lengths in Cú's arrangement, a strum checked against a shape, tempo from heard notes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const d = "../app/games/guitar/core/";
for (const [k, f] of [["GMusic", "music"], ["GTheory", "theory"], ["GPatterns", "patterns"], ["GIntro", "intro"], ["GTabScore", "tabscore"], ["GSheet", "sheet"]]) globalThis[k] = require(d + f + ".js");
const A = require(d + "arrange.js"), P = require(d + "poly.js"), TR = require(d + "transcribe.js");
const T = globalThis.GTabScore, ST = globalThis.GPatterns.STYLES, S = globalThis.GSheet;

test("0.23: every style's arrangement reads back with its rests: whole bars, each stroke on its own slot", () => {
  const an = S.analyse("Phiên khúc:\n[Am]a [Em]b [F]c [G]d\n[Am]a [Dm]b [E7]c [Am]d");
  for (const st of ST) for (const kind of ["pick", "strum", "adv"]) {
    const r = A.make(an, { style: st, kind }), sc = T.parse(r.text, { sub: r.sub }), per = sc.meter * sc.sub;
    const slots = globalThis.GPatterns.parse(st[kind]).slice(0, per);
    const body = sc.sections.find(s => s.name !== "Intro").col;
    assert.equal(body % per, 0, st.id + " " + kind);
    const got = [...new Set(sc.notes.filter(n => n.col >= body && n.col < body + per).map(n => n.col - body))].sort((a, b) => a - b);
    assert.deepEqual(got, slots.map((x, i) => x === "-" ? -1 : i).filter(i => i >= 0), st.id + " " + kind);
  }
});

test("0.23: a count line someone else wrote is read; without one, a column is a step as before", () => {
  const rows = ["e|-----------0---|", "B|---------------|", "G|---------------|", "D|---------------|", "A|-0-------------|", "E|---------------|"];
  const plain = T.parse(rows.join("\n"), { sub: 2 }), counted = T.parse("   1 & 2 & 3 & 4\n" + rows.join("\n"), { sub: 2 });
  assert.deepEqual(plain.notes.map(n => n.col), [0, 1]);
  assert.deepEqual(counted.notes.map(n => n.col), [0, 5]);
});

test("0.23: chords last as chosen: 1 bar, 2 bars, or by the words", () => {
  const an = S.analyse("Phiên khúc:\n[Am]một hai ba bốn năm sáu [G]bảy\n[F]một hai ba [E]bốn năm sáu bảy");
  const bars = len => A.make(an, { style: ST[0], len }).bars;
  const end = 3 + 4; /* 0.25: the ending replays 3 bars of the intro, then VI – V7 – i and the home chord ringing */
  assert.equal(bars(1), 4 + 4 + end); assert.equal(bars("2"), 4 + 8 + end);
  assert.equal(bars("lyric"), 4 + S.barsOf(an.sections[0]).reduce((a, b) => a + b, 0) + end);
});

const SR = 48000;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function strum(midis) {
  const n = Math.round(SR * 0.34), x = new Float32Array(n);
  midis.forEach((m, k) => { const f = P.hz(m), ph = rnd() * 6, g = 0.8 + rnd() * 0.4; for (let i = Math.round(k * 0.006 * SR); i < n; i++) { const t = i / SR; let v = 0; for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f * h * t + ph * h) / Math.pow(h, 1.3); x[i] += 0.07 * g * v * Math.exp(-t * 3); } });
  for (let i = 0; i < n; i++) x[i] += (rnd() - 0.5) * 0.002;
  return x;
}
const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
const shape = (name, capo = 0) => { const v = globalThis.GIntro.voicing(name); return [6, 5, 4, 3, 2, 1].filter(s => v.frets[s] != null).map(s => ({ string: s, midi: OPEN[s] + v.frets[s] + capo })); };

test("0.23: a clean strum passes for its own shape (capo too); another chord, a dead note, a wrong fret do not", () => {
  const names = ["C", "Am", "G", "E7", "D", "Em", "F", "Dm", "A7", "A", "E", "Bm", "G7", "Am7"];
  for (const n of names) for (const capo of [0, 3]) { const w = shape(n, capo), r = P.check(strum(w.map(x => x.midi)), SR, w); assert.ok(r.ok, n + " capo " + capo + " " + JSON.stringify(r)); }
  const wrong = [];
  for (const a of names) for (const b of names) if (a !== b) {
    const pc = n => [...new Set(shape(n).map(x => x.midi % 12))];
    if (pc(a).every(p => pc(b).includes(p)) || pc(b).every(p => pc(a).includes(p))) continue; /* one inside the other (Am in Am7) */
    if (P.check(strum(shape(a).map(x => x.midi)), SR, shape(b)).ok) wrong.push(a + " as " + b);
  }
  assert.deepEqual(wrong, []);
  const am = shape("Am"), dead = P.check(strum(am.filter(n => n.string !== 2).map(n => n.midi)), SR, am);
  assert.equal(dead.ok, false); assert.deepEqual(dead.missing, [{ pc: 0, strings: [2] }]);
  const open2 = P.check(strum(am.map(n => n.string === 2 ? 59 : n.midi)), SR, am);
  assert.equal(open2.ok, false); assert.ok(open2.extra.includes(11));
});

test("0.23: the tempo comes from the notes heard, with uneven playing; scattered notes give none", () => {
  const note = (t, midi) => ({ startTimeSeconds: t, durationSeconds: 0.2, pitchMidi: midi, amplitude: 0.7 + rnd() * 0.2 });
  const pat = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 12, 14, 15, 16, 18, 19, 20, 22, 24, 25, 26, 28, 30, 31];
  for (const [bpm, near] of [[63, 80], [72, 70], [88, 75], [104, 90], [120, 110]]) {
    const got = TR.tempo(pat.map((p, i) => note(0.4 + p * 30 / bpm + (rnd() - 0.5) * 0.03, 57 + (i * 5) % 12)), { near });
    assert.ok(got && Math.abs(got - bpm) <= 1, bpm + " heard as " + got);
  }
  assert.equal(TR.tempo([note(0, 60), note(1, 62)]), null);
  let none = 0; for (let k = 0; k < 20; k++) { let t = 0; if (TR.tempo(Array.from({ length: 40 }, () => note(t += 0.12 + rnd() * 0.5, 50 + Math.floor(rnd() * 20)))) == null) none++; }
  assert.ok(none >= 14, "random notes: " + none + "/20 without a tempo");
});
