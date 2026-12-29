"use strict";
/* Screens for the family: first visit, who is playing, and one child's page with their games. */
/* the logo of a game */
const logoPic = (g, cls) => { const im = el("img", cls); im.src = "art/logo-" + g.art + ".svg"; im.alt = ""; return im; };
const Screens = (() => {
  /* the child form, used on the first visit and in the parent corner. done(child) after saving. */
  function childForm(box, c, done, cancel) {
    box.textContent = "";
    const f = el("form", "stack child-form");
    const name = el("input"); name.maxLength = 20; name.placeholder = "Tên của bé"; name.required = true; name.autocomplete = "off"; name.id = "kfName"; name.value = c ? c.name : "";
    let av = c ? c.av : Family.AVATARS[FAM.children.length % Family.AVATARS.length];
    const avs = el("div", "av-pick");
    const drawAv = () => { avs.textContent = ""; for (const a of Family.AVATARS) { const b = el("button", "av-btn" + (a === av ? " on" : ""), a); b.type = "button"; b.onclick = () => { av = a; drawAv(); }; avs.append(b); } };
    drawAv();
    const games = el("div", "game-checks");
    for (const g of CATALOG.GAMES) {
      const l = el("label", "check"), cb = el("input"); cb.type = "checkbox"; cb.value = g.id; cb.checked = c ? c.games.includes(g.id) : !g.optIn;
      l.append(cb, logoPic(g, "gi"), el("span", null, g.name)); games.append(l);
    }
    const age = el("select"); age.id = "kfAge";
    age.append(Object.assign(el("option", null, "Tuổi (không bắt buộc)"), { value: "" }));
    for (const a of Family.AGES) { const o = el("option", null, a + " tuổi"); o.value = a; age.append(o); }
    age.value = c && c.age ? String(c.age) : "";
    /* a new child: the age switches the games for older children off, until the parent picks games by hand */
    let picked = !!c; games.addEventListener("change", () => { picked = true; });
    age.addEventListener("change", () => { if (picked) return; const a = Number(age.value) && Math.max(4, Number(age.value)); /* the easiest games say 4: a child of 3 gets those */ for (const i of games.querySelectorAll("input")) { const g = CATALOG.get(i.value); i.checked = !g.optIn && !(a && a < parseInt(g.ages, 10)); } });
    const code = el("input"); code.id = "kfCode"; code.inputMode = "numeric"; code.maxLength = 4; code.autocomplete = "off"; code.pattern = "[0-9]{4}";
    code.placeholder = c && c.kidPin ? "Đã có mã (gõ mã mới để đổi, để trống là giữ)" : "Mã riêng của bé, 4 số (không bắt buộc)";
    const lim = el("select"); lim.id = "kfLimit";
    for (const m of Family.LIMITS) { const o = el("option", null, m ? m + " phút mỗi ngày" : "Không giới hạn"); o.value = m; lim.append(o); }
    lim.value = String(c ? c.limit : 30);
    const err = el("p", "err small"); err.hidden = true;
    const row = el("div", "row"), ok = el("button", "btn primary", c ? "Lưu" : "Thêm bé"); ok.type = "submit"; row.append(ok);
    if (cancel) { const no = el("button", "btn", "Huỷ"); no.type = "button"; no.onclick = cancel; row.append(no); }
    f.append(name, age, el("p", "small muted", "Ảnh đại diện"), avs, el("p", "small muted", "Trò chơi bé được chơi"), games, el("p", "small muted", "Giờ chơi mỗi ngày"), lim,
      el("p", "small muted", "Mã riêng: bé gõ khi camera chưa nhận ra, mỗi bé một mã khác nhau. Cú Sensei biết tuổi để nói cho hợp, không biết tên."), code, err, row);
    f.onsubmit = async e => {
      e.preventDefault();
      const data = { name: name.value, av, games: [...games.querySelectorAll("input:checked")].map(i => i.value), limit: Number(lim.value), age: age.value ? Number(age.value) : null };
      if (code.value && !Family.validPin(code.value)) { err.hidden = false; err.textContent = "Mã riêng gồm đúng 4 chữ số."; return; }
      if (code.value && (await Family.pinTaken(FAM, code.value, c && c.id) || await Family.checkPin(FAM, code.value))) { err.hidden = false; err.textContent = "Mã này đã dùng rồi (của bé khác hoặc PIN ba mẹ). Chọn mã khác nhé."; return; }
      try {
        const saved = c ? Family.updateChild(FAM, c.id, data) : Family.addChild(FAM, data);
        if (code.value) await Family.setKidPin(FAM, saved.id, code.value);
        save(); done(saved);
      }
      catch (x) { err.hidden = false; err.textContent = { name: "Nhập tên của bé nhé.", full: "Đã đủ " + Family.MAX_CHILDREN + " bé.", duplicate: "Đã có bé tên này rồi. Mỗi bé chỉ một hồ sơ nhé." }[x.message] || "Chưa lưu được."; }
    };
    box.append(f);
    return f;
  }

  /* first screen of a device with no family yet: ask first whether the family already uses the app elsewhere.
     A device that has a PIN but no child (set up once and left there) asks the same, so nobody is stuck in the "add a child" form */
  let wStep = "choose";
  function openWelcome(step) {
    show("welcome");
    if (step) wStep = step;
    const has = !!FAM.pin;
    if (!Account.can && (wStep === "join" || !has)) wStep = has ? "choose" : "pin";
    if (has && wStep === "pin") wStep = "kid"; else if (!has && wStep === "kid") wStep = "pin";
    $("wcAsk").textContent = has ? "Máy này đã có mã PIN nhưng chưa có hồ sơ bé nào." : "Nhà mình đã dùng Nhà Học Nhí chưa?";
    $("wcNewT").textContent = has ? "Thêm bé đầu tiên" : "Nhà mình mới dùng lần đầu";
    $("wcNewS").textContent = has ? "Tạo hồ sơ mới trên máy này: tên, tuổi, các trò được chơi." : "Đặt mã PIN cho ba mẹ rồi thêm bé. Mất chừng một phút.";
    $("wcGrown").hidden = !has; $("wcJoin").hidden = !Account.can;
    $("welcomeChoose").hidden = wStep !== "choose";
    $("welcomePin").hidden = wStep !== "pin";
    $("welcomeJoin").hidden = wStep !== "join";
    $("pinBack").hidden = !Account.can;
    $("welcomeKid").hidden = wStep !== "kid";
    if (wStep === "kid") childForm($("welcomeForm"), null, c => { FAM.cur = c.id; Family.logIn(FAM, c.id, "parent"); save(); $("welcomeForm").textContent = ""; openKid(); });   /* the parent is right here: the child can play at once */
    else if (wStep === "join") drawJoin();
  }
  $("wcNew").onclick = () => openWelcome("pin");
  $("wcJoin").onclick = () => openWelcome("join");
  $("pinBack").onclick = $("joinBack").onclick = $("kidStepBack").onclick = () => { $("joinFail").hidden = $("joinEmpty").hidden = true; openWelcome("choose"); };
  $("joinFresh").onclick = () => openWelcome("pin");
  /* a new device of a family that already syncs: sign in (a code by email, or the password), then bring the children,
     PIN and settings here. Already signed in (Cờ Nhí on this browser shares the sign-in): one button. */
  let joinForm = null, fetched = false, waitT = 0;
  /* the account has no children yet: keep looking while that is on screen, they show up here as soon as the other device sends them */
  function waitForFamily() {
    clearInterval(waitT);
    waitT = setInterval(async () => {
      if (!on("welcome") || $("welcomeJoin").hidden || $("joinEmpty").hidden || !Account.user) { clearInterval(waitT); return; }
      if (document.visibilityState !== "visible" || $("joinFetch").disabled) return;
      try { if (await Sync.join() && on("welcome")) { clearInterval(waitT); toast("Đã lấy hồ sơ " + FAM.children.length + " bé về máy này."); openWho(); } } catch (e) {}
    }, 8000);
  }
  function drawJoin() {
    const u = Account.user;
    $("joinSigned").hidden = !u; $("joinAuth").hidden = !!u;
    $("joinWho").textContent = u ? "Đang đăng nhập: " + (u.email || "tài khoản gia đình") + "." : "";
    if (!u) $("joinEmpty").hidden = true;
    if (!u && !joinForm) joinForm = AuthUI.mount($("joinAuth"), "join", { done: fetchFamily });
  }
  async function fetchFamily() {
    const er = $("joinFail"), b = $("joinFetch"); er.hidden = true; $("joinEmpty").hidden = true; b.disabled = true;
    try {
      if (await Sync.join()) { toast("Đã lấy hồ sơ " + FAM.children.length + " bé về máy này."); openWho(); }
      else { drawJoin(); $("joinEmpty").hidden = false; $("joinEmptyWho").textContent = Account.user ? Account.user.email || "" : ""; waitForFamily(); }
    } catch (x) { drawJoin(); er.hidden = false; er.textContent = x.message === "auth" ? "Chưa đăng nhập được, thử lại nhé." : x.message; }
    b.disabled = false;
  }
  /* back from a mail link that no longer works: a device with no family goes straight to where a new mail is sent */
  function linkFailed(text) {
    if (FAM.children.length) { toast(text, 7000); return; }
    openWelcome("join"); $("joinFail").hidden = false; $("joinFail").textContent = text;
  }
  $("joinFetch").onclick = fetchFamily;
  $("joinRetry").onclick = fetchFamily;
  $("joinOther").onclick = async () => { await Account.signOut(); $("joinEmpty").hidden = true; drawJoin(); };
  Account.onChange(u => {
    if (!on("welcome") || FAM.children.length) return;
    /* came back from the link in the mail: bring the family at once; signed in by Cờ Nhí here: offer it */
    if (u && Account.fromMail === "login" && !fetched) { fetched = true; openWelcome("join"); fetchFamily(); }
    else if (u && wStep === "choose") openWelcome("join");
    else if (!$("welcomeJoin").hidden) drawJoin();
  });
  $("pinForm").onsubmit = async e => {
    e.preventDefault();
    const a = $("pin1").value, b = $("pin2").value, err = $("pinErr");
    if (!Family.validPin(a)) { err.hidden = false; err.textContent = "Mã PIN gồm đúng 4 chữ số."; return; }
    if (a !== b) { err.hidden = false; err.textContent = "Hai lần nhập chưa giống nhau."; return; }
    if (!$("termsOk").checked) { err.hidden = false; err.textContent = "Bố mẹ đánh dấu đồng ý với chính sách quyền riêng tư trước nhé."; return; }
    Family.agree(FAM); $("termsOk").checked = false;
    await Family.setPin(FAM, a); save(); err.hidden = true; $("pin1").value = $("pin2").value = "";
    openWelcome("kid");
  };

  function openWho() {
    if (!FAM.pin || !FAM.children.length) return openWelcome("choose");
    show("who");
    /* with the camera on (login "face") children do not pick a profile: no pictures to tap here */
    const box = $("whoList"); box.textContent = "";
    box.hidden = FAM.login !== "tap";
    if (FAM.login === "tap") for (const c of FAM.children) box.append(card(c, async () => { if (await FaceUI.tap(c)) openKid(); }));
    $("whoEmpty").hidden = FAM.children.length > 0;
    $("whoHint").textContent = "";
    $("unlock").classList.remove("on");
    FaceUI.startLogin();
  }
  function card(c, onPick) {
    const b = el("button", "who-card"), left = Family.remaining(FAM, c.id);
    b.dataset.child = c.id;
    b.append(el("span", "av", c.av), el("span", "nm", c.name), el("span", "st small", left === Infinity ? "" : left > 0 ? minutesText(left) : "Hết giờ hôm nay"));
    b.onclick = onPick;
    return b;
  }
  /* the parent menu: opened by a parent's face (name) or after the PIN (null). Closes by itself after a minute */
  let unlockT = 0;
  function openUnlock(name) {
    const box = $("unlockKids"); box.textContent = "";
    for (const c of FAM.children) box.append(card(c, () => { closeUnlock(false); FAM.cur = c.id; Family.logIn(FAM, c.id, "parent"); save(); openKid(); }));
    $("unlockTitle").textContent = name ? "Chào " + name + " 👋" : FAM.children.length ? "Ba mẹ mở cho bé" : "Ba mẹ muốn làm gì?";
    $("unlockHint").hidden = !FAM.children.length;
    $("unlock").classList.add("on");
    clearTimeout(unlockT); unlockT = setTimeout(() => { if ($("unlock").classList.contains("on")) closeUnlock(true); }, 60000);
  }
  function closeUnlock(again) { clearTimeout(unlockT); $("unlock").classList.remove("on"); if (again && on("who")) FaceUI.startLogin(); }
  $("unlockClose").onclick = () => closeUnlock(true);
  $("unlockParent").onclick = () => { closeUnlock(false); Parent.open(true); };
  $("unlockGrown").onclick = () => { closeUnlock(false); Parent.grownPick(); };

  function hello(c) {
    const h = new Date().getHours(), part = h < 11 ? "buổi sáng" : h < 14 ? "buổi trưa" : h < 18 ? "buổi chiều" : "buổi tối";
    /* the same game as the "Chơi tiếp" button under it */
    const p = Sensei.pick(Sensei.context(FAM, c, CATALOG.GAMES)), s = p && Family.summary(FAM, p.id, c.id);
    return "Chào " + c.name + ", chúc con " + part + " vui vẻ! " + (p ? "Hôm nay thử " + CATALOG.get(p.id).short + " nhé" + (s && s.next ? ": " + s.next : ".") : "Con muốn chơi gì nào?");
  }
  function ring(p) {
    const r = el("div", "ring"); r.style.setProperty("--p", p); r.append(el("span", null, p + "%")); return r;
  }
  function openKid() {
    const c = kid(); if (!c) return openWho();
    show("kid");
    $("kidAv").textContent = c.av; $("kidName").textContent = c.name;
    const left = Family.remaining(FAM, c.id);
    $("kidClock").textContent = left === Infinity ? "" : left > 0 ? "⏱ " + minutesText(left) : "⏰ Hết giờ hôm nay"; $("kidClock").hidden = left === Infinity;
    $("kidHello").textContent = hello(c);
    SenseiUI.render(c);
    const box = $("kidGames"); box.textContent = "";
    const list = Family.gamesOf(FAM, c, CATALOG.GAMES);
    for (const g of list) {
      const s = Family.summary(FAM, g.id, c.id);
      const b = el("button", "game-tile"); b.dataset.game = g.id; b.style.setProperty("--c", g.color);
      const head = el("div", "gt-head"); head.append(logoPic(g, "gt-icon"), el("span", "gt-name", g.name));
      const body = el("div", "gt-body");
      body.append(ring(Family.percent(s)));
      const info = el("div", "gt-info");
      info.append(el("div", "gt-label", s ? s.label || "" : "Chưa chơi lần nào"));
      if (s && s.streak) info.append(el("div", "small", "🔥 " + s.streak + " ngày liền"));
      info.append(el("div", "small muted", s && s.next ? s.next : g.about));
      body.append(info);
      b.append(head, body);
      b.onclick = () => Play.open(g, c);
      box.append(b);
    }
    $("kidNone").hidden = list.length > 0;
  }
  $("kidBack").onclick = () => { FAM.cur = null; save(); openWho(); };
  return { linkFailed, get step() { return wStep; }, openWelcome, openWho, openKid, childForm, openUnlock, closeUnlock };
})();
