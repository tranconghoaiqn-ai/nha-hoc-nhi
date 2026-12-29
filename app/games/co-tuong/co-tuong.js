"use strict";
/* Cờ tướng Nhí: screens, the board, lessons, games against the computer or between two children, the game review,
   and Cú Sensei (hints, questions to the AI through the hub). The child plays Red (bottom). */
const { $, el } = Kit;
const C = Course.create({ stages: XQLessons.STAGES, levels: XQAI.LEVELS, game: "Cờ tướng" });
const K = Kit.init({ source: "co-tuong", key: "coTuongNhi.v1", course: C, version: "1.0.0", playing: () => $("play").classList.contains("on") && !$("done").classList.contains("on"),
  onHello: () => { if (!$("play").classList.contains("on")) openHome(); }, onPause: () => { busy = false; } });
const opt = () => K.DB.opts || (K.DB.opts = {});
const VN_NAME = ["", "Tướng", "Sĩ", "Tượng", "Mã", "Xe", "Pháo", "Tốt"];

/* ---------- worker ---------- */
let worker = null, wseq = 0; const wwait = new Map();
function think(msg) {
  if (!worker) { worker = new Worker("xq-worker.js"); worker.onmessage = e => { const f = wwait.get(e.data.id); if (f) { wwait.delete(e.data.id); f(e.data); } }; }
  return new Promise(res => { const id = ++wseq; wwait.set(id, res); worker.postMessage(Object.assign({ id }, msg)); });
}

/* ---------- state ---------- */
let mode = null;            // "lesson" | "cpu" | "two"
let pos = null, sel = -1, last = 0, busy = false, view = null;
let L = null, exI = 0, ex = null, made = 0, got = new Set(), mistakes = 0, hints = 0, wrong = [], focus = -1, left = 0, solved = false;
let level = 1, fens = [], moves = [], hashes = [], undos = 0, gameHints = 0, over = false, arrows = [];

/* ---------- board drawing ---------- */
const X = c => 100 + c * 100, Y = r => 100 + r * 100;
const NS = "http://www.w3.org/2000/svg";
const s = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
/* a five-point star drawn in SVG (emoji fonts are not everywhere) */
function starShape(cx, cy, R = 40) {
  const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.45 : R; pts.push((cx + r * Math.cos(a)).toFixed(1) + "," + (cy + r * Math.sin(a)).toFixed(1)); }
  return s("polygon", { class: "star", points: pts.join(" ") });
}
function drawBoard() {
  const svg = $("board"), P = view || pos; svg.textContent = "";
  svg.append(s("rect", { class: "wood", x: 20, y: 20, width: 960, height: 1060, rx: 30 }));
  const g = s("g", { class: "ln" });
  for (let r = 0; r < 10; r++) g.append(s("line", { x1: X(0), y1: Y(r), x2: X(8), y2: Y(r) }));
  for (let c = 0; c < 9; c++) {
    if (c === 0 || c === 8) g.append(s("line", { x1: X(c), y1: Y(0), x2: X(c), y2: Y(9) }));
    else { g.append(s("line", { x1: X(c), y1: Y(0), x2: X(c), y2: Y(4) })); g.append(s("line", { x1: X(c), y1: Y(5), x2: X(c), y2: Y(9) })); }
  }
  for (const [a, b] of [[0, 2], [7, 9]]) { g.append(s("line", { x1: X(3), y1: Y(a), x2: X(5), y2: Y(b) })); g.append(s("line", { x1: X(5), y1: Y(a), x2: X(3), y2: Y(b) })); }
  svg.append(g);
  svg.append(s("text", { class: "river", x: 300, y: 565, "text-anchor": "middle" }, "SÔNG"), s("text", { class: "river", x: 700, y: 565, "text-anchor": "middle" }, "楚河 漢界"));
  for (let c = 0; c < 9; c++) svg.append(s("text", { class: "edge", x: X(c), y: 1072 }, "abcdefghi"[c]));
  for (let r = 0; r < 10; r++) svg.append(s("text", { class: "edge", x: 37, y: Y(r) + 8 }, String(9 - r)));
  if (!P) return;
  const ring = (sq, cls, r = 50) => svg.append(s("circle", { class: cls, cx: X(XQ.col(sq)), cy: Y(XQ.row(sq)), r }));
  if (last) { ring(XQ.from(last), "last", 30); ring(XQ.to(last), "last", 52); }
  /* lesson marks */
  if (mode === "lesson" && ex && !view) {
    for (const n of ex.stars || []) { const q = XQ.parse(n); if (!got.has(n)) svg.append(starShape(X(XQ.col(q)), Y(XQ.row(q)))); }
    for (const n of ex.targets || []) { const q = XQ.parse(n); if (!got.has(n)) ring(q, "target", 56); }
  }
  if (focus >= 0) ring(focus, "focus", 58);
  const inChk = XQ.inCheck(P, P.turn) ? XQ.kingOf(P.b, P.turn) : -1;
  if (inChk >= 0) ring(inChk, "check", 56);
  for (let q = 0; q < 90; q++) {
    const p = P.b[q]; if (!p) continue;
    const black = XQ.side(p) === 1, t = XQ.type(p);
    const gp = s("g", { class: "pc " + (black ? "black" : "red") + (q === sel ? " sel" : ""), transform: "translate(" + X(XQ.col(q)) + " " + Y(XQ.row(q)) + ")" + (black && mode === "two" ? " rotate(180)" : "") });
    gp.append(s("circle", { class: "o", r: 44 }), s("circle", { class: "i", r: 36 }));
    gp.append(opt().viet !== false ? s("text", { class: "vn", y: 2, style: "font-size:" + (VN_NAME[t].length >= 5 ? 23 : VN_NAME[t].length >= 4 ? 27 : 31) + "px" }, VN_NAME[t]) : s("text", { y: 2 }, XQ.HAN[p]));
    gp.dataset.sq = q;
    svg.append(gp);
  }
  /* where the selected piece can go */
  if (sel >= 0 && !view) for (const m of XQ.legal(P)) if (XQ.from(m) === sel) { const q = XQ.to(m); if (P.b[q]) ring(q, "cap", 50); else svg.append(s("circle", { class: "dot", cx: X(XQ.col(q)), cy: Y(XQ.row(q)), r: 16 })); }
  for (const a of arrows) {
    const f = XQ.from(a.m), t = XQ.to(a.m);
    svg.append(s("line", { class: "arrow " + a.cls, x1: X(XQ.col(f)), y1: Y(XQ.row(f)), x2: X(XQ.col(t)), y2: Y(XQ.row(t)) }));
    svg.append(s("circle", { class: "arrow " + a.cls, cx: X(XQ.col(t)), cy: Y(XQ.row(t)), r: 14, fill: a.cls === "good" ? "#2f9e62" : "#e84855" }));
  }
}
$("board").addEventListener("pointerdown", e => {
  const svg = $("board"), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  const c = Math.round((p.x - 100) / 100), r = Math.round((p.y - 100) / 100);
  if (XQ.on(r, c)) tap(XQ.sq(r, c));
});
const HOW = ["", "đi 1 ô ngang hoặc dọc, trong cung.", "đi chéo 1 ô, trong cung.", "đi chéo đúng 2 ô, không qua sông, ô ở giữa phải trống.", "đi 1 ô thẳng rồi 1 ô chéo; quân đứng sát bên hướng đi thì bị cản.", "đi thẳng ngang hoặc dọc, không nhảy qua quân khác.", "đi thẳng như Xe; muốn ăn thì phải nhảy qua đúng 1 quân.", "đi tới 1 ô; qua sông rồi thì đi ngang được."];
/* tap a point: pick a piece of the side to move, then a point it can go to */
function tap(q) {
  if (busy || over || view || K.paused || !pos || solved) return;
  const p = pos.b[q], mine = p && XQ.side(p) === pos.turn;
  if (mode === "cpu" && pos.turn !== 0) return;
  if (sel >= 0 && !mine) {
    const m = XQ.mv(sel, q);
    if (XQ.isLegal(pos, m)) { sel = -1; focus = -1; arrows = []; (mode === "lesson" ? lessonMove : gameMove)(m); return; }
    const pseudo = XQ.pseudo(pos, pos.turn).includes(m);
    if (pseudo) Kit.toast(XQ.inCheck(pos, pos.turn) ? "Tướng đang bị chiếu! Phải cứu Tướng trước." : "Không được: đi nước đó Tướng mình bị ăn (hoặc hai Tướng nhìn mặt nhau).");
    else { const t = VN_NAME[XQ.type(pos.b[sel])] + " " + HOW[XQ.type(pos.b[sel])]; Kit.toast(t); Kit.speak(t); }
    sel = -1; drawBoard(); return;
  }
  sel = mine ? (sel === q ? -1 : q) : -1;
  drawBoard();
}

/* ---------- home ---------- */
function openHome() {
  const k = K.kid(); if (!k) return;
  mode = null; view = null; Kit.show("home");
  $("who").textContent = k.name ? "👤 " + k.name : "";
  $("optViet").checked = opt().viet !== false; $("optMute").checked = !!opt().mute; Kit.mute = !!opt().mute;
  const rec = K.grown ? null : C.recommend(k);
  if (K.grown) { $("coachText").textContent = "Ba mẹ chơi: mọi bài và mọi cấp máy đều mở sẵn."; $("coachGo").hidden = true; }
  else Kit.coach(K, C, rec, go);
  $("coachAi").hidden = true;
  { const c = kept(k); Kit.resume(c ? "Con còn ván đang chơi dở với " + XQAI.LEVELS[c.lv - 1].name + " (" + c.moves.length + " nước)." : "", () => resumeGame(c)); }
  Kit.path(K, C, startLesson);
  Kit.levels(K, C, newGame);
  const ld = C.lessonsDone(k), top = C.topBeaten(k);
  $("stats").textContent = "Học " + ld + "/" + C.lessons.length + " bài · ⭐ " + k.stars + (top ? " · thắng máy cấp " + top : "") + " · hôm nay " + C.minutes(k) + " phút";
}
function go(rec) { if (rec.kind === "cpu") newGame(rec.level); else startLesson(rec.id); }
Kit.tabs();
$("optViet").onchange = () => { opt().viet = $("optViet").checked; K.save(); };
$("optMute").onchange = () => { opt().mute = $("optMute").checked; Kit.mute = opt().mute; K.save(); };
$("twoGo").onclick = () => startGame(0);
$("coachAsk").onclick = async () => {
  const box = $("coachAi"); box.hidden = false; box.textContent = "Cú Sensei đang nghĩ…";
  const r = await K.ask("Hôm nay con nên học gì trong Cờ tướng?", { path: C.context(K.kid()) });
  box.textContent = r && r.text ? r.text : $("coachText").textContent;
  Kit.speak(box.textContent);
};

/* ---------- lessons ---------- */
const posOf = e => e.fen ? XQ.fromFen(e.fen) : XQ.fromList(e.pos, 0);
function startLesson(id) {
  L = C.lesson(id); if (!L) return;
  mode = "lesson"; over = false; view = null; arrows = [];
  $("title").textContent = L.icon + " " + L.title;
  ["undoBtn", "resignBtn"].forEach(b => $(b).hidden = true); ["hintBtn", "resetBtn"].forEach(b => $(b).hidden = false);
  $("askBtn").hidden = K.grown; $("moveList").hidden = true; $("done").classList.remove("on");
  Kit.show("play");
  /* the explanation first, one sentence at a time; then the first exercise not yet solved */
  const first = L.ex.findIndex((_, i) => !C.exStars(K.kid(), L.id, i));
  exI = first < 0 ? 0 : first;
  setEx(exI, true);
  let i = 0;
  const step = () => { if (i < L.say.length) Kit.bubble(L.say[i], { next: () => { i++; step(); }, nextLabel: i === L.say.length - 1 ? "Bắt đầu ▶" : "Tiếp ▶" }); else setEx(exI); };
  step();
}
function setEx(i, quiet = false) {
  ex = L.ex[i]; exI = i; pos = posOf(ex); sel = -1; last = 0; made = 0; got = new Set(); focus = -1; solved = false; wrong = []; arrows = [];
  if (!quiet) { mistakes = 0; hints = 0; }
  left = ex.type === "mate" ? ex.n : 0;
  $("goal").textContent = ex.goal;
  $("exDots").textContent = L.ex.map((_, j) => C.exStars(K.kid(), L.id, j) ? "●" : j === i ? "◉" : "○").join(" ");
  $("status").textContent = "Bài " + (i + 1) + "/" + L.ex.length;
  if (!quiet) Kit.bubble(ex.goal + (ex.max ? " (tối đa " + ex.max + " nước)" : ""));
  drawBoard();
}
function retry(msg) {
  mistakes++; busy = true; Kit.sound("bad");
  Kit.bubble(msg, { tone: "bad" });
  $("board").classList.add("shake"); setTimeout(() => $("board").classList.remove("shake"), 350);
  setTimeout(() => { busy = false; const m = mistakes, h = hints; setEx(exI, true); mistakes = m; hints = h; if (mistakes >= 2 && ex.hint) Kit.bubble("Gợi ý nhỏ: " + ex.hint); }, 1300);
}
function lessonMove(m) {
  const name = XQ.moveName(pos, m), words = XQ.moveWords(pos, m);
  const t = ex.type, key = XQ.name(XQ.from(m)) + XQ.name(XQ.to(m));
  if (t === "reach" || t === "capture") {
    pos = XQ.play(pos, m, { still: true }); last = m; made++;
    const land = XQ.name(XQ.to(m));
    if ((ex.stars || ex.targets).includes(land) && !got.has(land)) { got.add(land); }
    drawBoard();
    if (got.size === (ex.stars || ex.targets).length) return success();
    if (made >= ex.max) { wrong.push(name); return retry("Hết " + ex.max + " nước rồi. Mình thử lại, tìm đường ngắn hơn nhé!"); }
    return;
  }
  if (t === "check") {
    pos = XQ.play(pos, m); last = m; drawBoard();
    if (XQ.inCheck(pos, pos.turn)) return success("Chiếu! " + words + ".");
    wrong.push(name); return retry("Nước " + name + " chưa chiếu Tướng đen. Thử lại nhé!");
  }
  if (t === "best") {
    pos = XQ.play(pos, m); last = m; drawBoard();
    if (ex.accept.includes(key)) return success(words + ". Đúng rồi!");
    wrong.push(name); return retry("Nước " + name + " chưa phải nước hay nhất. Nghĩ thêm chút nữa nhé!");
  }
  if (t === "mate") {
    pos = XQ.play(pos, m); last = m; drawBoard(); left--;
    if (XQ.status(pos)) return success("Chiếu hết! " + words + ".");
    const firstOk = ex.n === 1 ? false : (left === ex.n - 1 && ex.accept ? ex.accept.includes(key) : forced(pos, left));
    if (!left || !firstOk) { wrong.push(name); return retry("Bên đen vẫn còn đường thoát sau " + name + ". Thử lại nhé!"); }
    /* Black defends as well as it can */
    busy = true; Kit.bubble("Bên đen đang tìm đường chạy…");
    think({ kind: "best", fen: XQ.toFen(pos), depth: 3 }).then(r => {
      busy = false; if (mode !== "lesson" || ex !== L.ex[exI]) return;
      const P = pos; pos = XQ.play(pos, r.move); last = r.move; drawBoard();
      Kit.bubble("Đen đi " + XQ.moveWords(P, r.move) + ". Bây giờ chiếu hết đi!");
    });
  }
}
/* after Red's move: does every Black answer still lose to a mate in `n` more Red moves? */
function forced(p, n) {
  const replies = XQ.legal(p);
  if (!replies.length) return true;
  return replies.every(r => { const q = XQ.play(p, r); return !!XQAI.mateIn(q, n); });
}
function success(text) {
  solved = true; Kit.sound("good");
  const stars = K.grown ? 3 : C.solve(K.kid(), L.id, exI, { mistakes, hints });
  K.save();
  const lastEx = exI === L.ex.length - 1;
  const praise = (text ? text + " " : "") + (stars === 3 ? "Giỏi quá, đúng ngay lần đầu!" : stars === 2 ? "Giỏi lắm!" : "Làm được rồi!");
  $("exDots").textContent = L.ex.map((_, j) => C.exStars(K.kid(), L.id, j) ? "●" : "○").join(" ");
  Kit.bubble(praise + " " + Kit.stars(stars), { tone: "good", next: lastEx ? lessonDone : () => setEx(exI + 1), nextLabel: lastEx ? "Xong bài ▶" : "Bài tập tiếp ▶" });
  K.emit("lesson", { lesson: L.id, ex: exI, stars, mistakes, hints });
  K.sendSummary();
}
function lessonDone() {
  const k = K.kid(), st = C.lessonStars(k, L.id), i = C.lessons.indexOf(L), nx = C.lessons[i + 1];
  $("doneStars").textContent = Kit.stars(Math.max(1, st));
  $("doneText").textContent = "Xong bài " + L.title + "!";
  const cpu1 = C.cpuOpen(k, 1) && L.stage === "s1" && (!nx || nx.stage !== "s1");
  $("doneMore").textContent = cpu1 ? "🎉 Con mở được Đấu với máy rồi! Cú gợi ý: chơi một ván với Gà con." : nx ? "Bài tiếp theo: " + nx.title + "." : "Con học hết giáo trình rồi! Giờ thử thắng các cấp máy nhé.";
  $("review").textContent = ""; $("doneAsk").hidden = true;
  $("doneNext").textContent = nx ? "Học bài tiếp ▶" : "Đấu với máy ▶";
  $("doneNext").onclick = () => { $("done").classList.remove("on"); if (nx) startLesson(nx.id); else newGame(C.advise(k).level); };
  $("done").classList.add("on");
}
$("hintBtn").onclick = async () => {
  if (busy || over || view) return;
  hints++;
  if (mode !== "lesson") {
    gameHints++; busy = true; Kit.bubble("Cú đang nghĩ…");
    const r = await think({ kind: "best", fen: XQ.toFen(pos), depth: 3 }); busy = false;
    if (r.move) { arrows = [{ m: r.move, cls: "good" }]; drawBoard(); Kit.bubble("Cú nghĩ con có thể đi " + XQ.moveWords(pos, r.move) + " (" + XQ.moveName(pos, r.move) + ")."); }
    return;
  }
  /* first a sentence, then the piece to move */
  const sol = firstMove();
  if (hints === 1 || !sol) { Kit.bubble(ex.hint || "Nhìn kỹ từng quân của mình nhé."); if (hints === 1) return; }
  if (sol && focus === XQ.from(sol)) { arrows = [{ m: sol, cls: "good" }]; drawBoard(); Kit.bubble("Đi theo mũi tên xanh nhé: " + XQ.moveWords(pos, sol) + "."); return; }   /* asked again: where to */
  if (sol) { focus = XQ.from(sol); drawBoard(); Kit.bubble("Thử đi quân " + VN_NAME[XQ.type(pos.b[focus])] + " có vòng vàng nhé."); }
};
/* one move on a shortest way (reach/capture), or the answer */
function firstMove() {
  if (ex.accept && (ex.type === "mate" ? left === ex.n : true)) { const a = ex.accept[0]; return XQ.mv(XQ.parse(a.slice(0, 2)), XQ.parse(a.slice(2))); }
  const legal = XQ.legal(pos);
  if (ex.type === "check") return legal.find(m => XQ.givesCheck(pos, m)) || 0;
  if (ex.type === "mate") return XQAI.mateIn(XQ.copy(pos), left) || 0;
  if (ex.type !== "reach" && ex.type !== "capture") return 0;
  const goal = (ex.stars || ex.targets).filter(n => !got.has(n));
  let front = [{ p: pos, left: goal, first: 0 }]; const seen = new Set([XQ.key(pos) + goal.join()]);
  for (let d = 0; d < ex.max - made; d++) {
    const nx = [];
    for (const st of front) for (const m of XQ.legal(st.p)) {
      const q = XQ.play(st.p, m, { still: true }), lf = st.left.filter(n => n !== XQ.name(XQ.to(m))), first = st.first || m;
      if (!lf.length) return first;
      const k = XQ.key(q) + lf.join(); if (!seen.has(k)) { seen.add(k); nx.push({ p: q, left: lf, first }); }
    }
    front = nx;
  }
  return 0;
}
$("resetBtn").onclick = () => { if (busy) return; if (mode === "lesson") { const m = mistakes, h = hints; setEx(exI, true); mistakes = m; hints = h; Kit.bubble(ex.goal); } };
/* a description the AI can read: pieces and squares, the goal, what was tried */
function describe(P) {
  const side = sd => { const out = []; for (let q = 0; q < 90; q++) { const p = P.b[q]; if (p && XQ.side(p) === sd) out.push(VN_NAME[XQ.type(p)] + " " + XQ.name(q)); } return out.join(", "); };
  return "Đỏ: " + side(0) + ". Đen: " + side(1) + ". Lượt: " + (P.turn ? "Đen" : "Đỏ") + ". (Cột a-i từ trái sang phải phía Đỏ, hàng 0-9 tính từ phía Đỏ.)";
}
$("askBtn").onclick = async () => {
  if (busy) return;
  const q = mode === "lesson" ? "Con đang làm bài \"" + L.title + "\": " + ex.goal + " Cú gợi ý cho con với?" : "Con đang chơi cờ tướng với máy. Con nên làm gì bây giờ?";
  hints++; if (mode !== "lesson") gameHints++;
  Kit.bubble("Cú Sensei đang nghĩ…", { tone: "ai" });
  const r = await K.ask(q, { lesson: mode === "lesson" ? L.title : "", goal: mode === "lesson" ? ex.goal : "đấu máy cấp " + level, hint: mode === "lesson" ? ex.hint || "" : "",
    position: describe(pos), tried: wrong.slice(-4), moves: moves.slice(-8).map((m, i) => XQ.moveName(XQ.fromFen(fens[fens.length - Math.min(8, moves.length) + i]), m)) });
  Kit.bubble(r && r.text ? r.text : (mode === "lesson" ? ex.hint || "Nhìn kỹ từng quân nhé." : "Xem quân nào của con đang bị dọa trước nhé."), { tone: "ai" });
};

/* ---------- games ---------- */
function startGame(lv) {
  mode = lv ? "cpu" : "two"; level = lv; over = false; view = null; arrows = []; focus = -1; ex = null; solved = false;
  pos = XQ.fromFen(XQ.START); sel = -1; last = 0; fens = [XQ.toFen(pos)]; moves = []; hashes = [XQAI.hashOf(pos)]; undos = 0; gameHints = 0; hints = 0;
  $("title").textContent = lv ? "🤖 Cấp " + lv + ": " + XQAI.LEVELS[lv - 1].name : "👫 Hai người";
  ["undoBtn", "resignBtn", "hintBtn"].forEach(b => $(b).hidden = false); $("resetBtn").hidden = true; $("askBtn").hidden = K.grown || !lv;
  $("goal").textContent = lv ? "Con cầm quân Đỏ, đi trước." : "Đỏ đi trước. Quân đen ở phía bên kia.";
  $("exDots").textContent = ""; $("moveList").hidden = false; $("moveList").textContent = ""; $("done").classList.remove("on");
  Kit.show("play"); drawBoard(); turnText();
  Kit.bubble(lv ? "Ván mới với " + XQAI.LEVELS[lv - 1].name + ". " + XQAI.LEVELS[lv - 1].about + " Chúc con may mắn!" : "Ván hai người. Bạn Đỏ đi trước nhé!");
}
/* the game against the computer is kept with the child, so time up or a closed tablet does not lose it */
function keep() { if (mode !== "cpu") return; const k = K.kid(); k.cur = over || moves.length < 2 ? { at: Date.now() } : { at: Date.now(), lv: level, moves: moves.slice() }; K.save(); }
const kept = k => { const c = k.cur; return c && Array.isArray(c.moves) && c.moves.length >= 2 && XQAI.LEVELS[c.lv - 1] ? c : null; };
function resumeGame(c) {
  startGame(c.lv);
  for (const m of c.moves) {
    if (!XQ.isLegal(pos, m)) break;
    const P = pos; pos = XQ.play(pos, m); last = m; moves.push(m); fens.push(XQ.toFen(pos)); hashes.push(XQAI.hashOf(pos)); addMoveText(P, m);
  }
  drawBoard(); turnText(); Kit.bubble("Mình chơi tiếp ván dở nhé! " + (pos.turn ? "Tới lượt máy." : "Tới lượt con, quân Đỏ."));
  if (pos.turn === 1) cpuMove();
}
/* a new game would wipe the one left in the middle: ask first */
function newGame(lv) {
  const c = lv && !K.grown ? kept(K.kid()) : null; if (!c) return startGame(lv);
  Kit.choose("Con còn một ván đang chơi dở. Mình chơi tiếp ván đó chứ?", [["▶ Chơi tiếp", () => resumeGame(c), true], ["Bỏ, chơi ván mới", () => startGame(lv)]]);
}
function turnText() { $("status").textContent = over ? "Hết ván" : pos.turn === 0 ? "🔴 Lượt Đỏ" : "⚫ Lượt Đen"; }
function addMoveText(P, m) {
  const n = moves.length, t = XQ.moveName(P, m);
  if (n % 2 === 1) { const r = el("div", null, Math.ceil(n / 2) + ". " + t); r.dataset.n = n; $("moveList").append(r); }
  else { const r = $("moveList").lastElementChild; if (r) r.textContent += "   " + t; }
  $("moveList").scrollTop = 1e6;
}
function gameMove(m) {
  const P = pos; pos = XQ.play(pos, m); last = m; moves.push(m); fens.push(XQ.toFen(pos)); hashes.push(XQAI.hashOf(pos));
  addMoveText(P, m); drawBoard(); turnText(); keep();
  if (endCheck()) return;
  if (mode === "cpu" && pos.turn === 1) cpuMove();
  else if (XQ.inCheck(pos, pos.turn)) Kit.bubble((pos.turn ? "Đen" : "Đỏ") + " đang bị chiếu!");
}
function cpuMove() {
  busy = true; $("status").textContent = "⚫ Máy đang nghĩ…";
  const at = moves.length, mine = fens;   /* fens is a new list for every game: an answer for an older game is dropped */
  think({ kind: "move", fen: XQ.toFen(pos), level, history: hashes.slice(0, -1) }).then(r => {
    busy = false; if (mode !== "cpu" || over || fens !== mine || moves.length !== at || !r.move) return;
    const P = pos; pos = XQ.play(pos, r.move); last = r.move; moves.push(r.move); fens.push(XQ.toFen(pos)); hashes.push(XQAI.hashOf(pos));
    addMoveText(P, r.move); drawBoard(); turnText(); keep();
    if (endCheck()) return;
    Kit.bubble(XQ.inCheck(pos, 0) ? "Máy chiếu Tướng con! Cứu Tướng nhé." : "Máy đi " + XQ.moveWords(P, r.move) + ". Tới lượt con.");
  });
}
/* the end: no legal move loses; the same position three times or 200 moves is a draw */
function endCheck() {
  const st = XQ.status(pos), h = hashes[hashes.length - 1];
  let result = null;
  if (st) result = pos.turn === 1 ? "red" : "black";
  else if (hashes.filter(x => x === h).length >= 3 || moves.length >= 200) result = "draw";
  if (!result) return false;
  finish(result, st);
  return true;
}
function finish(result, why) {
  over = true; busy = false; turnText(); keep();
  const k = K.kid();
  let text, sub = "";
  if (mode === "two") text = result === "draw" ? "Hoà!" : (result === "red" ? "Đỏ" : "Đen") + " thắng" + (why === "mate" ? " (chiếu hết)" : why === "stalemate" ? " (bên kia hết nước đi)" : why === "resign" ? " (bên kia xin thua)" : "") + "!";
  else {
    const r = result === "draw" ? "draw" : result === "red" ? "win" : "loss";
    text = r === "win" ? "🎉 Con thắng " + XQAI.LEVELS[level - 1].name + "!" : r === "loss" ? "Máy thắng ván này. Không sao, mình học từ ván này nhé!" : "Hoà!";
    if (!K.grown) {
      const a = C.recordGame(k, level, r, { moves: moves.length, mode: "xq" });
      sub = a.why === "up" ? "Cú gợi ý: lên cấp " + a.level + " (" + XQAI.LEVELS[a.level - 1].name + ")." : a.why === "down" ? "Cú gợi ý: chơi cấp " + a.level + " cho vững đã." : "";
      if (r === "win" && level < 8 && C.cpuOpen(k, level + 1) && (k.cpu[level].w === 1)) sub = "🎉 Mở khoá cấp " + (level + 1) + ": " + XQAI.LEVELS[level].name + "! " + sub;
      K.save(); K.emit("game", { level, result: r, moves: moves.length }); K.sendSummary();
    }
  }
  $("doneStars").textContent = result === "red" ? "🏆" : result === "draw" ? "🤝" : mode === "two" ? "🏆" : "💪";
  $("doneText").textContent = text; $("doneMore").textContent = sub + (mode === "cpu" ? " Cú đang xem lại ván cờ…" : "");
  $("review").textContent = ""; $("doneAsk").hidden = true;
  $("doneNext").textContent = "Ván mới ▶"; $("doneNext").onclick = () => { $("done").classList.remove("on"); startGame(mode === "cpu" ? (K.grown ? level : C.advise(k).level) : 0); };
  $("done").classList.add("on"); Kit.sound(result === "black" && mode === "cpu" ? "" : "win");
  Kit.speak(text);
  if (mode === "cpu") review();
}
/* the game review: up to 3 of the child's moves that lost the most, with a better move */
let reviewList = [];
async function review() {
  const r = await think({ kind: "review", fens, moves, side: 0 });
  reviewList = r.list || [];
  const box = $("review"); box.textContent = "";
  $("doneMore").textContent = $("doneMore").textContent.replace(" Cú đang xem lại ván cờ…", "");
  if (!reviewList.length) { box.append(el("p", null, "🦉 Cú xem lại rồi: con không có nước nào mất quân lớn. Tuyệt!")); return; }
  box.append(el("b", null, "🦉 Cú xem lại ván: những chỗ con có thể đi hay hơn"));
  for (const it of reviewList) {
    const P = XQ.fromFen(fens[it.ply]);
    const b = el("button", "btn small", "Nước " + (Math.floor(it.ply / 2) + 1) + ": con đi " + XQ.moveName(P, it.played) + ", hay hơn là " + XQ.moveName(P, it.best) + " (" + XQ.moveWords(P, it.best) + ")");
    b.onclick = () => showMoment(it);
    box.append(b);
  }
  $("doneAsk").hidden = K.grown || !K.hub;
}
function showMoment(it) {
  $("done").classList.remove("on");
  view = XQ.fromFen(fens[it.ply]); arrows = [{ m: it.played, cls: "bad" }, { m: it.best, cls: "good" }]; drawBoard();
  const P = view;
  Kit.bubble("Mũi tên đỏ là nước con đã đi (" + XQ.moveName(P, it.played) + "). Mũi tên xanh là nước hay hơn: " + XQ.moveWords(P, it.best) + ".", { next: () => { view = null; arrows = []; drawBoard(); $("done").classList.add("on"); }, nextLabel: "Xem kết quả" });
}
$("doneAsk").onclick = async () => {
  $("doneAsk").disabled = true;
  const notes = reviewList.map(it => { const P = XQ.fromFen(fens[it.ply]); return "nước " + (Math.floor(it.ply / 2) + 1) + ": đi " + XQ.moveName(P, it.played) + ", tốt hơn " + XQ.moveName(P, it.best) + " (mất khoảng " + Math.round(it.loss / 100) + " Tốt)"; });
  const r = await K.ask("Cú nhận xét ván cờ tướng con vừa chơi với máy, và con nên luyện gì?", { level, result: $("doneText").textContent, moves: moves.length, mistakes: notes, path: C.context(K.kid()) });
  $("doneAsk").disabled = false;
  const p = el("p", null, "🦉 " + (r && r.text ? r.text : "Cú chưa trả lời được, con xem các nước ở trên nhé.")); $("review").append(p); Kit.speak(p.textContent);
};
$("doneHome").onclick = () => { $("done").classList.remove("on"); openHome(); };
$("undoBtn").onclick = () => {
  if (busy || over || view || !moves.length) return;
  const n = mode === "cpu" ? (pos.turn === 0 ? 2 : 1) : 1;
  for (let i = 0; i < n && moves.length; i++) { moves.pop(); fens.pop(); hashes.pop(); }
  pos = XQ.fromFen(fens[fens.length - 1]); last = moves.length ? moves[moves.length - 1] : 0; undos++; sel = -1; arrows = [];
  $("moveList").textContent = ""; const save = moves.slice(); moves = []; save.forEach(m => { moves.push(m); addMoveText(XQ.fromFen(fens[moves.length - 1]), m); });
  drawBoard(); turnText(); keep(); Kit.bubble("Đi lại nước vừa rồi.");
};
$("resignBtn").onclick = () => { if (over || busy || mode === "lesson") return; if (mode === "two") return finish(pos.turn === 0 ? "black" : "red", "resign"); if (moves.length < 4) { openHome(); return; } const mine = fens; Kit.choose("Con muốn xin thua ván này à?", [["Không, chơi tiếp", null, true], ["Xin thua", () => { if (!over && fens === mine) finish("black", "resign"); }]]); };
$("back").onclick = () => { if (busy && mode === "cpu") busy = false; view = null; openHome(); };

if (K.childId) openHome();
K.ready();
