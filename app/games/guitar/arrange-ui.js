"use strict";
/* "🦉 Cú soạn bài tập" in a song's Tab card: the whole song as a tab (GArrange) from its chords. A song with only a
   title or a link gets its chords first from Cú's web lookup (SongAi.run(true)), then the tab is made. The old tab
   is kept for "↶ Lấy lại tab cũ". */
const ArrangeUi = (() => {
  let kind = DB.set.arrKind || "song", busy = false;
  /* the verse and chorus patterns of the song's "Cách đệm" (🚀), used by Rải + quạt */
  const acc = i => i && i.accomp ? { verse: i.accomp.verse && i.accomp.verse.text, chorus: i.accomp.chorus && i.accomp.chorus.text } : {};
  const cur = () => Songs.cur;
  function draw() {
    const i = cur(), kb = $("arrKinds"); kb.textContent = "";
    $("arrOther").hidden = !(i && i.tabArr);
    if (i) $("arrLen").value = i.chordLen || "lyric";
    GArrange.KINDS.forEach(k => { const b = el("button", "chip" + (k.id === kind ? " on" : ""), k.name); b.onclick = () => { kind = k.id; DB.set.arrKind = kind; save(); draw(); }; kb.append(b); });
    $("arrInfo").textContent = i && i.tabArr && (i.tab || "").length === i.tabArr.n ? "Tab đang là bài tập Cú soạn: " + i.tabArr.style + ", " + (GArrange.KINDS.find(k => k.id === i.tabArr.kind) || {}).name + ", " + i.tabArr.bars + " ô nhịp, " + i.tabArr.sections + " câu." : "";
  }
  function styleOf(i, an) { return GCoach.songStyle(i) || (an && an.style && GPatterns.byName(an.style.name || an.style)) || GPatterns.style("ballad"); }

  /* tabs Cú wrote before 0.23 lost their rests (the text could not hold them), so the rhythm ran together: written
     again the same way when the song is opened, unless the learner has changed them */
  function renew(i) {
    const a = i && i.tabArr; if (!a || a.v || (i.tab || "").length !== a.n) return;
    const an = GCoach.songInfo(i); if (!an) return;
    const res = GArrange.make(an, Object.assign({ style: GPatterns.byName(a.style) || styleOf(i, an), kind: a.kind, len: i.chordLen || "lyric", shift: i.shift || 0, capo: i.capo || 0, seed: GIntro.seedOf(i.id, a.kind, i.introVar || 0) }, acc(i)));
    if (!res) return;
    i.tab = res.text; i.tabSub = res.sub; delete i.tabDoc;
    i.tabArr = { v: 2, style: res.style, kind: res.kind, bars: res.bars, sections: res.sections, n: res.text.length, at: a.at };
    save();
  }
  async function make() {
    const i = cur(); if (!i || busy) return null;
    let an = GCoach.songInfo(i);
    if (!an) {
      /* only a title or a link: Cú finds the chords on the web first */
      busy = true; $("arrMake").disabled = true;
      $("arrInfo").textContent = "🦉 Bài chưa có hợp âm: Cú đang tìm trang hợp âm của bài...";
      let r = null;
      if (typeof StartUi !== "undefined") {
        const u = (i.links || []).find(StartUi.supported);
        r = await StartUi.fetchSheet(i, u ? { url: u } : { q: i.title });
        if (!r.error) toast("Đã lấy hợp âm từ " + r.page.site + ": " + r.did.join(", ") + ".");
      }
      if (!GCoach.songInfo(i) && typeof SongAi !== "undefined") r = await SongAi.run(true);
      busy = false; $("arrMake").disabled = false;
      an = GCoach.songInfo(i);
      if (!an) {
        $("arrInfo").textContent = (r && r.error === "off" || r && r.error === "need-key" || !r ? "Cú AI chưa bật nên chưa tự tìm được hợp âm. " : "Cú chưa tìm được hợp âm của bài. ") +
          "Mở trang hợp âm (ví dụ hợp âm chuẩn), chép cả trang rồi dán vào ô lời bài, sau đó bấm lại.";
        return null;
      }
    }
    const st = styleOf(i, an);
    const res = GArrange.make(an, Object.assign({ style: st, kind, len: i.chordLen || "lyric", shift: i.shift || 0, capo: i.capo || 0, seed: GIntro.seedOf(i.id, kind, i.introVar || 0) }, acc(i)));
    if (!res) { toast("Chưa soạn được: các hợp âm của bài chưa đọc được."); return null; }
    if (i.tab && i.tab.trim() && !i.tabArr && !i.tabGen) i.tabPrev = i.tab;
    i.tab = res.text; i.tabSub = res.sub;
    const bpm = i.bpm || res.bpm || st.bpm;
    i.tabBpm = Math.max(40, Math.round(bpm * 0.8 / 5) * 5);
    delete i.tabGen; i.tabArr = { v: 2, style: res.style, kind: res.kind, bars: res.bars, sections: res.sections, n: res.text.length, at: Date.now() };
    save(); TabUi.open(); if (typeof IntroUi !== "undefined") IntroUi.open(); draw();
    setTimeout(() => reveal("tpStage", { block: "start" }), 50);
    toast((GCoach.songStyle(i) ? "" : "Bài chưa chọn điệu, Cú tạm dùng " + st.name + ": chọn điệu đúng ở đầu bài rồi soạn lại. ") + "Cú đã soạn " + res.bars + " ô nhịp, " + res.sections + " câu (" + res.style + ", " + (GArrange.KINDS.find(k => k.id === kind) || {}).name.toLowerCase() + "), tempo " + i.tabBpm + " để tập. Bấm ▶ nghe, bật Lặp câu để tập từng câu." + (res.skipped.length ? " Bỏ qua hợp âm lạ: " + res.skipped.join(", ") + "." : ""));
    return res;
  }
  $("arrMake").onclick = make;
  /* 0.30: another arrangement of the same song (another seed: other patterns, other changes, another intro); the
     same seed always gives back the same one */
  $("arrOther").onclick = async () => { const i = cur(); if (!i) return; i.introVar = (i.introVar || 0) + 1; save(); const r = await make(); if (r) toast("Bản số " + (i.introVar + 1) + " của bài. Bấm tiếp để nghe bản khác."); };
  $("arrLen").onchange = e => { const i = cur(); if (!i) return; i.chordLen = e.target.value; save(); };
  /* the learner edits the tab by hand: it is no longer Cú's */
  $("sTab").addEventListener("input", () => { const i = cur(); if (i && i.tabArr) { delete i.tabArr; save(); draw(); } });
  /* the intro maker's undo brings back the tab from before Cú's arrangement too */
  $("inUndo").addEventListener("click", () => { const i = cur(); if (i && i.tabArr && !i.tabPrev) { delete i.tabArr; save(); draw(); } });
  function open() { draw(); }
  return { open, make, renew, draw, set kind(k) { kind = k; } };
})();
