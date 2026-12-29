// Guitar AI Tutor 0.14: "Cú soạn bài tập": a whole song as a tab from its chords, style, key and capo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const d = "../app/games/guitar/core/";
globalThis.GMusic = require(d + "music.js"); globalThis.GTheory = require(d + "theory.js"); globalThis.GPatterns = require(d + "patterns.js");
globalThis.GIntro = require(d + "intro.js"); globalThis.GTabScore = require(d + "tabscore.js");
const SH = require(d + "sheet.js"), A = require(d + "arrange.js"), T = globalThis.GTabScore, P = globalThis.GPatterns;
const PAGE = "Phiên khúc:\n[Am]Hôm nay em [Em]đi qua phố [F]cũ, nắng [G]vàng\n[Am]Gió heo [Dm]may về [E7]trên lối [Am]xưa\nĐiệp khúc:\n[C]Ngày đó [G]ta đã [Am]có nhau [Em]mãi\n[F]Bên nhau [C]trọn [Dm]đời [E]thôi\nPhiên khúc:\n[Am]Lời hai [Em]...\n";

test("0.14: a chord page becomes intro + each section once in câu of 4 bars + ending, one chord a bar", () => {
  const an = SH.analyse(PAGE);
  const r = A.make(an, { style: P.style("ballad"), kind: "pick", seed: 3 });
  const sc = T.parse(r.text, { sub: r.sub });
  assert.deepEqual(sc.sections.map(s => s.name), ["Intro", "Phiên khúc 1", "Phiên khúc 2", "Điệp khúc 1", "Điệp khúc 2", "Kết 1", "Kết 2"]);
  assert.equal(r.bars, 4 + 16 + 3 + 4);
  assert.equal(sc.meter, 4);
  /* the body follows the chords: bar 5 is Am (bass on A string), bar 6 Em */
  const barOf = n => Math.floor(n.beat / 4);
  assert.equal(T.chordAt(sc, 16).cur.name, "Am"); assert.equal(T.chordAt(sc, 20).cur.name, "Em");
  const first = sc.notes.find(n => barOf(n) === 4); assert.equal(first.string, 5); assert.equal(first.fret, 0);
  /* the ending (0.25): the intro's start again, then F – E7 – Am thinning out, and Am left ringing */
  assert.equal(sc.sections[sc.sections.length - 1].note, "F – E7 – Am thưa dần, rồi Am ngân hết tiếng");
  assert.equal(T.chordAt(sc, (r.bars - 1) * 4).cur.name, "Am");
  assert.equal(r.notes, sc.notes.length);
});

test("0.14: strumming puts the chord's strings in one column; slow rock keeps 3 steps a beat; a capo moves the shapes and the pitch", () => {
  const an = SH.analyse(PAGE);
  const s = A.make(an, { style: P.style("ballad"), kind: "strum" });
  const sc = T.parse(s.text, { sub: s.sub });
  const col = sc.notes.filter(n => n.beat === 16); /* bar 5, beat 1: Am strummed down from the A string */
  assert.deepEqual(col.map(n => n.string).sort(), [1, 2, 3, 4, 5]);
  const sr = A.make(an, { style: P.style("slowrock"), kind: "pick" });
  assert.equal(sr.sub, 3); assert.equal(sr.meter, 4); assert.ok(/\[Intro\]/.test(sr.text));
  /* a song in Bm played with capo 2: Am shapes, sounding Bm */
  const bm = SH.analyse("Phiên khúc:\n[Bm]a [F#m]b [G]c [A]d\n");
  const c2 = A.make(bm, { style: P.style("ballad"), kind: "pick", capo: 2 });
  assert.match(c2.text, /^Capo 2$/m);
  const sc2 = T.parse(c2.text, { sub: c2.sub });
  assert.equal(T.chordAt(sc2, 16).cur.name, "Am");
  const bass = sc2.notes.find(n => n.beat === 16); assert.equal(bass.midi, 47, "open A string + capo 2 = B");
});

test("0.14: nothing to make without chords; unknown chords are skipped and named", () => {
  assert.equal(A.make(null), null);
  assert.equal(A.make({ sections: [] }), null);
  const an = SH.analyse("Bài:\n[C]a [G]b [Am]c [F]d\n");
  const r = A.make(an, { style: P.style("valse"), kind: "pick" });
  assert.equal(T.parse(r.text, { sub: r.sub }).meter, 3);
  assert.deepEqual(r.skipped, []);
});

/* 0.25, from arranging a whole Vietnamese pop ballad by hand: the page's own way of naming parts ("1.", "ĐK1:",
   "ĐK 2:"), the verse after a long chorus, chords by sung line, and the song arranged the way it is played */
const VN = "Bài thử\n1. la la la [Dm] la la la la [Am] la\nla la [Bb] la la la la [F] la\nla la [Dm] la la la la [C] la\nla la [Gm] la la la la [A7] la\n\n" +
  "2. la la la [Dm] la la la la [Am] la\nla la [Bb] la la la la [F] la\nla la [Dm] la la la la [C] la\nla la [Gm] la la la la [Dm] la\n\n" +
  "ĐK1:  la la la [Bb] la la la [C] la\nla la la [Am] la la la la la [Dm] la\nla la la [Bb] la la la la [C] la la la la [F] la\n\n" +
  "la la la [Bb] la la la [C] la\nla la la [Am] la la la la [Bb] la\nla [F] la la la [C] la  la [A7] la la\n\n" +
  "la la [Dm] la la la la [C] la\nla la [Bb] la la la la [F] la\nla la [Dm] la la la la [Am] la\nla la [Gm] la la [A7] la la [Dm] la\n\n" +
  "ĐK 2: la la la la la la la la [C] la\nla la [Bb] la la la la [F] la\n\nla la la [Dm] la la la [Bb] la\nla la [Bb] la la la [C] la la la la [Dm] la";

test("0.25: numbered verses and ĐK1/ĐK 2 become their own parts; a stanza on the verse's chord after a long chorus is a verse", () => {
  const r = SH.clean(VN), an = SH.analyse(r.text);
  assert.deepEqual(an.sections.map(s => s.name), ["Phiên khúc 1", "Phiên khúc 2", "Điệp khúc 1", "Phiên khúc 3", "Điệp khúc 2"]);
  assert.deepEqual(an.sections[0].chords, ["Dm", "Am", "Bb", "F", "Dm", "C", "Gm", "A7"]);
  /* a short sung line is 2 bars, one each; a line of 3 chords is 4 bars, the last chord held */
  assert.deepEqual(SH.barsOf(an.sections[0]), [1, 1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(SH.barsOf(an.sections[2]).slice(4, 7), [1, 1, 2]);
});

test("0.25: Rải + quạt: verses picked, choruses strummed, a joining bar each way, the second chorus with the muted hit", () => {
  const an = SH.analyse(SH.clean(VN).text);
  const r = A.make(an, { style: P.style("ballad"), kind: "song", len: "lyric", seed: 3 });
  const sc = T.parse(r.text, { sub: r.sub });
  const sec = n => sc.sections.find(s => s.name.startsWith(n));
  const notesIn = (b0, b1) => sc.notes.filter(n => n.beat >= b0 * 4 && n.beat < b1 * 4);
  /* the bar before the chorus: picked on beats 1-2, strummed on 3-4, ending on a bass note that leads into Bb */
  const ch1 = sec("Điệp khúc 1.1"), into = ch1.beat / 4 - 1;
  const join = notesIn(into, into + 1);
  assert.ok(join.filter(n => n.beat < into * 4 + 2).every(n => !sc.notes.some(m => m !== n && m.beat === n.beat && m.string !== n.string) || n.beat === into * 4), "first half picked");
  assert.ok(join.some(n => n.beat === into * 4 + 2) && join.filter(n => n.beat === into * 4 + 2).length >= 3, "beat 3 strummed");
  const last = join.filter(n => n.beat === into * 4 + 3.5);
  assert.equal(last.length, 1); assert.equal(last[0].string, 5); assert.equal(last[0].fret, 0, "A leads into Bb (string 5 fret 1)");
  assert.match(sc.sections.find(s => s.beat < ch1.beat && s.beat >= (into - 3) * 4).note, /nối sang quạt/);
  /* the chorus is strummed: 3 strings or more at once */
  const cb = ch1.beat / 4;
  assert.ok(notesIn(cb, cb + 1).filter(n => n.beat === cb * 4).length >= 4);
  /* the bar after the chorus: one strum, a muted hit on beat 3, then the bass walks C# into Dm */
  const v3 = sec("Phiên khúc 3"), back = v3.beat / 4 - 1, bk = notesIn(back, back + 1);
  assert.ok(bk.some(n => n.dead && n.beat === back * 4 + 2));
  const walk = bk.filter(n => n.beat === back * 4 + 3.5);
  assert.equal(walk.length, 1); assert.equal(walk[0].string, 5); assert.equal(walk[0].fret, 4, "C# leads into D");
  /* the second chorus has muted hits (Đ) in its bars */
  const c2 = sec("Điệp khúc 2").beat / 4;
  assert.ok(notesIn(c2, c2 + 1).some(n => n.dead));
  /* the ending: Bb – A7 – Dm, and Bb is the low barre (string 5 fret 1) */
  assert.equal(sc.sections[sc.sections.length - 1].note, "Bb – A7 – Dm thưa dần, rồi Dm ngân hết tiếng");
  const bbBar = r.bars - 4, bb = notesIn(bbBar, bbBar + 1).sort((a, b) => a.beat - b.beat)[0];
  assert.equal(T.chordAt(sc, bbBar * 4).cur.name, "Bb"); assert.equal(bb.string, 5); assert.equal(bb.fret, 1);
});

test("0.25: a song file carries only the song's own fields, checked on the way in", () => {
  const B = require(d + "songbook.js");
  const i = B.item({ title: "Bài thử", styles: ["Ballad"], links: ["https://youtu.be/abcdefghijk"], bpm: 70, tab: "e|-0-|", tabSub: 2, tabBpm: 55, perf: { best: 90 }, plan: { at: 1 } });
  const f = B.toFile(i);
  assert.equal(f.kind, "song-file"); assert.equal(f.song.title, "Bài thử");
  assert.equal(f.song.perf, undefined, "progress stays on the device"); assert.equal(f.song.plan, undefined);
  const back = B.fromFile(JSON.parse(JSON.stringify(f)));
  assert.deepEqual(back.styles, ["Ballad"]); assert.equal(back.tab, "e|-0-|"); assert.equal(back.tabBpm, 55);
  const bad = B.fromFile({ kind: "song-file", song: { title: "  X  ", links: ["javascript:alert(1)", "https://a.b/c"], styles: ["Hack", "Ballad"], bpm: 999, capo: 40, status: "boss", tabSub: 7 } });
  assert.deepEqual(bad.links, ["https://a.b/c"]); assert.deepEqual(bad.styles, ["Ballad"]);
  assert.equal(bad.title, "X"); assert.equal(bad.bpm, undefined); assert.equal(bad.capo, 9); assert.equal(bad.status, undefined); assert.equal(bad.tabSub, undefined);
  assert.equal(B.fromFile({ kind: "backup" }), null); assert.equal(B.fromFile(null), null);
});

test("0.25.2: the tab player's chord box shows the shape the tab plays (small F, Bm without the barre), else the book one", () => {
  const T = GTabScore, G = GTheory, s = a => a.map(x => x == null ? "x" : x).join("");
  const sc = T.fromCols([[{ string: 4, fret: 3 }], [{ string: 3, fret: 2 }], [{ string: 2, fret: 1 }], [{ string: 1, fret: 1 }],
    [{ string: 5, fret: 0 }], [{ string: 3, fret: 2 }], [{ string: 2, fret: 1 }], [{ string: 1, fret: 0 }]],
    { meter: 4, sub: 1, chords: [{ name: "F", col: 0 }, { name: "Am", col: 4 }] });
  assert.equal(s(T.chordShape(sc, 0)), "xx3211");
  assert.equal(s(G.mergeShape(G.shape("F"), T.chordShape(sc, 0))), "xx3211");
  assert.equal(s(G.mergeShape(G.shape("Am"), T.chordShape(sc, 1))), "x02210");
  assert.equal(s(G.mergeShape(G.shape("Bm"), [null, null, 4, 4, 3, 2])), "xx4432");
  assert.equal(s(G.mergeShape(G.shape("G"), null)), "320003");
});

/* 0.26: Hoai's ear on the arrangement: the same picking pattern in every bar is not an arrangement. Each câu now
   changes bar by bar (fifth in the bass, a hammer-on, the bass walking into the next chord, bass then strum, a muted
   hit) and says so in its note; the first bar of a part still plays the pattern as written */
test("0.26: Cú's arrangement changes something in nearly every bar, and no two bars in a row on one chord are alike", () => {
  const an = SH.analyse(SH.clean(VN).text);
  for (const id of ["ballad", "slowrock", "bolero"]) {
    const st = P.style(id), r = A.make(an, { style: st, kind: "song", len: "lyric", seed: 5 });
    const sc = T.parse(r.text, { sub: r.sub }), per = sc.meter * sc.sub;
    const body = sc.sections.filter(s => /^(Phiên|Điệp)/.test(s.name));
    const from = body[0].col, to = sc.sections.find(s => /^Kết/.test(s.name)).col;
    const barText = b => JSON.stringify(sc.notes.filter(n => n.col >= b * per && n.col < (b + 1) * per).map(n => [n.col - b * per, n.string, n.fret, n.tech || "", !!n.dead]));
    const bars = (to - from) / per;
    assert.ok(r.varied >= bars * 0.6, id + ": " + r.varied + " of " + bars + " bars changed");
    let same = 0;
    for (let b = from / per + 1; b < to / per; b++) if (T.chordAt(sc, b * sc.meter).cur.name === T.chordAt(sc, (b - 1) * sc.meter).cur.name && barText(b) === barText(b - 1)) same++;
    assert.equal(same, 0, id);
    assert.ok(body.some(s => /biến tấu: .*bass dẫn sang/.test(s.note)), id + " walks the bass into the next chord");
    assert.ok(sc.notes.some(n => n.tech === "h" && n.col >= from && n.col < to), id + " has a hammer-on");
  }
  /* the old way is still there: colour: false gives the pattern unchanged */
  const plain = A.make(an, { style: P.style("ballad"), kind: "song", len: "lyric", seed: 5, colour: false });
  assert.equal(plain.varied, 0);
  assert.ok(!/biến tấu/.test(plain.text));
});
