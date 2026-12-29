"use strict";
/* The parent PIN pad. Pin.ask(title) resolves true when the right PIN is typed, false when cancelled.
   Three wrong tries lock the pad for 30 seconds. */
const Pin = (() => {
  let typed = "", done = null, fails = 0, until = 0, check = null;
  const keys = $("padKeys");
  for (const k of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"]) {
    const b = el("button", "key" + (k ? "" : " blank"), k); b.type = "button"; if (!k) b.disabled = true;
    b.onclick = () => press(k); keys.append(b);
  }
  function dots() { [...$("padDots").children].forEach((d, i) => d.classList.toggle("on", i < typed.length)); }
  async function press(k) {
    if (Date.now() < until) { $("padErr").textContent = "Đợi " + Math.ceil((until - Date.now()) / 1000) + " giây rồi thử lại."; return; }
    if (k === "⌫") typed = typed.slice(0, -1); else if (typed.length < 4) typed += k;
    dots();
    if (typed.length < 4) return;
    const ok = check ? await check(typed) : await Family.checkPin(FAM, typed);
    if (ok) { fails = 0; close(true); return; }
    fails++; typed = ""; dots();
    if (fails >= 3) { fails = 0; until = Date.now() + 30000; $("padErr").textContent = "Sai 3 lần. Đợi 30 giây nhé."; }
    else $("padErr").textContent = "Chưa đúng, thử lại.";
    $("padDots").classList.remove("shake"); void $("padDots").offsetWidth; $("padDots").classList.add("shake");
  }
  function close(ok) { $("pinPad").classList.remove("on"); const d = done; done = null; typed = ""; dots(); if (d) d(ok); }
  $("padCancel").onclick = () => close(false);
  $("padForgot").onclick = () => { close(false); PinReset.open(); };
  document.addEventListener("keydown", e => { if (!$("pinPad").classList.contains("on")) return; if (/^\d$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("⌫"); else if (e.key === "Escape") close(false); });
  /* check: optional async (code) => boolean, for a child's own code; default is the parent PIN */
  function ask(title = "Nhập mã PIN của bố mẹ", chk = null) {
    if (!FAM.pin && !chk) return Promise.resolve(true);
    check = chk;
    $("padTitle").textContent = title; $("padErr").textContent = ""; typed = ""; dots();
    $("padForgot").hidden = !!chk || !Account.can;
    $("pinPad").classList.add("on");
    return new Promise(r => { done = r; });
  }
  return { ask, press };
})();
