"use strict";
/* What each child has learnt INSIDE the games, carried between this family's devices.
   The hub's own record only holds a short summary per game; the lessons, stars, levels and words live in each game's own
   storage. Every game sits on the same site, so the hub can read those records, send them along with the family record
   (sync.js puts them under "play" in the same row) and merge what the other device did back into the game.
   Cờ Nhí is not here: it has its own sync. The drawings of Sân Kỹ Năng stay on the device they were drawn on.
   Merging never loses progress: stars, levels and records keep the better one; counters and time add up what each side did
   since the copy both agreed on (base); lists are joined. No DOM: runs in Node tests too. */
const PlayData = (() => {
  /* where each game keeps its children: a map by child id, or Kana Nhí's list of profiles linked to a child */
  const STORES = {
    sudoku: { key: "sudokuNhi.v1" }, "co-tuong": { key: "coTuongNhi.v1" }, "co-vay": { key: "coVayNhi.v1" },
    "ky-nang": { key: "kyNang.v1", local: ["gallery"] }, "kana-nhi": { key: "kana-nhi-v1", list: true, local: ["id"] }
  };
  const MAX = 300000;                    // characters for all games together; the cloud row holds 512 KB with the rest
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const isObj = o => !!o && typeof o === "object" && !Array.isArray(o);
  const canon = v => Array.isArray(v) ? "[" + v.map(canon).join(",") + "]"
    : isObj(v) ? "{" + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}"
    : JSON.stringify(v === undefined ? null : v);
  const same = (a, b) => canon(a) === canon(b);

  /* ---------- merging two copies of one child's record ---------- */
  /* numbers that count things: both sides' additions since base are kept */
  const COUNT = new Set(["n", "ok", "bad", "w", "l", "d", "tries", "plays", "times", "cooked", "nocam", "seen", "freeWins", "mistakes", "hints"]);
  const COUNT_IN = new Set(["sec", "days", "wins", "mistakes", "hints", "err", "strokeErr", "mix", "miss"]);
  /* settings and choices: the side that changed it wins, it may also go down */
  const CHOICE = new Set(["age", "goal", "pace", "boost", "focus", "costume", "av", "name", "data", "cur"]);
  const CAP = { days: 60, okDays: 5, games: 20, hist: 10, books: 10, notes: 30 };
  const time = o => isObj(o) ? Number(o.at || o.t || o.last || 0) || 0 : 0;

  function lists(l, r, key) {
    const seen = new Set(), out = [];
    for (const x of l.concat(r)) {
      /* Cú's notes have a key: the newer text of the same note stays */
      const old = isObj(x) && x.k ? out.findIndex(y => y.k === x.k) : -1;
      if (old >= 0) { if (time(x) > time(out[old])) out[old] = clone(x); continue; }
      const c = canon(x); if (!seen.has(c)) { seen.add(c); out.push(clone(x)); }
    }
    if (out.some(isObj)) {
      const newestLast = out.some(x => isObj(x) && x.t != null);                  // Kana Nhí adds at the end, the others at the front
      out.sort((a, b) => newestLast ? time(a) - time(b) : time(b) - time(a));
      const cap = CAP[key] || (key === "log" ? (newestLast ? 300 : 40) : 60);
      return newestLast ? out.slice(-cap) : out.slice(0, cap);
    }
    if (out.every(x => typeof x === "string") && out.every(x => /^\d{4}-\d\d-\d\d$/.test(x))) out.sort();
    return out.slice(-(CAP[key] || 60));
  }
  /* l: here, r: the other copy, b: base (undefined when there is none); newer: "l" or "r", used only when both changed a choice */
  function mix(l, r, b, key, parent, newer, game) {
    if (l === undefined || l === null) return clone(r === undefined ? l : r);
    if (r === undefined || r === null) return clone(l);
    const adds = typeof l === "number" && typeof r === "number" && typeof b === "number" && (COUNT.has(key) || COUNT_IN.has(parent) || (key === "stars" && parent === ""));
    if (adds && !(parent === "best" && game === "sudoku")) return b + Math.max(0, l - b) + Math.max(0, r - b);   // both may have added the same amount
    if (!isObj(l) && same(l, r)) return clone(l);
    const choose = () => b !== undefined && same(l, b) ? clone(r) : b !== undefined && same(r, b) ? clone(l) : clone(newer === "r" ? r : l);
    if (CHOICE.has(key)) return choose();
    if (typeof l === "number" && typeof r === "number") {
      if (key === "created") return Math.min(l, r);
      if (parent === "best" && game === "sudoku") return Math.min(l, r);           // best time: the shorter one
      return Math.max(l, r);
    }
    if (typeof l === "boolean" && typeof r === "boolean") return l || r;
    if (Array.isArray(l) && Array.isArray(r)) return lists(l, r, key);
    if (isObj(l) && isObj(r)) {
      const o = {}, tl = time(l), tr = time(r), nw = tl === tr ? newer : tr > tl ? "r" : "l";
      for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
        const v = mix(l[k], r[k], isObj(b) ? b[k] : undefined, k, /^\d+$/.test(key) && parent === "strokeErr" ? parent : key, nw, game);
        if (v !== undefined) o[k] = v;
      }
      /* a letter of Kana Nhí: when it comes back for review follows the side that practised it last */
      if ("strokeErr" in o || "freeBest" in o) { const n = nw === "r" ? r : l; for (const k of ["fs", "due", "box", "stars", "last"]) if (n[k] !== undefined) o[k] = clone(n[k]); }
      return o;
    }
    return choose();
  }
  const lastDay = k => { const d = Array.isArray(k.days) ? k.days : isObj(k.days) ? Object.keys(k.days) : []; return d.slice().sort().pop() || ""; };
  function mergeKid(l, r, b, game) {
    if (!l) return clone(r); if (!r || same(l, r)) return clone(l);   // equal: already merged (an answer of the cloud got lost)
    return mix(l, r, b || undefined, "", "", lastDay(r) > lastDay(l) ? "r" : "l", game);
  }

  /* ---------- reading and writing the games' own storage; store = { get(key), set(key, text) } ---------- */
  function read(store, game) { try { const d = JSON.parse(store.get(STORES[game].key)); return isObj(d) ? d : null; } catch (e) { return null; } }
  function without(rec, S) { const o = clone(rec); for (const k of S.local || []) delete o[k]; return o; }
  /* { childId: record } of the family's children in one game */
  function collect(store, game, ids) {
    const S = STORES[game], d = read(store, game), out = {}; if (!d) return out;
    if (S.list) { for (const p of Array.isArray(d.profiles) ? d.profiles : []) if (p && ids.includes(p.childId)) out[p.childId] = without(p, S); }
    else for (const id of ids) if (isObj(d.kids) && isObj(d.kids[id])) out[id] = without(d.kids[id], S);
    return out;
  }
  /* writes merged records back; what stays on the device (drawings, ids) is kept */
  function apply(store, game, recs) {
    const S = STORES[game], ids = Object.keys(recs); if (!ids.length) return false;
    const d = read(store, game) || (S.list ? { v: 1, profiles: [], cur: null } : { kids: {} });
    if (S.list) {
      if (!Array.isArray(d.profiles)) d.profiles = [];
      for (const id of ids) {
        const i = d.profiles.findIndex(p => p && p.childId === id), old = i >= 0 ? d.profiles[i] : null;
        const p = Object.assign({ id: old ? old.id : "p-" + id, chars: {}, days: {}, log: [] }, clone(recs[id]), { childId: id });
        if (old) d.profiles[i] = p; else d.profiles.push(p);
      }
    } else {
      if (!isObj(d.kids)) d.kids = {};
      for (const id of ids) { const old = d.kids[id] || {}, k = clone(recs[id]); for (const f of S.local || []) if (old[f] !== undefined) k[f] = old[f]; d.kids[id] = k; }
    }
    return store.set(S.key, JSON.stringify(d)) !== false;
  }
  /* a child got another id (added on two devices before the first sync): their record in every game follows */
  function rename(store, remap) {
    for (const game of Object.keys(STORES)) {
      const d = read(store, game), S = STORES[game]; if (!d) continue; let hit = false;
      for (const [from, to] of Object.entries(remap)) {
        if (S.list) { for (const p of Array.isArray(d.profiles) ? d.profiles : []) if (p && p.childId === from) { p.childId = to; hit = true; } }
        else if (isObj(d.kids) && d.kids[from]) { d.kids[to] = d.kids[to] ? mergeKid(d.kids[to], d.kids[from], null, game) : d.kids[from]; delete d.kids[from]; hit = true; }
      }
      if (hit) store.set(S.key, JSON.stringify(d));
    }
  }

  /* a child was deleted by a parent: what they did in every game goes too (drawings included) */
  function drop(store, id) {
    for (const game of Object.keys(STORES)) {
      const d = read(store, game), S = STORES[game]; if (!d) continue;
      if (S.list) { if (!Array.isArray(d.profiles) || !d.profiles.some(p => p && p.childId === id)) continue; const gone = d.profiles.filter(p => p && p.childId === id).map(p => p.id); d.profiles = d.profiles.filter(p => !p || p.childId !== id); if (gone.includes(d.cur)) d.cur = null; }
      else { if (!isObj(d.kids) || !d.kids[id]) continue; delete d.kids[id]; if (isObj(d.pics)) delete d.pics[id]; }
      store.set(S.key, JSON.stringify(d));
    }
  }

  /* one round: this device's games + the cloud's play + base -> what to send.
     skip(game) = this game is on screen now and holds its own copy in memory: it is left alone this time ("held") and the
     cloud's copy goes back as it was */
  function round(store, ids, remote, base, skip = () => false) {
    const play = {}, held = [], changed = [];
    for (const game of Object.keys(STORES)) {
      const R = isObj(remote && remote[game]) ? remote[game] : {}, B = isObj(base && base[game]) ? base[game] : {};
      const hold = () => { held.push(game); const keep = {}; for (const id of ids) if (R[id]) keep[id] = R[id]; if (Object.keys(keep).length) play[game] = keep; };
      if (skip(game)) { hold(); continue; }
      const L = collect(store, game, ids), out = {}, write = {};
      for (const id of ids) {
        const m = mergeKid(L[id], R[id], B[id], game); if (!m) continue;
        out[id] = m; if (!same(m, L[id])) write[id] = m;
      }
      if (Object.keys(write).length) {
        if (!apply(store, game, write)) { hold(); continue; }
        changed.push(game);
      }
      if (Object.keys(out).length) play[game] = out;
    }
    return { play: fit(play), held, changed };
  }
  /* never let the games make the family record too big to save: shorten the practice logs, then leave out the biggest record */
  function fit(play, max = MAX) {
    let text = JSON.stringify(play); if (text.length <= max) return play;
    const p = JSON.parse(text);
    for (const g of Object.keys(p)) for (const id of Object.keys(p[g])) if (Array.isArray(p[g][id].log)) { const lg = p[g][id].log; p[g][id].log = lg.length && lg[0].t != null ? lg.slice(-60) : lg.slice(0, 20); }
    while ((text = JSON.stringify(p)).length > max) {
      let big = null; for (const g of Object.keys(p)) for (const id of Object.keys(p[g])) { const n = JSON.stringify(p[g][id]).length; if (!big || n > big.n) big = { g, id, n }; }
      if (!big) break; delete p[big.g][big.id];
    }
    return p;
  }
  /* the backup file: every game's records of these children; restore merges them in, so nothing newer is lost */
  function backup(store, ids) { const o = {}; for (const g of Object.keys(STORES)) { const c = collect(store, g, ids); if (Object.keys(c).length) o[g] = c; } return o; }
  function restore(store, ids, play) { if (isObj(play)) round(store, ids, play, null); }
  const api = { drop, backup, restore, STORES, mergeKid, collect, apply, rename, round, fit, canon };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
