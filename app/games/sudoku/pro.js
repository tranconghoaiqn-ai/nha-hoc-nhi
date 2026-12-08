"use strict";
/* Sudoku for grown-ups: home (resume, daily puzzle, levels with records, options) and the play screen
   (notes, auto notes, undo, hints that name the technique, mistakes limit, pause, keyboard). */
const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const P = SudokuPro, KEY = "sudokuPro.v1";
const OPTS = { check: true, limit: true, same: true, zone: true, clean: true, hideDone: true, clock: true };

let DB = { opts: Object.assign({}, OPTS), stats: P.newStats(), game: null };
try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.stats) { DB = Object.assign(DB, d); DB.opts = Object.assign({}, OPTS, d.opts); } } catch (e) {}
const saveDb = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} };

function show(id) { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("on", s.id === id)); }
let toastT = 0;
function toast(m) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2400); }
const time = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, "0"); return h ? h + ":" + String(m).padStart(2, "0") + ":" + x : m + ":" + x; };
const where = i => "hàng " + (P.rowOf(i) + 1) + ", cột " + (P.colOf(i) + 1);

/* ---------- home ---------- */
function openHome() {
  show("home"); stopClock();
  const g = DB.game;
  $("resume").hidden = !(g && !g.done);
  if (g && !g.done) $("resumeInfo").textContent = (g.daily ? "Đề hôm nay · " : "") + P.level(g.level).name + " · " + time(g.sec) + " · còn " + g.cur.filter(v => !v).length + " ô";
  const d = P.daily(SUDOKU_BANK), done = DB.stats.dailyDone[d.key];
  $("dailyInfo").textContent = d.key.split("-").reverse().join("/") + " · " + P.level(d.level).name + (done ? " · ✅ xong trong " + time(done) : "");
  $("dailyBtn").textContent = done ? "Chơi lại" : "Chơi";
  const box = $("levels"); box.textContent = "";
  for (const L of P.LEVELS) {
    const s = DB.stats.levels[L.id] || {}, b = el("button", "lv");
    b.dataset.level = L.id;
    b.append(el("b", null, L.name), el("span", "small muted", s.played ? "Thắng " + s.won + "/" + s.played : "Chưa chơi"),
      el("span", "small muted", s.best ? "Kỷ lục " + time(s.best) : s.won ? "TB " + time(s.total / s.won) : " "));
    b.onclick = () => newGame(L.id);
    box.append(b);
  }
}
$("resumeBtn").onclick = () => openPlay();
$("dailyBtn").onclick = () => { const d = P.daily(SUDOKU_BANK); start(d.level, d.puzzle, d.key); };

/* ---------- a game ---------- */
function start(levelId, puzzleStr, daily = null) {
  const puzzle = P.parse(puzzleStr), solution = P.solve(puzzle, 1).solution;
  DB.game = { level: levelId, daily, puzzle, solution, cur: puzzle.slice(), notes: new Array(81).fill(0), mistakes: 0, hints: 0, sec: 0, done: false, over: false, sel: -1, undo: [] };
  saveDb(); openPlay();
}
function newGame(levelId) { start(levelId, P.pick(SUDOKU_BANK, levelId, (Date.now() ^ (Math.random() * 4294967296)) >>> 0)); }
let notesMode = false;
const G = () => DB.game;

function openPlay() {
  const g = G(); if (!g) return openHome();
  show("play"); $("levelName").textContent = (g.daily ? "📅 " : "") + P.level(g.level).name;
  for (const id of ["pausedOv", "doneOv", "lostOv"]) $(id).classList.remove("on");
  $("msg").textContent = ""; draw(); startClock();
}
function snapshot() { const g = G(); g.undo.push([g.cur.slice(), g.notes.slice()]); if (g.undo.length > 200) g.undo.shift(); }

function draw() {
  const g = G(), b = $("board"), o = DB.opts; b.textContent = "";
  const sel = g.sel, sv = sel >= 0 ? g.cur[sel] : 0, counts = new Array(10).fill(0);
  for (let i = 0; i < 81; i++) if (g.cur[i]) counts[g.cur[i]]++;
  for (let i = 0; i < 81; i++) {
    const c = el("button", "cell"), r = P.rowOf(i), k = P.colOf(i), v = g.cur[i];
    c.dataset.i = i;
    if (g.puzzle[i]) c.classList.add("given");
    if (k === 2 || k === 5) c.classList.add("br"); if (r === 2 || r === 5) c.classList.add("bb");
    if (sel >= 0 && o.zone && i !== sel && P.sees(i, sel)) c.classList.add("zone");
    if (o.same && sv && v === sv) c.classList.add("same");
    if (i === sel) c.classList.add("sel");
    if (v && o.check && !g.puzzle[i] && v !== g.solution[i]) c.classList.add("wrong");
    if (v) c.textContent = v;
    else if (g.notes[i]) {
      const n = el("span", "notes");
      for (let d = 1; d <= 9; d++) n.append(el("i", o.same && sv === d && (g.notes[i] & P.bit(d)) ? "hit" : "", g.notes[i] & P.bit(d) ? d : ""));
      c.append(n);
    }
    c.setAttribute("aria-label", where(i) + (v ? ": " + v : ": trống"));
    b.append(c);
  }
  const pad = $("pad"); pad.textContent = ""; pad.classList.toggle("notes-on", notesMode);
  for (let d = 1; d <= 9; d++) {
    const k = el("button", "key" + (o.hideDone && counts[d] >= 9 ? " full" : ""), d); k.dataset.d = d;
    k.append(el("small", null, Math.max(0, 9 - counts[d]))); k.onclick = () => input(d); pad.append(k);
  }
  $("notesBtn").classList.toggle("on", notesMode); $("notesState").textContent = notesMode ? "bật" : "tắt";
  $("mist").hidden = !o.check; $("mist").textContent = "Lỗi " + g.mistakes + (o.limit ? "/3" : "");
  $("clock").hidden = !o.clock; $("clock").textContent = time(g.sec);
  $("undo").disabled = !g.undo.length;
}
$("board").addEventListener("click", e => { const c = e.target.closest(".cell"); if (!c) return; G().sel = +c.dataset.i; draw(); });

function input(d) {
  const g = G(), i = g.sel; if (g.done || i < 0 || g.puzzle[i]) return;
  if (notesMode) {
    if (g.cur[i]) return;
    snapshot(); g.notes[i] ^= P.bit(d); saveDb(); return draw();
  }
  if (g.cur[i] === d) return;
  snapshot(); g.cur[i] = d; g.notes[i] = 0;
  if (DB.opts.clean) g.notes = P.clearNotes(g.notes, i, d);
  if (d !== g.solution[i] && DB.opts.check) {
    g.mistakes++; $("msg").textContent = "Số " + d + " không đúng ở " + where(i) + ".";
    if (DB.opts.limit && g.mistakes >= 3 && !g.over) { g.over = true; saveDb(); draw(); stopClock(); return $("lostOv").classList.add("on"); }
  } else $("msg").textContent = "";
  saveDb(); draw(); finished();
}
function erase() { const g = G(), i = g.sel; if (g.done || i < 0 || g.puzzle[i] || (!g.cur[i] && !g.notes[i])) return; snapshot(); g.cur[i] = 0; g.notes[i] = 0; saveDb(); draw(); }
function undo() { const g = G(), s = g.undo.pop(); if (!s || g.done) return; [g.cur, g.notes] = s; saveDb(); draw(); }
function autoNotes() { const g = G(); if (g.done) return; snapshot(); g.notes = P.autoNotes(g.cur); saveDb(); draw(); toast("Đã điền mọi số có thể vào ghi chú"); }
function hint() {
  const g = G(); if (g.done) return;
  const h = P.hint(g.cur, g.solution); if (!h) return;
  g.sel = h.cell;
  if (h.kind === "wrong") { $("msg").textContent = "💡 Ô " + where(h.cell) + " đang sai, xoá đi nhé."; return draw(); }
  snapshot(); g.hints++; g.cur[h.cell] = h.value; g.notes[h.cell] = 0; if (DB.opts.clean) g.notes = P.clearNotes(g.notes, h.cell, h.value);
  $("msg").textContent = "💡 " + where(h.cell) + " là " + h.value + (h.tech === "guess" ? " (đề này cần thử và loại ở bước này)." : h.direct ? " · " + h.vi + "." : " · cần dùng: " + h.vi + ".");
  saveDb(); draw();
  const c = $("board").children[h.cell]; if (c) c.classList.add("flash");
  finished();
}
function finished() {
  const g = G(); if (g.done || !g.cur.every((v, i) => v === g.solution[i])) {
    if (!g.done && g.cur.every(Boolean) && !DB.opts.check) $("msg").textContent = "Đã điền đủ nhưng còn ô sai.";
    return;
  }
  g.done = true; stopClock();
  const r = g.over ? { best: false } : P.record(DB.stats, g.level, { won: true, sec: g.sec, mistakes: g.mistakes, hints: g.hints }, g.daily);
  saveDb();
  $("doneTitle").textContent = r.best ? "🏆 Kỷ lục mới!" : "Hoàn thành!";
  $("doneText").textContent = P.level(g.level).name + " · " + time(g.sec) + " · " + g.mistakes + " lỗi · " + g.hints + " gợi ý" + (g.over ? " · chơi tiếp sau khi thua, không tính" : "");
  $("doneOv").classList.add("on");
}
/* a lost game counts as played once */
function lose() { const g = G(); if (!g.lostCounted) { g.lostCounted = true; P.record(DB.stats, g.level, { won: false, sec: g.sec }); saveDb(); } }
$("lostGo").onclick = () => { lose(); $("lostOv").classList.remove("on"); startClock(); };
$("lostRetry").onclick = () => { const g = G(); lose(); start(g.level, P.str(g.puzzle), g.daily); };
$("lostNew").onclick = () => { const g = G(); lose(); newGame(g.level); };
$("doneNew").onclick = () => newGame(G().level);
$("doneHome").onclick = () => { DB.game = null; saveDb(); openHome(); };
$("back").onclick = () => { saveDb(); openHome(); };
$("undo").onclick = undo; $("erase").onclick = erase; $("autoBtn").onclick = autoNotes; $("hintBtn").onclick = hint;
$("notesBtn").onclick = () => { notesMode = !notesMode; draw(); };

/* ---------- clock and pause: time runs only while the puzzle is on screen ---------- */
let tick = 0, paused = false;
function startClock() { stopClock(); paused = false; tick = setInterval(() => { const g = G(); if (!g || g.done || paused || document.visibilityState !== "visible" || !$("play").classList.contains("on")) return; g.sec++; $("clock").textContent = time(g.sec); if (g.sec % 5 === 0) saveDb(); }, 1000); }
function stopClock() { clearInterval(tick); tick = 0; }
function pause() { const g = G(); if (!g || g.done) return; paused = true; saveDb(); $("pausedOv").classList.add("on"); }
$("pauseBtn").onclick = pause;
$("resumePlay").onclick = () => { paused = false; $("pausedOv").classList.remove("on"); };
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && $("play").classList.contains("on")) pause(); });

/* ---------- options ---------- */
$("optBtn").onclick = () => { for (const b of document.querySelectorAll("[data-opt]")) b.checked = !!DB.opts[b.dataset.opt]; $("optOv").classList.add("on"); };
for (const b of document.querySelectorAll("[data-opt]")) b.onchange = () => { DB.opts[b.dataset.opt] = b.checked; saveDb(); };
$("optClose").onclick = () => { $("optOv").classList.remove("on"); openHome(); };

/* ---------- keyboard ---------- */
document.addEventListener("keydown", e => {
  if (!$("play").classList.contains("on") || document.querySelector(".overlay.on")) return;
  const g = G(); if (!g) return;
  if (e.key >= "1" && e.key <= "9") input(+e.key);
  else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") erase();
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") undo();
  else if (e.key.toLowerCase() === "n") { notesMode = !notesMode; draw(); }
  else if (e.key === " ") pause();
  else if (e.key.startsWith("Arrow")) {
    const s = g.sel < 0 ? 40 : g.sel, r = P.rowOf(s), c = P.colOf(s);
    const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    g.sel = ((r + dr + 9) % 9) * 9 + (c + dc + 9) % 9; draw();
  } else return;
  e.preventDefault();
});

openHome();
