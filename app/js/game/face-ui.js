"use strict";
/* Face sign-in for children.
   Who-is-learning screen: when the parent turned it on and at least one child is enrolled, a big "Cho Cú nhìn mặt con"
   button shows; the camera opens only when it is pressed (a parent opening the app is never scanned), and
   Cú Sensei says hello by name once several frames agree. After 25 s without a match the camera closes again. A face it does not know gets no profile: only parents add
   children. If the owl is unsure the child taps their picture (and, in strict mode, types their own code or a parent does).
   Parent corner: enrol a child (5 shots, parent consent first), check the face is not already another child's, delete. */
const FaceUI = (() => {
  const video = $("faceVideo");
  let loop = 0, gen = 0, enrolled = {};
  const enabled = () => FAM.login !== "tap" && !!FAM.faceConsent && FAM.children.some(c => c.faceAt) && FaceCam.supported();
  const say = (t, cls) => { const s = $("faceSay"); s.textContent = t; s.className = "face-say " + (cls || ""); };

  /* ---------- sign-in on the who screen ---------- */
  /* who screen opens: offer the camera, do not start it */
  function startLogin() {
    stopLogin();
    $("faceBox").hidden = !enabled();
    $("faceStart").hidden = false; $("faceLive").hidden = true;
  }
  async function scan() {
    stopLogin();
    if (!enabled()) return;
    const my = ++gen;
    $("faceStart").hidden = true; $("faceLive").hidden = false; $("faceStop").hidden = false;
    $("faceRetry").hidden = true; say("Con nhìn vào Cú Sensei nhé…");
    try {
      enrolled = await FaceStore.all(FAM.children.map(c => c.id));
      if (!Object.keys(enrolled).length) { $("faceBox").hidden = true; return; }
      await FaceCam.load();
      if (my !== gen || !on("who")) return;
      await FaceCam.start(video);
    } catch (e) {
      if (my !== gen) return;
      say(e && e.name === "NotAllowedError" ? "Chưa được dùng camera. Con chạm vào ảnh của mình nhé." : "Camera chưa sẵn sàng. Con chạm vào ảnh của mình nhé.", "warn");
      $("faceRetry").hidden = false; $("faceStop").hidden = false; return;
    }
    const vote = Faces.Vote(), t0 = Date.now();
    const step = async () => {
      if (my !== gen || !on("who")) return stopLogin();
      let r = null;
      try { r = await FaceCam.read(video); } catch (e) {}
      if (my !== gen) return;
      let v;
      if (!r || !r.count) { v = vote.push(null); say("Con nhìn vào Cú Sensei nhé…"); }
      else if (r.count > 1) { v = vote.push(null); say("Từng bạn một nhé! Mỗi lần một khuôn mặt thôi."); }
      else if (r.small) { v = vote.push(null); say("Con lại gần thêm một chút nào."); }
      else v = vote.push(Faces.decide(r.desc, enrolled));
      if (v.state === "known") return welcome(v.id);
      if (v.state === "almost") say("Ồ, hình như Cú biết con…", "warm");
      if (v.state === "stranger") { say("Cú chưa biết bạn này. Nhờ bố mẹ thêm con vào Góc phụ huynh nhé, hoặc chạm vào ảnh của con.", "warn"); vote.reset(); }
      if (Date.now() - t0 > 25000) { stopLogin(); say("Cú chưa nhận ra. Con chạm vào ảnh của mình, hoặc thử lại nhé.", "warn"); $("faceRetry").hidden = false; return; }
      loop = setTimeout(step, 200);
    };
    step();
  }
  function stopLogin() { gen++; clearTimeout(loop); FaceCam.stop(); try { video.srcObject = null; } catch (e) {} }
  function welcome(id) {
    stopLogin();
    const c = Family.child(FAM, id); if (!c) return;
    say("Chào " + c.name + "! 🦉", "ok");
    FAM.cur = id; Family.logIn(FAM, id, "face"); save();
    setTimeout(() => { if (on("who")) Screens.openKid(); }, 700);
  }
  $("faceStart").onclick = () => scan();
  $("faceRetry").onclick = () => scan();
  $("faceStop").onclick = () => startLogin();
  /* a grown-up heading for the parent corner or "Ba mẹ chơi" closes the camera first */
  for (const b of ["parentBtn", "grownBtn"]) $(b).addEventListener("click", () => { if (on("who")) startLogin(); }, true);

  /* a tap on a picture: straight in, or (strict mode with faces in use) the child's code or a parent's PIN */
  async function tap(c) {
    stopLogin();
    let how = "tap";
    if (FAM.login === "face-strict" && enabled()) {
      const fb = Family.fallbackFor(FAM, c.id);
      const ok = fb === "code"
        ? await Pin.ask("Mã riêng của " + c.name, async p => (await Family.checkKidPin(FAM, c.id, p)) || (await Family.checkPin(FAM, p)))
        : await Pin.ask("Bố mẹ nhập PIN để " + c.name + " vào học");
      if (!ok) { startLogin(); return false; }
      how = fb;
    }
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
    try { await FaceCam.load(); await FaceCam.start(ev); $("enrollMsg").textContent = "Cho bé ngồi trước máy, đủ sáng, rồi bấm Bắt đầu."; $("enrollStart").disabled = false; }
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
    const others = await FaceStore.all(FAM.children.map(x => x.id));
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
  async function forgetAll() { await FaceStore.wipe(); for (const c of FAM.children) c.faceAt = 0; FAM.faceConsent = null; if (FAM.login !== "tap") FAM.login = "tap"; save(); }

  /* after the tablet sat dark for a while, ask again who is learning (a sibling may have picked it up) */
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); if (on("who")) stopLogin(); return; }
    const away = Date.now() - hiddenAt;
    if (FAM.login !== "tap" && hiddenAt && away > 3 * 60000 && (on("kid") || on("play"))) { if (on("play")) Play.leave(); FAM.cur = null; save(); Screens.openWho(); }
    else if (on("who")) startLogin();
  });
  return { startLogin, scan, stopLogin, tap, openEnroll, closeEnroll, forget, forgetAll, enabled, welcome };
})();
