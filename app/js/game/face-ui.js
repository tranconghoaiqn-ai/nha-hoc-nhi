"use strict";
/* Face sign-in.
   Who-is-learning screen (login "face", the default): the camera opens by itself and a child gets in only by being
   recognised; children cannot pick a profile by tapping. A parent's face (taught in the parent corner) opens the parent
   menu without the PIN. If the owl cannot tell: "Nhờ ba mẹ mở" (PIN, then the parent picks the child) or the child's own
   code. After 60 s without a match the camera rests until someone taps the owl. A face it does not know gets no profile.
   login "tap": the parent switched the camera off; children tap their picture.
   Parent corner: enrol a child or a parent (5 shots, parent consent first), check the face is not someone else's, delete. */
const FaceUI = (() => {
  const video = $("faceVideo");
  let loop = 0, gen = 0, enrolled = {}, quietParentUntil = 0;
  const people = () => FAM.children.map(c => c.id).concat(FAM.parents.map(p => p.id));
  const enrolledAny = () => FAM.children.some(c => c.faceAt) || FAM.parents.some(p => p.faceAt);
  const enabled = () => FAM.login === "face" && !!FAM.faceConsent && enrolledAny() && FaceCam.supported();
  const say = (t, cls) => { const s = $("faceSay"); s.textContent = t; s.className = "face-say " + (cls || ""); };

  /* ---------- sign-in on the who screen ---------- */
  function startLogin() {
    stopLogin();
    const face = FAM.login === "face";
    $("faceBox").hidden = !face; $("kidHelp").hidden = !face || !FAM.children.length;
    $("faceSetup").hidden = true;
    $("kidCode").hidden = !face || !FAM.children.some(c => c.kidPin);
    if (!face) return;
    if (!enabled()) {
      $("faceStart").hidden = true; $("faceLive").hidden = false; $("faceCam").hidden = true; $("faceRetry").hidden = true;
      if (!FaceCam.supported()) say("Máy này chưa mở được camera. Con nhờ ba mẹ mở cho nhé.", "warn");
      else { say(""); $("faceSetup").hidden = false; }
      return;
    }
    scan();
  }
  async function scan() {
    stopLogin();
    if (!enabled() || !on("who")) return;
    const my = ++gen;
    $("faceStart").hidden = true; $("faceLive").hidden = false; $("faceCam").hidden = false;
    $("faceRetry").hidden = true; say("Con nhìn vào Cú Sensei nhé…");
    try {
      enrolled = await FaceStore.all(people());
      if (!Object.keys(enrolled).length) { if (my === gen) { $("faceCam").hidden = true; say(""); $("faceSetup").hidden = false; } return; }
      await FaceCam.load();
      if (my !== gen || !on("who")) return;
      await FaceCam.start(video);
    } catch (e) {
      if (my !== gen) return;
      $("faceCam").hidden = true;
      say(e && e.name === "NotAllowedError" ? "Chưa được dùng camera. Con nhờ ba mẹ mở cho nhé." : "Camera chưa sẵn sàng. Thử lại, hoặc nhờ ba mẹ mở cho con nhé.", "warn");
      $("faceRetry").hidden = false; return;
    }
    const vote = Faces.Vote(), t0 = Date.now();
    const step = async () => {
      if (my !== gen || !on("who") || document.querySelector(".overlay.on")) return my === gen && on("who") ? (loop = setTimeout(step, 400)) : stopLogin();
      let r = null;
      try { r = await FaceCam.read(video); } catch (e) {}
      if (my !== gen) return;
      let v;
      if (!r || !r.count) { v = vote.push(null); say("Con nhìn vào Cú Sensei nhé…"); }
      else if (r.count > 1) { v = vote.push(null); say("Từng bạn một nhé! Mỗi lần một khuôn mặt thôi."); }
      else if (r.small) { v = vote.push(null); say("Con lại gần thêm một chút nào."); }
      else v = vote.push(Faces.decide(r.desc, enrolled));
      if (v.state === "known") {
        if (!Family.isParentId(v.id)) return welcome(v.id);
        if (Date.now() >= quietParentUntil) return welcomeParent(v.id);
        const p = Family.parent(FAM, v.id); say("Chào " + (p ? p.name : "ba mẹ") + "! Cú đang chờ các bé.", "ok"); vote.reset();
      }
      if (v.state === "almost") say("Ồ, hình như Cú biết con…", "warm");
      if (v.state === "stranger") { say("Cú chưa biết bạn này. Nhờ ba mẹ thêm con trong Góc phụ huynh nhé.", "warn"); vote.reset(); }
      if (Date.now() - t0 > 60000) { rest("Cú nghỉ mắt một chút. Chạm vào Cú để Cú nhìn lại nhé."); return; }
      loop = setTimeout(step, 200);
    };
    step();
  }
  /* the camera rests; the owl button wakes it */
  function rest(msg) { stopLogin(); $("faceLive").hidden = true; $("faceStart").hidden = false; $("faceStartSay").textContent = msg; }
  function stopLogin() { gen++; clearTimeout(loop); FaceCam.stop(); try { video.srcObject = null; } catch (e) {} }
  function welcome(id) {
    stopLogin();
    const c = Family.child(FAM, id); if (!c) return;
    say("Chào " + c.name + "! 🦉", "ok");
    FAM.cur = id; Family.logIn(FAM, id, "face"); save();
    setTimeout(() => { if (on("who")) Screens.openKid(); }, 700);
  }
  /* a parent's face: the parent menu, no PIN. Their face is then ignored for a while, so closing the menu does not reopen it */
  function welcomeParent(id) {
    stopLogin();
    const p = Family.parent(FAM, id);
    quietParentUntil = Date.now() + 90000;
    say("Chào " + (p ? p.name : "ba mẹ") + "! 👋", "ok");
    Screens.openUnlock(p ? p.name : "ba mẹ");
  }
  const quietParent = () => { quietParentUntil = Date.now() + 90000; };

  /* ---------- a grown-up step (parent corner, "Ba mẹ chơi", opening for a child, more time):
     the camera looks for a parent's face first; the PIN is the fallback ("Nhập PIN", or after 15 s) ---------- */
  const pv = $("psVideo");
  let pgen = 0, pdone = null;
  const psay = t => { $("psSay").textContent = t; };
  const parentReady = () => !!FAM.faceConsent && FAM.parents.some(p => p.faceAt) && FaceCam.supported();
  /* resolves true (a parent's face), false (use the PIN) or null (cancelled) */
  function parentCheck(title) {
    if (!parentReady()) return Promise.resolve(false);
    return new Promise(async res => {
      const my = ++pgen;
      pdone = v => { if (my !== pgen) return; pgen++; FaceCam.stop(); try { pv.srcObject = null; } catch (e) {} $("parentScan").classList.remove("on"); pdone = null; res(v); };
      $("psTitle").textContent = title || "Ba mẹ nhìn vào camera nhé"; psay("Đang mở camera…");
      $("parentScan").classList.add("on");
      let all;
      try {
        all = await FaceStore.all(people());
        if (!Object.keys(all).some(Family.isParentId)) return pdone && pdone(false);
        await FaceCam.load(); if (my !== pgen) return;
        await FaceCam.start(pv);
      } catch (e) { return my === pgen && pdone && pdone(false); }
      const vote = Faces.Vote(), t0 = Date.now();
      psay("Ba mẹ nhìn vào camera nhé…");
      const step = async () => {
        if (my !== pgen) return;
        let r = null; try { r = await FaceCam.read(pv); } catch (e) {}
        if (my !== pgen) return;
        let v;
        if (!r || !r.count) v = vote.push(null);
        else if (r.count > 1) { v = vote.push(null); psay("Mỗi lần một người thôi nhé."); }
        else if (r.small) { v = vote.push(null); psay("Lại gần thêm một chút."); }
        else v = vote.push(Faces.decide(r.desc, all));
        if (v.state === "known") {
          if (Family.isParentId(v.id)) { const p = Family.parent(FAM, v.id); toast("Chào " + (p ? p.name : "ba mẹ") + " 👋"); return pdone(true); }
          psay("Phần này dành cho ba mẹ. Ba mẹ nhìn vào camera, hoặc nhập PIN nhé."); vote.reset();
        }
        if (v.state === "stranger") { psay("Cú chưa nhận ra. Nhìn thẳng vào camera, hoặc nhập PIN."); vote.reset(); }
        if (Date.now() - t0 > 15000) return pdone(false);
        setTimeout(step, 200);
      };
      step();
    });
  }
  $("psPin").onclick = () => pdone && pdone(false);
  $("psClose").onclick = () => pdone && pdone(null);
  /* a parent's face, else the PIN; true when a grown-up is here */
  async function askParent(title, pinTitle) {
    const f = await parentCheck(title);
    if (f === null) return false;
    if (f) return true;
    const ok = await Pin.ask(pinTitle || title || undefined);
    /* the tip about parents' faces: at most once a week, so it does not keep covering the games */
    let last = 0; try { last = Number(localStorage.getItem("nhaHocNhi.faceTip")) || 0; } catch (e) {}
    if (ok && FAM.pin && FaceCam.supported() && !FAM.parents.some(p => p.faceAt) && Date.now() - last > 7 * 864e5) {
      try { localStorage.setItem("nhaHocNhi.faceTip", String(Date.now())); } catch (e) {}
      toast("Mẹo: dạy Cú khuôn mặt ba mẹ (Cài đặt → Khuôn mặt ba mẹ), lần sau chỉ cần nhìn camera, khỏi nhập PIN.");
    }
    return ok;
  }
  $("faceStart").onclick = () => scan();
  /* no face learnt yet: one button takes a parent to the children tab, where each child's "teach Cú" button is */
  $("faceSetupBtn").onclick = async () => { stopLogin(); if (await Parent.open()) Parent.setTab("kids"); else startLogin(); };
  /* not now: a parent lets the children tap their picture; the camera can be switched on again in Cài đặt */
  $("faceLater").onclick = async () => {
    stopLogin();
    if (!(await askParent("Cho bé chạm ảnh", "Nhập mã PIN của bố mẹ"))) return startLogin();
    FAM.login = "tap"; save(); Screens.openWho(); toast("Các bé chạm vào ảnh của mình để vào. Muốn dùng camera: Góc phụ huynh → Cài đặt.", 5000);
  };
  $("faceRetry").onclick = () => scan();
  /* "Nhờ ba mẹ mở": the PIN, then the parent picks the child */
  $("kidHelp").onclick = async () => {
    stopLogin();
    if (await askParent("Ba mẹ mở cho bé", "Ba mẹ nhập PIN để mở cho bé")) { quietParent(); Screens.openUnlock(null); } else startLogin();
  };
  /* the child's own code: it says which child it is (codes are unique) */
  $("kidCode").onclick = async () => {
    stopLogin();
    let id = null;
    const ok = await Pin.ask("Con nhập mã riêng của con", async p => !!(id = await Family.kidByPin(FAM, p)));
    if (!ok || !id) return startLogin();
    FAM.cur = id; Family.logIn(FAM, id, "code"); save(); Screens.openKid();
  };
  /* a grown-up heading for the parent corner or "Ba mẹ chơi" closes the camera first */
  for (const b of ["parentBtn", "grownBtn"]) $(b).addEventListener("click", () => { if (on("who")) { stopLogin(); quietParent(); } }, true);

  /* camera switched off by the parent (login "tap"): a tap on the picture goes straight in; a child with a code of their
     own types it, so a sibling does not use up their time */
  async function tap(c, how = "tap") {
    stopLogin();
    if (c.kidPin && !(await Pin.ask("Mã riêng của " + c.name, p => Family.checkKidPin(FAM, c.id, p), c.id))) return false;
    FAM.cur = c.id; Family.logIn(FAM, c.id, how); save();
    return true;
  }

  /* ---------- enrolment, from the parent corner ---------- */
  const PROMPTS = ["Nhìn thẳng vào Cú nào", "Nghiêng đầu sang trái một chút", "Nghiêng đầu sang phải một chút", "Cười thật tươi nào", "Nhìn thẳng lần nữa"];
  let enrollChild = null, egen = 0;
  const ev = $("enrollVideo");
  function openEnroll(c, done) {
    enrollChild = { c, done };
    $("faceEnroll").classList.add("on");
    $("enrollTitle").textContent = "Khuôn mặt của " + c.name;
    $("enrollConsent").hidden = !!FAM.faceConsent; $("enrollCam").hidden = !FAM.faceConsent;
    $("consentOk").checked = false; $("enrollMsg").textContent = ""; $("enrollDup").hidden = true;
    drawDots(0);
    if (FAM.faceConsent) camOn();
  }
  $("consentGo").onclick = () => {
    if (!$("consentOk").checked) { $("consentErr").hidden = false; return; }
    $("consentErr").hidden = true; FAM.faceConsent = { at: Date.now() }; save();
    $("enrollConsent").hidden = true; $("enrollCam").hidden = false; camOn();
  };
  function drawDots(n) { const d = $("enrollDots"); d.textContent = ""; for (let i = 0; i < Faces.SAMPLES; i++) d.append(el("i", i < n ? "on" : "")); }
  async function camOn() {
    $("enrollStart").disabled = true; $("enrollMsg").textContent = "Đang mở camera…";
    try { await FaceCam.load(); await FaceCam.start(ev); $("enrollMsg").textContent = (Family.isParentId(enrollChild && enrollChild.c.id) ? "Ba mẹ ngồi trước máy" : "Cho bé ngồi trước máy") + ", đủ sáng, rồi bấm Bắt đầu."; $("enrollStart").disabled = false; }
    catch (e) { $("enrollMsg").textContent = e && e.name === "NotAllowedError" ? "Trình duyệt chưa cho dùng camera. Bật quyền camera cho trang này rồi thử lại." : "Không mở được camera hoặc mô hình nhận diện (" + (e && e.message || e) + ")."; }
  }
  /* takes SAMPLES good shots, each a little different from the one before */
  async function capture() {
    const my = ++egen, shots = [];
    $("enrollStart").disabled = true; $("enrollDup").hidden = true; drawDots(0);
    const t0 = Date.now();
    while (shots.length < Faces.SAMPLES && my === egen) {
      $("enrollMsg").textContent = PROMPTS[shots.length] + " (" + (shots.length + 1) + "/" + Faces.SAMPLES + ")";
      let r = null; try { r = await FaceCam.read(ev); } catch (e) {}
      if (r && r.desc && (!shots.length || Faces.distance(r.desc, shots[shots.length - 1]) > 0.04)) { shots.push(r.desc); drawDots(shots.length); await new Promise(x => setTimeout(x, 600)); }
      else if (r && r.count > 1) $("enrollMsg").textContent = "Chỉ một bé trước camera thôi nhé.";
      else await new Promise(x => setTimeout(x, 150));
      if (Date.now() - t0 > 40000) { $("enrollMsg").textContent = "Chưa chụp đủ. Thêm ánh sáng, cho bé lại gần rồi thử lại."; $("enrollStart").disabled = false; return null; }
    }
    if (my !== egen) return null;
    if (!Faces.consistent(shots)) { $("enrollMsg").textContent = "Các ảnh không giống cùng một bạn (có người khác vào khung hình?). Thử lại nhé."; $("enrollStart").disabled = false; return null; }
    return shots;
  }
  async function enroll(force) {
    const { c } = enrollChild;
    const shots = enrollChild.shots && force ? enrollChild.shots : await capture();
    if (!shots) return;
    enrollChild.shots = shots;
    const others = await FaceStore.all(people());
    const dup = Faces.duplicateOf(shots, others, c.id);
    if (dup && !force) {
      const o = Family.child(FAM, dup);
      $("enrollDupText").textContent = "Khuôn mặt này rất giống hồ sơ " + (o ? o.av + " " + o.name : "khác") + ". Mỗi bé chỉ nên có một hồ sơ, để tiến độ không bị chia đôi. Nếu là cùng một bé, hãy huỷ và dùng hồ sơ cũ. Nếu là hai bé khác nhau (ví dụ sinh đôi), có thể vẫn lưu, nhưng Cú sẽ hay hỏi lại khi nhận diện.";
      $("enrollDup").hidden = false; $("enrollMsg").textContent = ""; $("enrollStart").disabled = false;
      return;
    }
    await FaceStore.put(c.id, Faces.merge(others[c.id] || [], shots));
    c.faceAt = Date.now(); save();
    $("enrollMsg").textContent = "Xong! Cú Sensei đã nhớ " + c.name + ".";
    toast("Đã lưu khuôn mặt của " + c.name + " trên máy này.");
    setTimeout(closeEnroll, 900);
  }
  $("enrollStart").onclick = () => enroll(false);
  $("enrollForce").onclick = () => { $("enrollDup").hidden = true; enroll(true); };
  function closeEnroll() {
    egen++; FaceCam.stop(); try { ev.srcObject = null; } catch (e) {}
    $("faceEnroll").classList.remove("on");
    const d = enrollChild && enrollChild.done; enrollChild = null; if (d) d();
  }
  $("enrollClose").onclick = closeEnroll; $("enrollCancel2").onclick = closeEnroll;

  async function forget(c) { await FaceStore.remove(c.id); c.faceAt = 0; save(); }
  async function forgetAll() { await FaceStore.wipe(); for (const c of FAM.children) c.faceAt = 0; for (const p of FAM.parents) p.faceAt = 0; FAM.faceConsent = null; save(); }

  /* after the tablet sat dark for a while, ask again who is learning (a sibling may have picked it up) */
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); if (on("who")) stopLogin(); return; }
    const away = Date.now() - hiddenAt;
    if (FAM.login !== "tap" && hiddenAt && away > 3 * 60000 && (on("kid") || on("play"))) { if (on("play")) Play.leave(); FAM.cur = null; save(); Screens.openWho(); }
    else if (on("who")) startLogin();
  });
  return { startLogin, scan, stopLogin, tap, openEnroll, closeEnroll, forget, forgetAll, enabled, welcome, welcomeParent, quietParent, parentCheck, askParent, parentReady };
})();
