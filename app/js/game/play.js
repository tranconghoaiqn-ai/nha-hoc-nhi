"use strict";
/* The play screen: one game, full screen, for the current child. The hub counts play time while the game is visible,
   pauses the game when the day's time is used up, and keeps the summaries the game sends. Hold the house to leave. */
const Play = (() => {
  const frame = $("gameFrame");
  let game = null, child = null, paused = false, warned = false, helloT = 0, grownUp = false;
  /* the game whose page is loaded: it keeps its records in memory, so sync must not write under it ("*" = any of them) */
  let holds = null;
  const TICK = 5, WARN = 120;            // seconds; Cú says so once when two minutes are left
  function hello() {
    if (!game || !child) return;
    const left = Family.remaining(FAM, child.id);
    Link.send(frame.contentWindow, game, "hello", { child: { id: child.id, name: child.name, av: child.av, age: child.age }, minutesLeft: left === Infinity ? null : Math.ceil(left / 60) });
  }
  /* load a page in the frame. Taken out of the page and put back, so it adds nothing to the browser's history: Back must
     reach the hub (nav.js), not step through the games opened before. The frame's window is a new one each time. */
  const goTo = u => { const at = frame.nextSibling, box = frame.parentNode; frame.remove(); frame.src = u; box.insertBefore(frame, at); };
  function open(g, c) {
    game = g; child = c; paused = false; warned = Family.remaining(FAM, c.id) <= WARN; holds = g.id;
    $("timeUp").classList.remove("on");
    goTo(CATALOG.url(g, location.href, { child: c.id }));
    Link.attach(frame.contentWindow, g, { onReady: hello, onSummary: () => { if (!game && on("kid")) Screens.openKid(); }, onEvent: (type) => { if (type === "exit") leave(); },
      onAsk: (m, win) => SenseiUI.forGame(g, win, m) });
    show("play"); clock();
    clearTimeout(helloT);
    if (Family.remaining(FAM, c.id) <= 0) timeUp();
  }
  /* Ba mẹ chơi: behind the parent PIN, grown-up games with no clock, nothing counted on a child */
  function openParent(path = CATALOG.GROWN[0].path) {
    game = null; child = null; paused = false; grownUp = true; holds = "*";
    $("timeUp").classList.remove("on"); $("playClock").hidden = true;
    goTo(new URL(path, location.href).href);
    show("play");
  }
  frame.addEventListener("load", () => {
    let blank = false; try { blank = frame.contentWindow.location.href === "about:blank"; } catch (e) {}
    if (blank && holds && !game && !grownUp) { holds = null; Sync.soon(300); }   /* the game is gone: what was learnt can travel */
  });
  frame.addEventListener("load", () => { if (game) helloT = setTimeout(hello, 300); });
  function leave() {
    if (grownUp) { grownUp = false; goTo("about:blank"); Screens.openWho(); return; }
    if (game) Link.send(frame.contentWindow, game, "summary", {});
    const g = game; game = null;
    setTimeout(() => { if (!game && !grownUp) { Link.detach(frame.contentWindow); goTo("about:blank"); } }, 400);
    $("timeUp").classList.remove("on");
    if (g) Screens.openKid();
  }
  function clock() {
    if (!child) return;
    const left = Family.remaining(FAM, child.id);
    $("playClock").textContent = left === Infinity ? "" : "⏱ " + Math.ceil(left / 60) + "'";
    $("playClock").hidden = left === Infinity;
  }
  function timeUp() {
    paused = true;
    if (game) Link.send(frame.contentWindow, game, "pause", {});
    $("timeUp").classList.add("on");
  }
  setInterval(() => {
    if (!game || !child || paused || !on("play") || document.visibilityState !== "visible") return;
    Family.addUsage(FAM, child.id, TICK); saveTick(); clock();
    const left = Family.remaining(FAM, child.id);
    if (left <= 0) timeUp();
    else if (left <= WARN && !warned) { warned = true; toast("🦉 Còn 2 phút nữa là hết giờ. Con làm nốt việc đang dở nhé!", 6000); SenseiUI.speak("Còn hai phút nữa là hết giờ. Con làm nốt việc đang dở nhé!"); }
  }, TICK * 1000);

  /* the house button: hold for 0.8 s, so a tap in the middle of a game does not close it */
  let holdT = 0;
  const hb = $("homeBtn");
  const start = e => { e.preventDefault(); hb.classList.add("hold"); holdT = setTimeout(() => { hb.classList.remove("hold"); leave(); }, 800); };
  const stop = () => { if (holdT) { clearTimeout(holdT); holdT = 0; if (hb.classList.contains("hold")) toast("Giữ nút 🏠 một lúc để về nhà"); } hb.classList.remove("hold"); };
  hb.addEventListener("pointerdown", start); hb.addEventListener("pointerup", stop); hb.addEventListener("pointerleave", stop); hb.addEventListener("pointercancel", stop);
  hb.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") leave(); });
  $("timeHome").onclick = leave;
  $("timeMore").onclick = async () => {
    if (!(await FaceUI.askParent("Bố mẹ cho thêm 15 phút?"))) return;
    Family.grant(FAM, child.id, 15); save();
    paused = false; warned = false; $("timeUp").classList.remove("on"); clock(); hello();
  };
  return { open, openParent, leave, get grownUp() { return grownUp; }, timeUp, get game() { return game; }, get child() { return child; }, get paused() { return paused; }, get holds() { return holds; } };
})();
