import test from "node:test";
import assert from "node:assert/strict";
import { GSheet as S, GMusic as M } from "./helpers.mjs";

const PAGE = `Trang chủ  Hợp âm  Đăng nhập
Hợp âm Mưa Hồng - Trịnh Công Sơn
Sáng tác: Trịnh Công Sơn
Điệu: Slow
Tone: [Am]
Tempo: 66
1.234 lượt xem
Intro:
Am  Dm  E7  Am
Phiên khúc
Am           Dm
Trời ơi mưa hồng em đã
E7              Am
qua đây con đường xưa
ĐK:
[F]Mưa hồng [C]bay bay [G]xuống trên [Am]tóc
Chia sẻ lên Facebook`;

test("a whole pasted page becomes a clean sheet with its details", () => {
  const r = S.clean(PAGE);
  assert.equal(r.title, "Mưa Hồng - Trịnh Công Sơn");
  assert.deepEqual(r.meta, { author: "Trịnh Công Sơn", style: "Slow rock", key: "Am", bpm: 66 });
  assert.ok(!/Đăng nhập|lượt xem|Facebook|Điệu:/.test(r.text));
  assert.match(r.text, /\[Am\]Trời ơi mưa \[Dm\]hồng em đã/);
  assert.match(r.text, /\[E7\]qua đây con \[Am\]đường xưa/);
  assert.match(r.text, /^Intro:\n\[Am\] \[Dm\] \[E7\] \[Am\]/);
  assert.deepEqual(r.sections.map(s => s.name), ["Intro", "Phiên khúc", "Điệp khúc"]);
  assert.equal(M.chordsOf(M.parseSheet(r.text)).length, 12);
});

test("chords above words are placed at word starts; bracket sheets are kept", () => {
  assert.equal(S.merge("C       G", "Ngày mai em đi"), "[C]Ngày mai [G]em đi");
  assert.equal(S.merge("Am   F", "Lời"), "[Am]Lời  [F]");
  assert.ok(S.chordLine("Am | F | C | G")); assert.ok(!S.chordLine("Anh đi"));
  assert.equal(S.clean("[Dm]Gượng cười [C]lên").text, "[Dm]Gượng cười [C]lên");
});

test("song analysis: key, capo, hard chords, changes, style guess", () => {
  const a = S.analyse("[Bm]a [G]b [D]c [A]d [Bm]e [F#m]f [G]g [A]h");
  assert.equal(a.keyName, "Bm"); assert.deepEqual(a.hard, ["Bm", "F#m"]);
  assert.equal(a.capo.fret, 2); assert.equal(a.capo.shapeKey, "Am");
  assert.deepEqual(a.changes[0].pair, ["Bm", "F#m"]);
  const rare = S.analyse("[Am]a [Dm]b [E7]c [Am]d [C]e [G]f [Am]g [F]h [E7]i [Am]j");
  assert.equal(rare.capo.fret, 0, "one rare F is not worth a capo");
  assert.equal(rare.style.name, "Bolero");
  assert.equal(S.analyse("[C]a [G]b [Am]c [F]d").style.name, "Ballad");
  assert.equal(S.analyse("[C]a", { style: "Valse", bpm: 150 }).bpm, 150);
  assert.match(S.BOOKMARKLET, /^javascript:/);
});
