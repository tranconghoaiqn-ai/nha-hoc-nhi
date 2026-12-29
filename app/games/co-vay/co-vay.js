"use strict";
/* Cờ vây Nhí: screens, the board, lessons (tap and play exercises, small matches), games against the computer or between
   two children, counting at the end, and Cú Sensei (hints, questions to the AI through the hub). The child plays Black. */
const { $, el } = Kit;
const { BLACK, WHITE, EMPTY, PASS } = GO;
const C = Course.create({ stages: GOLessons.STAGES, levels: GOAI.LEVELS, game: "Cờ vây" });
const K = Kit.init({ source: "co-vay", key: "coVayNhi.v1", course: C, version: "1.0.0", playing: () => $("play").classList.contains("on") && !$("done").classList.contains("on"),
  onHello: () => { if (!$("play").classList.contains("on")) openHome(); }, onPause: () => { busy = false; } });
const opt = () => K.DB.opts || (K.DB.opts = {});

/* ---------- worker ---------- */
let worker = null, wseq = 0; const wwait = new Map();
function think(msg) {
  if (!worker) { worker = new Worker("go-worker.js"); worker.onmessage = e => { const f = wwait.get(e.data.id); if (f) { wwait.delete(e.data.id); f(e.data); } }; }
  return new Promise(res => { const id = ++wseq; wwait.set(id, res); worker.postMessage(Object.assign({ id }, msg)); });
}
const pack = b => ({ n: b.n, komi: b.komi, black: b.points().filter(p => b.c[p] === BLACK), white: b.points().filter(p => b.c[p] === WHITE), turn: b.turn, ko: b.ko, caps: b.caps, passes: b.passes, last: b.last, moves: b.moves });

/* ---------- state ---------- */
let mode = null;            // "lesson" | "cpu" | "two"
let bd = null, busy = false, over = false, hist = [], seq = [];   // seq = every move of this game, in order
let L = null, exI = 0, ex = null, made = 0, mistakes = 0, hints = 0, found = new Set(), misses = new Set(), focus = -1, solved = false, wrong = [];
let level = 1, target = 0, terr = null, dead = new Set(), hintPt = -1, inMatch = false, lastScore = null;

/* ---------- board drawing ---------- */
const NS = "http://www.w3.org/2000/svg";
const s = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
const M = 70, P = (b, p) => { const [x, y] = b.xy(p); return [M + x * 100, M + y * 100]; };
function drawBoard() {
  const svg = $("board"), b = bd; svg.textContent = ""; if (!b) return;
  const W = 2 * M + (b.n - 1) * 100; svg.setAttribute("viewBox", "0 0 " + W + " " + W);
  svg.append(s("defs", {}));
  svg.firstChild.innerHTML = '<radialGradient id="gB" cx="35%" cy="35%" r="65%"><stop offset="0" stop-color="#666"/><stop offset="1" stop-color="#111"/></radialGradient>' +
    '<radialGradient id="gW" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfcfcf"/></radialGradient>';
  svg.append(s("rect", { class: "wood", x: 8, y: 8, width: W - 16, height: W - 16, rx: 24 }));
  for (let i = 0; i < b.n; i++) {
    svg.append(s("line", { class: "ln", x1: M, y1: M + i * 100, x2: M + (b.n - 1) * 100, y2: M + i * 100 }));
    svg.append(s("line", { class: "ln", x1: M + i * 100, y1: M, x2: M + i * 100, y2: M + (b.n - 1) * 100 }));
  }
  for (let i = 0; i < b.n; i++) { const nm = b.name(b.pt(i, i)); svg.append(s("text", { class: "edge", x: M + i * 100, y: W - 14 }, nm[0]), s("text", { class: "edge", x: 24, y: M + i * 100 + 8 }, nm.slice(1))); }
  const hs = b.n === 9 ? [2, 6] : b.n === 13 ? [3, 9] : b.n === 7 ? [2, 4] : [];
  const hp = b.n === 9 || b.n === 13 || b.n === 7 ? hs.flatMap(x => hs.map(y => [x, y])).concat([[(b.n - 1) / 2, (b.n - 1) / 2]]) : [];
  for (const [x, y] of hp) svg.append(s("circle", { class: "hoshi", cx: M + x * 100, cy: M + y * 100, r: 11 }));
  const targets = mode === "lesson" && ex && ex.type !== "match" ? [ex.target, ...(ex.targets || [])].filter(Boolean).map(n => b.parse(n)) : [];
  for (const p of b.points()) {
    const v = b.c[p], [x, y] = P(b, p);
    if (v === BLACK || v === WHITE) {
      svg.append(s("circle", { class: "stone " + (v === BLACK ? "b" : "w") + (dead.has(p) ? " dead" : ""), cx: x, cy: y, r: 46 }));
      if (p === b.last) svg.append(s("circle", { class: v === BLACK ? "lastb" : "lastw", cx: x, cy: y, r: 18 }));
    }
    if (terr && (terr[p] === BLACK || terr[p] === WHITE) && (v === EMPTY || dead.has(p))) svg.append(s("rect", { class: "terr " + (terr[p] === BLACK ? "b" : "w"), x: x - 18, y: y - 18, width: 36, height: 36 }));
    if (found.has(p)) svg.append(s("circle", { class: "found", cx: x, cy: y, r: 22 }));
    if (misses.has(p)) svg.append(s("text", { x, y: y + 18, "text-anchor": "middle", "font-size": 54, fill: "#e84855" }, "✕"));
  }
  for (const p of targets) if (b.c[p] !== EMPTY) { const [x, y] = P(b, p); svg.append(s("circle", { class: "target", cx: x, cy: y, r: 56 })); }
  if (focus >= 0) { const [x, y] = P(b, focus); svg.append(s("circle", { class: "focus", cx: x, cy: y, r: 50 })); }
  if (hintPt >= 0) { const [x, y] = P(b, hintPt); svg.append(s("circle", { class: "hint", cx: x, cy: y, r: 40 })); }
  $("caps").textContent = mode === "lesson" && !inMatch ? "" : "Đen ăn " + b.caps[BLACK] + " quân · Trắng ăn " + b.caps[WHITE] + " quân" + (target ? " (ai ăn " + target + " trước thì thắng)" : "");
}
$("board").addEventListener("pointerdown", e => {
  if (!bd) return;
  const svg = $("board"), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(svg.getScreenCTM().inverse());
  const x = Math.round((q.x - M) / 100), y = Math.round((q.y - M) / 100);
  if (x >= 0 && y >= 0 && x < bd.n && y < bd.n) tap(bd.pt(x, y));
});
function tap(p) {
  if (busy || over || K.paused || solved || !bd) return;
  if (mode === "lesson" && !inMatch) return lessonTap(p);
  if (mode === "cpu" && bd.turn !== BLACK) return;
  if (bd.c[p] !== EMPTY) return;
  if (!bd.legal(p)) { Kit.toast(p === bd.ko ? "Cướp cờ (ko): chưa được ăn lại ngay, đi chỗ khác một nước đã." : "Điểm cấm: đặt vào đây quân không còn khí."); return; }
  play(p);
}

/* ---------- home ---------- */
function openHome() {
  const k = K.kid(); if (!k) return;
  mode = null; inMatch = false; Kit.show("home");
  $("who").textContent = k.name ? "👤 " + k.name : "";
  $("optMute").checked = !!opt().mute; Kit.mute = !!opt().mute;
  if (opt().size) $("optSize").value = String(opt().size); if (opt().kind) $("optKind").value = opt().kind;
  if (K.grown) { $("coachText").textContent = "Ba mẹ chơi: mọi bài và mọi cấp máy đều mở sẵn."; $("coachGo").hidden = true; }
  else Kit.coach(K, C, C.recommend(k), rec => rec.kind === "cpu" ? newGame(rec.level) : startLesson(rec.id));
  $("coachAi").hidden = true;
  { const c = kept(k); Kit.resume(c ? "Con còn ván đang chơi dở với " + GOAI.LEVELS[c.lv - 1].name + ", bàn " + c.n + "×" + c.n + " (" + c.seq.length + " nước)." : "", () => resumeGame(c)); }
  Kit.path(K, C, startLesson);
  Kit.levels(K, C, newGame);
  const ld = C.lessonsDone(k), top = C.topBeaten(k);
  $("stats").textContent = "Học " + ld + "/" + C.lessons.length + " bài · ⭐ " + k.stars + (top ? " · thắng máy cấp " + top : "") + " · hôm nay " + C.minutes(k) + " phút";
}
Kit.tabs();
$("optMute").onchange = () => { opt().mute = $("optMute").checked; Kit.mute = opt().mute; K.save(); };
$("optSize").onchange = () => { opt().size = Number($("optSize").value); K.save(); };
$("optKind").onchange = () => { opt().kind = $("optKind").value; K.save(); };
$("twoGo").onclick = () => startGame(0);
$("coachAsk").onclick = async () => {
  const box = $("coachAi"); box.hidden = false; box.textContent = "Cú Sensei đang nghĩ…";
  const r = await K.ask("Hôm nay con nên học gì trong Cờ vây?", { path: C.context(K.kid()) });
  box.textContent = r && r.text ? r.text : $("coachText").textContent; Kit.speak(box.textContent);
};
const buttons = list => ["hintBtn", "askBtn", "passBtn", "undoBtn", "resetBtn", "resignBtn"].forEach(b => $(b).hidden = !list.includes(b) || (b === "askBtn" && K.grown));

/* ---------- lessons ---------- */
function startLesson(id) {
  L = C.lesson(id); if (!L) return;
  mode = "lesson"; over = false; inMatch = false; $("done").classList.remove("on");
  $("title").textContent = L.icon + " " + L.title;
  Kit.show("play");
  const first = L.ex.findIndex((_, i) => !C.exStars(K.kid(), L.id, i));
  setEx(first < 0 ? 0 : first, true);
  let i = 0;
  const step = () => { if (i < L.say.length) Kit.bubble(L.say[i], { next: () => { i++; step(); }, nextLabel: i === L.say.length - 1 ? "Bắt đầu ▶" : "Tiếp ▶" }); else setEx(exI); };
  step();
}
function setEx(i, quiet = false) {
  ex = L.ex[i]; exI = i; made = 0; found = new Set(); misses = new Set(); focus = -1; hintPt = -1; solved = false; wrong = []; terr = null; dead = new Set(); over = false;
  if (!quiet) { mistakes = 0; hints = 0; }
  inMatch = ex.type === "match";
  if (inMatch) { bd = new GO.Board(ex.n, ex.captures ? 0.5 : null); target = ex.captures; level = ex.level; hist = []; }
  else { bd = GOLessons.board(ex); target = 0; }
  buttons(inMatch ? ["hintBtn", "askBtn", "passBtn", "resetBtn"] : ["hintBtn", "askBtn", "resetBtn"]);
  $("passBtn").hidden = !inMatch || !!ex.captures;
  $("goal").textContent = ex.goal;
  $("exDots").textContent = L.ex.map((_, j) => C.exStars(K.kid(), L.id, j) ? "●" : j === i ? "◉" : "○").join(" ");
  $("status").textContent = "Bài " + (i + 1) + "/" + L.ex.length;
  if (!quiet) Kit.bubble(ex.goal + (ex.type === "capture" && ex.max > 1 ? " (tối đa " + ex.max + " nước)" : "") + (inMatch ? " Con cầm quân Đen, đi trước." : ""));
  drawBoard();
}
function retry(msg) {
  mistakes++; busy = true; Kit.sound("bad");
  Kit.bubble(msg, { tone: "bad" });
  $("board").classList.add("shake"); setTimeout(() => $("board").classList.remove("shake"), 350);
  setTimeout(() => { busy = false; const m = mistakes, h = hints; setEx(exI, true); mistakes = m; hints = h; Kit.bubble(mistakes >= 2 && ex.hint ? "Gợi ý nhỏ: " + ex.hint : ex.goal); }, 1400);
}
function lessonTap(p) {
  const t = ex.type, name = bd.name(p);
  if (t === "libs") {
    const ans = GOLessons.liberties(ex, bd);
    if (found.has(p)) return;
    if (ans.includes(name)) { found.add(p); drawBoard(); if (found.size === ans.length) success("Đúng rồi, quân này có " + ans.length + " khí."); }
    else { mistakes++; misses.add(p); drawBoard(); Kit.bubble(bd.c[p] !== EMPTY ? "Điểm có quân rồi thì không phải khí." : "Điểm này không nằm sát quân trắng theo đường kẻ.", { tone: "bad" }); setTimeout(() => { misses.delete(p); drawBoard(); }, 900); }
    return;
  }
  if (t === "forbid") {
    const ans = GOLessons.forbidden(ex, bd);
    if (ans.includes(name)) return success(p === bd.ko ? "Đúng! Đó là điểm cướp cờ: Trắng phải đi chỗ khác một nước rồi mới ăn lại được." : "Đúng! Trắng đặt vào đó thì không còn khí nào.");
    wrong.push(name); return retry(bd.c[p] !== EMPTY ? "Điểm đó có quân rồi." : "Trắng vẫn đặt được ở " + name + " vì còn khí. Tìm điểm khác nhé!");
  }
  if (bd.c[p] !== EMPTY) return;
  if (!bd.legal(p)) { Kit.toast("Không đặt được ở đây (điểm cấm)."); return; }
  const before = bd.clone(); bd.play(p); made++; drawBoard();
  const r = GOLessons.judge(ex, before, bd, p, made);
  if (r === "ok") return success(t === "capture" ? "Ăn được rồi!" : t === "atari" ? "Đúng, quân trắng chỉ còn một khí!" : t === "save" ? "Quân đen an toàn rồi!" : "Đúng rồi!");
  if (r === "fail") { wrong.push(name); return retry(t === "capture" ? "Hết lượt mà chưa ăn được. Thử lại nhé!" : t === "atari" ? "Quân trắng vẫn còn nhiều hơn một khí." : t === "save" ? "Quân đen vẫn chưa an toàn." : "Chưa đúng chỗ. Thử lại nhé!"); }
  /* White answers */
  busy = true;
  setTimeout(() => {
    busy = false; if (mode !== "lesson" || ex !== L.ex[exI]) return;
    const w = GOLessons.reply(bd, ex.targets); bd.play(w); drawBoard();
    if (GOLessons.escaped(ex, bd)) { wrong.push(name); return retry("Quân trắng chạy thoát rồi! Dọa ăn từ phía khác thử xem."); }
    Kit.bubble(w === PASS ? "Trắng không chạy được nữa. Tiếp đi con!" : "Trắng chạy tới " + bd.name(w) + ". Tiếp tục nhé!");
  }, 450);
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
  const cpu1 = L.stage === "s1" && (!nx || nx.stage !== "s1");
  $("doneMore").textContent = cpu1 ? "🎉 Con mở được Đấu với máy rồi!" : nx ? "Bài tiếp theo: " + nx.title + "." : "Con học hết giáo trình rồi! Giờ thử thắng các cấp máy nhé.";
  $("review").textContent = ""; $("doneAsk").hidden = true; $("doneLook").hidden = true;
  $("doneNext").textContent = nx ? "Học bài tiếp ▶" : "Đấu với máy ▶";
  $("doneNext").onclick = () => { $("done").classList.remove("on"); if (nx) startLesson(nx.id); else newGame(C.advise(k).level); };
  $("done").classList.add("on");
}
/* first a sentence, then the point (computed for the tap and one-move lessons) */
$("hintBtn").onclick = async () => {
  if (busy || over || solved) return;
  hints++;
  if (mode === "lesson" && !inMatch) {
    if (hints === 1 || focus >= 0) { Kit.bubble(ex.hint || "Nhìn kỹ các khí nhé."); if (hints === 1) return; }
    const p = lessonAnswer(); if (p >= 0) { focus = p; drawBoard(); Kit.bubble("Thử điểm có vòng vàng nhé."); }
    return;
  }
  busy = true; Kit.bubble("Cú đang nghĩ…");
  const r = await think({ kind: "move", board: pack(bd), level: 5, target });
  busy = false;
  if (r.move >= 0) { hintPt = r.move; drawBoard(); Kit.bubble("Cú nghĩ con có thể đặt ở chấm xanh."); }
  else Kit.bubble("Cú thấy không còn chỗ nào hay. Con có thể bỏ lượt.");
};
function lessonAnswer() {
  const b = bd;
  if (ex.type === "libs") { const a = GOLessons.liberties(ex, b).map(n => b.parse(n)).find(p => !found.has(p)); return a == null ? -1 : a; }
  if (ex.type === "forbid") return b.parse(GOLessons.forbidden(ex, b)[0]);
  if (ex.type === "accept") return b.parse(ex.accept[0]);
  const sol = GOLessons.solve(ex, b, made);
  return sol ? b.parse(sol[0]) : -1;
}
$("resetBtn").onclick = () => { if (busy) return; if (mode === "lesson") { const m = mistakes, h = hints; setEx(exI, true); mistakes = m; hints = h; Kit.bubble(ex.goal); } };
function describe(b) {
  const list = c => b.points().filter(p => b.c[p] === c).map(p => b.name(p)).join(", ") || "không có";
  return "Bàn " + b.n + "×" + b.n + ". Đen: " + list(BLACK) + ". Trắng: " + list(WHITE) + ". Lượt: " + (b.turn === BLACK ? "Đen" : "Trắng") + ". Đen đã ăn " + b.caps[BLACK] + ", Trắng đã ăn " + b.caps[WHITE] + ". (Cột chữ a, b, c… từ trái, bỏ chữ i; hàng số từ dưới lên.)";
}
$("askBtn").onclick = async () => {
  if (busy || over) return;
  hints++;
  const q = mode === "lesson" && !inMatch ? "Con đang làm bài cờ vây \"" + L.title + "\": " + ex.goal + " Cú gợi ý cho con với?" : "Con đang chơi cờ vây với máy. Con nên đặt quân ở đâu?";
  Kit.bubble("Cú Sensei đang nghĩ…", { tone: "ai" });
  const r = await K.ask(q, { lesson: mode === "lesson" ? L.title : "", goal: mode === "lesson" ? ex.goal : (target ? "thi ăn " + target + " quân" : "vây đất") + ", cấp " + level, hint: mode === "lesson" ? ex.hint || "" : "", position: describe(bd), tried: wrong.slice(-4) });
  Kit.bubble(r && r.text ? r.text : (mode === "lesson" ? ex.hint || "Đếm khí của từng nhóm quân nhé." : "Nhóm quân nào chỉ còn một hai khí? Cứu quân mình hoặc dọa quân bạn nhé."), { tone: "ai" });
};

/* ---------- games ---------- */
function startGame(lv, was = null) {
  mode = lv ? "cpu" : "two"; level = lv; inMatch = false; ex = null; over = false; terr = null; dead = new Set(); hintPt = -1; focus = -1; found = new Set(); misses = new Set(); solved = false;
  const n = was ? was.n : Number($("optSize").value) || 9; target = was ? was.target : $("optKind").value === "cap" ? 5 : 0;
  bd = new GO.Board(n, target ? 0.5 : null); hist = []; seq = []; hints = 0;
  $("title").textContent = (lv ? "🤖 Cấp " + lv + ": " + GOAI.LEVELS[lv - 1].name : "👫 Hai người") + " · " + n + "×" + n;
  buttons(["hintBtn", "askBtn", "passBtn", "undoBtn", "resignBtn"]); if (!lv) $("askBtn").hidden = true;
  $("passBtn").hidden = !!target;
  $("goal").textContent = target ? "Thi ăn quân: ai ăn được " + target + " quân trước thì thắng." : "Vây đất: hết ván, bên nào nhiều điểm hơn thì thắng. Trắng được cộng " + bd.komi + " điểm vì đi sau.";
  $("exDots").textContent = ""; $("done").classList.remove("on");
  Kit.show("play"); drawBoard(); turnText();
  Kit.bubble(lv ? "Ván mới với " + GOAI.LEVELS[lv - 1].name + ". Con cầm quân Đen, đi trước nhé!" : "Ván hai người. Đen đi trước!");
}
/* the game against the computer is kept with the child, so time up or a closed tablet does not lose it */
function keep() { if (mode !== "cpu") return; K.kid().cur = over || seq.length < 2 ? { at: Date.now() } : { at: Date.now(), lv: level, n: bd.n, target, seq: seq.slice() }; K.save(); }
const kept = k => { const c = k.cur; return c && Array.isArray(c.seq) && c.seq.length >= 2 && [7, 9, 13].includes(c.n) && GOAI.LEVELS[c.lv - 1] ? c : null; };
function resumeGame(c) {
  startGame(c.lv, { n: c.n, target: c.target || 0 });
  for (const p of c.seq) { if (p !== PASS && !bd.legal(p)) break; hist.push(bd.clone()); bd.play(p); seq.push(p); }
  drawBoard(); turnText(); Kit.bubble("Mình chơi tiếp ván dở nhé! " + (bd.turn === BLACK ? "Tới lượt con, quân Đen." : "Tới lượt máy."));
  if (!endCheck() && bd.turn === WHITE) cpuMove();
}
/* a new game would wipe the one left in the middle: ask first */
function newGame(lv) {
  const c = lv && !K.grown ? kept(K.kid()) : null; if (!c) return startGame(lv);
  Kit.choose("Con còn một ván đang chơi dở. Mình chơi tiếp ván đó chứ?", [["▶ Chơi tiếp", () => resumeGame(c), true], ["Bỏ, chơi ván mới", () => startGame(lv)]]);
}
function turnText() { $("status").textContent = over ? "Hết ván" : busy && bd.turn === WHITE && mode !== "two" ? "⚪ Máy đang nghĩ…" : bd.turn === BLACK ? "⚫ Lượt Đen" : "⚪ Lượt Trắng"; }
function play(p) {
  hist.push(bd.clone()); hintPt = -1;
  const caps = bd.play(p); seq.push(p); drawBoard(); keep();
  if (caps > 0 && p !== PASS) Kit.bubble((bd.turn === WHITE ? "Đen" : "Trắng") + " ăn " + caps + " quân!");
  if (endCheck()) return;
  turnText();
  if ((mode === "cpu" || inMatch) && bd.turn === WHITE) cpuMove();
}
function cpuMove() {
  busy = true; turnText();
  const at = bd.moves, lv = level, mine = seq;   /* seq is a new list for every game: an answer for an older game is dropped */
  think({ kind: "move", board: pack(bd), level: lv, target }).then(r => {
    if (seq !== mine) return;
    busy = false; if (over || bd.moves !== at || !(mode === "cpu" || inMatch)) return;
    hist.push(bd.clone());
    const caps = bd.play(r.move); seq.push(r.move); drawBoard(); keep();
    if (r.move === PASS) Kit.bubble(bd.passes >= 2 ? "Máy cũng bỏ lượt." : "Máy bỏ lượt. Nếu con cũng thấy hết chỗ hay, bấm Bỏ lượt để đếm điểm.");
    else Kit.bubble(caps ? "Máy ăn " + caps + " quân của con! Xem nhóm nào còn ít khí nhé." : bd.c[r.move] && bd.libs(r.move, 2) === 1 ? "Quân trắng vừa đặt chỉ còn một khí đó!" : "Tới lượt con.");
    if (!endCheck()) turnText();
  });
}
function endCheck() {
  if (target) { const w = GO.captureWinner(bd, target); if (w) { finish(w === BLACK ? "black" : "white", "capture"); return true; } }
  if (bd.passes >= 2 || bd.moves >= bd.n * bd.n * 3) { count(); return true; }
  return false;
}
async function count() {
  over = true; busy = true; $("status").textContent = "Cú đang đếm…"; Kit.bubble("Hai bên bỏ lượt. Cú đếm điểm nhé…");
  const r = await think({ kind: "score", board: pack(bd) });
  busy = false; dead = new Set(r.dead); terr = r.owner; drawBoard(); lastScore = r;
  finish(r.diff > 0 ? "black" : "white", "count");
}
function finish(winner, why) {
  over = true; busy = false; turnText(); keep();
  const k = K.kid(), sc = lastScore && why === "count" ? lastScore : null;
  const detail = sc ? "Đen " + sc.black + " điểm, Trắng " + sc.white + " + " + bd.komi + " = " + (sc.white + bd.komi) + " điểm." : why === "capture" ? (winner === "black" ? "Đen" : "Trắng") + " ăn đủ " + target + " quân." : "";
  if (inMatch) {
    if (winner === "black") { $("done").classList.remove("on"); return success("Con thắng! " + detail); }
    /* the board stays, so the child can look at it; after two lost games the lesson may go on (1 star) */
    mistakes++; Kit.sound("bad");
    Kit.bubble("Trắng thắng ván này. " + detail + (mistakes >= 2 ? " Con đã chơi " + mistakes + " ván rồi, muốn học tiếp cũng được." : " Con nhìn lại bàn cờ, rồi mình chơi lại nhé!"),
      { tone: "bad", next: () => { const m = mistakes, h = hints; setEx(exI, true); mistakes = m; hints = h; Kit.bubble(ex.goal); }, nextLabel: "Chơi lại ▶",
        other: mistakes >= 2 ? () => success("Con đã chơi hết mình.") : null, otherLabel: "Học tiếp" });
    return;
  }
  let text, sub = "";
  if (mode === "two") text = (winner === "black" ? "Đen" : "Trắng") + " thắng" + (why === "resign" ? " (bên kia xin thua)" : "") + "!";
  else {
    const r = winner === "black" ? "win" : "loss";
    text = r === "win" ? "🎉 Con thắng " + GOAI.LEVELS[level - 1].name + "!" : "Máy thắng ván này. Không sao, ván sau mình cố nhé!";
    if (!K.grown) {
      const a = C.recordGame(k, level, r, { moves: bd.moves, mode: (target ? "cap" : "area") + bd.n });
      sub = a.why === "up" ? "Cú gợi ý: lên cấp " + a.level + " (" + GOAI.LEVELS[a.level - 1].name + ")." : a.why === "down" ? "Cú gợi ý: chơi cấp " + a.level + " cho vững đã." : "";
      if (r === "win" && level < 8 && k.cpu[level].w === 1) sub = "🎉 Mở khoá cấp " + (level + 1) + ": " + GOAI.LEVELS[level].name + "! " + sub;
      K.save(); K.emit("game", { level, result: r, moves: bd.moves, size: bd.n, kind: target ? "capture" : "area" }); K.sendSummary();
    }
  }
  $("doneStars").textContent = winner === "black" || mode === "two" ? "🏆" : "💪";
  $("doneText").textContent = text; $("doneMore").textContent = [detail, sub].filter(Boolean).join(" ");
  $("review").textContent = "";
  const tips = [];
  if (bd.caps[WHITE] >= 3) tips.push("Máy ăn của con " + bd.caps[WHITE] + " quân: trước mỗi nước, xem nhóm nào của con chỉ còn một khí.");
  if (sc && sc.white > sc.black) tips.push("Trắng vây được nhiều đất hơn: thử chiếm các góc sớm hơn nhé.");
  if (bd.caps[BLACK] >= 3) tips.push("Con ăn được " + bd.caps[BLACK] + " quân, giỏi lắm!");
  if (tips.length && mode === "cpu") $("review").append(el("b", null, "🦉 Cú nhận xét"), ...tips.map(t => el("p", null, t)));
  $("doneLook").hidden = !terr; $("doneAsk").hidden = K.grown || !K.hub || mode !== "cpu";
  $("doneNext").textContent = "Ván mới ▶"; $("doneNext").onclick = () => { $("done").classList.remove("on"); startGame(mode === "cpu" ? (K.grown ? level : C.advise(k).level) : 0); };
  $("done").classList.add("on"); Kit.sound(winner === "black" || mode === "two" ? "win" : ""); Kit.speak(text);
}
$("doneLook").onclick = () => { $("done").classList.remove("on"); Kit.bubble("Ô vuông đen là đất của Đen, ô trắng là đất của Trắng. Quân mờ là quân chết.", { next: () => $("done").classList.add("on"), nextLabel: "Xem kết quả" }); };
$("doneAsk").onclick = async () => {
  $("doneAsk").disabled = true;
  const r = await K.ask("Cú nhận xét ván cờ vây con vừa chơi với máy, và con nên luyện gì?", { level, result: $("doneText").textContent, score: $("doneMore").textContent, size: bd.n, capturedByChild: bd.caps[BLACK], capturedByCpu: bd.caps[WHITE], moves: bd.moves, path: C.context(K.kid()) });
  $("doneAsk").disabled = false;
  const p = el("p", null, "🦉 " + (r && r.text ? r.text : "Cú chưa trả lời được lúc này.")); $("review").append(p); Kit.speak(p.textContent);
};
$("doneHome").onclick = () => { $("done").classList.remove("on"); openHome(); };
$("passBtn").onclick = () => { if (busy || over || (mode === "cpu" && bd.turn !== BLACK)) return; play(PASS); if (!over && mode === "two") Kit.bubble((bd.turn === BLACK ? "Trắng" : "Đen") + " bỏ lượt."); };
$("undoBtn").onclick = () => {
  if (busy || over || !hist.length) return;
  const n = mode === "cpu" ? (bd.turn === BLACK ? 2 : 1) : 1;
  for (let i = 0; i < n && hist.length; i++) { bd = hist.pop(); seq.pop(); }
  hintPt = -1; drawBoard(); turnText(); keep(); Kit.bubble("Đi lại nước vừa rồi.");
};
$("resignBtn").onclick = () => { if (over || busy) return; if (mode === "two") return finish(bd.turn === BLACK ? "white" : "black", "resign"); if (bd.moves < 4) return openHome(); const mine = seq; Kit.choose("Con muốn xin thua ván này à?", [["Không, chơi tiếp", null, true], ["Xin thua", () => { if (!over && seq === mine) finish("white", "resign"); }]]); };
$("back").onclick = () => { busy = false; openHome(); };

if (K.childId) openHome();
K.ready();
