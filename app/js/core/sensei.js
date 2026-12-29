"use strict";
/* Cú Sensei's own rules: what to learn next, praise, what is weak, a tip; and a short note for parents.
   These answer when there is no network, no family account, or the AI is off. They also build the context that the
   AI receives: age, time left and each game's progress summary. Never the child's name, photo or face. No DOM here. */
const Sensei = (() => {
  const QUESTIONS = [
    { id: "today", q: "Hôm nay con nên học gì?" },
    { id: "good", q: "Con đang giỏi ở đâu?" },
    { id: "weak", q: "Con cần luyện thêm chỗ nào?" },
    { id: "tip", q: "Cú ơi, cho con một mẹo học nhé!" }
  ];
  const TIPS = {
    conhi: ["Trước khi đi một nước, con nhìn xem quân nào của bạn đang dọa quân mình nhé.", "Con mã đi hình chữ L: hai ô thẳng rồi một ô ngang.", "Đưa các quân nhỏ ra giữa bàn cờ trước, vua thì giữ an toàn ở góc."],
    "kana-nhi": ["Viết chậm từng nét, theo đúng thứ tự từ trên xuống, từ trái sang phải.", "Đọc to chữ khi viết, tai nhớ giúp tay nhớ.", "Chữ nào hay nhầm thì viết hai chữ đó cạnh nhau để thấy chỗ khác."],
    sudoku: ["Tìm hàng hoặc cột chỉ còn thiếu một ô trước, ô đó dễ nhất.", "Nhìn từng ô vuông nhỏ: số nào còn thiếu ở đó?", "Không chắc thì đừng đoán, tìm ô khác chắc chắn hơn nhé."],
    "co-tuong": ["Trước mỗi nước, xem quân nào của con đang bị dọa ăn.", "Xe là quân mạnh nhất, cho Xe ra khỏi góc sớm nhé.", "Pháo cần một ngòi ở giữa mới ăn được quân."],
    "co-vay": ["Đếm khí trước khi đặt quân: nhóm nào chỉ còn một khí là nguy hiểm.", "Chiếm góc trước, rồi đến mép, cuối cùng mới ra giữa.", "Nhóm quân có hai mắt thì sống mãi."],
    any: ["Học một chút mỗi ngày tốt hơn học thật nhiều một lần.", "Sai cũng không sao, sai là não đang học đó!", "Nghỉ mắt một chút sau mỗi 15 phút nhé."]
  };
  const daysAgo = (t, now) => t ? Math.max(0, Math.floor((now - t) / 864e5)) : null;

  /* what the AI (and the rules) know about this child right now */
  function context(f, c, games, now = Date.now()) {
    const left = Family.remaining(f, c.id, now);
    return {
      age: c.age || null, hour: new Date(now).getHours(), minutesLeft: left === Infinity ? null : Math.ceil(left / 60),
      games: Family.gamesOf(f, c, games).map(g => {
        const s = Family.summary(f, g.id, c.id, now), tooYoung = !!c.age && c.age < (parseInt(g.ages, 10) || 0);
        return Object.assign(tooYoung ? { tooYoung } : {}, { id: g.id, name: g.name, label: s ? s.label : "", percent: Family.percent(s), streak: s ? s.streak : 0, minutesToday: s ? s.minutesToday : 0,
          minutesWeek: s ? s.minutesWeek : 0, next: s ? s.next : "", weak: s ? s.weak : [], updatedDaysAgo: s ? daysAgo(s.at, now) : null });
      })
    };
  }

  /* the game to suggest: none when time is up; else one for the child's age, least played today (in steps of 10 minutes,
     so a lesson is not left halfway), then one with a next lesson, then the least advanced */
  function pick(ctx) {
    if (ctx.minutesLeft === 0 || !ctx.games.length) return null;
    return ctx.games.slice().sort((a, b) => (!!a.tooYoung - !!b.tooYoung) || (Math.floor(a.minutesToday / 10) - Math.floor(b.minutesToday / 10)) || (!!b.next - !!a.next) || (a.minutesToday - b.minutesToday) || (a.percent - b.percent))[0];
  }
  const tipFor = (id, n = Date.now()) => { const l = (TIPS[id] || []).concat(TIPS.any); return l[Math.floor(n / 864e5) % l.length]; };

  /* a short answer to one of the preset questions */
  function answer(ctx, qid, now = Date.now()) {
    const g = pick(ctx), played = ctx.games.filter(x => x.label);
    if (ctx.minutesLeft === 0) return "Hôm nay con chơi đủ giờ rồi. Nghỉ ngơi, mai Cú chờ con nhé!";
    if (qid === "good") {
      const best = played.slice().sort((a, b) => (b.percent - a.percent) || (b.streak - a.streak))[0];
      if (!best) return "Con chưa chơi trò nào cả. Thử một trò đi, Cú sẽ khen con ngay!";
      return "Con giỏi " + best.name + " lắm: " + best.label.toLowerCase() + (best.streak > 1 ? ", lại còn " + best.streak + " ngày liền nữa" : "") + ". Tuyệt vời!";
    }
    if (qid === "weak") {
      const w = ctx.games.find(x => x.weak.length);
      if (w) return "Trong " + w.name + ", con luyện thêm " + w.weak.slice(0, 3).join(", ") + " nhé. Mỗi ngày một chút là nhớ thôi!";
      return g ? "Cú chưa thấy chỗ nào yếu. Con cứ chơi tiếp " + g.name + " để Cú xem thêm nhé!" : "Cú chưa có đủ dữ liệu, con chơi một lúc rồi hỏi lại nhé.";
    }
    if (qid === "tip") return tipFor(g ? g.id : "any", now);
    if (!g) return "Bố mẹ chưa chọn trò chơi cho con. Nhờ bố mẹ giúp nhé!";
    return "Hôm nay con chơi " + g.name + " nhé" + (g.next ? ": " + g.next.charAt(0).toLowerCase() + g.next.slice(1) : "") + ". Bấm nút Vào học là bắt đầu!";
  }

  /* for parents: progress, what to watch, two things for next week */
  function parentNote(ctx, name = "Bé") {
    const lines = [];
    const played = ctx.games.filter(g => g.label);
    if (!played.length) return name + " chưa có dữ liệu từ trò chơi nào. Cho bé chơi một lần, hoặc bấm Lấy tiến độ mới.";
    for (const g of played) {
      let t = g.name + ": " + g.label + " (" + g.percent + "%), " + g.minutesWeek + " phút trong 7 ngày";
      if (g.streak > 1) t += ", " + g.streak + " ngày liền";
      if (g.weak.length) t += ". Còn yếu: " + g.weak.slice(0, 4).join(", ");
      if (g.updatedDaysAgo != null && g.updatedDaysAgo >= 3) t += ". Đã " + g.updatedDaysAgo + " ngày không chơi";
      lines.push(t + ".");
    }
    /* the weak spots first, else the next lesson */
    const w = played.filter(x => x.weak.length).sort((a, b) => b.minutesWeek - a.minutesWeek)[0], g = pick(ctx);
    if (w) lines.push("Tuần tới: luyện lại " + w.weak.slice(0, 2).join(", ") + " trong " + w.name + ", mỗi ngày một chút.");
    else if (g) lines.push("Tuần tới: " + (g.next ? g.next + " trong " + g.name : "chơi đều " + g.name) + ", khoảng " + (ctx.age && ctx.age < 6 ? 10 : 15) + " phút mỗi ngày.");
    return lines.join(" ");
  }

  const api = { QUESTIONS, context, pick, answer, parentNote, tipFor };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
