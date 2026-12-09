import test from "node:test";
import assert from "node:assert/strict";
import { GIntro as I, GTheory as T, GSheet as S, GMusic as M } from "./helpers.mjs";

const pcOf = n => { const [s, f] = n.split(":").map(Number); return M.mod({ 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 }[s] + f); };

test("a hand position for every chord, known shape or barre", () => {
  assert.deepEqual(I.voicing("Am").frets, { 1: 0, 2: 1, 3: 2, 4: 2, 5: 0 });
  for (const c of ["F#7", "Bb", "C#m", "G#m", "Eb", "Bm7", "Am/G"]) {
    const v = I.voicing(c); assert.ok(v && v.low, c);
    for (const [s, f] of Object.entries(v.frets)) assert.ok(I.tones(c).pcs.includes(pcOf(s + ":" + f)) || c.includes("/"), c + " string " + s);
  }
});

test("the three kinds of intro fit the chords, at every level, and read back from their own tab", () => {
  const key = { root: 9, minor: true }, chords = ["Am", "Dm", "E7", "Am"];
  for (const kind of ["arp", "melody", "bass"]) for (const level of [1, 2, 3]) for (const seed of [1, 2, 3]) {
    const r = I.make(chords, { kind, level, key, seed });
    assert.equal(r.notes.length, chords.length * r.perBar, kind + level);
    assert.deepEqual(T.tabNotes(T.parseTab(r.tab)), r.notes);
    r.notes.forEach(n => { const [s, f] = n.split(":").map(Number); assert.ok(s >= 1 && s <= 6 && f >= 0 && f <= 12, n); });
    /* every note on a beat 1 is a tone of its chord */
    chords.forEach((c, b) => assert.ok(I.tones(c).pcs.includes(pcOf(r.notes[b * r.perBar])), kind + " bar " + (b + 1)));
    if (kind === "melody") assert.equal(pcOf(r.notes[r.notes.length - 1]), 9, "ends on the home note");
  }
  assert.equal(I.make(["C", "G"], { kind: "arp", level: 2, meter: 3 }).perBar, 6);
});

test("intro loops: the song's own intro, the end of the chorus, the first line, the key's usual loops", () => {
  const an = S.analyse("Intro:\n[Am] [E7] [Am]\nPhiên khúc:\n[Am]a [C]b [G]c [Am]d\nĐiệp khúc:\n[F]a [G]b [C]c [Am]d [Dm]e [E7]f [Am]g");
  const L = I.loops(an);
  assert.deepEqual(L.map(l => l.label).slice(0, 3), ["Intro của bài", "4 hợp âm cuối điệp khúc", "Câu đầu phiên khúc"]);
  assert.deepEqual(L[1].chords, ["Am", "Dm", "E7", "Am"]);
  assert.ok(L.some(l => /^Vòng i VI III VII/.test(l.label)));
});
