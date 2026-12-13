"use strict";
/* The family account, only needed for Cú Sensei's AI answers. It shares the sign-in with Cờ Nhí (same site, same
   storage key), so a parent signed in there is signed in here too. Children never sign in. */
const Account = (() => {
  const can = !!(CLOUD.url && CLOUD.key && window.supabase);
  let sb = null, user = null;
  const listeners = [];
  const emit = () => listeners.forEach(f => { try { f(user); } catch (e) {} });
  if (can) {
    try {
      sb = window.supabase.createClient(CLOUD.url, CLOUD.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: CLOUD.authKey } });
      sb.auth.onAuthStateChange((_e, session) => { user = session ? session.user : null; emit(); });
      sb.auth.getSession().then(r => { user = r.data.session ? r.data.session.user : null; emit(); }).catch(() => {});
    } catch (e) { sb = null; }
  }
  const msg = e => {
    const m = String((e && (e.message || e.error_description)) || e || "");
    if (/invalid login/i.test(m)) return "Sai email hoặc mật khẩu.";
    if (/not confirmed/i.test(m)) return "Email chưa được xác nhận. Mở thư Supabase gửi và bấm link xác nhận.";
    if (/fetch|network/i.test(m)) return "Không có mạng.";
    return m || "Có lỗi, thử lại nhé.";
  };
  async function signIn(email, password) {
    if (!sb) throw new Error("Bản này chưa nối tài khoản.");
    const r = await sb.auth.signInWithPassword({ email: String(email).trim(), password });
    if (r.error) throw new Error(msg(r.error));
  }
  async function signOut() { if (sb) await sb.auth.signOut(); }

  /* one call to the Edge Function; throws Error(code) from its answer: auth, need-key, bad-key, daily-limit, provider-off, ... */
  async function call(body, ms = SENSEI.timeoutMs) {
    if (!sb || !user) throw new Error("off");
    if (!navigator.onLine) throw new Error("offline");
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try {
      const { data, error } = await sb.functions.invoke(SENSEI.fn, { body, signal: ctl.signal });
      if (error) {
        const res = error.context, st = res && res.status;
        let code = st === 401 ? "auth" : st === 429 ? "daily-limit" : st === 402 ? "need-key" : "ai";
        try { const j = await res.json(); if (j && typeof j.error === "string") code = j.error; } catch (x) {}
        throw new Error(code);
      }
      return data;
    } catch (e) { throw new Error(e.name === "AbortError" ? "offline" : e.message || "ai"); }
    finally { clearTimeout(t); }
  }
  /* one question. Resolves { reply, model, provider, keyOwner } or throws Error(code) */
  async function ask(body) {
    if (FAM.ai === false || !Family.agreed(FAM)) throw new Error("off");
    const data = await call(Object.assign({ action: "ask" }, body));
    if (!data || data.refused || !data.reply) throw new Error(data && data.refused ? "refused" : "ai");
    return data;
  }
  /* Guitar AI Tutor's song card / bulk style tags (action "guitar-song"). Looking a song up on the web takes up to ~2 min. */
  async function song(body) {
    if (FAM.ai === false || !Family.agreed(FAM)) throw new Error("off");
    const data = await call(Object.assign({ action: "guitar-song" }, body), body.web ? 150000 : 45000);
    if (!data || data.refused) throw new Error(data && data.refused ? "refused" : "ai");
    return data;
  }
  /* Guitar AI Tutor: a chord page (hopamchuan, hopamviet) read by the server from a link or a title; no AI used */
  async function sheet(body) {
    const data = await call(Object.assign({ action: "guitar-sheet" }, body), 30000);
    if (!data || data.error) throw new Error((data && data.error) || "fetch");
    return data;
  }
  /* the family's own AI key: only the provider and last 4 characters ever come back */
  const keyInfo = () => call({ action: "key-info" });
  const setKey = (provider, key) => call({ action: "key-set", provider, key });
  const clearKey = () => call({ action: "key-clear" });
  return { can, client: () => sb, signIn, signOut, ask, song, sheet, keyInfo, setKey, clearKey, get user() { return user; }, onChange: f => listeners.push(f) };
})();
/* Grown-up pages opened inside the hub (Guitar AI Tutor) call Cú through this: a top-level const/let (Account, FAM,
   Family) is not a property of window, so frames cannot reach them as parent.Account. */
window.HubAI = {
  state() { return !Account.can ? "no-cloud" : !Account.user ? "signed-out" : FAM.ai === false ? "ai-off" : !Family.agreed(FAM) ? "terms" : "on"; },
  ask: body => Account.ask(body),
  song: body => Account.song(body),
  sheet: body => Account.sheet(body),
};
