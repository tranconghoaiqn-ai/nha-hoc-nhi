"use strict";
/* The parent PIN pad. Pin.ask(title) resolves true when the right PIN is typed, false when cancelled.
   Every third wrong try locks the pad: 30 seconds, then 1, 2 and 5 minutes. The count is kept on the device, so opening
   the page again does not clear it, and a child's own code (right or wrong) has its own count. */
const Pin = (() => {
  let typed = "", done = null, check = null, who = "";
  const LOCK = "nhaHocNhi.padLock", WAITS = [30, 60, 120, 300];
  const kind = () => check ? "kid" + who : "parent";
  function locks() { try { const o = JSON.parse(localStorage.getItem(LOCK)); if (o && typeof o === "object") return o; } catch (e) {} return {}; }
  function setLock(k, v) { const o = locks(); if (v) o[k] = v; else delete o[k]; try { localStorage.setItem(LOCK, JSON.stringify(o)); } catch (e) {} }
  /* seconds still to wait; a wait longer than the longest one means the device's clock was set back, and it no longer counts */
  const wait = k => { const l = locks()[k], s = l && l.until ? Math.ceil((l.until - Date.now()) / 1000) : 0; return s > 300 ? 0 : Math.max(0, s); };
  /* one more wrong try; returns the seconds the pad is now locked for (0 = try again) */
  function miss(k, now = Date.now()) {
    const l = locks()[k] || {}, n = (now - (l.at || 0) < 36e5 ? l.n || 0 : 0) + 1;
    const s = n % 3 ? 0 : WAITS[Math.min(n / 3, WAITS.length) - 1];
    setLock(k, { n, at: now, until: s ? now + s * 1000 : 0 }); return s;
  }
  const waitText = s => s < 60 ? s + " giây" : Math.ceil(s / 60) + " phút";
  const keys = $("padKeys");
  for (const k of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"]) {
    const b = el("button", "key" + (k ? "" : " blank"), k); b.type = "button"; if (!k) b.disabled = true;
    b.onclick = () => press(k); keys.append(b);
  }
  function dots() { [...$("padDots").children].forEach((d, i) => d.classList.toggle("on", i < typed.length)); }
  async function press(k) {
    const w = wait(kind()); if (w) { $("padErr").textContent = "Đợi " + waitText(w) + " rồi thử lại."; return; }
    if (k === "⌫") typed = typed.slice(0, -1); else if (typed.length < 4) typed += k;
    dots();
    if (typed.length < 4) return;
    const ok = check ? await check(typed) : await Family.checkPin(FAM, typed);
    if (ok) { setLock(kind(), null); close(true); return; }
    const s = miss(kind()); typed = ""; dots();
    if (s) $("padErr").textContent = "Sai 3 lần. Đợi " + waitText(s) + " nhé.";
    else $("padErr").textContent = "Chưa đúng, thử lại.";
    $("padDots").classList.remove("shake"); void $("padDots").offsetWidth; $("padDots").classList.add("shake");
  }
  function close(ok) { $("pinPad").classList.remove("on"); const d = done; done = null; typed = ""; dots(); if (d) d(ok); }
  $("padCancel").onclick = () => close(false);
  $("padForgot").onclick = () => { close(false); PinReset.open(); };
  document.addEventListener("keydown", e => { if (!$("pinPad").classList.contains("on")) return; if (/^\d$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("⌫"); });
  /* check: optional async (code) => boolean, for a child's own code; default is the parent PIN */
  function ask(title = "Nhập mã PIN của bố mẹ", chk = null, id = "") {
    if (!FAM.pin && !chk) return Promise.resolve(true);
    check = chk; who = id;
    $("padTitle").textContent = title; $("padErr").textContent = ""; typed = ""; dots();
    $("padForgot").hidden = !!chk || !Account.can;
    $("pinPad").classList.add("on");
    return new Promise(r => { done = r; });
  }
  return { ask, press, unlock: () => setLock("parent", null) };
})();
