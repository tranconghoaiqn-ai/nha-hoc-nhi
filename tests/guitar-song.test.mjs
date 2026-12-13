// Cú's song card (cu-sensei action "guitar-song"): input cleaning, the prompt, and what is kept from the answer
// (patterns that fit the style, real chord names, no long text that could be lyrics, source links).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../supabase/functions/cu-sensei/guitar-song.ts";

test("clean: title needed, links and chords filtered, web only when asked", () => {
  assert.throws(() => S.cleanSong({ title: "" }));
  const i = S.cleanSong({ title: "Nỗi đau muộn màng", links: ["https://hopamchuan.com/song/1/noi-dau-muon-mang", "javascript:alert(1)", "x"], chords: ["Am", "Dm", "E7", "lalala", "F#m", "Bb/D"], bpm: 500, style: "Bolero", web: true, dir: "dem" });
  assert.equal(i.task, "song"); assert.deepEqual(i.links, ["https://hopamchuan.com/song/1/noi-dau-muon-mang"]);
  assert.deepEqual(i.chords, ["Am", "Dm", "E7", "F#m", "Bb/D"]); assert.equal(i.bpm, null); assert.equal(i.web, true); assert.equal(i.style, "Bolero");
  assert.match(S.songUser(i), /Nỗi đau muộn màng/); assert.match(S.songUser(i), /tìm trên mạng/);
  const t = S.cleanSong({ task: "tag", titles: Array.from({ length: 30 }, (_, k) => "Bài " + k) });
  assert.equal(t.titles.length, 20); assert.match(S.tagUser(t), /^0\. Bài 0/);
});
test("parse: keeps what fits, drops patterns of the wrong length, cuts long text", () => {
  const text = 'Đây là gợi ý: {"style":"Bolero","why":"Bài buồn, chậm","bpm":64,"key":"Am","capo":0,"level":2,"sure":0.8,' +
    '"pick":"B 3 2 1 B 1 2 3","strum":"B - X L Đ - X","feel":"' + "x".repeat(400) + '",' +
    '"sections":[{"name":"Phiên khúc","chords":["Am","Dm","E7","Am","hello"]},{"name":"Điệp khúc","chords":[]}],' +
    '"intro":{"chords":["Dm","E7","Am"],"how":"rải"},"steps":["Tập rải Bolero 60 BPM","Đổi Dm-E7"],"sources":["https://hopamchuan.com/song/1","nope"]}';
  const s = S.parseSong(text, ["https://www.youtube.com/watch?v=abc"]);
  assert.equal(s.style, "Bolero"); assert.equal(s.bpm, 64); assert.equal(s.pick, "B 3 2 1 B 1 2 3"); assert.equal(s.strum, "");
  assert.equal(s.feel.length, 200); assert.deepEqual(s.sections, [{ name: "Phiên khúc", chords: ["Am", "Dm", "E7", "Am"] }]);
  assert.deepEqual(s.intro.chords, ["Dm", "E7", "Am"]); assert.equal(s.level, 2);
  assert.deepEqual(s.sources, ["https://hopamchuan.com/song/1", "https://www.youtube.com/watch?v=abc"]);
  assert.equal(S.parseSong("không có json"), null);
  assert.equal(S.parseSong('{"style":"Samba","strum":"X - X L"}').style, "");
});
test("tags: rows checked against the list", () => {
  const r = S.parseTag('[[0,"Bolero",66,2,0.9],[1,"Samba",120,9,2],[7,"Ballad",70,3,0.5]]', 2);
  assert.deepEqual(r, [{ i: 0, style: "Bolero", bpm: 66, level: 2, sure: 0.9 }, { i: 1, style: "", bpm: 120, level: null, sure: 0.5 }]);
});
test("web answer: text after the last tool result, and the pages Cú opened", () => {
  const content = [
    { type: "text", text: "Để Cú tìm..." }, { type: "server_tool_use" },
    { type: "web_search_tool_result", content: [{ url: "https://a.vn/1" }, { url: "https://b.vn/2" }, { url: "https://c.vn/3" }] },
    { type: "web_fetch_tool_result", content: { url: "https://hopamchuan.com/song/9" } },
    { type: "text", text: '{"style":' }, { type: "text", text: '"Rumba"}' }];
  assert.equal(S.finalText(content), '{"style":"Rumba"}');
  assert.deepEqual(S.seenUrls(content), ["https://hopamchuan.com/song/9", "https://a.vn/1", "https://b.vn/2"]);
});

test("Disco, Cha cha cha, Tango, Blues are styles Cú may answer; saved links are read first", () => {
  assert.equal(S.parseSong('{"style":"Disco","bpm":124,"strum":"X L X L X L X L"}').style, "Disco");
  assert.equal(S.parseSong('{"style":"Disco","strum":"X L X L X L X L"}').strum, "X L X L X L X L");
  assert.equal(S.parseSong('{"style":"Blues","pick":"B - 3 2 - 3 B - 3 2 - 3"}').pick, "B - 3 2 - 3 B - 3 2 - 3");
  assert.match(S.SONG_SYSTEM, /ĐỌC CÁC LINK ĐÓ TRƯỚC/);
  assert.match(S.SONG_SYSTEM, /Disco, Cha cha cha, Tango, Blues/);
});
