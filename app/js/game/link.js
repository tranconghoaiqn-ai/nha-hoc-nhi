"use strict";
/* Talking to the games. Every game runs in an iframe from the same site and speaks the shared bridge:
     hub -> game  { target: <source>, cmd, id, ... }   cmd: hello (child), summary (all: true), pause
     game -> hub  { source: <source>, type, id?, data }  type: ready, hello, summary, and the game's own events
   A summary (one object, or a list of them) is { childId, name, minutesToday, minutesWeek, streak, done, total,
   label, next, weak }. The hub keeps the latest one per game and child for the parent corner.
   Messages are only taken from frames the hub made itself, and only when they sign with that game's name. */
const Link = (() => {
  let quiet = 0;                      // hidden frames open now (refreshOne)
  const frames = new Map();          // window -> { game, onReady, onReply }
  let seq = 0;
  function attach(win, game, handlers) { frames.set(win, Object.assign({ game }, handlers)); }
  function detach(win) { frames.delete(win); }
  function send(win, game, cmd, extra) {
    const id = "h" + (++seq);
    try { win.postMessage(Object.assign({ target: game.source, cmd, id }, extra || {}), location.origin); } catch (e) {}
    return id;
  }
  function keep(game, data) {
    const list = Array.isArray(data) ? data : data ? [data] : [];
    let n = 0;
    for (const s of list) if (Family.putSummary(FAM, game.id, s)) n++;
    if (n) save();
    return n;
  }
  window.addEventListener("message", e => {
    const f = frames.get(e.source), m = e.data;
    if (!f || e.origin !== location.origin || !m || m.source !== f.game.source) return;
    if (m.type === "ready" && f.onReady) f.onReady(m.data || {});
    if (m.type === "hello" || m.type === "summary") { const n = keep(f.game, m.data); if (f.onSummary) f.onSummary(n, m); }
    if (m.type === "ask" && f.onAsk) f.onAsk(m, e.source);
    if (f.onEvent) f.onEvent(m.type, m.data || {});
  });

  /* load every game quietly in a hidden frame and ask for the summaries of all linked children */
  function refreshOne(game, ms = 9000) {
    return new Promise(resolve => {
      const fr = el("iframe", "ghost"); fr.setAttribute("aria-hidden", "true"); fr.tabIndex = -1;
      let finished = false, asked = false;
      const end = n => { if (finished) return; finished = true; detach(fr.contentWindow); fr.remove(); quiet--; clearTimeout(t); resolve(n); };
      const t = setTimeout(() => end(-1), ms);
      const ask = () => { if (!asked && fr.contentWindow) { asked = true; send(fr.contentWindow, game, "summary", { all: true }); } };
      document.body.append(fr); quiet++;
      /* the frame's window object stays the same across navigation, so it can be registered before the game loads */
      attach(fr.contentWindow, game, { onReady: ask, onSummary: n => end(n) });
      fr.addEventListener("load", () => setTimeout(ask, 400));
      fr.src = CATALOG.url(game, location.href, { quiet: true });
    });
  }
  async function refreshAll() {
    const res = await Promise.all(CATALOG.GAMES.map(g => refreshOne(g)));
    return Object.fromEntries(CATALOG.GAMES.map((g, i) => [g.id, res[i]]));
  }
  return { attach, detach, send, refreshOne, refreshAll, keep, get quiet() { return quiet; } };
})();
