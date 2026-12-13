// cu-sensei "guitar-sheet": a chord page read on the server (hopamchuan.com, hopamviet.vn), from a link or a title.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as P from "../supabase/functions/cu-sensei/chord-page.ts";

const HAC = `<title>Hợp âm Con Điên - Tam Ka PKL (Phiên bản 1) - Hợp Âm Chuẩn</title>
<h1 id="song-title">
    <span>Con Điên</span>
<a id="display-key"
       class="song-key-badge tipsy-item"
       data-key="C"
       title="x">C</a>
<div id="song-lyric" class="no-column "><div class="pre ">
<div class="song-lyric-note"><div class="chord_lyric_line"><span class="hopamchuan_lyric">Tone gốc D, capo 2 chơi ở </span><span class="hopamchuan_chord_inline"><i>[</i><span class="hopamchuan_chord">C</span><i>]</i></span></div></div><div class="chord_lyric_line text_only">Ver Thơm:</div><div class="chord_lyric_line"><span class="hopamchuan_chord_inline"><i>[</i><span class="hopamchuan_chord">C</span><i>]</i></span><span class="hopamchuan_lyric">Ban mai lên, tôi vẫn còn </span><span class="hopamchuan_chord_inline"><i>[</i><span class="hopamchuan_chord">Em</span><i>]</i></span><span class="hopamchuan_lyric">đang mơ màng</span></div><div class="chord_lyric_line empty_line"></div><div class="chord_lyric_line"><span class="hopamchuan_chord_inline"><i>[</i><span class="hopamchuan_chord">Dm</span><i>]</i></span>Thật vui <span class="hopamchuan_chord_inline"><i>[</i><span class="hopamchuan_chord">G</span><i>]</i></span></div>
</div></div>
        <span id="display-rhythm"
       class="tipsy-item rhythm-item"
       data-rhythm="disco"
       title="Click để bình chọn điệu bài hát">
        Điệu Disco    </span>`;
const HAV = `<title>Hợp âm Con điên - Tam Ka PKL</title>
Điệu: <span id="currentRhythmLabelMobile">Blues</span>
<div class="lyric-block lyric-version" id="lyric-version-0" >V&ograve;ng hợp &acirc;m: <span class="chord">[C]</span> <span class="chord">[Em]</span>

1. <span class="chord">[C]</span> Ban mai l&ecirc;n, t&ocirc;i vẫn c&ograve;n <span class="chord">[Em]</span> đang mơ m&agrave;ng
Thật <span class="chord">[Dm]</span> vui v&igrave; đ&atilde; thấy</div>`;

test("hopamchuan page: lines with inline chords, the page's style and key, title and artist", () => {
  const p = P.parse("https://hopamchuan.com/song/13938/con-dien/?s=1", HAC);
  assert.equal(p.site, "hopamchuan.com"); assert.equal(p.title, "Con Điên"); assert.equal(p.artist, "Tam Ka PKL");
  assert.equal(p.style, "Disco"); assert.equal(p.key, "C");
  assert.equal(p.text, "Tone gốc D, capo 2 chơi ở [C]\nVer Thơm:\n[C]Ban mai lên, tôi vẫn còn [Em]đang mơ màng\n\n[Dm]Thật vui [G]");
});

test("hopamviet page: entities decoded to Vietnamese letters, style Blues", () => {
  const p = P.parse("https://hopamviet.vn/chord/song/con-dien/W8IUUB8B.html", HAV);
  assert.equal(p.style, "Blues"); assert.equal(p.title, "Con điên");
  assert.match(p.text, /^Vòng hợp âm: \[C\] \[Em\]\n\n1\. \[C\] Ban mai lên, tôi vẫn còn \[Em\] đang mơ màng\nThật \[Dm\] vui vì đã thấy$/);
  assert.equal(P.decode("&Ograve;&ecirc;&#7871;&#x1EA1;"), "Òêếạ");
});

test("other sites refused; a title goes through hopamchuan's search", async () => {
  assert.deepEqual(await P.readSheet({ url: "https://evil.example/x" }, async () => ""), { error: "site" });
  const seen = [];
  const get = async u => { seen.push(u); return u.includes("/search") ? '<a href="https://hopamchuan.com/song/13938/con-dien/?s=1">x</a><a href="https://hopamchuan.com/song/13938/con-dien/KhacDo?s=1">y</a><a href="https://hopamchuan.com/song/99/khac/">z</a>' : HAC; };
  const p = await P.readSheet({ q: "con điên" }, get);
  assert.equal(p.style, "Disco");
  assert.deepEqual(seen, ["https://hopamchuan.com/search?q=con%20%C4%91i%C3%AAn", "https://hopamchuan.com/song/13938/con-dien/"]);
  assert.deepEqual(await P.readSheet({ q: "zzz" }, async () => "<p>no</p>"), { error: "not-found" });
  assert.deepEqual(await P.readSheet({ url: "https://hopamchuan.com/song/1/a/" }, async () => "<p>no chords</p>"), { error: "no-chords" });
});
