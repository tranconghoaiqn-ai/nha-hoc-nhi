"use strict";
/* The family sign-in form, used on the first screen of a new device and in the parent corner's Account tab.
   Default: a sign-in link sent by email, opened on this device (no password to remember). Supabase's built-in mails
   carry only the link; if a custom mail setup ever adds the 6-digit code, it can be typed here too.
   Second way: the password, with "forgot password" right here. A new password is set in the "newPass" dialog. */
const AuthUI = (() => {
  const LAST = "nhaHocNhi.lastEmail";
  const remembered = () => { try { return localStorage.getItem(LAST) || ""; } catch (e) { return ""; } };
  const remember = v => { try { localStorage.setItem(LAST, String(v).trim()); } catch (e) {} };

  /* box: the element to fill; p: the id prefix (ids stay unique on the page);
     opts.before(): may throw Error(text) to stop; opts.done(): after signing in;
     opts.terms: { agreed(), agree() }: until the parent has agreed to the privacy policy, its tick box stands right above the
     button, and signing in without it says so there (nobody is sent to another tab) */
  function mount(box, p, opts = {}) {
    box.textContent = "";
    const tabs = el("div", "tabs auth-tabs"), tCode = el("button", "on", "✉️ Nhận link qua email"), tPass = el("button", null, "🔑 Dùng mật khẩu"), tPair = el("button", null, "🔢 Mã từ máy khác");
    tCode.type = tPass.type = tPair.type = "button"; tCode.id = p + "TabCode"; tPass.id = p + "TabPass"; tPair.id = p + "TabPair";
    tabs.append(tCode, tPair, tPass);

    const email = el("input"); email.type = "email"; email.id = p + "Email"; email.placeholder = "Email của tài khoản gia đình"; email.autocomplete = "username"; email.value = opts.email || remembered();
    const err = el("p", "err small"); err.id = p + "Err"; err.hidden = true;
    const info = el("p", "small auth-info"); info.id = p + "Info"; info.hidden = true;

    /* the code way: email → send → code */
    const codeBox = el("div", "stack"); codeBox.id = p + "CodeBox";
    const send = el("button", "btn primary", "Gửi link đăng nhập"); send.type = "button"; send.id = p + "Send";
    const step2 = el("div", "stack"); step2.hidden = true; step2.id = p + "Step2";
    const code = el("input", "code-input"); code.id = p + "Code"; code.inputMode = "numeric"; code.autocomplete = "one-time-code"; code.maxLength = 10; code.placeholder = "Mã số trong thư (nếu có)";
    const go = el("button", "btn", "Đăng nhập bằng mã"); go.type = "button"; go.id = p + "Verify";
    const again = el("button", "link small", "Gửi lại thư"); again.type = "button"; again.id = p + "Again";
    const other = el("button", "link small", "Đổi email"); other.type = "button";
    const row = el("div", "row"); row.append(again, other);
    step2.append(code, go, row);
    codeBox.append(send, step2);

    /* the password way */
    const passBox = el("div", "stack"); passBox.hidden = true; passBox.id = p + "PassBox";
    const pass = el("input"); pass.type = "password"; pass.id = p + "Pass"; pass.placeholder = "Mật khẩu"; pass.autocomplete = "current-password";
    const inBtn = el("button", "btn primary", "Đăng nhập"); inBtn.type = "button"; inBtn.id = p + "SignIn";
    const forgot = el("button", "link small", "Quên mật khẩu?"); forgot.type = "button"; forgot.id = p + "Forgot";
    passBox.append(pass, inBtn, forgot);

    const terms = el("label", "check small auth-terms"), tick = el("input"), tText = el("span"), tLink = el("a", null, "Chính sách quyền riêng tư");
    terms.id = p + "TermsBox"; tick.type = "checkbox"; tick.id = p + "Terms"; tLink.href = "chinh-sach.html"; tLink.target = "_blank";
    tText.append("Tôi là bố/mẹ hoặc người giám hộ của các bé, đã đọc ", tLink, " và đồng ý thay cho các bé.");
    terms.append(tick, tText);
    const drawTerms = () => { terms.hidden = !opts.terms || opts.terms.agreed(); if (!terms.hidden) tick.checked = false; };
    drawTerms();

    /* the other device's code: shown there in the parent corner, Account tab */
    const pairBox = el("div", "stack"); pairBox.hidden = true; pairBox.id = p + "PairBox";
    const pCode = el("input", "code-input"); pCode.id = p + "PairCode"; pCode.inputMode = "numeric"; pCode.autocomplete = "off"; pCode.maxLength = 10; pCode.placeholder = "Mã hiện trên máy kia";
    const pGo = el("button", "btn primary", "Đăng nhập bằng mã"); pGo.type = "button"; pGo.id = p + "PairGo";
    pairBox.append(el("p", "small muted", "Trên máy đang có các bé: Góc phụ huynh → Tài khoản → Nối thêm máy. Gõ mã hiện ở đó vào đây."), pCode, pGo);

    box.append(tabs, email, terms, codeBox, pairBox, passBox, info, err);

    const say = (text, bad) => { err.hidden = !bad; info.hidden = !!bad; (bad ? err : info).textContent = text; (bad ? info : err).textContent = ""; };
    const quiet = () => { err.hidden = info.hidden = true; };
    let wait = 0, waitT = 0;
    function cooldown(sec) {
      wait = sec; clearInterval(waitT);
      const tick = () => { again.disabled = wait > 0; again.textContent = wait > 0 ? "Gửi lại thư (" + wait + " giây)" : "Gửi lại thư"; if (wait-- <= 0) clearInterval(waitT); };
      tick(); waitT = setInterval(tick, 1000);
    }
    async function busy(btn, fn) {
      btn.disabled = true; quiet();
      try {
        if (opts.terms && !opts.terms.agreed()) { tick.focus(); throw new Error("Bố mẹ đánh dấu ô đồng ý chính sách ngay phía trên rồi bấm lại nhé."); }
        if (opts.before) opts.before(); await fn();
      }
      catch (x) { say(x.message || "Có lỗi, thử lại nhé.", true); }
      btn.disabled = false;
    }
    function mode(m) {
      tCode.classList.toggle("on", m === "code"); tPass.classList.toggle("on", m === "pass"); tPair.classList.toggle("on", m === "pair");
      codeBox.hidden = m !== "code"; passBox.hidden = m !== "pass"; pairBox.hidden = m !== "pair"; if (m !== "code") email.readOnly = false; else email.readOnly = !step2.hidden; quiet();
    }
    tick.onchange = () => { if (!tick.checked) return; quiet(); opts.terms.agree(); };
    tCode.onclick = () => mode("code");
    tPass.onclick = () => mode("pass");
    tPair.onclick = () => mode("pair");
    pGo.onclick = () => busy(pGo, async () => {
      try { await Account.verifyCode(email.value, pCode.value); }
      catch (x) { throw new Error(/Mã không đúng/.test(x.message) ? "Mã không đúng hoặc đã hết hạn. Kiểm tra email, rồi bấm Nối thêm máy trên máy kia để lấy mã mới." : x.message.replace(" trong thư", "")); }
      pCode.value = ""; await finish();
    });
    pCode.onkeydown = e => { if (e.key === "Enter") pGo.click(); };
    async function sendCode() {
      await Account.sendCode(email.value); remember(email.value);
      step2.hidden = false; send.hidden = true; email.readOnly = true;
      say("Đã gửi thư \u201cYour sign-in link\u201d tới " + email.value.trim() + ". Mở hộp thư ngay trên máy này và bấm link \u201cLog In\u201d trong thư: Nhà Học Nhí tự mở và lấy hồ sơ các bé. Bấm link trên điện thoại thì điện thoại được đăng nhập chứ không phải máy này. Không thấy thư thì xem cả mục Spam.");
      cooldown(60);
      if (opts.sent) opts.sent();
    }
    send.onclick = () => busy(send, sendCode);
    again.onclick = () => busy(again, sendCode);
    other.onclick = () => { step2.hidden = true; send.hidden = false; email.readOnly = false; code.value = ""; quiet(); email.focus(); };
    async function finish() { remember(email.value); if (opts.done) await opts.done(); }
    go.onclick = () => busy(go, async () => { await Account.verifyCode(email.value, code.value); code.value = ""; await finish(); });
    code.onkeydown = e => { if (e.key === "Enter") go.click(); };
    code.oninput = () => { if (code.value.replace(/\D/g, "").length === 6 && !go.disabled) go.click(); };
    email.onkeydown = e => { if (e.key !== "Enter") return; e.preventDefault(); if (!pairBox.hidden) pCode.focus(); else if (passBox.hidden) { if (!send.hidden) send.click(); } else pass.focus(); };
    inBtn.onclick = () => busy(inBtn, async () => { if (!email.value.trim()) throw new Error("Gõ email trước nhé."); await Account.signIn(email.value, pass.value); pass.value = ""; await finish(); });
    pass.onkeydown = e => { if (e.key === "Enter") inBtn.click(); };
    forgot.onclick = () => busy(forgot, async () => {
      await Account.resetPassword(email.value); remember(email.value);
      say("Đã gửi thư đặt lại mật khẩu tới " + email.value.trim() + ". Mở thư trên máy này, bấm link, rồi gõ mật khẩu mới. Không muốn đổi mật khẩu? Chọn \u201cNhận link qua email\u201d để vào ngay.");
    });
    return { mode, drawTerms };
  }

  /* the "new password" dialog: after a reset link, or from the Account tab */
  function askNewPassword(title) {
    $("newPassTitle").textContent = title || "Đặt mật khẩu mới";
    $("newPass1").value = $("newPass2").value = ""; $("newPassErr").hidden = true;
    $("newPass").classList.add("on"); setTimeout(() => $("newPass1").focus(), 50);
  }
  $("newPassForm").onsubmit = async e => {
    e.preventDefault(); const er = $("newPassErr"), a = $("newPass1").value;
    if (a !== $("newPass2").value) { er.hidden = false; er.textContent = "Hai lần nhập chưa giống nhau."; return; }
    try { await Account.setPassword(a); $("newPass").classList.remove("on"); toast("Đã lưu mật khẩu mới."); }
    catch (x) { er.hidden = false; er.textContent = x.message; }
  };
  $("newPassClose").onclick = () => $("newPass").classList.remove("on");
  Account.onRecover(() => askNewPassword("Đặt mật khẩu mới cho tài khoản gia đình"));
  return { mount, askNewPassword };
})();
