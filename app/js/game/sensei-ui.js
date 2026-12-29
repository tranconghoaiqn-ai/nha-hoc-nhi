"use strict";
/* Cú Sensei on the child's page (question chips, the answer, a "Vào học" button straight into the suggested game),
   the parent's note in the parent corner, and questions that games send through the bridge (Kana Nhí's "Hỏi Cú Sensei").
   With the family account signed in and online, Claude answers through the Edge Function; otherwise the rules do. */
const SenseiUI = (() => {
  let history = [], busy = false;
  const ERR = { "daily-limit": "Hôm nay Cú trả lời nhiều rồi, mai hỏi tiếp nhé.", auth: "Bố mẹ cần đăng nhập lại tài khoản gia đình.",
    "need-key": "Bố mẹ cần thêm khoá AI ở Góc phụ huynh → Tài khoản.", "bad-key": "Khoá AI của gia đình không dùng được nữa, bố mẹ kiểm tra lại nhé." };

  /* AI first, rules as the fallback; resolves { text, ai, note } */
  async function reply({ mode, question, qid, child, detail }) {
    const ctx = Sensei.context(FAM, child, CATALOG.GAMES);
    if (detail) ctx.detail = detail;
    try {
      const r = await Account.ask({ mode, question, context: ctx, history: mode === "kid" ? history.slice(-6) : [] });
      return { text: r.reply, ai: true };
    } catch (e) {
      const text = mode === "parent" ? Sensei.parentNote(ctx, child.name) : qid ? Sensei.answer(ctx, qid) : Sensei.answer(ctx, "today");
      return { text, ai: false, note: ERR[e.message] || "" };
    }
  }
  function speak(text) {
    try {
      if (!window.speechSynthesis) return;
      const v = speechSynthesis.getVoices().find(x => /^vi/i.test(x.lang)); if (!v) return;
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 0.95; speechSynthesis.speak(u);
    } catch (e) {}
  }

  /* the child's page */
  function render(c) {
    history = [];
    const box = $("senseiQs"); box.textContent = "";
    for (const q of Sensei.QUESTIONS) { const b = el("button", "chip", q.q); b.dataset.q = q.id; b.onclick = () => askKid(c, q); box.append(b); }
    /* the questions stay folded until the child taps Cú, so the games come first on a small screen */
    box.hidden = true; $("senseiNote").hidden = true; $("senseiOpen").hidden = false;
    $("senseiReply").textContent = ""; $("senseiReply").hidden = true; $("senseiTag").textContent = "";
    /* one big button straight into the game Cú suggests */
    const g = Sensei.pick(Sensei.context(FAM, c, CATALOG.GAMES)), go = $("senseiGo");
    go.hidden = !g;
    if (g) { go.textContent = (g.label ? "▶ Chơi tiếp " : "▶ Chơi thử ") + CATALOG.get(g.id).short; go.onclick = () => Play.open(CATALOG.get(g.id), c); }
    $("senseiMode").textContent = Account.user && FAM.ai !== false && Family.agreed(FAM) ? "AI" : "";
  }
  /* a child who cannot read yet taps the owl: Cú reads its words aloud */
  { const o = document.querySelector("#kid .owl"); o.setAttribute("role", "button"); o.setAttribute("aria-label", "Nghe Cú đọc"); o.onclick = () => speak($("senseiReply").hidden ? $("kidHello").textContent : $("senseiReply").textContent); }
  $("senseiOpen").onclick = () => { $("senseiQs").hidden = false; $("senseiNote").hidden = false; $("senseiOpen").hidden = true; };
  async function askKid(c, q) {
    if (busy) return; busy = true;
    const out = $("senseiReply"); out.hidden = false; out.textContent = "Cú Sensei đang nghĩ…"; out.classList.add("thinking");
    const r = await reply({ mode: "kid", question: q.q, qid: q.id, child: c });
    busy = false; if (kid() !== c) return;
    out.classList.remove("thinking"); out.textContent = r.text; $("senseiTag").textContent = r.note || "";
    history.push({ role: "user", text: q.q }, { role: "assistant", text: r.text });
    speak(r.text);
    const g = Sensei.pick(Sensei.context(FAM, c, CATALOG.GAMES)), go = $("senseiGo");
    go.hidden = !g || q.id === "good";
    if (g) { go.textContent = "▶ Vào học " + CATALOG.get(g.id).short; go.onclick = () => Play.open(CATALOG.get(g.id), c); }
  }

  /* the parent corner: a note for one child */
  async function parentNote(c, box) {
    box.hidden = false; box.textContent = "Cú Sensei đang xem tiến độ của " + c.name + "…";
    const r = await reply({ mode: "parent", question: "Nhận xét tiến độ học của bé và gợi ý cho tuần tới.", child: c });
    box.textContent = "";
    box.append(el("b", null, "🦉 Cú Sensei nhận xét " + c.name), el("p", null, r.text),
      el("p", "small muted", r.ai ? "Viết bằng AI (Claude) từ tóm tắt tiến độ, không gửi tên hay ảnh của bé." : (r.note ? r.note + " " : "") + "Nhận xét theo quy tắc có sẵn (chưa dùng AI: chưa đăng nhập, không có mạng, hoặc đã tắt AI)."));
  }

  /* a game asks for Cú Sensei (bridge message "ask"): answer it for the child playing */
  async function forGame(game, win, m) {
    const c = Play.child; if (!c) return;
    const d = m.data || {}, question = String(d.question || "").slice(0, 200) || "Hôm nay con nên luyện gì?";
    let detail = "";
    try { const x = Object.assign({}, d.context || {}); delete x.learner; delete x.name; detail = JSON.stringify(x).slice(0, 1500); } catch (e) {}
    const r = await reply({ mode: "kid", question, child: c, detail });
    Link.send(win, game, "answer", { re: m.id, reply: r.text, ai: r.ai });
  }
  return { speak, render, reply, parentNote, forGame, askKid };
})();
