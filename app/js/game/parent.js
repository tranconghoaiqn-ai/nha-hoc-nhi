"use strict";
/* Parent corner, behind the PIN: overview (children × games), one game at a time, children, settings. */
const Parent = (() => {
  let tab = "overview", gameId = CATALOG.GAMES[0].id;
  /* trusted: already unlocked by a parent's face or PIN on the who screen */
  async function open(trusted = false) {
    if (trusted !== true && !(await FaceUI.askParent("Góc phụ huynh", "Nhập mã PIN của bố mẹ"))) return false;
    show("parent"); setTab(tab); return true;
  }
  function setTab(t) {
    tab = t;
    for (const b of $("ptabs").children) b.classList.toggle("on", b.dataset.tab === t);
    for (const s of document.querySelectorAll("#parent .tab")) s.classList.toggle("on", s.id === "tab-" + t);
    ({ overview: drawOverview, games: drawGames, kids: drawKids, account: drawAccount, settings: drawSettings })[t]();
  }
  for (const b of $("ptabs").children) b.onclick = () => setTab(b.dataset.tab);

  /* Tổng quan: one card per child (fits a phone), the games the child has played first, then one line for the rest */
  function gameLine(g, s) {
    const row = el("div", "ov-game");
    const name = el("button", "link ov-gname", g.icon + " " + g.short); name.onclick = () => { gameId = g.id; setTab("games"); };
    const body = el("div", "ov-gbody");
    body.append(el("div", "c-label", s.label || "—"));
    const bar = el("div", "bar"), fill = el("i"); fill.style.width = Family.percent(s) + "%"; bar.append(fill); body.append(bar);
    body.append(el("div", "small muted", s.minutesToday + " phút hôm nay · " + s.minutesWeek + " phút/tuần" + (s.streak ? " · 🔥 " + s.streak : "") + " · cập nhật " + agoText(s.at)));
    if (s.weak.length) body.append(el("div", "small", "Còn yếu: " + s.weak.slice(0, 4).join(", ")));
    row.append(name, body);
    return row;
  }
  /* the children of this device are not in the account: another device cannot get them, so say it where parents look first */
  const GAP = { "signed-out": "Hồ sơ các bé chỉ đang nằm trên máy này. Đăng nhập tài khoản gia đình để máy khác cũng có và không mất khi hỏng máy.",
    terms: "Đã đăng nhập nhưng hồ sơ các bé chưa được gửi lên, vì ba mẹ chưa đồng ý chính sách quyền riêng tư." };
  function drawGap() {
    const g = Sync.gap(); $("ovGap").hidden = !g;
    if (g) $("ovGapText").textContent = GAP[g] || "Hồ sơ các bé chưa gửi lên được: " + Sync.lastErr;
  }
  $("ovGapGo").onclick = () => setTab("account");
  function drawOverview() {
    drawGap();
    const box = $("ovKids"), note = $("ovNote"); box.after(note); note.hidden = true; box.textContent = "";
    const rows = Family.overview(FAM, CATALOG.GAMES);
    if (!rows.length) { const add = el("button", "btn", "➕ Thêm bé"); add.onclick = () => { setTab("kids"); $("addKidBtn").click(); }; box.append(el("p", "muted", "Chưa có bé nào."), add); return; }
    for (const r of rows) {
      const card = el("div", "card ov-kid"); card.dataset.child = r.child.id;
      const head = el("div", "ov-head");
      const who = el("div", "ov-who"); who.append(el("span", "av", r.child.av), el("b", null, r.child.name));
      const nb = el("button", "btn small owl-btn", "🦉 Nhận xét"); nb.onclick = () => { head.after(note); SenseiUI.parentNote(r.child, note); note.scrollIntoView({ block: "nearest" }); };
      head.append(who, nb); card.append(head);
      card.append(el("div", "small muted", r.minutesToday + " phút hôm nay · " + r.minutesWeek + " phút trong 7 ngày · " +
        (r.child.limit ? "giới hạn " + r.child.limit + " phút/ngày" : "không giới hạn")));
      const played = [], fresh = [], off = [];
      r.games.forEach(x => { const g = x.game; if (!x.allowed) off.push(g); else if (x.s) played.push([g, x.s]); else fresh.push(g); });
      for (const [g, s] of played) card.append(gameLine(g, s));
      if (fresh.length) card.append(el("div", "small muted", "Chưa chơi: " + fresh.map(g => g.icon + " " + g.short).join(", ")));
      if (off.length) card.append(el("div", "small muted", "Không chơi: " + off.map(g => g.icon + " " + g.short).join(", ")));
      box.append(card);
    }
  }
  $("refreshBtn").onclick = async () => {
    const b = $("refreshBtn"); b.disabled = true; $("refreshNote").textContent = "Đang hỏi các game…";
    const res = await Link.refreshAll(); await Sync.now();
    const bad = CATALOG.GAMES.filter(g => res[g.id] < 0).map(g => g.short);
    $("refreshNote").textContent = bad.length ? "Chưa mở được: " + bad.join(", ") + ". Game đó đã được cài trên trang chưa?" : "Đã cập nhật.";
    b.disabled = false; if (tab === "overview") drawOverview(); else if (tab === "games") drawGames();
  };

  function drawGames() {
    const pick = $("gamePick"); pick.textContent = "";
    for (const g of CATALOG.GAMES) { const b = el("button", "chip" + (g.id === gameId ? " on" : ""), g.icon + " " + g.name); b.onclick = () => { gameId = g.id; drawGames(); }; pick.append(b); }
    const g = CATALOG.get(gameId);
    $("gameInfo").textContent = g.about + " " + g.ages + ".";
    const box = $("gameRows"); box.textContent = "";
    for (const r of Family.byGame(FAM, gameId)) {
      const row = el("div", "card krow" + (r.allowed ? "" : " dim")); row.dataset.child = r.child.id;
      const top = el("div", "row"); top.append(el("span", "av", r.child.av), el("b", null, r.child.name));
      if (!r.allowed) top.append(el("span", "small muted", "· chưa được chơi game này"));
      row.append(top);
      if (r.s) {
        row.append(el("div", "c-label", r.s.label || ""));
        const bar = el("div", "bar"), fill = el("i"); fill.style.width = Family.percent(r.s) + "%"; bar.append(fill); row.append(bar);
        row.append(el("div", "small muted", r.s.minutesToday + " phút hôm nay · " + r.s.minutesWeek + " phút/tuần" + (r.s.streak ? " · 🔥 " + r.s.streak + " ngày liền" : "") + " · cập nhật " + agoText(r.s.at)));
        if (r.s.weak.length) row.append(el("div", "small", "Còn yếu: " + r.s.weak.join(", ")));
        if (r.s.next) row.append(el("div", "small", "Bài tiếp theo: " + r.s.next));
      } else if (r.allowed) row.append(el("div", "small muted", "Chưa có dữ liệu. Bé chơi một lần hoặc bấm Lấy tiến độ mới ở Tổng quan."));
      if (r.allowed) { const go = el("button", "btn small", "Mở " + g.short + " cho " + r.child.name); go.onclick = () => { FAM.cur = r.child.id; save(); Play.open(g, r.child); }; row.append(go); }
      box.append(row);
    }
    if (!FAM.children.length) box.append(el("p", "muted", "Chưa có bé nào."));
  }

  function drawKids() {
    const box = $("kidRows"); box.textContent = ""; $("kidFormBox").hidden = true; $("kidFormBox").textContent = "";
    for (const c of FAM.children) {
      const row = el("div", "card krow"); row.dataset.child = c.id;
      const top = el("div", "row"); top.append(el("span", "av", c.av), el("b", null, c.name));
      row.append(top, el("div", "small muted", (Family.gamesOf(FAM, c, CATALOG.GAMES).map(g => g.short).join(", ") || "Chưa chọn trò chơi") + " · " + (c.limit ? c.limit + " phút/ngày" : "không giới hạn") +
        (c.age ? " · " + c.age + " tuổi" : "") + " · " + (c.faceAt ? "📷 đã nhớ khuôn mặt" : "chưa có khuôn mặt") + (c.kidPin ? " · có mã riêng" : "")));
      const btns = el("div", "row"), ed = el("button", "btn small", "Sửa"), del = el("button", "btn small danger", "Xoá");
      const fb = el("button", "btn small face-btn", c.faceAt ? "📷 Chụp lại khuôn mặt" : "📷 Dạy Cú nhận ra " + c.name);
      fb.onclick = () => { if (!FaceCam.supported()) { toast("Máy hoặc trình duyệt này không hỗ trợ camera."); return; } FaceUI.openEnroll(c, drawKids); };
      btns.append(fb);
      if (c.faceAt) { const ff = el("button", "btn small", "Xoá khuôn mặt"); ff.onclick = async () => { await FaceUI.forget(c); toast("Đã xoá khuôn mặt của " + c.name + "."); drawKids(); }; btns.append(ff); }
      if (c.kidPin) { const fk = el("button", "btn small", "Bỏ mã riêng"); fk.onclick = async () => { await Family.setKidPin(FAM, c.id, null); save(); drawKids(); }; btns.append(fk); }
      ed.onclick = () => { $("kidFormBox").hidden = false; Screens.childForm($("kidFormBox"), c, () => drawKids(), () => drawKids()); $("kidFormBox").scrollIntoView({ block: "nearest" }); };
      del.onclick = () => {
        if (!del.dataset.sure) {
          del.dataset.sure = "1"; del.textContent = "Bấm lần nữa để xoá " + c.name;
          row.append(el("p", "small err", "Xoá là mất hồ sơ, khuôn mặt và tiến độ của " + c.name + " trong các trò" + ", không lấy lại được. " + (Sync.enabled() ? "Các máy khác đang đồng bộ cũng mất hồ sơ này. " : "") + "Muốn giữ thì tải bản sao lưu ở Cài đặt trước."));
          return;
        }
        FaceStore.remove(c.id).catch(() => {}); PlayData.drop(gameStore, c.id); Family.removeChild(FAM, c.id); save();
        toast("Đã xoá hồ sơ và tiến độ của " + c.name + ". Riêng Cờ Nhí: xoá trong góc cha mẹ của Cờ Nhí.", 6000); drawKids();
      };
      btns.append(ed, del); row.append(btns); box.append(row);
    }
    $("addKidBtn").hidden = FAM.children.length >= Family.MAX_CHILDREN;
  }
  /* settings: how children get in, faces on this device, the family account for AI, who came in lately */
  const HOW = { face: "📷 khuôn mặt", tap: "👆 chạm ảnh", code: "🔢 mã riêng", parent: "🔒 bố mẹ mở" };
  function drawSettings() {
    for (const r of document.querySelectorAll("input[name=login]")) r.checked = r.value === FAM.login;
    const n = FAM.children.filter(c => c.faceAt).length;
    $("faceState").textContent = !FaceCam.supported() ? "Máy này không hỗ trợ camera cho trang web." :
      (FAM.faceConsent ? "Bố mẹ đã đồng ý ngày " + new Date(FAM.faceConsent.at).toLocaleDateString("vi-VN") + ". " : "Chưa có sự đồng ý của bố mẹ. ") +
      n + "/" + FAM.children.length + " bé đã có khuôn mặt." + (FAM.login === "face" && !n ? " Chưa bé nào có khuôn mặt: các bé cần ba mẹ mở cho mỗi lần vào. " : "");
    if (FaceCam.supported() && FAM.children.length && !n) { const go = el("button", "link", "📷 Dạy Cú nhận mặt các bé"); go.onclick = () => setTab("kids"); $("faceState").append(go); }
    $("faceWipe").hidden = !n && !FAM.faceConsent && !FAM.parents.some(p => p.faceAt);
    drawParentFaces();
    const log = $("loginLog"); log.textContent = "";
    for (const e of FAM.log.slice(-12).reverse()) { const c = Family.child(FAM, e.child); if (c) log.append(el("li", null, c.av + " " + c.name + " · " + HOW[e.how] + " · " + agoText(e.at))); }
    if (!log.children.length) log.append(el("li", "muted", "Chưa có."));
    drawTerms(); drawAccount();
  }
  for (const r of document.querySelectorAll("input[name=login]")) r.onchange = () => {
    if (r.value === "face" && !FAM.faceConsent) toast("Ba mẹ đồng ý ở bước dạy Cú khuôn mặt đầu tiên (thẻ Các bé). Đến lúc đó các bé cần ba mẹ mở cho.");
    FAM.login = r.value; save(); drawSettings();
  };
  /* parents' faces: add (name), teach, forget */
  function drawParentFaces() {
    const box = $("parentFaces"); box.textContent = "";
    for (const p of FAM.parents) {
      const row = el("div", "row");
      row.append(el("span", null, "👤 " + p.name + (p.faceAt ? " · đã có khuôn mặt" : " · chưa dạy Cú")));
      const teach = el("button", "btn small face-btn", p.faceAt ? "📷 Chụp lại" : "📷 Dạy Cú nhận ra " + p.name);
      teach.onclick = () => { if (!FaceCam.supported()) { toast("Máy hoặc trình duyệt này không hỗ trợ camera."); return; } FaceUI.openEnroll(p, drawSettings); };
      const del = el("button", "btn small", "Xoá");
      del.onclick = async () => { await FaceUI.forget(p); Family.removeParent(FAM, p.id); save(); drawSettings(); };
      row.append(teach, del); box.append(row);
    }
    if (FAM.parents.length < Family.MAX_PARENTS) {
      const f = el("form", "row"), name = el("input"); name.placeholder = "Ba, Mẹ, Bà…"; name.maxLength = 20; name.id = "parentName";
      const add = el("button", "btn small", "➕ Thêm"); add.type = "submit";
      f.onsubmit = e => { e.preventDefault(); const p = Family.addParent(FAM, name.value || (FAM.parents.length ? "Mẹ" : "Ba")); save(); drawSettings(); if (FaceCam.supported()) FaceUI.openEnroll(p, drawSettings); };
      f.append(name, add); box.append(f);
    }
  }
  $("faceWipe").onclick = async () => {
    const b = $("faceWipe");
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Bấm lần nữa để xoá hết"; return; }
    delete b.dataset.sure; b.textContent = "Xoá mọi khuôn mặt trên máy này";
    await FaceUI.forgetAll(); toast("Đã xoá mọi khuôn mặt và khoá mã hoá trên máy này."); drawSettings();
  };
  /* privacy policy agreement: set at the first PIN; families from before 0.4.0, or after a policy change, agree here */
  function drawTerms() {
    const ok = Family.agreed(FAM);
    $("termsState").textContent = ok ? "✅ Bố mẹ đã đồng ý chính sách ngày " + new Date(FAM.terms.at).toLocaleDateString("vi-VN") + "."
      : "Bố mẹ chưa đồng ý chính sách quyền riêng tư (bản " + Family.TERMS_V + "). Cần đồng ý trước khi đăng nhập tài khoản hay dùng AI.";
    $("termsAgainBox").hidden = ok; $("termsAgain").checked = false;
    if (!ok) $("termsAgainBox").closest("details").open = true; /* the one thing to do here: show it unfolded */
  }
  function agreeTerms() { Family.agree(FAM); save(); drawTerms(); drawAccount(); toast("Đã ghi nhận sự đồng ý."); }
  $("termsAgain").onchange = () => { if ($("termsAgain").checked) agreeTerms(); };
  $("syncTerms").onchange = () => { if ($("syncTerms").checked) { agreeTerms(); Sync.now(); } };
  let acctForm = null;
  /* signed in from the parent corner: this device starts syncing by itself, so another device can fetch the family */
  async function signedIn() {
    drawAccount(); toast("Đã đăng nhập.");
    if (await Sync.setEnabled(true)) toast("Đã đăng nhập và đồng bộ hồ sơ các bé.");
    drawAccount();
  }
  function drawAccount() {
    const u = Account.user;
    $("acctAuth").hidden = !!u; $("acctOut").hidden = !u; drawSync();
    if (!u && !acctForm && Account.can) acctForm = AuthUI.mount($("acctAuth"), "acct", { terms: { agreed: () => Family.agreed(FAM), agree: agreeTerms }, done: signedIn });
    if (acctForm) acctForm.drawTerms();
    $("acctWho").textContent = u ? "Đã đăng nhập: " + (u.email || "tài khoản gia đình") : "";
    $("aiOn").checked = FAM.ai !== false;
    $("keyBox").hidden = !u;
    if (u) drawKey();
    $("acctNote").textContent = !Account.can ? "Bản này chưa nối tài khoản." : u ? (!Family.agreed(FAM) ? "Cú chưa dùng AI: bố mẹ đánh dấu ô đồng ý chính sách ở trên trước." : FAM.ai === false ? "AI đang tắt: Cú dùng gợi ý có sẵn." : "Cú Sensei trả lời bằng AI khi có mạng.") : "Chưa đăng nhập: Cú dùng gợi ý có sẵn trên máy.";
  }
  const KEYERR = { "bad-key": "Khoá không đúng hoặc đã bị thu hồi.", "provider-off": "Nhà cung cấp này đang tắt.", "no-secret": "Máy chủ chưa đặt AI_KEYS_SECRET (xem hướng dẫn).",
    "check-failed": "Chưa kiểm tra được khoá, thử lại sau.", offline: "Không có mạng.", auth: "Cần đăng nhập lại." };
  async function drawKey() {
    const st = $("keyState"); st.textContent = "Đang xem…";
    try {
      const k = await Account.keyInfo();
      $("keyClear").hidden = !k.own;
      $("keyProvider").querySelector("[value=gemini]").disabled = !k.gemini;
      st.textContent = k.own ? "Đang dùng khoá riêng của gia đình: " + (k.provider === "gemini" ? "Gemini" : "Claude") + " …" + k.last4 + "."
        : k.canUseShared ? "Đang dùng khoá chung của người cài app." : "Chưa có khoá: Cú dùng gợi ý có sẵn cho tới khi bố mẹ thêm khoá.";
    } catch (e) { st.textContent = e.message === "offline" ? "Không có mạng." : "Chưa đọc được (máy chủ chưa cập nhật bản Cú Sensei mới?)."; }
  }
  $("keyForm").onsubmit = async e => {
    e.preventDefault(); const er = $("keyErr"); er.hidden = true;
    const key = $("keyInput").value.trim();
    try { await Account.setKey($("keyProvider").value, key); $("keyInput").value = ""; toast("Đã lưu khoá AI của gia đình."); drawKey(); }
    catch (x) { er.hidden = false; er.textContent = KEYERR[x.message] || "Chưa lưu được khoá."; }
  };
  $("keyClear").onclick = async () => { try { await Account.clearKey(); toast("Đã xoá khoá của gia đình."); } catch (e) {} drawKey(); };
  Account.onChange(() => { if (on("parent") && (tab === "settings" || tab === "account")) drawAccount(); });
  /* came back through the link in the mail on a device that has its family: say that it worked */
  let greeted = false;
  Account.onChange(u => { if (!u || greeted || Account.fromMail !== "login" || !FAM.children.length || on("welcome")) return; greeted = true; toast("Đã đăng nhập: " + (u.email || "tài khoản gia đình") + ".", 5000); });
  $("acctPassBtn").onclick = () => AuthUI.askNewPassword("Đổi mật khẩu tài khoản gia đình");
  $("acctOutBtn").onclick = async () => { await Account.signOut(); drawAccount(); };
  /* sync between devices: a switch on this device, its state, and a button */
  function drawSync() {
    const u = !!Account.user, ok = Family.agreed(FAM);
    $("syncTermsBox").hidden = !u || ok; $("syncTerms").checked = false; if (!u || !ok) closePair(); $("syncBox").hidden = !u || (!ok && !Sync.wanted());   /* already syncing: the switch and the delete button stay */
    $("syncOn").checked = Sync.enabled(); $("syncNow").hidden = !Sync.enabled(); $("syncWipe").hidden = !Sync.enabled() && !Sync.wanted();
    $("syncNote").textContent = Sync.status();
  }
  /* a code for another device: only worth giving once this device's children are on the server */
  function closePair() { $("pairBox").hidden = $("pairErr").hidden = true; $("pairCode").textContent = ""; }
  $("pairBtn").onclick = async () => {
    const b = $("pairBtn"), er = $("pairErr"); closePair(); b.disabled = true;
    try {
      if (!FAM.children.length) throw new Error("Máy này chưa có hồ sơ bé nào. Lấy mã trên máy đang có các bé nhé.");
      if (!(await Sync.setEnabled(true))) throw new Error(navigator.onLine ? Sync.lastErr || "Chưa gửi được hồ sơ các bé, thử lại nhé." : "Không có mạng.");
      const r = await Account.pairCode();
      $("pairMail").textContent = r.email; $("pairCode").textContent = r.code; $("pairBox").hidden = false; $("pairBox").scrollIntoView({ block: "nearest" });
    } catch (x) { er.textContent = x.message; er.hidden = false; }
    b.disabled = false; $("syncOn").checked = Sync.enabled(); $("syncNote").textContent = Sync.status();
  };
  $("pairClose").onclick = closePair;
  $("syncOn").onchange = async () => { const v = $("syncOn").checked; if (v && !Family.agreed(FAM)) { drawSync(); toast("Ba mẹ đánh dấu ô đồng ý chính sách ở trên trước nhé."); return; } const p = Sync.setEnabled(v); drawSync(); if (v && await p) toast("Đã đồng bộ hồ sơ các bé."); drawSync(); };
  $("syncWipe").onclick = async () => {
    const b = $("syncWipe");
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Bấm lần nữa để xoá trên máy chủ"; return; }
    delete b.dataset.sure; b.textContent = "Xoá bản đồng bộ trên máy chủ";
    try { await Sync.wipeCloud(); toast("Đã xoá bản trên máy chủ và tắt đồng bộ ở máy này. Hồ sơ trên máy vẫn còn."); } catch (e) { toast(e.message); }
    drawSync();
  };
  $("syncNow").onclick = async () => { $("syncNow").disabled = true; await Sync.now(); $("syncNow").disabled = false; drawSync(); };
  /* news from another device: redraw what is on screen, but never under a form the parent is filling in */
  /* the parent corner locks by itself: a tablet left open there must not be a child's way in. Longer while a parent waits
     for the sign-in mail or types a code on the other device */
  let touched = Date.now();
  for (const ev of ["pointerdown", "keydown", "input"]) addEventListener(ev, () => { touched = Date.now(); }, { capture: true, passive: true });
  function lockIfIdle() {
    if (!on("parent") || document.visibilityState !== "visible") return;   /* hidden: when it comes back, so the camera does not start unseen */
    const busy = !$("pairBox").hidden || !Account.user && $("acctStep2") && !$("acctStep2").hidden || document.querySelector(".overlay.on");
    if (Date.now() - touched < (busy ? 20 : 5) * 60000) return;
    for (const [id, b] of Object.entries(Nav.CLOSE)) if ($(id).classList.contains("on")) $(b).click();
    closePair(); closeImport(); leave(); toast("Góc phụ huynh đã tự khoá sau một lúc không dùng.");
  }
  setInterval(lockIfIdle, 20000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") lockIfIdle(); });
  const news = what => {
    if (on("parent")) {
      if (what === "data" && !(tab === "kids" && !$("kidFormBox").hidden)) setTab(tab); else if (tab === "account") drawSync(); else if (tab === "overview") drawGap();
    } else if (what === "data" && on("welcome") && FAM.pin && FAM.children.length) Screens.openWho();
    else if (what === "data" && on("who") && FAM.login === "tap") Screens.openWho();
  };
  Sync.onChange(news);
  onOther.push(() => { if (on("kid")) Screens.openKid(); else if (on("play") && Play.child && !Family.child(FAM, Play.child.id)) Play.leave(); else news("data"); });
  $("aiOn").onchange = () => { FAM.ai = $("aiOn").checked; save(); drawAccount(); };

  $("addKidBtn").onclick = () => { $("kidFormBox").hidden = false; Screens.childForm($("kidFormBox"), null, () => drawKids(), () => drawKids()); };

  $("pinChange").onsubmit = async e => {
    e.preventDefault();
    const a = $("pinNew1").value, b = $("pinNew2").value;
    if (!Family.validPin(a) || a !== b) { toast("Mã PIN gồm 4 chữ số, nhập giống nhau hai lần."); return; }
    if (await Family.pinTaken(FAM, a)) { toast("Mã này đang là mã riêng của một bé. Chọn mã khác nhé."); return; }
    await Family.setPin(FAM, a); save(); Pin.unlock(); $("pinNew1").value = $("pinNew2").value = ""; toast("Đã đổi mã PIN.");
  };
  $("exportBtn").onclick = exportBackup;
  $("importFile").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { askImport(await readBackup(f)); } catch (x) { toast("Tệp này không phải bản sao lưu của Nhà Học Nhí."); }
    e.target.value = "";
  };
  /* the file replaces the children here: say who comes and who goes, and keep a copy of what was here */
  let fileIn = null;
  function askImport(d) {
    const names = l => l.map(c => c.name).join(", ") || "chưa có bé nào", gone = FAM.children.filter(c => !d.children.some(x => x.id === c.id));
    fileIn = d;
    $("importSay").textContent = "Trong tệp: " + names(d.children) + ". " + (gone.length ? "Không có trong tệp nên sẽ mất: " + names(gone) + ". " : "") +
      (FAM.children.length ? "App tải về một bản sao lưu của máy này trước khi thay. " : "") + (Sync.enabled() ? "Máy đang đồng bộ, nên các máy khác cũng đổi theo. " : "") + (FAM.pin ? "Mã PIN hiện tại vẫn giữ." : "");
    $("importAsk").hidden = false; $("importAsk").scrollIntoView({ block: "nearest" });
  }
  const closeImport = () => { fileIn = null; $("importAsk").hidden = true; };
  $("importNo").onclick = closeImport;
  $("importGo").onclick = () => {
    const d = fileIn; closeImport(); if (!d) return;
    if (FAM.children.length) exportBackup();
    useBackup(d); toast("Đã khôi phục."); setTab("overview");
  };
  const leave = () => Screens.openWho();
  $("parentClose").onclick = leave; $("lockBtn").onclick = leave;
  /* the one "Ba mẹ" button: a parent's face or the PIN, then the parent menu (open for a child, parent corner, Ba mẹ chơi).
     With no child yet there is nothing to open for, so it goes straight to the parent corner */
  $("parentBtn").onclick = async () => {
    if (!(await FaceUI.askParent("Ba mẹ nhìn vào camera nhé", "Nhập mã PIN của bố mẹ"))) { if (on("who")) FaceUI.startLogin(); return; }
    FaceUI.quietParent();
    if (FAM.children.length) Screens.openUnlock(null); else open(true);
  };
  /* a device with a PIN and no child: the first screen's third choice */
  $("wcGrown").onclick = async () => { if (await FaceUI.askParent("Ba mẹ", "Nhập mã PIN của bố mẹ")) { FaceUI.quietParent(); Screens.openUnlock(null); } };
  /* Ba mẹ chơi: PIN, then pick a grown-up app */
  function grownPick() {
    const box = $("grownList"); box.textContent = "";
    for (const g of CATALOG.GROWN) {
      const b = document.createElement("button"); b.className = "grown-app"; b.dataset.grown = g.id;
      const i = logoPic(g, "gi");
      const t = document.createElement("span"); const n = document.createElement("b"); n.textContent = g.name;
      const a = document.createElement("small"); a.textContent = g.about; t.append(n, a);
      b.append(i, t);
      b.onclick = () => { $("grownPick").classList.remove("on"); Play.openParent(g.path); };
      box.append(b);
    }
    $("grownPick").classList.add("on");
  }
  $("grownClose").onclick = () => $("grownPick").classList.remove("on");
  /* no longer on screen (the Ba mẹ menu has it); kept as a direct way in for the game tests */
  $("grownBtn").onclick = async () => { if (await FaceUI.askParent("Ba mẹ chơi")) grownPick(); else if (on("who")) FaceUI.startLogin(); };
  $("grownClose").addEventListener("click", () => { if (on("who")) FaceUI.startLogin(); });
  return { open, setTab, lockIfIdle, set touched(t) { touched = t; }, drawOverview, grownPick };
})();
