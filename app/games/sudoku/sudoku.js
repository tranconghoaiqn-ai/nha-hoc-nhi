"use strict";
/* Sudoku Nhí: screens, play, saving, and the bridge to Nhà Học Nhí.
   Inside the hub (?embed=1&hub=1&child=<id>) it plays for that child only: no way to add or switch players here.
   Bridge (same as Cờ Nhí and Kana Nhí): hub -> game { target: "sudoku", cmd: hello | summary | pause, id };
   game -> hub { source: "sudoku", type: ready | hello | summary | level-win, id?, data }. ?quiet=1 = loaded hidden to answer. */
const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const S = SudokuCore;
const PICS = ["🍎", "🍌", "🍇", "🍓", "🍊", "🍉"];
const KEY = "sudokuNhi.v1";
const params = new URLSearchParams(location.search);
const embedded = params.get("embed") === "1" && window.parent !== window;
const hub = embedded && params.get("hub") === "1", quiet = hub && params.get("quiet") === "1";
if (hub) document.documentElement.classList.add("in-hub");

let DB = { kids: {}, pics: {} };
try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.kids) DB = Object.assign(DB, d); } catch (e) {}
const saveDb = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} };
let childId = (hub && !quiet && params.get("child")) || (hub ? null : "guest");
const kid = () => childId ? (DB.kids[childId] || (DB.kids[childId] = S.newKid(childId === "guest" ? "" : ""))) : null;

function show(id) { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("on", s.id === id)); }
let toastT = 0;
function toast(m) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2200); }

/* ---------- home: the level ladder ---------- */
function openHome() {
  const k = kid(); if (!k) return;
  show("home");
  $("who").textContent = k.name ? "👤 " + k.name : "";
  $("pics").checked = DB.pics[childId] !== false; $("mute").checked = !!DB.mute; Kit.mute = !!DB.mute;
  const u = S.unlocked(k), box = $("ladder"); box.textContent = "";
  S.LEVELS.forEach((L, i) => {
    const w = k.wins[L.id] || 0, b = el("button", "lv" + (i > u ? " lock" : i === u ? " cur" : "") + (S.cleared(k, L.id) ? " pass" : ""));
    b.dataset.level = L.id;
    b.append(el("span", "small muted", "Cấp " + (i + 1)), el("b", null, (i > u ? "🔒 " : "") + L.name), el("span", "dots", "●".repeat(Math.min(w, S.WINS_TO_PASS)) + "○".repeat(Math.max(0, S.WINS_TO_PASS - w))));
    b.onclick = () => { if (i <= u) startAsk(L.id); };
    box.append(b);
  });
  const won = Object.values(k.wins).reduce((a, b) => a + b, 0);
  $("stats").textContent = won ? "Đã giải " + won + " câu đố · ⭐ " + k.stars + " · hôm nay " + S.minutes(k) + " phút" : "Bắt đầu từ cấp 1 nhé!";
  const c = kept(k);
  $("goOn").textContent = c ? "▶ Giải tiếp câu đang dở (" + S.LEVELS.find(l => l.id === c.p.level).name + ")" : "▶ Chơi tiếp";
  $("goOn").onclick = () => c ? resume(c) : start(S.LEVELS[u].id);
}
$("pics").onchange = () => { DB.pics[childId] = $("pics").checked; saveDb(); };
$("mute").onchange = () => { DB.mute = $("mute").checked; Kit.mute = DB.mute; saveDb(); };
const RULE = () => "Mỗi hàng, mỗi cột, mỗi khung nhỏ: mỗi " + (DB.pics[childId] !== false ? "hình" : "số") + " chỉ có một lần. Con chạm vào ô trống, rồi chọn ở dưới.";
$("rule").onclick = () => Kit.speak(RULE());
/* a new puzzle would wipe the one left in the middle: ask first */
function startAsk(id) {
  const c = kept(kid()); if (!c || !c.grid.some((v, i) => v !== c.p.puzzle[i])) return start(id);
  Kit.choose("Con còn một câu đang giải dở. Mình giải tiếp câu đó chứ?", [["▶ Giải tiếp", () => resume(c), true], ["Bỏ, câu mới", () => start(id)]]);
}

/* ---------- play ---------- */
let P = null, grid = [], sel = -1, mistakes = 0, hints = 0, secs = 0, paused = false;
const sym = v => !v ? "" : (P.size <= 6 && DB.pics[childId] !== false) ? PICS[v - 1] : String(v);
function start(levelId) {
  P = S.make(levelId, (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  grid = P.puzzle.slice(); mistakes = 0; hints = 0; secs = 0;
  enter(levelId);
}
/* the puzzle on the board is kept with the child: time up, or the tablet closed, and it is still there next time */
function keep() {
  const k = kid(); if (!k || !P) return;
  k.cur = { at: Date.now(), p: P, grid: grid.map((v, i) => v === P.solution[i] ? v : 0), mistakes, hints, secs }; saveDb();
}
const kept = k => { const c = k.cur; return c && c.p && Array.isArray(c.grid) && c.grid.length === c.p.size * c.p.size && S.LEVELS.some(l => l.id === c.p.level) ? c : null; };
function resume(c) { P = c.p; grid = c.grid.slice(); mistakes = c.mistakes || 0; hints = c.hints || 0; secs = c.secs || 0; enter(P.level); }
function enter(levelId) {
  sel = -1; paused = false; $("clock").textContent = clockText(secs);
  $("levelName").textContent = S.LEVELS.find(l => l.id === levelId).name;
  $("done").classList.remove("on");
  drawBoard(); drawPad(); show("play"); tally();
  { const k = kid(); if (k && !Object.keys(k.wins).length) Kit.speak(RULE()); }   /* the first puzzles: Cú says the rule */
}
function drawBoard() {
  const n = P.size, [br, bc] = P.box, b = $("board"); b.style.setProperty("--n", n); b.textContent = "";
  const same = sel >= 0 && grid[sel] ? grid[sel] : 0;
  const sr = Math.floor(sel / n), sc = sel % n;
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n), c = i % n, given = !!P.puzzle[i];
    const cl = ["cell"]; if (given) cl.push("given");
    if ((c + 1) % bc === 0 && c < n - 1) cl.push("br"); if ((r + 1) % br === 0 && r < n - 1) cl.push("bb");
    if (sel >= 0 && (r === sr || c === sc || (Math.floor(r / br) === Math.floor(sr / br) && Math.floor(c / bc) === Math.floor(sc / bc)))) cl.push("zone");
    if (same && grid[i] === same) cl.push("same");
    if (i === sel) cl.push("sel");
    const d = el("button", cl.join(" "), sym(grid[i])); d.dataset.i = i; d.setAttribute("aria-label", "Ô " + (r + 1) + "-" + (c + 1));
    d.onclick = () => { sel = i; drawBoard(); };
    b.append(d);
  }
}
function drawPad() {
  const pad = $("pad"); pad.textContent = "";
  for (let v = 1; v <= P.size; v++) {
    const used = grid.filter(x => x === v).length;
    const k = el("button", "key" + (used >= P.size ? " full" : ""), sym(v)); k.dataset.v = v; k.onclick = () => put(v); pad.append(k);
  }
}
function tally() { $("tally").textContent = (mistakes ? "Nhầm " + mistakes : "") + (hints ? (mistakes ? " · " : "") + "Gợi ý " + hints : ""); }
/* a value goes in: right -> stays; wrong -> shakes red for a moment and counts as a mistake */
function put(v) {
  if (paused || sel < 0 || P.puzzle[sel]) { if (sel < 0) toast("Chạm vào một ô trống trước nhé"); return; }
  if (P.solution[sel] !== v) {
    mistakes++; tally(); grid[sel] = v; drawBoard(); Kit.sound("bad");
    const c = $("board").children[sel]; c.classList.add("bad");
    const i = sel; setTimeout(() => { if (grid[i] === v) { grid[i] = 0; drawBoard(); } }, 700);
    return;
  }
  grid[sel] = v; drawBoard(); drawPad(); Kit.sound("good");
  if (S.complete(grid, P.solution)) finish(); else keep();
}
$("erase").onclick = () => { if (sel >= 0 && !P.puzzle[sel]) { grid[sel] = 0; drawBoard(); drawPad(); keep(); } };
$("hint").onclick = () => {
  if (paused) return;
  let i = sel >= 0 && !P.puzzle[sel] && grid[sel] !== P.solution[sel] ? sel : grid.findIndex((v, j) => v !== P.solution[j]);
  if (i < 0) return;
  hints++; grid[i] = P.solution[i]; sel = i; drawBoard(); drawPad(); tally();
  $("board").children[i].classList.add("hinted");
  if (S.complete(grid, P.solution)) finish(); else keep();
};
document.addEventListener("keydown", e => {
  if (!$("play").classList.contains("on") || !P) return;
  const n = P.size;
  if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) put(Number(e.key));
  else if (e.key === "Backspace" || e.key === "Delete") $("erase").click();
  else if (e.key.startsWith("Arrow")) { if (sel < 0) sel = 0; else sel = { ArrowLeft: sel - 1, ArrowRight: sel + 1, ArrowUp: sel - n, ArrowDown: sel + n }[e.key]; sel = Math.max(0, Math.min(n * n - 1, sel)); drawBoard(); }
});
function finish() {
  const k = kid(), sec = secs; k.cur = { at: Date.now() };
  const before = S.unlocked(k), stars = S.win(k, P.level, { mistakes, hints, sec });
  saveDb();
  $("doneStars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
  $("doneText").textContent = stars === 3 ? "Hoàn hảo! Không nhầm ô nào!" : stars === 2 ? (mistakes ? "Giỏi quá! Chỉ nhầm " + mistakes + " ô thôi." : "Giỏi quá! Không nhầm ô nào.") : mistakes > hints ? "Xong rồi! Lần sau nhìn kỹ hàng và cột trước khi đặt nhé." : "Xong rồi! Lần sau thử ít gợi ý hơn nhé.";
  Kit.sound("win"); Kit.speak($("doneText").textContent);
  const up = S.unlocked(k) > before;
  $("doneMore").textContent = (up ? "🎉 Mở khoá cấp mới: " + S.LEVELS[S.unlocked(k)].name + ". " : "") + "Thời gian " + clockText(sec) + ".";
  $("done").classList.add("on");
  emit("level-win", { level: P.level, stars, mistakes, hints, sec: Math.round(sec) });
  sendSummary();
}
$("next").onclick = () => { const k = kid(), L = S.LEVELS[S.unlocked(k)]; start(S.cleared(k, P.level) ? L.id : P.level); };
$("toHome").onclick = () => { $("done").classList.remove("on"); openHome(); };
$("back").onclick = () => openHome();
const clockText = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
/* time while the board is on screen, counted for the child */
setInterval(() => {
  if (!P || paused || !$("play").classList.contains("on") || document.visibilityState !== "visible" || $("done").classList.contains("on")) return;
  $("clock").textContent = clockText(++secs);
  const k = kid(); if (k) { S.addTime(k, 1); if (Math.floor(Date.now() / 1000) % 10 === 0) { if (k.cur && k.cur.p) k.cur.secs = secs; saveDb(); } }
}, 1000);

/* ---------- bridge ---------- */
function post(msg) { try { window.parent.postMessage(msg, location.origin); } catch (e) {} }
function emit(type, data) { if (embedded) post({ source: "sudoku", type, data }); }
function sendSummary() { if (hub && childId) post({ source: "sudoku", type: "summary", data: S.summary(childId, kid()) }); }
function answer(m) {
  if (m.cmd === "hello" && hub && !quiet && m.child && typeof m.child.id === "string") {
    childId = m.child.id.slice(0, 40);
    const k = kid(); k.name = String(m.child.name || "").slice(0, 20); saveDb();
    paused = false; $("paused").classList.remove("on");
    if (!$("play").classList.contains("on")) openHome();
    return S.summary(childId, k);
  }
  if (m.cmd === "summary") return m.all ? Object.entries(DB.kids).filter(([id]) => id !== "guest").map(([id, k]) => S.summary(id, k)) : childId && childId !== "guest" ? S.summary(childId, kid()) : null;
  if (m.cmd === "pause") { paused = true; $("paused").classList.add("on"); saveDb(); return { paused: true }; }
  return null;
}
window.addEventListener("message", e => {
  const m = e.data;
  if (!embedded || e.source !== window.parent || e.origin !== location.origin || !m || m.target !== "sudoku") return;
  post({ source: "sudoku", type: m.cmd, id: m.id, data: answer(m) });
});
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveDb(); });

if (childId) openHome();
emit("ready", { version: "1.0.0" });
