// Guitar AI Tutor: reading the learner's Excel file (a zip of XML) and turning it into songs and lessons.
// A small workbook is built here; set GUITAR_XLSX to a real file to also check that one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { GXlsx, GSongbook } from "./helpers.mjs";
import { sampleBook } from "./guitar-fixture.mjs";

test("the zip and XML reader: sheets by name, shared and inline strings, numbers, entities, hyperlinks", async () => {
  const book = await GXlsx.read(sampleBook());
  assert.deepEqual(book.sheets.map(s => s.name), ["chung", "Ok 1000", "Bolero", "Slowrock"]);
  const chung = book.sheets[0].rows;
  assert.equal(chung[0][7], 1); assert.equal(chung[0][8], "M");
  assert.equal(chung[1][1], "Học đổi Bass trong Slow rock");
  assert.deepEqual(chung[2][2], { text: "Mở video", link: "https://www.youtube.com/watch?v=cI_xZ-_ygCc" });
  assert.equal(book.sheets[2].rows[1][0], "Riêng 1 góc trời & <b>");
  await assert.rejects(GXlsx.read(new Uint8Array([1, 2, 3])));
});
test("songs and lessons: style from the sheet, status columns, links merged by title", async () => {
  const items = GSongbook.fromWorkbook(await GXlsx.read(sampleBook()));
  const by = t => items.find(i => GSongbook.key(i.title) === GSongbook.key(t));
  const la = by("Lạ Lùng");
  assert.equal(la.kind, "song"); assert.equal(la.status, "ok");
  assert.deepEqual(la.links, ["https://www.youtube.com/watch?v=cI_xZ-_ygCc"], "the hyperlinked 'Mở video' cell, merged with Ok-sheet row");
  assert.equal(by("Khúc nhạc buồn").status, "can"); assert.deepEqual(by("Khúc nhạc buồn").links, ["https://hopamchuan.com/song/1/x/"]);
  assert.equal(by("Chân Tình").status, "ok");
  const bass = by("Học đổi Bass trong Slow rock");
  assert.equal(bass.kind, "lesson"); assert.deepEqual(bass.styles, ["Slow rock"]);
  assert.equal(by("Bolero: Quạt").notes, "B xlx chách B chách"); assert.deepEqual(by("Bolero: Quạt").styles, ["Bolero"]);
  assert.equal(by("Slow rock: Quạt").notes, "X xl xl", "same word on two style sheets stays two lessons");
  assert.equal(by("Diễm Xưa").kind, "song"); assert.deepEqual(by("Diễm Xưa").styles, ["Slow rock"]);
  assert.ok(!items.some(i => i.title === "M" || i.title === "Tạm ổn"));
});
test("importing again adds nothing new and never replaces the learner's own sheet", async () => {
  const first = GSongbook.fromWorkbook(await GXlsx.read(sampleBook()));
  first.find(i => GSongbook.key(i.title) === "lạ lùng").sheet = "[Am]Lời của tôi";
  const r = GSongbook.merge(first, GSongbook.fromWorkbook(await GXlsx.read(sampleBook())));
  assert.equal(r.added, 0); assert.equal(r.updated, 0);
  assert.equal(r.items.find(i => GSongbook.key(i.title) === "lạ lùng").sheet, "[Am]Lời của tôi");
});
test("links: YouTube ids from every form, site names; search ignores accents", () => {
  for (const u of ["https://www.youtube.com/watch?v=NxynUKjQQN8", "https://youtu.be/NxynUKjQQN8?si=x", "https://youtube.com/shorts/NxynUKjQQN8?si=y", "https://m.youtube.com/watch?feature=x&v=NxynUKjQQN8"])
    assert.equal(GSongbook.youtubeId(u), "NxynUKjQQN8", u);
  assert.equal(GSongbook.youtubeId("https://www.youtube.com/playlist?list=PLx"), null);
  assert.equal(GSongbook.site("https://www.facebook.com/share/r/1x/"), "Facebook");
  assert.equal(GSongbook.site("https://hopamchuan.com/song/54/x/"), "Hợp âm chuẩn");
  const items = [GSongbook.item({ title: "Diễm Xưa", styles: ["Slow rock"] }), GSongbook.item({ title: "Lạ Lùng", status: "can" })];
  assert.deepEqual(GSongbook.filter(items, { q: "diem xua" }).map(i => i.title), ["Diễm Xưa"]);
  assert.deepEqual(GSongbook.filter(items, { style: "Slow rock" }).map(i => i.title), ["Diễm Xưa"]);
  assert.deepEqual(GSongbook.filter(items, {}).map(i => i.title), ["Lạ Lùng", "Diễm Xưa"], "learning ones first");
});
const REAL = process.env.GUITAR_XLSX;
test("the learner's real workbook", { skip: !(REAL && existsSync(REAL)) && "set GUITAR_XLSX to check a real file" }, async () => {
  const items = GSongbook.fromWorkbook(await GXlsx.read(readFileSync(REAL)));
  const c = GSongbook.counts(items);
  assert.ok(c.songs > 40 && c.lessons > 30 && c.links > 80, JSON.stringify(c));
  assert.ok(items.every(i => i.title.length >= 2));
});
