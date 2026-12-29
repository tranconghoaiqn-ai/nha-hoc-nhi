"use strict";
/* The family record kept by Nhà Học Nhí: children, which games each may play, the daily time limit, play time used,
   the parent PIN (hashed), and the latest progress summary each game sent for each child.
   No DOM here, so it runs in Node tests as well as in the browser. */
const Family = (() => {
  const AVATARS = ["🦊", "🐼", "🐯", "🐰", "🐸", "🦁", "🐵", "🐨", "🐶", "🐱", "🦄", "🐧"];
  const LIMITS = [0, 15, 20, 30, 45, 60, 90];          // minutes a day; 0 = no limit
  const MAX_CHILDREN = 8;
  const AGES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  /* how a child gets in: tap their picture; look at the camera (picture still works if the owl is unsure);
     or camera first and, when it fails, the picture plus the child's own code (or the parent PIN) */
  /* face (the default since 0.20.0): the camera opens by itself and a child gets in only by being recognised;
     if the owl cannot tell, a parent unlocks (PIN or a parent's face) and picks the child, or the child types their own code.
     tap: the parent turned the camera off and children tap their picture. ("face-strict" from older versions is now face.) */
  const LOGINS = ["face", "tap"];
  const LOGIN_V = 2;

  function newFamily() { return { v: 1, children: [], pin: null, cur: null, usage: {}, extra: {}, summaries: {}, login: "face", loginV: LOGIN_V, parents: [], faceConsent: null, terms: null, log: [], created: Date.now() }; }

  function dayKey(t = Date.now()) { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  const cleanName = s => String(s || "").replace(/\s+/g, " ").trim().slice(0, 20);
  const norm = s => cleanName(s).toLocaleLowerCase("vi");

  /* accepts an old or partly broken record and returns a whole one */
  function repair(f) {
    const d = newFamily();
    if (!f || typeof f !== "object") return d;
    const out = Object.assign(d, f);
    out.children = Array.isArray(f.children) ? f.children.filter(c => c && c.id && c.name) : [];
    for (const c of out.children) {
      if (!Array.isArray(c.games)) c.games = []; if (!LIMITS.includes(c.limit)) c.limit = 30; if (!c.av) c.av = AVATARS[0];
      if (!AGES.includes(c.age)) c.age = null; if (!c.kidPin || !c.kidPin.hash) c.kidPin = null; if (typeof c.faceAt !== "number") c.faceAt = 0;
    }
    /* families from before 0.20.0 move to face sign-in once: children no longer pick a profile by tapping */
    if ((f.loginV | 0) < LOGIN_V) { out.login = "face"; out.loginV = LOGIN_V; }
    if (!LOGINS.includes(out.login)) out.login = "face";
    out.parents = Array.isArray(f.parents) ? f.parents.filter(p => p && /^parent:\w+$/.test(p.id)).slice(0, MAX_PARENTS).map(p => ({ id: p.id, name: cleanName(p.name) || "Ba mẹ", faceAt: typeof p.faceAt === "number" ? p.faceAt : 0 })) : [];
    if (!Array.isArray(out.log)) out.log = [];
    if (out.faceConsent && typeof out.faceConsent.at !== "number") out.faceConsent = null;
    if (!out.terms || typeof out.terms.at !== "number" || typeof out.terms.v !== "string") out.terms = null;
    for (const k of ["usage", "extra", "summaries"]) if (!out[k] || typeof out[k] !== "object") out[k] = {};
    if (out.cur && !out.children.some(c => c.id === out.cur)) out.cur = null;
    return out;
  }

  /* a backup brought from another device: faces never travel, so none of the children has one here yet
     and the face consent (given for that device) is asked again; this device's PIN stays when it has one */
  function fromBackup(d, pin) {
    if (!d || !Array.isArray(d.children)) throw new Error("not a backup");
    const f = repair(d);
    for (const c of f.children) c.faceAt = 0;
    for (const p of f.parents) p.faceAt = 0;
    f.faceConsent = null;
    if (pin) f.pin = pin;
    return f;
  }

  /* the parent's agreement to the privacy policy, for the policy version in force (chinh-sach.html) */
  const TERMS_V = "2026-12-07";
  function agree(f, now = Date.now()) { f.terms = { v: TERMS_V, at: now }; return f.terms; }
  const agreed = f => !!(f.terms && f.terms.v === TERMS_V);

  function addChild(f, { name, av, games, limit, age } = {}, now = Date.now()) {
    const nm = cleanName(name);
    if (!nm) throw new Error("name");
    if (f.children.length >= MAX_CHILDREN) throw new Error("full");
    if (f.children.some(c => norm(c.name) === norm(nm))) throw new Error("duplicate");
    const c = { id: "c" + now.toString(36) + Math.floor(Math.random() * 1e6).toString(36), name: nm, av: av || AVATARS[f.children.length % AVATARS.length],
      games: Array.isArray(games) ? games.slice() : [], limit: LIMITS.includes(limit) ? limit : 30, age: AGES.includes(age) ? age : null, kidPin: null, faceAt: 0, created: now };
    f.children.push(c);
    return c;
  }
  function updateChild(f, id, patch = {}) {
    const c = child(f, id); if (!c) throw new Error("missing");
    if (patch.name != null) {
      const nm = cleanName(patch.name); if (!nm) throw new Error("name");
      if (f.children.some(x => x.id !== id && norm(x.name) === norm(nm))) throw new Error("duplicate");
      c.name = nm;
    }
    if (patch.av) c.av = patch.av;
    if (Array.isArray(patch.games)) c.games = patch.games.slice();
    if (patch.limit != null && LIMITS.includes(patch.limit)) c.limit = patch.limit;
    if ("age" in patch) c.age = AGES.includes(patch.age) ? patch.age : null;
    return c;
  }
  function removeChild(f, id) {
    f.children = f.children.filter(c => c.id !== id);
    delete f.usage[id]; delete f.extra[id];
    for (const g of Object.keys(f.summaries)) delete f.summaries[g][id];
    if (f.cur === id) f.cur = null;
    f.log = f.log.filter(x => x.child !== id);
  }
  const child = (f, id) => f.children.find(c => c.id === id) || null;
  const gamesOf = (f, c, games) => games.filter(g => c.games.includes(g.id));

  /* play time: counted by the hub while a game is on screen */
  function addUsage(f, id, sec, now = Date.now()) {
    const u = f.usage[id] || (f.usage[id] = {}), k = dayKey(now);
    u[k] = (u[k] || 0) + sec;
    const keep = Object.keys(u).sort().slice(-60); for (const d of Object.keys(u)) if (!keep.includes(d)) delete u[d];
    return u[k];
  }
  const usedSec = (f, id, now = Date.now()) => ((f.usage[id] || {})[dayKey(now)]) || 0;
  function weekSec(f, id, now = Date.now()) {
    let s = 0; for (let i = 0; i < 7; i++) s += ((f.usage[id] || {})[dayKey(now - i * 864e5)]) || 0; return s;
  }
  function grant(f, id, minutes, now = Date.now()) {
    const k = dayKey(now), e = f.extra[id];
    f.extra[id] = { day: k, sec: (e && e.day === k ? e.sec : 0) + minutes * 60 };
  }
  /* seconds left today, or Infinity when there is no limit */
  function remaining(f, id, now = Date.now()) {
    const c = child(f, id); if (!c) return 0;
    if (!c.limit) return Infinity;
    const e = f.extra[id], extra = e && e.day === dayKey(now) ? e.sec : 0;
    return Math.max(0, c.limit * 60 + extra - usedSec(f, id, now));
  }

  /* progress summaries sent by games; only known fields, numbers clamped, text cut short */
  const num = (v, max = 1e6) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : 0; };
  const txt = (v, n = 80) => typeof v === "string" ? v.slice(0, n) : "";
  function cleanSummary(s) {
    if (!s || typeof s !== "object" || typeof s.childId !== "string") return null;
    return { childId: s.childId.slice(0, 40), name: txt(s.name, 20), minutesToday: num(s.minutesToday, 1440), minutesWeek: num(s.minutesWeek, 10080), streak: num(s.streak, 999),
      done: num(s.done), total: num(s.total), label: txt(s.label), next: txt(s.next, 120), weak: Array.isArray(s.weak) ? s.weak.slice(0, 6).map(w => txt(w, 30)).filter(Boolean) : [] };
  }
  function putSummary(f, gameId, s, now = Date.now()) {
    const c = cleanSummary(s); if (!c || !child(f, c.childId)) return null;
    (f.summaries[gameId] || (f.summaries[gameId] = {}))[c.childId] = Object.assign(c, { at: now });
    return c;
  }
  /* a summary is as old as the child's last visit: "today" of another day is not today, a streak ends after a missed day */
  function summary(f, gameId, id, now = Date.now()) {
    const s = (f.summaries[gameId] || {})[id]; if (!s) return null;
    if (!s.at || dayKey(s.at) === dayKey(now)) return s;
    return Object.assign({}, s, { minutesToday: 0, minutesWeek: now - s.at < 7 * 864e5 ? s.minutesWeek : 0, streak: dayKey(s.at) === dayKey(now - 864e5) ? s.streak : 0 });
  }
  const percent = s => s && s.total ? Math.min(100, Math.round(100 * s.done / s.total)) : 0;

  /* one row per child: each allowed game's summary, and the hub's own minutes */
  function overview(f, games, now = Date.now()) {
    return f.children.map(c => ({ child: c, minutesToday: Math.round(usedSec(f, c.id, now) / 60), minutesWeek: Math.round(weekSec(f, c.id, now) / 60),
      left: remaining(f, c.id, now), games: games.map(g => ({ game: g, allowed: c.games.includes(g.id), s: summary(f, g.id, c.id, now) })) }));
  }
  /* one row per child for a single game */
  function byGame(f, gameId) {
    return f.children.map(c => ({ child: c, allowed: c.games.includes(gameId), s: summary(f, gameId, c.id) }))
      .sort((a, b) => (b.allowed - a.allowed) || (percent(b.s) - percent(a.s)));
  }

  /* parent PIN: 4 digits, stored as a salted SHA-256 */
  const validPin = p => /^\d{4}$/.test(String(p || ""));
  async function hashPin(pin, salt) {
    const data = new TextEncoder().encode(salt + ":" + pin);
    const h = await crypto.subtle.digest("SHA-256", data);
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  async function setPin(f, pin) {
    if (!validPin(pin)) throw new Error("pin");
    f.pin = await makePin(pin);
  }
  async function checkPin(f, pin) { return !!(f.pin && validPin(pin) && await hashPin(pin, f.pin.salt) === f.pin.hash); }
  async function makePin(pin) {
    const salt = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, "0")).join("");
    return { salt, hash: await hashPin(pin, salt) };
  }
  /* a child's own 4-digit code (optional), used when the camera cannot tell who it is */
  async function setKidPin(f, id, pin) {
    const c = child(f, id); if (!c) throw new Error("missing");
    if (pin == null || pin === "") { c.kidPin = null; return; }
    if (!validPin(pin)) throw new Error("pin");
    c.kidPin = await makePin(pin);
  }
  async function checkKidPin(f, id, pin) { const c = child(f, id); return !!(c && c.kidPin && validPin(pin) && await hashPin(pin, c.kidPin.salt) === c.kidPin.hash); }

  /* the child whose own code this is, when exactly one child has it (codes are kept unique when set) */
  async function kidByPin(f, pin) {
    if (!validPin(pin)) return null;
    const hits = []; for (const c of f.children) if (c.kidPin && await hashPin(pin, c.kidPin.salt) === c.kidPin.hash) hits.push(c.id);
    return hits.length === 1 ? hits[0] : null;
  }
  /* is this code already another child's? */
  async function pinTaken(f, pin, exceptId) {
    for (const c of f.children) if (c.id !== exceptId && c.kidPin && validPin(pin) && await hashPin(pin, c.kidPin.salt) === c.kidPin.hash) return true;
    return false;
  }

  /* grown-ups whose face opens the parent menu (at most 2: "Ba", "Mẹ"); ids "parent:<n>" in the face store */
  const MAX_PARENTS = 2;
  function addParent(f, name) {
    if (f.parents.length >= MAX_PARENTS) throw new Error("limit");
    let n = 1; while (f.parents.some(p => p.id === "parent:" + n)) n++;
    const p = { id: "parent:" + n, name: cleanName(name) || "Ba mẹ", faceAt: 0 }; f.parents.push(p); return p;
  }
  const parent = (f, id) => f.parents.find(p => p.id === id) || null;
  const isParentId = id => typeof id === "string" && id.startsWith("parent:");
  function removeParent(f, id) { f.parents = f.parents.filter(p => p.id !== id); }

  /* who came in, when and how (face, tap, code, parent): the last 100, for the parent corner */
  const HOW = ["face", "tap", "code", "parent"];
  function logIn(f, id, how, now = Date.now()) {
    if (!child(f, id) || !HOW.includes(how)) return null;
    const e = { child: id, how, at: now };
    f.log.push(e); if (f.log.length > 100) f.log.splice(0, f.log.length - 100);
    return e;
  }
  /* what this child may use to get in when the camera is unsure */
  function fallbackFor(f, id) {
    if (f.login === "tap") return "tap";
    const c = child(f, id); return c && c.kidPin ? "code" : "parent";
  }

  /* ---------- sync between devices (the family account) ----------
     Faces never leave the device: faceAt, faceConsent and the child on screen (cur) stay local.
     Merging is three-way against the copy both sides last agreed on (base): whoever changed a thing since then wins,
     and when both changed it this device wins. Play time adds up what each side counted since base. */
  const LOCAL_ONLY = ["cur", "faceConsent"];
  const SHARED = ["pin", "login", "ai", "terms", "knownGames"];
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  /* what goes to the cloud */
  function forCloud(f) {
    const o = clone(f);
    for (const k of LOCAL_ONLY) delete o[k];
    for (const c of o.children || []) delete c.faceAt;
    for (const p of o.parents || []) delete p.faceAt;
    return o;
  }
  const strip = c => { if (!c) return c; const o = clone(c); delete o.faceAt; return o; };
  const pick3 = (l, r, b) => same(l, b) ? clone(r) : clone(l);
  /* local: this device; remote: the cloud copy; base: the last copy both agreed on (null the first time).
     Returns { fam, remap } where remap maps a child id made on this device to the id of the same-named child already in the
     cloud (two devices that added "Bin" before syncing), so the caller can move that child's face. */
  function merge(local, remote, base) {
    local = repair(clone(local)); remote = remote ? repair(clone(remote)) : null;
    if (!remote) return { fam: local, remap: {} };
    base = base ? repair(clone(base)) : null;
    /* a cloud record with no child in it (a device signed in before it had any) is not "the family already there" */
    const blank = !base && !remote.children.length && local.children.length > 0;
    const remap = {};
    /* first time: a child made here with the same name as one in the cloud is that child */
    if (!base) for (const c of local.children) {
      const r = remote.children.find(x => norm(x.name) === norm(c.name));
      if (r && r.id !== c.id && !local.children.some(x => x.id === r.id)) remap[c.id] = r.id;
    }
    const ren = id => remap[id] || id;
    if (Object.keys(remap).length) {
      for (const c of local.children) c.id = ren(c.id);
      for (const k of ["usage", "extra"]) for (const id of Object.keys(local[k])) if (remap[id]) { local[k][remap[id]] = local[k][id]; delete local[k][id]; }
      for (const g of Object.keys(local.summaries)) for (const id of Object.keys(local.summaries[g])) if (remap[id]) { local.summaries[g][remap[id]] = Object.assign(local.summaries[g][id], { childId: remap[id] }); delete local.summaries[g][id]; }
      for (const e of local.log) e.child = ren(e.child);
      if (local.cur) local.cur = ren(local.cur);
    }
    const out = clone(local);
    const L = id => local.children.find(c => c.id === id), R = id => remote.children.find(c => c.id === id), B = id => base && base.children.find(c => c.id === id);
    const ids = local.children.map(c => c.id); for (const c of remote.children) if (!ids.includes(c.id)) ids.push(c.id);
    out.children = [];
    for (const id of ids) {
      const l = L(id), r = R(id), b = B(id);
      let m;
      if (!b) m = base ? l || r : r || l;                      // new on one side; the first time, the cloud's copy of a child wins
      else if (!l) m = same(strip(r), strip(b)) ? null : r;   // deleted here, unless changed there since
      else if (!r) m = same(strip(l), strip(b)) ? null : l;   // deleted there, unless changed here since
      else m = same(strip(l), strip(b)) ? r : l;
      if (!m) continue;
      m = clone(m); m.faceAt = l ? l.faceAt || 0 : 0;
      out.children.push(m);
    }
    if (out.children.length > MAX_CHILDREN) out.children.length = MAX_CHILDREN;
    const keep = new Set(out.children.map(c => c.id));
    /* family settings and the PIN; the first time, the family already in the cloud wins */
    for (const k of SHARED) out[k] = base ? pick3(local[k], remote[k], base[k]) : clone(blank ? (local[k] != null ? local[k] : remote[k]) : remote[k] != null ? remote[k] : local[k]);
    /* grown-ups: names follow the same rule; faces stay here */
    const pids = local.parents.map(p => p.id); for (const p of remote.parents) if (!pids.includes(p.id)) pids.push(p.id);
    out.parents = [];
    for (const id of pids) {
      const l = local.parents.find(p => p.id === id), r = remote.parents.find(p => p.id === id), b = base && base.parents.find(p => p.id === id);
      const strp = p => p && { id: p.id, name: p.name };
      let m;
      if (!b) m = l || r; else if (!l) m = same(strp(r), strp(b)) ? null : r; else if (!r) m = same(strp(l), strp(b)) ? null : l; else m = same(strp(l), strp(b)) ? r : l;
      if (m) out.parents.push({ id: m.id, name: m.name, faceAt: l ? l.faceAt || 0 : 0 });
    }
    out.parents = out.parents.slice(0, MAX_PARENTS);
    /* play time: base + what each side added since */
    out.usage = {};
    for (const id of keep) {
      const lu = local.usage[id] || {}, ru = remote.usage[id] || {}, bu = (base && base.usage[id]) || {};
      const days = new Set([...Object.keys(lu), ...Object.keys(ru)]), u = {};
      for (const d of days) { const bb = bu[d] || 0; const v = bb + Math.max(0, (lu[d] || 0) - bb) + Math.max(0, (ru[d] || 0) - bb); if (v) u[d] = v; }
      const last = Object.keys(u).sort().slice(-60); for (const d of Object.keys(u)) if (!last.includes(d)) delete u[d];
      if (Object.keys(u).length) out.usage[id] = u;
    }
    /* extra time granted today: the later day, then the larger grant */
    out.extra = {};
    for (const id of keep) {
      const a = local.extra[id], b = remote.extra[id];
      const m = !a ? b : !b ? a : a.day !== b.day ? (a.day > b.day ? a : b) : (a.sec >= b.sec ? a : b);
      if (m) out.extra[id] = clone(m);
    }
    /* summaries: the newer one */
    out.summaries = {};
    for (const g of new Set([...Object.keys(local.summaries), ...Object.keys(remote.summaries)])) {
      const a = local.summaries[g] || {}, b = remote.summaries[g] || {}, o = {};
      for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (!keep.has(id)) continue;
        const x = a[id], y = b[id]; o[id] = clone(!x ? y : !y ? x : (y.at || 0) > (x.at || 0) ? y : x);
      }
      out.summaries[g] = o;
    }
    /* who came in: both lists, once each, newest 100 */
    const seen = new Set(), log = [];
    for (const e of [...local.log, ...remote.log]) { const k = e.child + "|" + e.at + "|" + e.how; if (!seen.has(k) && keep.has(e.child)) { seen.add(k); log.push(clone(e)); } }
    out.log = log.sort((a, b) => a.at - b.at).slice(-100);
    if (out.cur && !keep.has(out.cur)) out.cur = null;
    return { fam: repair(out), remap };
  }

  const api = { AVATARS, LIMITS, MAX_CHILDREN, newFamily, repair, dayKey, addChild, updateChild, removeChild, child, gamesOf, addUsage, usedSec, weekSec, grant, remaining,
    cleanSummary, putSummary, summary, percent, overview, byGame, validPin, setPin, checkPin, norm,
    AGES, LOGINS, setKidPin, checkKidPin, kidByPin, pinTaken, addParent, removeParent, parent, isParentId, MAX_PARENTS, logIn, fallbackFor, TERMS_V, agree, agreed, fromBackup, merge, forCloud };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
