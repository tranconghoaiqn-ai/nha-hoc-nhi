"use strict";
/* 🚀 Học bài từ A đến Z. From the song book: type a name (or paste a hopamchuan / hopamviet link) and press 🚀;
   on a song's page: the card "🚀 Học bài này từ A đến Z" with the path GStart.steps and one button that does
   everything it can by itself:
   1. the chord sheet, read from the chord page by the Cú server (Hub.sheet, no AI): the saved link, else the first
      hit on Hợp Âm Chuẩn for the title; the page's style (điệu) and key win over guesses; "Bản khác" for other hits;
   2. the accompaniment of THIS song (GStart.accomp: picking for verses, strumming for chorus, at the learner's level);
   3. the whole song as a tab (ArrangeUi.make) and Cú's lesson path per câu (LessonUi).
   A chord-page link added to a song is read at once. Progress shows in the song book ("A→Z 4/6"). */
const StartUi = (() => {
  const cur = () => Songs.cur;
  let busy = false;
  const SITES = /(^|\.)(hopamchuan\.com|hopamviet\.vn)$/i;
  const supported = u => { try { return SITES.test(new URL(u).hostname); } catch (e) { return false; } };
  const ERR = {
    "no-hub": "Mở Guitar từ Nhà Học Nhí (Ba mẹ chơi) thì Cú mới đọc trang hợp âm giúp được.",
    "signed-out": "Cần đăng nhập tài khoản gia đình trong Nhà Học Nhí → Cài đặt để Cú đọc trang hợp âm.",
    "no-cloud": "Bản này chưa nối máy chủ Cú.",
    "old-hub": "Nhà Học Nhí cần cập nhật (tải lại trang) để đọc trang hợp âm.",
    "bad-input": "Máy chủ Cú chưa có tính năng đọc trang hợp âm: cần deploy lại hàm cu-sensei.",
    site: "Cú mới đọc được trang hopamchuan.com và hopamviet.vn.",
    "not-found": "Không tìm thấy bài này trên Hợp Âm Chuẩn. Thử gõ tên đầy đủ hơn, hoặc dán link trang hợp âm.",
    "no-chords": "Trang này không có hợp âm đọc được.",
    fetch: "Trang hợp âm không trả lời (mạng chậm). Thử lại sau ít phút.",
    offline: "Không kết nối được máy chủ Cú. Thử lại sau.",
  };
  const errText = e => ERR[e] || "Chưa đọc được trang hợp âm (" + (e || "lỗi") + ").";
  function level(st) {
    if (!st) return 1;
    const n = GCoach.levelsOf(st.id).filter(m => GCoach.passed(DB.prog, st.id, m)).length;
    return n >= 3 ? 3 : n >= 1 ? 2 : 1;
  }

  /* put a read chord page on the song */
  function applyPage(item, p) {
    const r = GSheet.clean(p.text);
    if (!GMusic.chordsOf(GMusic.parseSheet(r.text)).length) return null;
    if (item.sheet && item.sheet !== r.text) item.sheetPrev = item.sheet;
    item.sheet = r.text; item.info = Object.assign({}, r.meta);
    if (p.title && (!item.title || item.title === "Bài mới" || /^https?:/i.test(item.title))) item.title = p.title;
    const did = ["lời + hợp âm"];
    const st = GStart.styleOf(p.style), had = GCoach.songStyle(item);
    if (st && GPatterns.byName(st.name)) {
      item.styles = [st.name].concat(item.styles.filter(n => !GPatterns.byName(n)));
      if (!had || had.name !== st.name) did.push("điệu " + st.name + (st.exact ? "" : " (trang ghi " + p.style + ")"));
    }
    if (!item.links.includes(p.url)) item.links = item.links.concat(p.url);
    item.src = { site: p.site, url: p.url, title: p.title, artist: p.artist, style: p.style || "", key: p.key || "", alts: p.alts || (item.src && item.src.alts) || [], at: Date.now() };
    item.capo = 0; item.shift = 0;
    delete item.accomp;
    return did;
  }
  async function fetchSheet(item, body) {
    const r = await Hub.sheet(body);
    if (!r || r.error) return { error: (r && r.error) || "offline" };
    const did = applyPage(item, r);
    if (!did) return { error: "no-chords" };
    save();
    return { page: r, did };
  }
  const pageLinkOf = item => (item.links || []).find(supported);

  /* the whole path, as far as the app can go alone */
  async function go(item = cur(), { make = true } = {}) {
    if (!item || busy) return null;
    busy = true; note("🦉 Cú đang làm từ A đến Z cho bài này...");
    try {
      let an = GCoach.songInfo(item);
      if (!item.sheet) {
        const u = pageLinkOf(item);
        note(u ? "🦉 Đang đọc trang hợp âm đã lưu..." : "🦉 Đang tìm \"" + item.title + "\" trên Hợp Âm Chuẩn...");
        const r = await fetchSheet(item, u ? { url: u } : { q: item.title });
        if (r.error) {
          if (!an) { note("🦉 " + errText(r.error) + " Hoặc mở trang hợp âm, chép cả trang rồi 📋 Dán cả trang bên dưới."); return r; }
          toast(errText(r.error));
        } else toast("Đã lấy từ " + r.page.site + ": " + r.did.join(", ") + ".");
        an = GCoach.songInfo(item);
      }
      const st = GCoach.songStyle(item);
      if (!st) { save(); Songs.open(item.id); note("🦉 Đã có hợp âm. Trang không ghi điệu: chọn điệu ở hàng chip phía trên (hoặc 🎧 Nghe điệu từ video), rồi bấm 🚀 lần nữa."); return { need: "style" }; }
      if (!item.accomp) item.accomp = GStart.accomp(st, { level: level(st), title: item.title });
      if (!item.bpm) item.bpm = st.bpm;
      save(); Songs.open(item.id);
      if (make && !(item.tab && item.tab.trim() && (item.tabArr || item.tabDoc))) {
        note("🦉 Đang soạn bài tập trọn bài...");
        ArrangeUi.kind = DB.set.arrKind || (level(st) >= 2 ? "strum" : "pick");
        await ArrangeUi.make();
      }
      note(""); draw();
      const t = $("tlBox"); if (t && !t.hidden) setTimeout(() => t.scrollIntoView({ block: "center" }), 120);
      return { ok: true };
    } finally { busy = false; }
  }
  function note(t) { const n = $("stNote"); if (n) { n.textContent = t; n.hidden = !t; } }

  function draw() {
    const item = cur(); const card = $("stCard");
    card.hidden = !item || item.kind !== "song";
    if (card.hidden) return;
    const st = GCoach.songStyle(item), an = GCoach.songInfo(item), path = GStart.steps(item, { an, st });
    const prac = Songs.practiceSteps(GCoach.songPlan(item, DB.prog, DB.items));
    $("stHead").textContent = "🚀 Học bài này từ A đến Z · " + (path.done + prac.filter(s => s.done).length) + "/" + (path.total + prac.length);
    const box = $("stSteps"); box.textContent = "";
    path.steps.forEach((s, k) => {
      const r = el("div", "st-step" + (s.done ? " done" : "") + (path.next === s ? " now" : ""));
      r.append(el("span", "st-n", s.done ? "✓" : String(k + 1)));
      const m = el("div"); m.append(el("b", null, s.name), el("div", "small muted", s.how || ""));
      if (s.id === "accomp" && item.accomp && st) {
        const a = item.accomp, rows = el("div", "st-acc");
        for (const [lab, p, kind] of [["Phiên khúc (" + a.verse.name + ")", a.verse, "pick"], ["Điệp khúc (" + a.chorus.name + ")", a.chorus, /[XL]/.test(a.chorus.text) ? "strum" : "pick"]]) {
          const rr = el("div", "row"); rr.append(el("span", "small", lab));
          const pic = el("div", "slots"); drawSlots(pic, { melodic: false, slots: GPatterns.parse(p.text), meter: st.meter, sub: st.sub }, null); rr.append(pic);
          const b = el("button", "btn small", "🎯 Tập"); b.onclick = () => SongAi.train(st, p.text, kind, item.bpm); rr.append(b); rows.append(rr);
        }
        const re = el("button", "btn small", "🔀 Cách đệm khác"); re.onclick = () => { item.accomp = GStart.accomp(st, { level: level(st), title: item.title + "#" + Date.now() }); save(); draw(); };
        rows.append(re); m.append(rows);
      }
      if (s.id === "style" && !s.done) {
        const rr = el("div", "row"), g = (GCoach.songPlan(item, DB.prog, DB.items).steps.find(x => x.id === "style") || {}).guess;
        if (g) { const b = el("button", "btn small", "Thử " + g + " (gợi ý yếu)"); b.onclick = () => { item.styles = item.styles.concat(g); save(); Songs.open(item.id); }; rr.append(b); }
        const b = el("button", "btn small", "Chọn điệu ↓"); b.onclick = () => $("sStyles").scrollIntoView({ block: "center" }); rr.append(b);
        if (typeof SongAi !== "undefined") { const h = el("button", "btn small", "🎧 Nghe điệu, tempo từ video"); h.onclick = () => { $("sMore").open = true; $("sAiCard").scrollIntoView({ block: "center" }); SongAi.listen(); }; rr.append(h); }
        m.append(rr);
      }
      if (s.id === "sheet" && !s.done) {
        const rr = el("div", "row"), b = el("button", "btn small", "📋 Dán cả trang"); b.onclick = () => Songs.openPaste(); rr.append(b); m.append(rr);
      }
      if (s.id === "sheet" && item.src && item.src.alts && item.src.alts.length) {
        const rr = el("div", "row"); rr.append(el("span", "small muted", "Không đúng bài/bản? "));
        item.src.alts.forEach((u, j) => { const b = el("button", "btn small", "Bản khác: " + pageName(u, j)); b.onclick = () => other(u); rr.append(b); });
        m.append(rr);
      }
      r.append(m); box.append(r);
    });
    $("stGo").textContent = path.done === path.total ? "🔁 Tập tiếp" : path.next && path.next.id === "lesson" ? "▶ Vào bài học" : "🚀 Cú làm giúp các bước còn lại";
  }
  /* a chord page's address carries the song's name (…/song/123/ten-bai/): enough to tell the versions apart */
  function pageName(u, j) {
    let s = ""; try { s = decodeURIComponent(new URL(u).pathname).split("/").filter(x => /[a-z]/i.test(x) && !/^(song|hop-am)$/i.test(x)).pop() || ""; } catch (e) {}
    s = s.replace(/\.html?$/i, "").replace(/[-_]+/g, " ").trim().slice(0, 40);
    return (s || "trang") + " (" + (j + 1) + ")";
  }
  async function other(u) {
    const item = cur(); if (!item || busy) return;
    busy = true; note("🦉 Đang đọc bản khác...");
    const keep = item.src;
    item.sheet = ""; const r = await fetchSheet(item, { url: u });
    busy = false;
    if (r.error) { if (item.sheetPrev) item.sheet = item.sheetPrev; item.src = keep; save(); note("🦉 " + errText(r.error)); return; }
    item.src.alts = (keep.alts || []).filter(x => x !== u).concat(keep.url);
    delete item.tabArr; save(); Songs.open(item.id); toast("Đã đổi sang bản " + r.page.site + ": " + r.did.join(", ") + ".");
  }
  $("stGo").onclick = () => {
    const item = cur(); if (!item) return;
    const p = GStart.steps(item, { st: GCoach.songStyle(item), an: GCoach.songInfo(item) });
    if (p.next && p.next.id === "lesson" || !p.next) { $("tlBox").scrollIntoView({ block: "center" }); return; }
    go(item);
  };

  /* the song book: name or link, then the whole path */
  async function quick(text) {
    const t = String(text || "").trim(); if (!t) { toast("Gõ tên bài hoặc dán link trang hợp âm."); return null; }
    const link = /^https?:\/\//i.test(t);
    if (link && !supported(t)) { toast("Link này Cú chưa đọc được. Dán link hopamchuan.com hoặc hopamviet.vn, hoặc gõ tên bài."); return null; }
    const same = DB.items.find(i => i.kind === "song" && (link ? i.links.includes(t) : i.title.trim().toLowerCase() === t.toLowerCase()));
    const item = same || GSongbook.item({ title: link ? "Bài mới" : t });
    if (!same) { if (link) item.links = [t]; DB.items.unshift(item); save(); }
    $("startQ").value = "";
    Songs.open(item.id);
    return go(item);
  }
  $("startGo").onclick = () => quick($("startQ").value);
  $("startQ").addEventListener("keydown", e => { if (e.key === "Enter") quick($("startQ").value); });

  /* a chord-page link added by hand is read at once */
  $("addLink").addEventListener("click", () => setTimeout(() => {
    const item = cur(); if (!item || busy) return;
    const u = item.links[item.links.length - 1];
    if (u && supported(u) && (!item.src || item.src.url !== u)) {
      busy = true; note("🦉 Đang đọc trang hợp âm vừa thêm...");
      fetchSheet(item, { url: u }).then(r => {
        busy = false;
        if (r.error) { note("🦉 " + errText(r.error)); return; }
        delete item.tabArr; save(); Songs.open(item.id); toast("Đã lấy từ " + r.page.site + ": " + r.did.join(", ") + ".");
      });
    }
  }, 0));

  function open() { note(""); draw(); }
  return { open, draw, go, quick, fetchSheet, applyPage, supported, level, get busy() { return busy; } };
})();
