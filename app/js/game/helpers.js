"use strict";
/* Small DOM helpers shared by every screen. */
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
function show(id) { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("on", s.id === id)); window.scrollTo(0, 0); }
const on = id => $(id).classList.contains("on");
let toastT = 0;
function toast(msg, ms = 2600) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms); }
function minutesText(sec) { if (sec === Infinity) return "Không giới hạn"; const m = Math.ceil(sec / 60); return "Còn " + m + " phút"; }
function agoText(t, now = Date.now()) {
  if (!t) return ""; const m = Math.round((now - t) / 60000);
  if (m < 1) return "vừa xong"; if (m < 60) return m + " phút trước"; const h = Math.round(m / 60); if (h < 24) return h + " giờ trước"; return Math.round(h / 24) + " ngày trước";
}
