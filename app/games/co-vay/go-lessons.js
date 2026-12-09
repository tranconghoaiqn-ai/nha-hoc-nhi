"use strict";
/* Giáo trình Cờ vây Nhí: 4 chặng, 11 bài. The child always plays Black. Points are named like "c3" (letters from the
   left without i, numbers from the bottom). Exercise types:
     libs     tap every liberty of the marked stones
     capture  capture the marked White stones within max moves; White tries to run (reply below)
     atari    put the marked White stones in atari (one liberty left) in one move
     save     the marked Black stones are in atari: save them (3+ liberties, or capture and have 2+)
     forbid   tap a point where White is not allowed to play (suicide or ko)
     accept   play one of the listed moves (life and death shapes)
     match    a small game against the computer: capture game (captures = stones to win) or a normal counted game (0)
   Every exercise is checked by tests/co-vay.test.mjs. Needs GO (go-core.js). */
const GOLessons = (() => {
  const G = typeof GO !== "undefined" ? GO : require("./go-core.js");
  const { BLACK, WHITE, EMPTY, PASS } = G;

  const STAGES = [
    { id: "s1", title: "Quân cờ và khí", icon: "⚪", lessons: [
      { id: "khi", title: "Khí của quân", icon: "💨",
        say: ["Cờ vây có quân đen và quân trắng. Hai bên thay nhau đặt một quân lên chỗ các đường cắt nhau. Đen đi trước.",
              "Những điểm trống nằm sát quân cờ theo đường kẻ (trên, dưới, trái, phải) gọi là khí. Khí giống như hơi thở của quân.",
              "Quân ở giữa có 4 khí, ở mép có 3 khí, ở góc chỉ có 2 khí. Quân nằm liền nhau thì dùng chung khí."],
        ex: [
          { type: "libs", n: 5, w: ["c3"], target: "c3", goal: "Chạm vào tất cả các khí của quân trắng.", hint: "Nhìn trên, dưới, trái, phải của quân trắng." },
          { type: "libs", n: 5, w: ["a3"], target: "a3", goal: "Quân ở mép có mấy khí? Chạm hết nhé.", hint: "Bên trái là mép bàn, không phải khí." },
          { type: "libs", n: 5, w: ["a1"], target: "a1", goal: "Quân ở góc: chạm hết các khí.", hint: "Chỉ có hai khí thôi." },
          { type: "libs", n: 5, w: ["c3", "d3"], b: ["b3"], target: "c3", goal: "Hai quân trắng nối nhau dùng chung khí. Chạm hết các khí.", hint: "Điểm có quân đen thì không còn là khí." }
        ] },
      { id: "an-quan", title: "Ăn quân", icon: "🍙",
        say: ["Khi con lấp kín khí cuối cùng của quân bạn, quân đó bị ăn và nhấc ra khỏi bàn.",
              "Quân bị ăn thành tù binh của con. Ăn càng nhiều càng có lợi."],
        ex: [
          { type: "capture", n: 5, w: ["c3"], b: ["b3", "c4", "d3"], targets: ["c3"], max: 1, goal: "Ăn quân trắng.", hint: "Quân trắng chỉ còn một khí ở dưới." },
          { type: "capture", n: 5, w: ["a3"], b: ["a4", "b3"], targets: ["a3"], max: 1, goal: "Ăn quân trắng ở mép.", hint: "Khí cuối cùng ở ngay bên dưới." },
          { type: "capture", n: 5, w: ["c3", "d3"], b: ["b3", "c4", "d4", "e3", "c2"], targets: ["c3"], max: 1, goal: "Ăn cả hai quân trắng.", hint: "Hai quân dùng chung một khí cuối ở d2." },
          { type: "capture", n: 5, w: ["a1", "b1"], b: ["a2", "b2"], targets: ["a1"], max: 1, goal: "Ăn hai quân trắng trong góc.", hint: "Chặn nốt khí c1." }
        ] },
      { id: "doa-an", title: "Dọa ăn (atari)", icon: "⚡",
        say: ["Khi quân bạn chỉ còn một khí, ta nói quân đó bị dọa ăn, tiếng Nhật gọi là atari.",
              "Dọa ăn buộc bạn phải chạy. Nhưng nhớ xem bạn chạy được không nhé!"],
        ex: [
          { type: "atari", n: 5, w: ["c3"], b: ["b3", "c4"], target: "c3", goal: "Dọa ăn quân trắng (chỉ để lại một khí).", hint: "Đặt quân thứ ba sát quân trắng." },
          { type: "atari", n: 5, w: ["b2"], b: ["a2", "b3"], target: "b2", goal: "Dọa ăn quân trắng, đẩy nó về phía góc.", hint: "Chặn khí c2 để quân trắng chỉ còn chạy về b1." },
          { type: "atari", n: 7, w: ["d4", "d3"], b: ["c4", "c3", "d5", "e4"], target: "d4", goal: "Dọa ăn hai quân trắng.", hint: "Còn hai khí: e3 và d2. Chặn một khí." }
        ] },
      { id: "chay", title: "Chạy quân", icon: "🏃",
        say: ["Quân của con bị dọa ăn thì phải cứu: nối dài thêm để có nhiều khí hơn.",
              "Hoặc nếu quân bạn đang vây con cũng sắp hết khí, ăn nó trước là cách cứu hay nhất!"],
        ex: [
          { type: "save", n: 5, b: ["c3"], w: ["b3", "c4", "d3"], target: "c3", goal: "Quân đen bị dọa ăn. Cứu nó!", hint: "Nối xuống c2 để có thêm khí." },
          { type: "save", n: 7, b: ["d4"], w: ["c4", "d5", "e4"], target: "d4", goal: "Cứu quân đen, chạy về chỗ rộng.", hint: "Nối xuống d3." },
          { type: "save", n: 5, b: ["c3", "d4", "e3"], w: ["b3", "c4", "d3"], target: "c3", goal: "Quân đen c3 bị dọa ăn. Nhưng quân trắng d3 cũng chỉ còn một khí...", hint: "Ăn quân trắng d3 bằng cách đặt vào d2. Ăn quân là cách cứu hay nhất!" }
        ] }
    ] },
    { id: "s2", title: "Luật đặc biệt", icon: "📜", lessons: [
      { id: "diem-cam", title: "Điểm cấm", icon: "🚫",
        say: ["Không được đặt quân vào chỗ mà quân đó không có khí nào, trừ khi nước đó ăn được quân bạn.",
              "Chỗ như thế gọi là điểm cấm của bên kia. Đó là cách giữ đất an toàn."],
        ex: [
          { type: "forbid", n: 5, b: ["b3", "c4", "d3", "c2"], goal: "Chạm vào điểm mà quân trắng không được đặt.", hint: "Điểm ở giữa bốn quân đen." },
          { type: "forbid", n: 5, b: ["a2", "b1", "d4", "e5"], goal: "Tìm điểm cấm của quân trắng ở góc.", hint: "Góc dưới bên trái." }
        ] },
      { id: "ko", title: "Cướp cờ (ko)", icon: "🔁",
        say: ["Có hình mà hai bên cứ ăn qua ăn lại mãi một quân. Để ván cờ không kéo dài vô tận, có luật cướp cờ (ko):",
              "Vừa bị ăn một quân trong hình đó thì không được ăn lại ngay. Phải đi chỗ khác một nước rồi mới được ăn lại."],
        ex: [
          { type: "capture", n: 5, b: ["b3", "c4", "c2"], w: ["c3", "d4", "d2", "e3"], targets: ["c3"], max: 1, goal: "Ăn quân trắng c3.", hint: "Đặt vào d3." },
          { type: "forbid", n: 5, b: ["b3", "c4", "c2"], w: ["c3", "d4", "d2", "e3"], moves: ["d3"], goal: "Con vừa ăn quân c3. Bây giờ Trắng không được ăn lại ngay ở đâu?", hint: "Chính chỗ quân trắng vừa bị ăn." }
        ] },
      { id: "an-quan-dau", title: "Thi ăn quân", icon: "🏅",
        say: ["Bây giờ thi với Cú nhé: ai ăn được quân trước thì thắng!",
              "Mẹo: giữ quân mình nối với nhau, và tìm quân bạn chỉ còn ít khí."],
        ex: [
          { type: "match", n: 5, captures: 1, level: 1, goal: "Bàn 5×5: ai ăn được 1 quân trước là thắng.", hint: "Tìm quân trắng chỉ còn một khí." },
          { type: "match", n: 7, captures: 3, level: 2, goal: "Bàn 7×7: ai ăn được 3 quân trước là thắng.", hint: "Đừng để quân mình chỉ còn một khí." }
        ] }
    ] },
    { id: "s3", title: "Sống và chết", icon: "👁️", lessons: [
      { id: "hai-mat", title: "Hai mắt là sống", icon: "👀",
        say: ["Mắt là điểm trống được quân mình bao quanh. Đối thủ không được đặt vào mắt.",
              "Nhóm quân có hai mắt thật thì không bao giờ bị ăn: nó sống mãi. Chỉ một mắt thì vẫn có thể bị ăn."],
        ex: [
          { type: "accept", n: 5, b: ["a2", "b2", "c2", "d2", "d1"], w: ["a3", "b3", "c3", "d3", "e3", "e2", "e1"], accept: ["b1"], goal: "Làm cho nhóm đen có hai mắt để sống.", hint: "Đặt vào giữa khoảng trống ba điểm." },
          { type: "accept", n: 5, w: ["a2", "b2", "c2", "d2", "d1"], b: ["a3", "b3", "c3", "d3", "e3", "e2", "e1"], accept: ["b1"], goal: "Nhóm trắng chưa có hai mắt. Đặt một quân để giết nó.", hint: "Chiếm điểm giữa trước khi Trắng làm mắt." }
        ] },
      { id: "thang", title: "Bắt thang", icon: "🪜",
        say: ["Bắt thang: dọa ăn liên tục từ hai phía, quân bạn chạy theo hình bậc thang rồi đâm vào mép bàn và bị ăn.",
              "Dọa ăn từ phía làm quân bạn chạy về phía mép, không phải về phía rộng."],
        ex: [
          { type: "capture", n: 7, w: ["c5"], b: ["b5", "c6", "d6"], targets: ["c5"], max: 9, goal: "Ăn quân trắng bằng cách bắt thang.", hint: "Dọa ăn ở c4. Quân trắng chạy thì dọa ăn tiếp từ phía bên kia, để nó chạy chéo xuống góc dưới bên phải." }
        ] },
      { id: "luoi", title: "Bắt lưới", icon: "🕸️",
        say: ["Có khi không cần dọa ăn ngay. Đặt quân chéo phía trước, chặn đường chạy như một tấm lưới.",
              "Quân bạn chạy hướng nào cũng bị dọa ăn và không thoát."],
        ex: [
          { type: "capture", n: 7, w: ["d4"], b: ["c4", "d5", "f4", "d2"], targets: ["d4"], max: 3, goal: "Bắt quân trắng d4.", hint: "Đặt quân chéo ở e3." }
        ] }
    ] },
    { id: "s4", title: "Vây đất", icon: "🏯", lessons: [
      { id: "vay-dat", title: "Vây đất và đếm điểm", icon: "🧮",
        say: ["Mục đích thật của cờ vây là vây được nhiều đất hơn bạn.",
              "Cuối ván, mỗi quân sống và mỗi điểm trống con vây kín đều là một điểm. Trắng đi sau nên được cộng thêm vài điểm (komi).",
              "Khi cả hai bên thấy không còn chỗ nào hay để đi thì bỏ lượt. Hai bên cùng bỏ lượt là hết ván, Cú sẽ đếm giúp con."],
        ex: [
          { type: "match", n: 7, captures: 0, level: 1, goal: "Ván thật 7×7: vây nhiều đất hơn Cú.", hint: "Chiếm góc trước, rồi đến mép, cuối cùng mới đến giữa." },
          { type: "match", n: 9, captures: 0, level: 2, goal: "Ván thật 9×9.", hint: "Đi gần sao (các chấm đen) ở góc trước." }
        ] }
    ] }
  ];
  const LESSONS = STAGES.flatMap(s => s.lessons.map(l => Object.assign(l, { stage: s.id })));

  /* the board for an exercise (Black to move unless moves were played) */
  function board(e) {
    const b = new G.Board(e.n);
    b.setup(e.b || [], e.w || [], BLACK);
    for (const m of e.moves || []) b.play(b.parse(m));
    return b;
  }
  /* White's answer in the capture lessons: capture Black stones that touch the target, else run (most liberties), else pass */
  function reply(b, targets) {
    const t = targets.map(s => b.parse(s)).find(p => b.c[p] === WHITE);
    if (t == null) return PASS;
    const chain = new Set(b.stones(t));
    let best = null, bv = -1;
    for (const p of b.points()) {
      if (b.c[p] !== BLACK) continue;
      if (![...b.dirs].some(d => chain.has(p + d)) || b.libs(p, 2) !== 1) continue;
      const l = b.libList(p)[0]; if (b.legal(l, WHITE)) return l;
    }
    if (b.libs(t, 3) > 2) return PASS;
    for (const l of b.libList(t)) {
      if (!b.legal(l, WHITE)) continue;
      const x = b.clone(); x.play(l);
      const v = x.c[t] === WHITE ? x.libs(t, 9) : 0;
      if (v > bv) { bv = v; best = l; }
    }
    return best != null && bv >= 2 ? best : PASS;
  }
  /* after the child's move: "ok" (solved), "go" (continue), "fail" */
  function judge(e, before, after, move, made) {
    const tgt = e.target || (e.targets && e.targets[0]);
    if (e.type === "capture") {
      const gone = e.targets.some(s => after.c[after.parse(s)] !== WHITE);
      if (gone) return "ok";
      return made >= e.max ? "fail" : "go";
    }
    if (e.type === "atari") { const p = after.parse(tgt); return after.c[p] === WHITE && after.libs(p, 2) === 1 ? "ok" : "fail"; }
    if (e.type === "save") {
      const p = after.parse(tgt); if (after.c[p] !== BLACK) return "fail";
      const libs = after.libs(p, 9), took = after.caps[BLACK] > before.caps[BLACK];
      return libs >= 3 || (took && libs >= 2) ? "ok" : "fail";
    }
    if (e.type === "accept") return e.accept.includes(after.name(move)) ? "ok" : "fail";
    return "fail";
  }
  /* after White's reply in a capture lesson: the target got away (3+ liberties) */
  const escaped = (e, b) => { const p = b.parse(e.targets[0]); return b.c[p] === WHITE && b.libs(p, 3) >= 3; };
  /* a way through a play exercise from board b after `made` moves: the list of Black's moves, or null.
     White answers with reply(); only moves that keep the target short of liberties are followed. */
  function solve(e, b, made = 0) {
    for (const p of b.points()) {
      if (!b.legal(p, BLACK)) continue;
      const a = b.clone(); a.play(p);
      const r = judge(e, b, a, p, made + 1);
      if (r === "ok") return [a.name(p)];
      if (r === "fail" || e.type !== "capture") continue;
      a.play(reply(a, e.targets));
      if (escaped(e, a)) continue;
      const t = a.parse(e.targets[0]);
      if (a.c[t] === WHITE && a.libs(t, 3) <= 2 && made + 1 < e.max) { const s = solve(e, a, made + 1); if (s) return [a.name(p)].concat(s); }
    }
    return null;
  }
  /* answers for the tap exercises */
  const liberties = (e, b = board(e)) => b.libList(b.parse(e.target)).map(p => b.name(p)).sort();
  const forbidden = (e, b = board(e)) => b.points().filter(p => b.c[p] === EMPTY && !b.legal(p, WHITE)).map(p => b.name(p)).sort();

  const api = { STAGES, LESSONS, board, reply, judge, escaped, solve, liberties, forbidden };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
if (typeof self !== "undefined" && typeof module === "undefined") self.GOLessons = GOLessons;
