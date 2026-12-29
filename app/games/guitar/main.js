"use strict";
/* Shared bits of the page: storage, tabs, toast. Inside Nhà Học Nhí (an iframe) the page leaves room for the hub's
   house button at the bottom left. */
const VERSION = "0.31.0";
const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const KEY_BASE = "guitarAiTutor.v1";
/* in Nhà Học Nhí a child plays with ?child=<id>: each child has its own data; "Ba mẹ chơi" (no child) keeps the grown-up's */
const PARAMS = new URLSearchParams(location.search), CHILD = PARAMS.get("child") || "";
const KEY = CHILD ? KEY_BASE + ".k." + CHILD : KEY_BASE;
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
  d.seededSolo = raw.seededSolo || "";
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
/* 0.27: the app's own solo lessons (Chạy ngón, runs.js): left-hand techniques and model phrases, taught câu by câu */
function seedSolo() {
  if (typeof GRuns === "undefined" || DB.seededSolo === GRuns.SOLO_V) return 0;
  const r = GSongbook.merge(DB.items, GRuns.tabs().map(t => GSongbook.item({ kind: "song", title: t.title, styles: [], status: "want", notes: t.notes, tab: t.tab, tabSub: 2, tabBpm: t.bpm, bpm: t.bpm, from: "app" })));
  DB.items = r.items; DB.seededSolo = GRuns.SOLO_V;
  try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {}
  return r.added;
}
if (!CHILD) { seedBook(); seedSolo(); }
DB.prog.kid = !!CHILD;
if (CHILD) document.documentElement.classList.add("kid");
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { toast("Máy hết chỗ lưu."); } };

const inFrame = window.parent !== window;
if (inFrame) document.documentElement.classList.add("in-hub");

/* the hub bridge (same as the other games): hub -> { target: "guitar", cmd: hello | summary | pause }, game -> { source: "guitar", type } */
const Hub = (() => {
  const post = (type, data, id) => { try { window.parent.postMessage({ source: "guitar", type, id, data }, location.origin); } catch (e) {} };
  const mine = () => GCoach.summary(DB.prog, DB.items, CHILD);
  function all() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (!k || !k.startsWith(KEY_BASE + ".k.")) continue;
      try { const d = loadDb(JSON.parse(localStorage.getItem(k))); out.push(GCoach.summary(d.prog, d.items, k.slice((KEY_BASE + ".k.").length))); } catch (e) {}
    }
    return out;
  }
  const waiting = new Map(); let seq = 0;
  window.addEventListener("message", e => {
    const m = e.data; if (e.origin !== location.origin || !m) return;
    if (m.re && waiting.has(m.re)) { waiting.get(m.re)(m); waiting.delete(m.re); return; }
    if (m.target !== "guitar") return;
    if (m.cmd === "hello") post("hello", CHILD ? mine() : null, m.id);
    if (m.cmd === "summary") post("summary", m.all ? all() : CHILD ? mine() : null, m.id);
    if (m.cmd === "pause") { try { Runner.stop(); Metro.stop(); } catch (x) {} toast("Hết giờ tập hôm nay. Nghỉ tay nhé!"); }
    if (m.cmd === "answer" && waiting.has(m.re)) { waiting.get(m.re)(m); waiting.delete(m.re); }
  });
  function sendSummary() { if (inFrame && CHILD) post("summary", mine()); }
  /* ask Cú: a child goes through the hub (it adds the age and answers for the child playing); the grown-up asks
     the hub's account directly (same site). Resolves { text, ai } or null. Never sends a name or any sound. */
  async function ask(question, detail) {
    const d = JSON.stringify(detail).slice(0, 1500);
    if (inFrame && CHILD) return new Promise(res => {
      const id = "g" + (++seq), t = setTimeout(() => { waiting.delete(id); res(null); }, 20000);
      waiting.set(id, m => { clearTimeout(t); res(m.reply ? { text: m.reply, ai: !!m.ai } : null); });
      post("ask", { question, context: JSON.parse(d.endsWith("}") ? d : "{}") }, id);
    });
    try {
      const H = hubAI(); if (!H || H.state() !== "on") return null;
      const r = await H.ask({ mode: "parent", question, context: { age: null, hour: new Date().getHours(), minutesLeft: null, games: [], detail: d }, history: [] });
      return r && r.reply ? { text: r.reply, ai: true } : null;
    } catch (e) { return null; }
  }
  /* the hub's Cú (window.HubAI, same site); null when the app is opened on its own */
  function hubAI() { try { const P = window.parent; return P !== window && P.HubAI ? P.HubAI : null; } catch (e) { return null; } }
  /* Cú's song card / bulk tags for the grown-up (hub account, action "guitar-song"). Resolves the answer, or
     { error }: "no-hub" (opened outside the hub), "signed-out", "ai-off", "terms", "no-cloud", "bad-input" (the server's Cú is older than this app),
     "daily-limit", "need-key", "offline", "ai". Song.inject = test hook. */
  async function song(body) {
    if (song.inject) return song.inject(body);
    try {
      const H = hubAI(); if (!H) return { error: "no-hub" };
      const st = H.state(); if (st !== "on") return { error: st };
      return await H.song(body);
    } catch (e) { return { error: (e && e.message) || "ai" }; }
  }
  /* a chord page read by the server (cu-sensei "guitar-sheet"): { url } or { q: title }. Needs the hub account only
     (no AI). Resolves the page { site, url, title, artist, style, key, text, alts } or { error }: "no-hub", "no-cloud",
     "signed-out", "site", "not-found", "no-chords", "fetch", "bad-input" (server older than this app), "offline".
     sheet.inject = test hook. */
  async function sheet(body) {
    if (sheet.inject) return sheet.inject(body);
    try {
      const H = hubAI(); if (!H) return { error: "no-hub" };
      const st = H.state(); if (st === "no-cloud" || st === "signed-out") return { error: st };
      if (!H.sheet) return { error: "old-hub" };
      return await H.sheet(body);
    } catch (e) { return { error: (e && e.message) || "fetch" }; }
  }
  if (inFrame && CHILD) setTimeout(() => post("ready", {}), 50);
  return { post, mine, all, sendSummary, ask, song, sheet };
})();

let toastT = 0;
function toast(m) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); }

/* five places: Hôm nay, Luyện, Sổ bài, Công cụ (tuner, metronome, chords, ear), Cài đặt. A tool is still a screen
   of its own; the tools share one tab and a second row that switches between them. */
const Tabs = (() => {
  const hooks = {}, TOOLS = ["tuner", "metro", "chords", "ear"];
  function show(id) {
    if (id === "tools") id = TOOLS.includes(DB.set.lastTool) ? DB.set.lastTool : "tuner";
    const tool = TOOLS.includes(id);
    if (tool && DB.set.lastTool !== id) { DB.set.lastTool = id; save(); }
    document.querySelectorAll(".screen").forEach(s => s.classList.toggle("on", s.id === id));
    document.querySelectorAll("#tabs button").forEach(b => { const on = b.dataset.tab === (tool ? "tools" : id); b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    $("toolTabs").hidden = !tool;
    document.querySelectorAll("#toolTabs button").forEach(b => b.classList.toggle("on", b.dataset.tool === id));
    (hooks[id] || []).forEach(f => f());
  }
  const go = id => { show(id); window.scrollTo(0, 0); };
  $("tabs").addEventListener("click", e => { const b = e.target.closest("button[data-tab]"); if (b) go(b.dataset.tab); });
  $("toolTabs").addEventListener("click", e => { const b = e.target.closest("button[data-tool]"); if (b) go(b.dataset.tool); });
  $("quickTune").onclick = () => go("tuner");
  const on = (id, f) => (hooks[id] = hooks[id] || []).push(f);
  const current = () => (document.querySelector(".screen.on") || {}).id;
  return { show, on, current };
})();

/* a row of buttons showing one part of a screen at a time: parts = [[name, element]], several elements may share a name */
function segments(nav, attr, parts, onShow = () => {}) {
  let cur = null;
  function show(name) {
    cur = name;
    nav.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset[attr] === name));
    parts.forEach(([n, e]) => e.classList.toggle("part-off", n !== name));
    onShow(name);
  }
  nav.addEventListener("click", e => { const b = e.target.closest("button"); if (b && b.dataset[attr]) show(b.dataset[attr]); });
  return { show, get cur() { return cur; }, of: e => { const p = parts.find(([, x]) => x.contains(e)); return p ? p[0] : null; } };
}
const PSeg = segments($("pSeg"), "seg", [["level", $("pCard")], ["level", $("pLevels")], ["vary", $("vCard")], ["change", $("chCard")]],
  n => { $("pPick").classList.toggle("part-off", n === "change"); });
const SongPane = segments($("songTabs"), "pane", [...document.querySelectorAll("#songView > [data-pane]")].map(e => [e.dataset.pane, e]),
  () => window.dispatchEvent(new Event("resize")) /* the tab canvas takes its width when it is seen */);
PSeg.show("level"); SongPane.show("learn");
/* bring something into view wherever it is: its part of the screen, the folded blocks around it, then scroll */
function reveal(id, opts = { block: "center" }) {
  const e = $(id); if (!e) return;
  for (const s of [PSeg, SongPane]) { const n = s.of(e); if (n && s.cur !== n) s.show(n); }
  for (let p = e.closest("details"); p; p = p.parentElement && p.parentElement.closest("details")) p.open = true;
  e.scrollIntoView(opts);
}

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
  /* how to pick strums out of this input: what "Kiểm tra thu âm" found best, else the bite with a floor a few times
     above the room (works for a faint phone microphone and for a pickup cable). short = a few hundred ms only (the
     live beat checker), too little to read the room from, so it keeps the old fixed floor until a check is done. */
  const hear = short => { const l = DB.set.lat[latKey()]; if (l && l.hear) return { ...l.hear }; return short ? {} : { key: "h", floor: "auto" }; };
  return { ensure, off, onChange: f => fns.push(f), latKey, latency, inputIsMic, hear };
})();

/* a note at the bottom of the screen with one button (a new sound card plugged in, a delay to correct) */
function notice(text, label, fn) {
  let n = $("notice");
  if (!n) { n = el("div", "notice"); n.id = "notice"; document.body.append(n); }
  n.textContent = ""; n.hidden = false;
  const t = el("span", null, text), b = el("button", "btn small primary", label), x = el("button", "btn small", "Để sau");
  b.onclick = () => { n.hidden = true; fn(); }; x.onclick = () => { n.hidden = true; };
  n.append(t, b, x);
}

/* the delay drifts: after two graded takes in a row where most strums land late (or early) by the same amount,
   offer to add that amount to the measured delay of this input instead of marking the learner off */
const Drift = (() => {
  const leans = [];
  function after(res) {
    if (!res || res.hit < Math.max(4, res.n * 0.6) || res.lean == null) { leans.length = 0; return null; }
    leans.push(res.lean); if (leans.length > 2) leans.shift();
    if (leans.length < 2 || leans.some(l => Math.abs(l) < 35) || Math.sign(leans[0]) !== Math.sign(leans[1])) return null;
    const add = Math.round((leans[0] + leans[1]) / 2), k = Mic.latKey();
    notice("Hai lần liền các cú gảy đều " + (add > 0 ? "trễ" : "sớm") + " khoảng " + Math.abs(add) + " ms so với click. Có thể do độ trễ của máy, không phải tay.",
      "Chỉnh độ trễ " + (add > 0 ? "+" : "") + add + " ms", () => {
        const l = DB.set.lat[k] || { ms: 0, spread: 0, label: GAudio.trackLabel() || "" };
        l.ms = Math.max(0, Math.round((l.ms || 0) + add)); l.at = Date.now(); DB.set.lat[k] = l; save();
        leans.length = 0; toast("Đã chỉnh độ trễ: " + l.ms + " ms.");
      });
    return add;
  }
  return { after, get leans() { return leans.slice(); } };
})();
