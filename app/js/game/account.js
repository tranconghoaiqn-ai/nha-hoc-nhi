"use strict";
/* The family account, only needed for Cú Sensei's AI answers. It shares the sign-in with Cờ Nhí (same site, same
   storage key), so a parent signed in there is signed in here too. Children never sign in. */
const Account = (() => {
  const can = !!(CLOUD.url && CLOUD.key && window.supabase);
  let sb = null, user = null, recovering = false;
  const listeners = [], recoverHooks = [];
  const emit = () => listeners.forEach(f => { try { f(user); } catch (e) {} });
  /* opened from a link in a mail (sign-in or password reset): the client reads the tokens from the address and clears it */
  const fromMail = /access_token=|[?&]code=/.test(location.hash + location.search) ? (/type=recovery/.test(location.hash) ? "recovery" : "login") : "";
  /* a link that no longer works comes back with the reason in the address: say so instead of just showing the first screen */
  const linkError = /[#&?]error(_code|_description)?=/.test(location.hash + location.search)
    ? (/expired|otp|invalid/i.test(location.hash + location.search) ? "Link trong thư đã hết hạn hoặc đã được dùng rồi." : "Link trong thư không đăng nhập được.") + " Ba mẹ gửi lại thư mới, rồi bấm link trong thư mới nhất nhé." : "";
  if (linkError) history.replaceState(history.state, "", location.pathname);
  if (can) {
    try {
      sb = window.supabase.createClient(CLOUD.url, CLOUD.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: CLOUD.authKey } });
      sb.auth.onAuthStateChange((ev, session) => {
        user = session ? session.user : null;
        /* the link in a "forgot password" mail lands here signed in: ask for the new password right away */
        if (ev === "PASSWORD_RECOVERY") { recovering = true; setTimeout(() => recoverHooks.forEach(f => { try { f(); } catch (e) {} }), 0); }
        emit();
      });
      sb.auth.getSession().then(r => { user = r.data.session ? r.data.session.user : null; emit(); }).catch(() => {});
    } catch (e) { sb = null; }
  }
  const msg = e => {
    const m = String((e && (e.message || e.error_description)) || e || "");
    if (/invalid login/i.test(m)) return "Sai email hoặc mật khẩu.";
    if (/not confirmed/i.test(m)) return "Email chưa được xác nhận. Mở thư Supabase gửi và bấm link xác nhận.";
    if (/fetch|network/i.test(m)) return "Không có mạng.";
    if (/signups? not allowed|user not found/i.test(m)) return "Email này chưa có tài khoản gia đình. Kiểm tra lại email, hoặc chọn \u201cNhà mình mới dùng lần đầu\u201d.";
    if (/expired|invalid.*(otp|token)|token.*(invalid|expired)/i.test(m)) return "Mã không đúng hoặc đã hết hạn. Bấm Gửi lại thư để nhận thư mới.";
    if (/rate limit|security purposes|only request this after/i.test(m)) return "Vừa gửi thư rồi, đợi khoảng một phút rồi gửi lại nhé.";
    if (/should be different/i.test(m)) return "Mật khẩu mới phải khác mật khẩu cũ.";
    if (/password.*(at least|short|characters)|weak/i.test(m)) return "Mật khẩu cần ít nhất 8 ký tự.";
    return m || "Có lỗi, thử lại nhé.";
  };
  async function signIn(email, password) {
    if (!sb) throw new Error("Bản này chưa nối tài khoản.");
    const r = await sb.auth.signInWithPassword({ email: String(email).trim(), password });
    if (r.error) throw new Error(msg(r.error));
  }
  async function signOut() { if (sb) await sb.auth.signOut(); }
  /* the address mails come back to: this page, without a hash or a query */
  const here = () => location.origin + location.pathname;
  const mail = e => { const v = String(e || "").trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) throw new Error("Email chưa đúng."); return v; };
  /* sign in without a password: the mail holds a link that signs in the device it is opened on (and a code, when the
     mail template carries one).
     Never makes a new account: a family account is made once, on the first device. */
  async function sendCode(email) {
    if (!sb) throw new Error("Bản này chưa nối tài khoản.");
    const r = await sb.auth.signInWithOtp({ email: mail(email), options: { shouldCreateUser: false, emailRedirectTo: here() } });
    if (r.error) throw new Error(msg(r.error));
  }
  async function verifyCode(email, code) {
    if (!sb) throw new Error("Bản này chưa nối tài khoản.");
    const token = String(code || "").replace(/\D/g, "");
    if (token.length < 6) throw new Error("Mã gồm 6 chữ số trong thư.");
    const r = await sb.auth.verifyOtp({ email: mail(email), token, type: "email" });
    if (r.error) throw new Error(msg(r.error));
  }
  /* a one-time code for another device of the family, made for the account signed in here (Edge Function noi-may) */
  async function pairCode() {
    if (!sb || !user) throw new Error("Cần đăng nhập trước.");
    if (!navigator.onLine) throw new Error("Không có mạng.");
    const { data, error } = await sb.functions.invoke("noi-may", { body: {} });
    const st = error && error.context && error.context.status;
    if (st === 401) throw new Error("Phiên đăng nhập hết hạn. Đăng xuất rồi đăng nhập lại nhé.");
    if (error || !data || !data.code) throw new Error("Máy chủ chưa bật nối máy bằng mã. Trên máy mới, chọn \u201cNhận link qua email\u201d với email " + user.email + ".");
    return data;
  }
  async function resetPassword(email) {
    if (!sb) throw new Error("Bản này chưa nối tài khoản.");
    const r = await sb.auth.resetPasswordForEmail(mail(email), { redirectTo: here() });
    if (r.error) throw new Error(msg(r.error));
  }
  async function setPassword(password) {
    if (!sb || !user) throw new Error("Cần đăng nhập trước.");
    if (String(password).length < 8) throw new Error("Mật khẩu cần ít nhất 8 ký tự.");
    const r = await sb.auth.updateUser({ password });
    if (r.error) throw new Error(msg(r.error));
    recovering = false;
  }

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
  return { can, fromMail, linkError, client: () => sb, signIn, signOut, sendCode, verifyCode, pairCode, resetPassword, setPassword,
    get recovering() { return recovering; }, onRecover: f => { recoverHooks.push(f); if (recovering) setTimeout(f, 0); }, ask, song, sheet, keyInfo, setKey, clearKey, get user() { return user; }, onChange: f => listeners.push(f) };
})();
/* Grown-up pages opened inside the hub (Guitar AI Tutor) call Cú through this: a top-level const/let (Account, FAM,
   Family) is not a property of window, so frames cannot reach them as parent.Account. */
window.HubAI = {
  state() { return !Account.can ? "no-cloud" : !Account.user ? "signed-out" : FAM.ai === false ? "ai-off" : !Family.agreed(FAM) ? "terms" : "on"; },
  ask: body => Account.ask(body),
  song: body => Account.song(body),
  sheet: body => Account.sheet(body),
};
