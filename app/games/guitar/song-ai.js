"use strict";
/* "🦉 Cú soạn cách tập bài": from the title and links alone (or after Cú looks the song up on the web), Cú's card of
   style, tempo, picking and strumming patterns in the app's notation, chords of each section (no lyrics), intro and
   steps; each part has a button that puts it to work (style, tempo, the pattern in Biến tấu, the chord chart for
   Đệm theo bảng, the intro in Tạo intro). Also "🎧 Nghe tempo" (the microphone hears the video play) and
   "🦉 Cú xếp bài" (styles, tempo and difficulty for many songs at once, then the book sorted by what to practise). */
const SongAi = (() => {
  const cur = () => Songs.cur;
  const btn = (t, f, c = "btn small") => { const b = el("button", c, t); b.onclick = f; return b; };
  const ERR = {
    "no-hub": "Mở Guitar từ Nhà Học Nhí (Ba mẹ chơi) thì mới dùng được Cú AI.",
    "signed-out": "Cú AI cần tài khoản gia đình: mở Nhà Học Nhí → 👪 Ba mẹ → Góc phụ huynh → thẻ Tài khoản và đăng nhập (máy này chưa đăng nhập). Không có AI thì dán trang hợp âm (📋 Dán cả trang), Cú vẫn tự phân tích được.",
    "ai-off": "Cú AI đang tắt: mở Góc phụ huynh → thẻ Tài khoản và bật Cú AI.",
    terms: "Cần đồng ý chính sách trước khi dùng Cú AI: Góc phụ huynh → thẻ Tài khoản, ô đồng ý ở ngay đó.",
    "no-cloud": "Bản này chưa nối máy chủ Cú.",
    auth: "Phiên đăng nhập đã hết hạn: vào Góc phụ huynh → thẻ Tài khoản, đăng xuất rồi đăng nhập lại.",
    off: "Cú AI cần tài khoản gia đình: mở Góc phụ huynh → thẻ Tài khoản, đăng nhập và bật Cú AI. Không có AI thì dán trang hợp âm (📋 Dán cả trang), Cú vẫn tự phân tích được.",
    "bad-input": "Cú trên máy chủ chưa có tính năng này: cần cập nhật (deploy lại) hàm cu-sensei.",
    "daily-limit": "Hôm nay đã hỏi Cú nhiều rồi, mai hỏi tiếp nhé.",
    "need-key": "Cần lưu khoá AI của gia đình trong Góc phụ huynh → thẻ Tài khoản.",
    offline: "Không kết nối được (mất mạng hoặc Cú trả lời quá lâu). Thử lại sau.",
    refused: "Cú không trả lời được câu này.",
  };
  const errText = e => ERR[e] || "Cú đang bận, thử lại sau ít phút.";

  async function run(web) {
    const item = cur(); if (!item) return null;
    const out = $("aiOut"); out.textContent = "";
    const wait = el("p", "ai-note", web ? "🦉 Cú đang tìm trang hợp âm và video của bài..." : "🦉 Cú đang soạn..."); out.append(wait);
    $("aiGo").disabled = $("aiWeb").disabled = true;
    const t0 = Date.now(), tick = setInterval(() => { wait.textContent = (web ? "🦉 Cú đang tìm và đọc trang bài... " : "🦉 Cú đang soạn... ") + Math.round((Date.now() - t0) / 1000) + " giây"; }, 1000);
    /* the chord page itself first: read by the server without AI, so the sheet, the style and the key are the page's */
    let got = null;
    if (web && !item.sheet && typeof StartUi !== "undefined") {
      const u = (item.links || []).find(StartUi.supported);
      got = await StartUi.fetchSheet(item, u ? { url: u } : { q: item.title });
      if (got.error) got = null;
    }
    const r = await Hub.song(GCoach.songAsk(DB.prog, item, web));
    clearInterval(tick); $("aiGo").disabled = $("aiWeb").disabled = false;
    if (!r || r.error || !r.song) {
      if (got && cur() === item) Songs.open(item.id);
      draw(); out.prepend(el("p", "ai-note", (got ? "🦉 Đã lấy " + got.did.join(", ") + " từ " + got.page.site + ". Phần gợi ý thêm của Cú AI: " : "🦉 ") + errText(r && r.error))); return got ? Object.assign({ sheet: true }, r) : r;
    }
    apply(item, r.song, !!r.web);
    if (web && !r.web) item.ai.webMiss = true, save();
    if (cur() === item) { Songs.open(item.id); reveal("sAiCard", { block: "start" }); }
    return r;
  }
  /* keep Cú's card on the song; fill in what the learner has not set yet (style, tempo, links, chord chart) */
  function apply(item, s, web) {
    item.ai = Object.assign({}, s, { at: Date.now(), web });
    const did = [];
    const had = GCoach.songStyle(item);
    if (s.style && !had && (web ? s.sure == null || s.sure >= 0.5 : s.sure != null && s.sure >= 0.7)) { item.styles = item.styles.concat(s.style); did.push("điệu " + s.style); }
    /* read from the song's own page: its style wins over the one picked by hand */
    else if (s.style && web && had && !(item.src && item.src.style) && had.name !== s.style && GPatterns.byName(s.style)) { item.styles = [s.style].concat(item.styles.filter(n => !GPatterns.byName(n))); did.push("đổi điệu " + had.name + " → " + s.style + " theo trang bài"); }
    if (s.bpm && !item.bpm) { item.bpm = s.bpm; did.push(s.bpm + " BPM"); }
    if (!item.sheet && s.sections.length) { item.chart = GCoach.chartOf(s); did.push("hợp âm " + s.sections.length + " đoạn"); }
    const add = (s.sources || []).filter(u => !item.links.includes(u)).slice(0, 3);
    if (add.length) { item.links = item.links.concat(add); did.push(add.length + " link nguồn"); }
    save();
    toast("Cú đã soạn xong" + (did.length ? ": " + did.join(", ") : "") + ".");
  }

  function draw() {
    const item = cur(), out = $("aiOut"); out.textContent = "";
    $("sAiCard").hidden = !item || item.kind !== "song";
    if (!item || item.kind !== "song") return;
    const a = item.ai;
    $("aiGo").textContent = a ? "🦉 Cú gợi ý lại" : "🦉 Cú gợi ý";
    $("aiHint").hidden = !!a;
    if (!a) { out.append(tempoRow()); return; }
    const row = (k, v) => { const r = el("div", "info-row"); r.append(el("span", "muted", k), typeof v === "string" ? el("b", null, v) : v); out.append(r); return r; };
    const st = P.byName(a.style), mine = GCoach.songStyle(item);
    const head = row("Điệu", (a.style || "chưa rõ") + (a.bpm ? " · " + a.bpm + " BPM" : "") + (a.key ? " · tone " + a.key : "") + (a.capo ? " · capo " + a.capo : ""));
    if (st && (!mine || mine.name !== st.name)) head.append(btn("Dùng " + st.name, () => { item.styles = [st.name].concat(item.styles.filter(n => n !== st.name)); save(); Songs.open(item.id); }));
    if (a.bpm && item.bpm !== a.bpm) head.append(btn("Đặt " + a.bpm + " BPM", () => { item.bpm = a.bpm; save(); $("sBpm").value = a.bpm; Songs.drawPlan(); draw(); }));
    if (a.why) out.append(el("p", "small", a.why));
    const meta = [a.level ? "độ khó " + a.level + "/5" : "", a.sure != null ? "Cú chắc " + Math.round(a.sure * 100) + "%" : "", a.web ? "đã đọc trên mạng" : a.webMiss ? "chưa đọc được link (Cú lúc này không lên mạng được, kiểm tra khoá AI là Claude)" : "theo hiểu biết của Cú", new Date(a.at).toLocaleDateString("vi-VN")].filter(Boolean);
    out.append(el("p", "small muted", meta.join(" · ")));
    const ac = item.accomp && item.accomp.style === (st && st.name) ? item.accomp : null;
    if (st) for (const [kind, name] of [["pick", "Rải"], ["strum", "Quạt"]]) {
      let text = GCoach.aiPattern(a, kind), own = a[kind] === text;
      const mineP = ac && (kind === "pick" ? ac.verse : ac.chorus);
      if (!own && mineP) text = mineP.text;
      const r = row(name, el("code", "pat", text));
      if (!own) r.append(el("span", "small muted", mineP ? " (Cú chọn theo điệu và trình độ: " + mineP.name + ")" : " (mẫu gốc của điệu)"));
      r.append(btn("🎯 Tập mẫu này", () => train(st, text, kind, a.bpm)));
    }
    if (a.feel) row("Cách đệm", a.feel);
    const an = GCoach.songInfo(item);
    a.sections.forEach(s => {
      const r = row(s.name, s.chords.join(" – "));
      const k = an ? an.sections.findIndex(x => x.name === s.name) : -1;
      if (k >= 0 && mine && typeof Along !== "undefined") r.append(btn("🎼 Đệm đoạn này", () => Along.open(k, Math.round((a.bpm || mine.bpm) * 0.8 / 5) * 5)));
    });
    if (item.chart && !item.sheet) out.append(el("p", "small muted", "Bảng hợp âm Cú dựng (không có lời) đã dùng cho lộ trình, Đệm theo bảng và Tạo intro. Muốn có lời: mở link nguồn bên dưới, chép cả trang rồi 📋 Dán cả trang."));
    if (a.intro && a.intro.chords.length) {
      const r = row("Intro", a.intro.chords.join(" – ") + (a.intro.how ? " · " + a.intro.how : ""));
      if (typeof IntroUi !== "undefined") r.append(btn("✨ Tạo intro này", () => { IntroUi.open(); IntroUi.pickCu(); reveal("introGen", { behavior: "smooth", block: "center" }); }));
    }
    if (a.steps.length) { const d = el("details", "more"); d.append(el("summary", "small", "Lời khuyên tập thêm của Cú (lộ trình chính ở thẻ 🚀 phía trên)")); const ol = el("ol", "small"); a.steps.forEach(t => ol.append(el("li", null, t))); d.append(ol); out.append(d); }
    if (a.sources.length) {
      const p = el("p", "small"); p.append(el("span", "muted", "Nguồn: "));
      a.sources.forEach(u => { const l = el("a", null, GSongbook.site(u) + " ↗"); l.href = u; l.target = "_blank"; l.rel = "noopener"; p.append(l, " "); });
      out.append(p);
    }
    out.append(tempoRow());
  }
  /* the pattern into Biến tấu (Luyện tab) at 80% of the song's tempo */
  function train(st, text, kind, bpm) {
    Practice.openLevel(st.id, kind === "pick" ? 1 : 3);
    if (typeof VaryUi === "undefined") return;
    VaryUi.setStyle(st.id);
    VaryUi.load(text, (kind === "pick" ? "Rải" : "Quạt") + " bài " + (cur() ? cur().title : "").slice(0, 30));
    VaryUi.bpm = Math.max(40, Math.round((bpm || st.bpm) * 0.8 / 5) * 5); $("vBpm").textContent = VaryUi.bpm;
    reveal("vCard", { behavior: "smooth", block: "start" });
    toast("Mẫu của bài đã vào bảng Biến tấu, chậm hơn 20%. Bấm ▶ Chơi để chấm.");
  }

  /* ---------- 🎧 tempo by ear: the microphone hears the video (or a recording) play for 15 seconds ---------- */
  let listening = false;
  function tempoRow() {
    const r = el("div", "row"), b = btn(listening ? "⏹ Đang nghe..." : "🎧 Nghe điệu và tempo từ video", () => listen()), info = el("span", "small muted");
    info.id = "aiTempo"; r.append(b, info); return r;
  }
  /* the heard tempo, halved or doubled into the style's usual range */
  function fit(bpm, st) {
    if (!bpm || !st) return bpm;
    let b = bpm; while (b > st.bpm * 1.45) b /= 2; while (b < st.bpm * 0.6) b *= 2;
    return Math.round(b);
  }
  async function listen(secs = 15) {
    const item = cur(); if (!item || listening) return null;
    if (!(await Mic.ensure())) return null;
    if (!GAudio.worklet) { toast("Trình duyệt này không nghe được (thiếu AudioWorklet)."); return null; }
    const yt = item.links.map(GSongbook.youtubeId).find(Boolean);
    if (yt && $("yt").hidden) Yt.open(yt);
    listening = true; draw();
    toast("Bật video (▶), để loa vừa đủ nghe. Cú nghe " + secs + " giây.");
    const frames = [], off = GAudio.onFrames(f => frames.push(...f));
    await new Promise(r => setTimeout(r, secs * 1000));
    off(); listening = false;
    const st = GCoach.songStyle(item), heard = GRhythm.tempo(frames, { key: "h" }), g = GRhythm.styleGuess(frames, { key: "h" });
    draw();
    const info = $("aiTempo");
    if (!heard) { if (info) info.textContent = "Chưa nghe rõ nhịp: tăng loa, để điện thoại gần loa hơn, rồi thử lại."; return null; }
    /* the groove: where the hits fall in the bar says the style; its tempo is the felt beat of that style */
    const top = g && g.ranked[0], guess = top && top.score >= 0.8 ? GPatterns.style(top.id) : null;
    const b = guess ? g.bpm : fit(heard, st);
    if (info) {
      info.textContent = "";
      if (guess) {
        const second = g.ranked[1] && g.ranked[1].score >= top.score - 0.05 ? GPatterns.style(g.ranked[1].id) : null;
        info.append("🦉 Cú nghe: khoảng " + b + " BPM, nhịp " + g.meter + (g.triplet ? ", mỗi phách chia ba" : ", mỗi phách chia đôi") +
          (g.offbeat >= 0.7 ? ", phách nghịch nhấn mạnh gần bằng phách chính" : g.offbeat <= 0.3 ? ", phách nghịch nhẹ" : "") +
          " → giống " + guess.name + (second ? " (hoặc " + second.name + ")" : "") + ". Đây là đoán theo tai, chưa chắc bằng trang hợp âm ghi. ");
        if (!(st && st.id === guess.id)) info.append(btn("Đặt điệu " + guess.name + ", " + b + " BPM", () => { item.styles = [guess.name].concat((item.styles || []).filter(n => !GPatterns.byName(n))); item.bpm = b; save(); Songs.open(item.id); toast("Điệu " + guess.name + ", " + b + " BPM."); }));
        else info.append(btn("Đặt " + b + " BPM", () => { item.bpm = b; save(); $("sBpm").value = b; Songs.drawPlan(); toast("Tempo bài: " + b + " BPM."); }));
      } else {
        info.textContent = "Cú nghe khoảng " + b + " BPM" + (heard !== b && st ? " (nghe " + heard + ", quy về nhịp điệu " + st.name + ")" : "") + ". Chưa nghe rõ cách nhấn phách để đoán điệu: nghe đoạn có trống hoặc tiếng đàn đệm rõ. ";
        info.append(btn("Đặt " + b + " BPM", () => { item.bpm = b; save(); $("sBpm").value = b; Songs.drawPlan(); toast("Tempo bài: " + b + " BPM."); }));
      }
    }
    return Object.assign({ bpm: b }, guess ? { style: guess.name, groove: g } : {});
  }

  /* ---------- 🦉 Cú xếp bài: many titles at once ---------- */
  async function tagAll() {
    const todo = DB.items.filter(i => i.kind === "song" && !i.ai && !i.tag);
    const b = $("aiTagBtn"); b.disabled = true;
    let done = 0, err = null;
    for (let k = 0; k < todo.length && !err; k += 20) {
      const part = todo.slice(k, k + 20);
      b.textContent = "🦉 Cú đang xếp " + Math.min(todo.length, k + 20) + "/" + todo.length + "...";
      const r = await Hub.song({ task: "tag", titles: part.map(i => i.title) });
      if (!r || r.error) { err = (r && r.error) || "ai"; break; }
      for (const t of r.tags || []) {
        const i = part[t.i]; if (!i) continue;
        i.tag = { style: t.style, bpm: t.bpm, level: t.level, sure: t.sure, at: Date.now() }; done++;
        if (t.style && t.sure >= 0.7 && !GCoach.songStyle(i)) i.styles = i.styles.concat(t.style);
        if (t.bpm && !i.bpm && t.sure >= 0.5) i.bpm = t.bpm;
      }
      save();
    }
    b.disabled = false; b.textContent = "🦉 Cú xếp bài";
    DB.set.songSort = $("fSort").value = "next"; save(); Songs.drawList();
    toast(err ? (done ? "Cú đã xếp " + done + " bài. " : "") + errText(err) + (done ? "" : " Sổ bài vẫn được sắp theo độ khó từ hợp âm đã có.")
      : todo.length ? "Cú đã gán điệu, tempo, độ khó cho " + done + " bài và sắp sổ bài theo thứ tự nên tập." : "Sổ bài đã sắp theo thứ tự Cú gợi ý tập.");
    return { done, err };
  }

  /* a saved link to a chord page is the song's own page: Cú always reads it (the web way), never guesses past it */
  const pageLink = item => (item.links || []).some(u => /hopam|chord|tab|guitar|amnhac|loibaihat/i.test(u));
  $("aiGo").onclick = () => { const i = cur(); run(!!(i && pageLink(i))); };
  $("aiWeb").onclick = () => run(true);
  $("aiTagBtn").onclick = tagAll;
  return { run, apply, draw, train, listen, fit, tagAll };
})();
