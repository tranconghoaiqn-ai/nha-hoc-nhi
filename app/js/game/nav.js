"use strict";
/* One way back from everywhere: the browser's (or Android's) Back and the Esc key do what the button on the screen does.
   Without this, Back in the middle of a game closed the whole app. Every overlay in index.html must be listed here
   (tests/ux-rules.test.mjs checks it), so none can be left without a way out. */
const Nav = (() => {
  /* overlay id → the button that closes it, topmost first */
  const CLOSE = { pinPad: "padCancel", newPass: "newPassClose", pinReset: "prClose", parentScan: "psClose", faceEnroll: "enrollClose", grownPick: "grownClose", unlock: "unlockClose", timeUp: "timeHome" };
  let leaveAt = 0;
  function closeOverlay() {
    for (const [id, b] of Object.entries(CLOSE)) if ($(id).classList.contains("on") && (id !== "timeUp" || on("play"))) { $(b).click(); return true; }
    return false;
  }
  /* true when there was something to go back from */
  function back() {
    if (closeOverlay()) return true;
    if (on("play")) {
      /* a child's hand brushes the edge easily: the first Back only says how, a second one within 3 s leaves */
      if (Date.now() - leaveAt < 3000) { leaveAt = 0; Play.leave(); } else { leaveAt = Date.now(); toast("Quay lại lần nữa để rời trò chơi"); }
      return true;
    }
    if (on("kid")) { $("kidBack").click(); return true; }
    if (on("parent")) { $("parentClose").click(); return true; }
    if (on("welcome")) for (const [box, b] of [["welcomePin", "pinBack"], ["welcomeJoin", "joinBack"], ["welcomeKid", "kidStepBack"]]) if (!$(box).hidden && !$(b).hidden) { $(b).click(); return true; }
    return false;
  }
  /* one spare history entry in front of the app's own: Back lands on "root", we go one step back in the app and put it again */
  let armed = false;
  function arm() { if (armed) return; armed = true; try { if (!history.state || history.state.nhn !== "guard") { history.replaceState({ nhn: "root" }, ""); history.pushState({ nhn: "guard" }, ""); } } catch (e) {} }
  addEventListener("popstate", e => {
    /* the entry a mail link came in with: clean its address (it holds the sign-in tokens) and take it as our own first one */
    if (!e.state && /access_token=/.test(location.hash)) history.replaceState({ nhn: "root" }, "", location.pathname);
    if (!history.state || history.state.nhn !== "root") return;
    armed = false;
    if (back()) arm(); else history.back();   /* nothing left to close: leave the app, as Back should */
  });
  /* browsers only count history entries made after a touch or a key */
  addEventListener("pointerdown", arm, true);
  addEventListener("keydown", e => { arm(); if (e.key === "Escape" && !e.defaultPrevented && closeOverlay()) e.preventDefault(); });
  return { back, CLOSE };
})();
