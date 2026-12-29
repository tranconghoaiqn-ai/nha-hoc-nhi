"use strict";
/* Sync of the family record between this family's devices, through the family account (table hub_family, one row per
   account, see supabase/migrations/20261210000000_hub_family.sql). On by itself once a parent who agreed to the
   privacy policy is signed in on this device, unless a parent turned it off here.
   Children, their games, limits, play time, progress summaries, the sign-in log and the PIN (hashed) travel, and what each
   child has learnt inside the games (lessons, stars, words: core/play-data.js), so a child goes on where they stopped.
   Faces never do: each device learns the children's faces itself.
   Each sync: read the cloud copy, merge three-way with the copy both sides last agreed on (Family.merge), save here,
   write it back if it changed. If another device wrote in between (rev moved), read again and merge again. */
const Sync = (() => {
  const ON = "nhaHocNhi.sync", BASE = "nhaHocNhi.v1.base", TABLE = "hub_family";
  let running = null, again = false, timer = 0, dueAt = 0, lastAt = 0, lastErr = "";
  const listeners = [];
  const emit = what => listeners.forEach(f => { try { f(what); } catch (e) {} });
  const signedIn = () => !!(Account.user && Account.client());
  const stored = () => { try { return localStorage.getItem(ON); } catch (e) { return null; } };
  /* children leave this device only after a parent agreed to the current policy; a device with no child yet has nothing
     to send, so it may fetch the family first (the agreement comes with it) */
  const enabled = () => {
    const v = stored();
    return v === "1" ? Family.agreed(FAM) || !FAM.children.length : v === null && signedIn() && !!FAM.pin && Family.agreed(FAM);
  };
  const ready = () => enabled() && signedIn() && navigator.onLine;

  /* JSON with sorted keys, so the cloud's jsonb (which reorders keys) compares equal to ours */
  const canon = v => Array.isArray(v) ? "[" + v.map(canon).join(",") + "]"
    : v && typeof v === "object" ? "{" + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}"
    : JSON.stringify(v === undefined ? null : v);

  function readBase(uid) {
    try { const b = JSON.parse(localStorage.getItem(BASE)); if (b && b.uid === uid && b.data) return b; } catch (e) {}
    return { uid, rev: 0, data: null };
  }
  /* data = the cloud row as it is; held = for a game that was on screen, the older copy that its records still go by */
  function writeBase(uid, row, held = {}) { try { localStorage.setItem(BASE, JSON.stringify({ uid, rev: row.rev, ua: row.updated_at || "", data: row.data, held })); } catch (e) {} }
  const onScreen = game => Link.quiet > 0 || Play.holds === "*" || Play.holds === game;
  /* the cloud row; when it has not moved since the last sync only its number is fetched, not the whole record */
  async function readRow(sb, st) {
    if (st.data && st.ua) {
      const { data: r, error } = await sb.from(TABLE).select("rev,updated_at").maybeSingle();
      if (error) throw error;
      if (r && r.rev === st.rev && r.updated_at === st.ua) return { rev: r.rev, updated_at: r.updated_at, data: st.data };
    }
    const { data: row, error } = await sb.from(TABLE).select("data,rev,updated_at").maybeSingle();
    if (error) throw error;
    return row;
  }

  /* a child added here and found in the cloud under another id: the face learnt here moves to that id */
  async function moveFaces(remap) {
    for (const [from, to] of Object.entries(remap)) {
      try { const d = await FaceStore.get(from); if (d) { await FaceStore.put(to, d); await FaceStore.remove(from); } } catch (e) {}
    }
  }
  /* take the merged record without losing who is on screen */
  function adopt(fam) {
    const before = canon(FAM);
    if (FAM.cur && fam.children.some(c => c.id === FAM.cur)) fam.cur = FAM.cur;
    FAM = fam; saveLocal();
    if (canon(FAM) !== before) emit("data");
  }

  async function once() {
    const sb = Account.client(), uid = Account.user.id;
    for (let i = 0; i < 4; i++) {
      const st = readBase(uid), row = await readRow(sb, st);
      /* nothing here and nothing there: do not put an empty family in the cloud, its PIN and settings would win over the real one */
      if (!row && !FAM.children.length) return;
      /* the base only counts if the cloud row is the one it came from or a later one */
      const base = row && st.rev && st.rev <= row.rev ? st.data : null, held = (base && st.held) || {};
      const { fam, remap } = Family.merge(FAM, row ? row.data : null, base);
      await moveFaces(remap);
      if (Object.keys(remap).length) PlayData.rename(gameStore, remap);
      adopt(fam);
      /* the games: each one's records merge the same way */
      const basePlay = Object.assign({}, base && base.play, held);
      const got = PlayData.round(gameStore, FAM.children.map(c => c.id), row && row.data && row.data.play, basePlay, onScreen);
      const up = Family.forCloud(FAM); if (Object.keys(got.play).length) up.play = got.play; else delete up.play;
      const heldNow = {}; for (const g of got.held) heldNow[g] = basePlay[g] || null;
      if (got.changed.length) emit("data");
      /* this device now has everything the row holds: from here on only newer changes count, even if the save below loses the race */
      if (row) writeBase(uid, row, heldNow);
      if (row && canon(up) === canon(row.data)) return;
      const { data: rev, error: e2 } = await sb.rpc("hub_family_save", { p_data: up, p_rev: row ? row.rev : 0 });
      if (e2) throw e2;
      if (rev > 0) { writeBase(uid, { rev, data: up }, heldNow); return; }
      /* another device saved first: read and merge again */
    }
    throw new Error("busy");
  }
  const errText = e => {
    const m = String((e && (e.message || e.code)) || e || "");
    if (/hub_family|relation|PGRST20|42P01|function/i.test(m)) return "Máy chủ chưa có bảng đồng bộ. Ba mẹ chạy đoạn SQL trong HUONG-DAN-DONG-BO.md một lần.";
    if (/fetch|network|Failed/i.test(m)) return "Không có mạng, sẽ thử lại sau.";
    if (/JWT|auth|401/i.test(m)) return "Phiên đăng nhập hết hạn. Đăng nhập lại nhé.";
    return "Chưa đồng bộ được (" + m.slice(0, 80) + ").";
  };
  /* sync now; resolves true on success. A call during a sync runs once more afterwards. */
  function now() {
    if (!ready()) return Promise.resolve(false);
    if (running) { again = true; return running; }
    clearTimeout(timer); timer = 0;
    running = (async () => {
      let ok = false;
      try { await once(); ok = true; lastAt = Date.now(); lastErr = ""; }
      catch (e) { lastErr = errText(e); }
      running = null; emit("status");
      if (again) { again = false; setTimeout(now, 500); }
      return ok;
    })();
    return running;
  }
  /* after a change on this device: sync a few seconds later */
  function soon(ms = 4000) {
    if (!ready()) return;
    const at = Date.now() + ms; if (timer && dueAt <= at) return;   /* one is already coming sooner */
    clearTimeout(timer); dueAt = at; timer = setTimeout(now, ms);
  }

  function setEnabled(v) {
    try { localStorage.setItem(ON, v ? "1" : "0"); } catch (e) {}
    if (!v) { lastErr = ""; emit("status"); return Promise.resolve(false); }
    return now();
  }
  /* a new device: bring the family from the cloud (the parent just signed in on the first screen) */
  async function join() {
    if (!signedIn()) throw new Error("auth");
    const { data: row, error } = await Account.client().from(TABLE).select("data,rev").maybeSingle();
    if (error) throw new Error(errText(error));
    if (!row || !row.data || !Array.isArray(row.data.children) || !row.data.children.length) return false;
    try { localStorage.setItem(ON, "1"); } catch (e) {}
    await now();
    return FAM.children.length > 0;
  }
  /* turn sync off here and delete the family's copy on the server (the other devices keep theirs) */
  async function wipeCloud() {
    if (!signedIn()) throw new Error("auth");
    const { error } = await Account.client().from(TABLE).delete().eq("user_id", Account.user.id);
    if (error) throw new Error(errText(error));
    try { localStorage.setItem(ON, "0"); localStorage.removeItem(BASE); } catch (e) {}
    lastAt = 0; lastErr = ""; emit("status");
  }
  /* what keeps this device's children from reaching the account, for the reminder in the parent corner; "" = nothing.
     Switched off by a parent on purpose is not a gap. */
  function gap() {
    if (!Account.can || !FAM.children.length) return "";
    if (!signedIn()) return "signed-out";
    if (!enabled()) return stored() === "0" ? "" : "terms";
    return lastErr && navigator.onLine ? "error" : "";
  }
  function status() {
    if (!Account.can) return "Bản này chưa nối tài khoản.";
    if (!signedIn()) return "Đăng nhập tài khoản gia đình để đồng bộ giữa các máy.";
    if (!enabled()) return "Đang tắt: hồ sơ các bé chỉ ở trên máy này.";
    if (running) return "Đang đồng bộ…";
    if (lastErr) return lastErr;
    if (lastAt && !FAM.children.length) return "Tài khoản này chưa có hồ sơ bé nào trên máy chủ.";
    return lastAt ? "Đã đồng bộ lúc " + new Date(lastAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) + "." : "Đang chờ đồng bộ…";
  }

  Account.onChange(u => { if (u) now(); emit("status"); });
  addEventListener("online", () => now());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") now(); });
  setInterval(() => { if (document.visibilityState === "visible") now(); }, 120000);
  return { enabled, wanted: () => stored() === "1", setEnabled, now, soon, join, wipeCloud, status, gap, ready, onChange: f => listeners.push(f), get lastAt() { return lastAt; }, get lastErr() { return lastErr; },
    /* the account this device's family belongs to (set by the first sync), or "" */
    owner() { try { return (JSON.parse(localStorage.getItem(BASE)) || {}).uid || ""; } catch (e) { return ""; } } };
})();
