"use strict";
/* Shared bits of the page: storage, tabs, toast. Inside Nhà Học Nhí (an iframe) the page leaves room for the hub's
   house button at the bottom left. */
const VERSION = "0.2.1";
const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const KEY = "guitarAiTutor.v1";
const DEFAULTS = () => ({
  v: 1, items: [],
  set: { tuning: "std", a4: 440, input: "", lat: {}, metro: { bpm: 72, meter: 4, sub: 1, accent: true, vol: 0.7, style: "" },
    trainer: { on: false, start: 60, target: 100, step: 5, bars: 4 } },
  stats: { tuned: 0, grades: [] }, prog: GCoach.newProg(), seeded: ""
});
let DB = DEFAULTS();
function loadDb(raw) {
  const d = DEFAULTS();
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.items)) return d;
  d.items = raw.items.map(i => GSongbook.item(i));
  d.set = Object.assign(d.set, raw.set || {});
  d.set.metro = Object.assign(DEFAULTS().set.metro, (raw.set || {}).metro || {});
  d.set.trainer = Object.assign(DEFAULTS().set.trainer, (raw.set || {}).trainer || {});
  d.stats = Object.assign(d.stats, raw.stats || {});
  d.prog = Object.assign(GCoach.newProg(), raw.prog || {});
  d.seeded = raw.seeded || "";
  return d;
}
try { DB = loadDb(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
/* the learner's own songs and lessons (seed.js) go in once by themselves; anything already there is kept */
function seedBook(force) {
  if (typeof GSeed === "undefined" || (!force && DB.seeded === GSeed.v)) return 0;
  const r = GSongbook.merge(DB.items, GSeed.items.map(i => GSongbook.item(Object.assign({ from: "seed" }, i))));
  DB.items = r.items; DB.seeded = GSeed.v;
  try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {}
  return r.added;
}
seedBook();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { toast("Máy hết chỗ lưu."); } };

const inFrame = window.parent !== window;
if (inFrame) document.documentElement.classList.add("in-hub");

let toastT = 0;
function toast(m) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); }

const Tabs = (() => {
  const hooks = {};
  function show(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.toggle("on", s.id === id));
    document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === id));
    (hooks[id] || []).forEach(f => f());
  }
  $("tabs").addEventListener("click", e => { const b = e.target.closest("button[data-tab]"); if (b) show(b.dataset.tab); });
  const on = (id, f) => (hooks[id] = hooks[id] || []).push(f);
  const current = () => (document.querySelector(".screen.on") || {}).id;
  return { show, on, current };
})();

/* the microphone / line input is shared by the tuner, the beat checker and calibration */
const Mic = (() => {
  const fns = [];
  async function ensure() {
    if (GAudio.running()) return true;
    try { await GAudio.start(DB.set.input); fns.forEach(f => f(true)); return true; }
    catch (e) { toast(e && e.name === "NotAllowedError" ? "Cần cho phép dùng micro (biểu tượng ổ khoá trên thanh địa chỉ)." : "Không mở được micro."); return false; }
  }
  function off() { GAudio.stop(); fns.forEach(f => f(false)); }
  const latKey = () => GAudio.deviceId || DB.set.input || "default";
  const latency = () => { const l = DB.set.lat[latKey()]; return l ? l.ms : null; };
  /* a USB sound card / pickup cable does not hear the speaker; the built-in microphone does */
  const inputIsMic = () => !/usb|line|interface|irig|focusrite|behringer|scarlett|guitar|instrument/i.test(GAudio.trackLabel());
  return { ensure, off, onChange: f => fns.push(f), latKey, latency, inputIsMic };
})();
