"use strict";
/* Sân Kỹ Năng: the screens. Programs: Cú bảo (Simon Says), Nhảy cùng Cú (dance), Bếp Nhí (cooking), Sổ từ (words),
   and a camera + voice check for parents. Every program teaches English words (kn-content.js WORDS).
   The bridge to the hub, saving per child and the time count come from ../kit/kit.js.
   ?fakecam=1 (tests): no real camera, poses come from Motion.feed(). */
(() => {
  const { $, el, show, toast } = Kit;
  const C = KNContent, Co = KNCourse, P = PoseCore;
  const params = new URLSearchParams(location.search);
  const FAKE = params.get("fakecam") === "1";
  let screen = "home", wave2 = null, wave3 = null, wave4 = null;
  const dbg = {};  /* what the screen is asking for now: read by the tests' pretend camera */
  const K = Kit.init({ source: "ky-nang", key: "kyNang.v1", course: Co, version: "0.6.0",
    onHello: () => { if (screen === "home") home(); thaw(); }, onPause: () => freeze(), playing: () => screen !== "home" && screen !== "camtest" && (!wave2 || wave2.playing(screen)) && (!wave3 || wave3.playing(screen)) && (!wave4 || wave4.playing(screen)) });
  /* no child yet (loaded hidden by the hub only to answer for summaries): a blank one that is never saved */
  const kid = () => { const k = K.kid(); return k ? Co.fix(k) : Co.newKid(); };
  const opts = () => K.DB.opts || (K.DB.opts = {});
  const allOpen = () => K.grown || !!opts().allOpen;
  const W = key => C.WORDS[key];

  /* ---------- running things, stopped when the screen changes ---------- */
  let run = 0; const stops = [];
  function stopAll() {
    run++; while (stops.length) { try { stops.pop()(); } catch (e) {} }
    Motion.stop(); Beat.stop(); Voice.cancel();
  }
  const later = (f, ms) => { const t = setTimeout(f, ms); stops.push(() => clearTimeout(t)); return t; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  /* waits until test() is true for `hold` ms, or `max` ms pass; false when the screen changed */
  async function until(test, { hold = 0, max = 10000, token = run } = {}) {
    const t0 = Date.now(); let since = null;
    while (token === run && Date.now() - t0 < max) {
      if (test()) { if (since == null) since = Date.now(); if (Date.now() - since >= hold) return true; } else since = null;
      await sleep(80);
    }
    return false;
  }

  /* time up, or the tablet's screen went off. Quiet screens (drawing, cooking, a story, questions) keep everything as it is.
     Games with moving things stop, and their round starts again when more time is given: they used to stay frozen */
  const QUIET = new Set(["home", "art", "artHome", "care", "careHome", "story", "storyHome", "cook", "kitchen", "recipe", "pretend", "words", "safety", "safetyMenu", "shop", "shopHome", "sci", "sciHome", "feel", "feelHome", "chores", "simonHome", "danceHome", "yogaHome", "moveHome", "huntHome", "musicHome", "popHome"]);
  let args = [], frozen = false;
  const shown = () => !$("result").classList.contains("on");   /* not the result page of a program */
  function freeze() {
    if (frozen) return; frozen = true;
    if (screen === "cook" || !QUIET.has(screen)) stopAll();
    Voice.cancel(); Voice.muted = true;
  }
  function thaw() {
    if (!frozen) return; frozen = false; Voice.muted = !!opts().mute;
    if (!shown()) return;
    if (screen === "cook") { if (!$("cookGate").classList.contains("on")) { step(); handsFree(); awake(); } }
    else if (!QUIET.has(screen)) go(screen, ...args);
  }
  /* the tablet stays lit while hands are full of flour */
  async function awake() {
    const token = run;
    try { const l = await navigator.wakeLock.request("screen"); const off = () => l.release().catch(() => {}); if (token === run) stops.push(off); else off(); } catch (e) {}
  }
  function go(id, ...a) {
    stopAll(); screen = id; args = a; show(id);
    const f = RENDER[id]; if (f) f(...a);
  }
  document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));
  document.addEventListener("visibilitychange", () => { 
    if (K.paused) return;
    if (document.visibilityState !== "hidden") return thaw();
    if (QUIET.has(screen) || !shown()) freeze(); else go("home");   /* a camera game does not go on by itself */
  });

  /* ---------- the camera of a screen ---------- */
  async function camOn(video, { poses = 1, note } = {}) {
    const box = $(video).parentElement; box.classList.remove("off");
    viewBtn(box);
    if (opts().noCam) { box.classList.add("off"); return false; }
    if (FAKE) { Motion.startFake(); return true; }
    if (note) note("Cú đang mở mắt… (lần đầu cần tải khoảng 20 MB, hãy chờ một chút)");
    const token = run;
    /* while the seeing part loads: Cú putting on glasses, a moving bar and the seconds */
    const load = el("div", "camload"); load.append(el("span", "owl", "🦉"), el("b", null, "Cú đang đeo kính…"), el("i", "bar"), el("span", "small", ""));
    box.append(load); const t0 = Date.now(), iv = setInterval(() => { load.lastChild.textContent = Math.round((Date.now() - t0) / 1000) + " giây"; }, 500);
    try {
      await Motion.start($(video), { poses }); if (token !== run) { Motion.stop(); return false; }
      fitBox(box); return true;
    }
    catch (e) {
      box.classList.add("off");
      toast(e.message === "denied" ? "Chưa được phép dùng camera: chơi bằng nút bấm nhé" : e.message === "load" ? "Không tải được bộ nhìn động tác: chơi bằng nút bấm nhé" : "Máy không có camera: chơi bằng nút bấm nhé");
      return false;
    }
    finally { clearInterval(iv); load.remove(); }
  }
  /* the round button on the picture: see yourself, or an owl friend that copies you */
  function viewBtn(box) {
    let b = box.querySelector(".viewbtn");
    if (!b) { b = el("button", "viewbtn"); b.type = "button"; b.onclick = () => { opts().cartoon = !cartoonOn(); K.save(); FX.sfx("whoosh"); viewBtn(box); }; box.append(b); }
    Motion.cartoon = cartoonOn(); box.classList.toggle("cartoon", Motion.cartoon);
    b.textContent = Motion.cartoon ? "📷 Xem con" : "🎭 Hoạt hình"; b.setAttribute("aria-label", Motion.cartoon ? "Xem hình của con" : "Đổi con thành bạn cú hoạt hình");
  }
  const cartoonOn = () => opts().cartoon == null ? FAKE : !!opts().cartoon;
  /* the camera box takes the shape of the picture (a phone held upright gives a tall picture), so nothing is cut off
     and the stars sit on the child's hands */
  function fitBox(box) {
    const a = Motion.aspect(); if (!(a > 0)) return;
    box.style.aspectRatio = String(a); box.classList.toggle("tall", a < 1);
    for (const c of box.querySelectorAll("canvas")) { const w = 640; c.width = w; c.height = Math.round(w / a); }
  }
  /* Cú guides the child into the picture: a hint on the camera box until the whole body is seen for `hold` ms */
  async function guide(box, getLatest, { token = run, hold = 700, max = 15000, say } = {}) {
    let hint = box.querySelector(".camhint"); if (!hint) { hint = el("div", "camhint"); box.append(hint); }
    const t0 = Date.now(); let since = null, lastKey = "", spokeAt = 0;
    try {
      while (token === run && Date.now() - t0 < max) {
        const h = P.frameHint(getLatest(), Motion.aspect());
        hint.textContent = (h.key === "ok" ? "✅ " : "👣 ") + h.vi; hint.className = "camhint " + (h.key === "ok" ? "ok" : "");
        if (h.key !== lastKey && Date.now() - spokeAt > 2500) { lastKey = h.key; spokeAt = Date.now(); if (say) say(h.vi); Voice.say(h.en, "en"); }
        if (h.ok) { if (since == null) since = Date.now(); if (Date.now() - since >= hold) return true; } else since = null;
        await sleep(120);
      }
      return false;
    } finally { hint.remove(); }
  }
  /* ---------- costumes: drawn on the child in every camera game (fx.js); the bird dance puts wings on ---------- */
  let costumeOver = null;
  const costumeNow = () => { const k = kid(), id = k.costume || "crown"; return FX.opened(id, k.stars) ? id : "crown"; };
  Motion.decorate = (g, lm, Wd, H) => FX.dress(g, lm, Wd, H, costumeOver || costumeNow());
  /* the costumes stay folded behind one button, so the programs come first */
  if ($("closetBtn")) $("closetBtn").onclick = () => { const r = $("closetRow"); r.hidden = !r.hidden; $("closetBtn").setAttribute("aria-expanded", String(!r.hidden)); };
  function closet(k) {
    const row = $("closetRow"); if (!row) return; row.textContent = "";
    const now = FX.COSTUMES.find(c => c.id === (k.costume || "crown"));
    if ($("closetBtn")) $("closetBtn").textContent = (now ? now.emoji : "👑") + " Trang phục của con ▾";
    for (const c of FX.COSTUMES) {
      const ok = FX.opened(c.id, k.stars), on = (k.costume || "crown") === c.id;
      const b = el("button", "dress" + (ok ? "" : " lock") + (on ? " on" : "")); b.dataset.costume = c.id;
      b.append(el("span", "ico", c.emoji), el("span", "small", ok ? c.name : "🔒 " + c.need + " ⭐"));
      b.title = c.name;
      b.onclick = () => { if (!ok) { toast("Thêm " + (c.need - k.stars) + " ⭐ nữa để mở " + c.name.toLowerCase()); return; } k.costume = c.id; K.save(); FX.sfx("whoosh"); closet(k); };
      row.append(b);
    }
  }
  /* the seeing part (21 MB) loads quietly while the child looks at the home screen, so the first game starts at once */
  let preloaded = false;
  function preload() {
    if (preloaded || FAKE || opts().noCam || !K.kid() || typeof Motion.load !== "function") return;
    preloaded = true; let started = false;
    const t = setTimeout(() => { if (document.visibilityState !== "visible") { preloaded = false; return; } started = true; Motion.load(1).catch(() => { preloaded = false; }); }, 1500);
    stops.push(() => { clearTimeout(t); if (!started) preloaded = false; });
  }
  const bubble = (id, text, tone = "") => { const b = $(id); b.className = "bubble " + tone; b.textContent = ""; const o = el("span", "owl", "🦉"); o.onclick = () => Voice.say(text, "vi"); b.append(o, el("span", "words", text)); };
  function flash(id, text) { const f = $(id); f.textContent = text; f.classList.add("on"); later(() => f.classList.remove("on"), 700); }

  /* ---------- results ---------- */
  function result({ stars = 0, title, more = "", words = [], again, againLabel = "Chơi lại", ctx, comment }) {
    $("resStars").textContent = stars == null ? "🎉" : "⭐".repeat(stars) + "☆".repeat(3 - stars);
    $("resPic").classList.toggle("vui", stars == null || stars >= 2);
    $("resText").textContent = title; $("resMore").textContent = more;
    const box = $("resWords"); box.textContent = "";
    for (const w of [...new Set(words)].filter(W)) { const c = el("button", "chip", W(w).emoji + " " + W(w).en); c.onclick = () => sayWord(w); box.append(c); }
    const cu = $("resCu"); cu.hidden = !comment; if (comment) { cu.textContent = ""; cu.append(el("span", "owl", "🦉"), el("span", "words", comment)); }
    $("resAgain").textContent = againLabel; $("resAgain").onclick = () => { $("result").classList.remove("on"); again(); };
    $("resHome").onclick = () => { $("result").classList.remove("on"); go("home"); };
    $("resAsk").hidden = !K.hub; $("resAsk").disabled = false;
    $("resAsk").onclick = async () => {
      $("resAsk").disabled = true; cu.hidden = false; cu.textContent = ""; cu.append(el("span", "owl", "🦉"), el("span", "words", "Cú đang nghĩ…"));
      const r = await K.ask("Cú nhận xét buổi vừa chơi và dạy con một từ tiếng Anh nhé", Object.assign(Co.context(kid()), { session: ctx || {} }));
      cu.lastChild.textContent = r && r.text ? r.text : comment || "Con giỏi lắm! Mai mình chơi tiếp nhé.";
    };
    $("result").classList.add("on");
    K.save(); K.sendSummary(); K.emit("activity", { kind: ctx && ctx.p || "play" });
    if (stars >= 2 || stars == null) Voice.fanfare();
  }
  async function sayWord(w) { await Voice.say(W(w).en, "en"); await Voice.say(W(w).vi, "vi"); }

  /* =========================== HOME =========================== */
  function home() {
    const k = kid();
    $("who").textContent = K.grown ? "Ba mẹ" : k.name || "Khách"; $("starCount").textContent = "⭐ " + k.stars;
    const sLv = Math.max(0, ...Object.entries(k.simon).filter(([, s]) => s.best >= 2).map(([lv]) => +lv));
    $("statSimon").textContent = sLv ? "Qua cấp " + sLv + "/" + C.SIMON.length : "Chưa chơi";
    const ph = C.DANCES.reduce((a, d) => a + Object.values((k.dance[d.id] || { ph: {} }).ph).filter(x => x >= 2).length, 0);
    $("statDance").textContent = ph ? ph + " đoạn nhảy 2 sao" : "Chưa nhảy";
    const cooked = C.RECIPES.filter(r => k.cook[r.id] && k.cook[r.id].cooked).length;
    $("statCook").textContent = cooked ? "Đã nấu " + cooked + "/" + C.RECIPES.length + " món" : "Chưa nấu món nào";
    if (wave2) wave2.stats(k); if (wave3) wave3.stats(k); if (wave4) wave4.stats(k);
    closet(k); preload();
    $("statWords").textContent = "Thuộc " + Co.learnedList(k).length + " · đang học " + Co.heardList(k).length + " từ";
    const r = Co.recommend(k);
    $("coachText").textContent = r.why;
    const b = $("coachGo");
    b.textContent = { simon: "▶ Cú bảo cấp " + r.lv, dance: "▶ Nhảy", cook: "▶ Vào bếp", words: "▶ Sổ từ", chores: "▶ Nhiệm vụ hôm nay", yoga: "▶ Yoga thú", shop: "▶ Đi chợ", story: "▶ Kể chuyện", care: "▶ Tự chăm sóc", feel: "▶ Kể cảm xúc" }[r.kind];
    b.onclick = () => r.kind === "simon" ? go("simon", r.lv) : r.kind === "dance" ? go("dance", r.id, r.part) : r.kind === "cook" ? go("recipe", r.id)
      : r.kind === "chores" ? go("chores") : r.kind === "yoga" ? go("yogaHome") : r.kind === "shop" ? go("shopHome") : r.kind === "story" ? go("storyHome") : r.kind === "care" ? go("careHome") : r.kind === "feel" ? go("feelHome") : go("words");
    $("optMute").checked = !!opts().mute; $("optNoCam").checked = !!opts().noCam;
  }
  $("optMute").onchange = e => { opts().mute = e.target.checked; Voice.muted = e.target.checked; Beat.mute = e.target.checked; K.save(); };
  $("optNoCam").onchange = e => { opts().noCam = e.target.checked; K.save(); };
  $("toCamTest").onclick = () => go("camtest");

  /* =========================== CÚ BẢO =========================== */
  function simonHome() {
    const box = $("simonLevels"); box.textContent = ""; const k = kid();
    for (const L of C.SIMON) {
      const open = allOpen() || Co.simonOpen(k, L.lv), s = k.simon[L.lv];
      const b = el("button", "lv" + (open ? "" : " lock") + (s && s.best >= 2 ? " pass" : ""));
      b.dataset.level = L.lv;
      b.append(el("span", "small muted", "Cấp " + L.lv), el("b", null, (open ? "" : "🔒 ") + L.title), el("span", "small", L.about),
        el("span", "small muted", s ? Kit.stars(s.best) + " · chơi " + s.plays + " lần" : ""));
      b.onclick = () => open ? go("simon", L.lv) : toast("Được 2 sao ở cấp " + (L.lv - 1) + " để mở cấp này");
      box.append(b);
    }
  }
  const lowerFirst = s => s[0].toLowerCase() + s.slice(1);
  async function simon(lv) {
    const token = run, L = C.SIMON.find(x => x.lv === lv) || C.SIMON[0];
    $("simonTitle").textContent = "Cấp " + L.lv + ": " + L.title;
    const card = $("simonCard"), dots = $("simonDots"), bar = $("simonBar"), cv = $("simonCanvas");
    const say = (t, tone) => bubble("simonBubble", t, tone);
    card.className = "cmd"; card.querySelector(".ico").textContent = "🎤"; card.querySelector(".en").textContent = "Simon Says"; card.querySelector(".vi").textContent = "";
    $("simonManual").hidden = true; $("simonViBtn").hidden = true; bar.style.width = "0";
    const cam = await camOn("simonVideo", { poses: 1, note: say }); if (token !== run) return;
    let latest = null, aspect = 4 / 3; const listeners = new Set();
    if (cam) stops.push(Motion.on((poses, t, a) => { latest = poses[0] || null; aspect = a; Motion.draw(cv, latest ? [latest] : []); for (const f of listeners) f(latest, t); }));
    else cv.getContext("2d").clearRect(0, 0, cv.width, cv.height);
    let base = null;
    if (cam) {
      const whole = await guide($("simonCam"), () => latest, { token, say });
      if (token !== run) return;
      if (!whole) say("Cú chưa thấy chân con, nhưng mình vẫn chơi nhé!");
      say("Đứng thẳng, hai tay xuôi. Stand still!"); await Voice.say("Stand still!", "en");
      const frames = []; const f = lm => { if (lm) frames.push(lm); }; listeners.add(f);
      await sleep(1300); listeners.delete(f); if (token !== run) return;
      base = P.calibrate(frames, aspect);
      await FX.countdown($("simonCam"), { alive: () => token === run }); if (token !== run) return;
    } else say("Cú nói, con làm theo rồi bấm nút nhé.");
    const round = C.simonRound(L.lv), results = [];
    const paint = () => { dots.textContent = round.map((_, i) => i < results.length ? (results[i].ok ? "⭐" : "🌱") : "⚪").join(""); };
    paint();
    for (const item of round) {
      if (token !== run) return;
      const m = C.move(item.move);
      if (cam && latest) await until(() => !(latest && P.detect(latest, m.det, base)), { max: 2000, token });
      card.className = "cmd " + (item.says ? "says" : "trick");
      const spoken = (item.says ? "Cú says, " : "") + lowerFirst(m.en);
      card.querySelector(".ico").textContent = m.emoji;
      card.querySelector(".en").textContent = (item.says ? "Cú says: " : "") + m.en;
      const vi = card.querySelector(".vi"); vi.textContent = L.vi === "tap" ? "" : (item.says ? "Cú bảo: " : "") + m.vi;
      $("simonViBtn").hidden = L.vi !== "tap"; $("simonViBtn").onclick = () => { vi.textContent = m.vi; Voice.say(m.vi, "vi"); };
      say(item.says ? "Nghe Cú nói nè…" : "Nghe kỹ nhé…");
      await Voice.say(spoken, "en"); if (token !== run) return;
      if (L.vi === "say") await Voice.say(m.vi, "vi");
      dbg.simon = { move: m.id, det: m.det, says: item.says, times: m.times || 1 };
      const ok = await judge(m, item.says, L.win * 1000, { cam, base, listeners, bar, token });
      if (token !== run) return;
      results.push({ move: m.id, says: item.says, ok }); paint(); dbg.simon = null;
      card.classList.add(ok ? "ok" : "no");
      if (ok) { FX.sfx("ding"); if (item.says) { FX.hands($("simonCam"), latest); FX.cheer($("simonCam"), "Great! Giỏi lắm!"); } else FX.cheer($("simonCam"), "😎 Không bị lừa!", "calm"); say(item.says ? "Great job!" : "Giỏi quá! Cú không nói \"Cú says\" nên con đứng yên là đúng!", "good"); await Voice.say(item.says ? "Great job!" : "Good listening!", "en"); }
      else if (item.says) { FX.sfx("miss"); say("Cú chưa thấy. Lần sau con làm: " + m.vi, "bad"); await Voice.say("Let's try. " + m.en, "en"); }
      else { FX.sfx("miss"); FX.cheer($("simonCam"), "🙊 Oops!", "bad"); say("Ối! Cú không nói \"Cú says\" mà!", "bad"); await Voice.say("Oops! I didn't say Cú says!", "en"); }
      await sleep(350);
    }
    if (token !== run) return;
    const k = kid(), r = Co.simonDone(k, L.lv, results);
    const words = round.flatMap(i => C.move(i.move).words);
    const missed = results.filter(x => !x.ok).map(x => C.move(x.move).en);
    result({ stars: r.stars, title: "Đúng " + results.filter(x => x.ok).length + "/" + results.length + " lần!",
      more: (r.opened ? "Mở cấp " + r.opened + " rồi! " : "") + (missed.length ? "Lần sau tập thêm: " + [...new Set(missed)].join(", ") : "Con nghe tiếng Anh rất giỏi!"),
      words, again: () => go("simon", L.lv), againLabel: r.opened ? "▶ Cấp " + r.opened : "Chơi lại",
      ctx: { p: "simon", level: L.lv, right: results.filter(x => x.ok).length, of: results.length, missed },
      comment: r.stars >= 2 ? "Con nghe và làm theo tiếng Anh rất nhanh!" : "Mình chơi lại chậm hơn một chút nhé, con sẽ làm được!" });
    if (r.opened) $("resAgain").onclick = () => { $("result").classList.remove("on"); go("simon", r.opened); };
  }
  /* did the child do the move in time? says = "Cú says" was said */
  function judge(m, says, ms, { cam, base, listeners, bar, token }) {
    return new Promise(resolve => {
      let done = false; const t0 = performance.now();
      const finish = ok => { if (done) return; done = true; listeners.delete(onFrame); cancelAnimationFrame(rf); $("simonManual").hidden = true; bar.style.width = "0"; resolve(ok); };
      const h = P.holder(m.det, base, { hold: m.hold || 300, count: m.times || 1 }); dbg.hold = h;
      const onFrame = (lm, t) => { if (lm && h.push(lm, t)) finish(says); };
      if (cam) listeners.add(onFrame);
      else { $("simonManual").hidden = false; $("simonDid").onclick = () => finish(says); $("simonStill").onclick = () => finish(!says); }
      let rf = 0;
      const tick = () => { if (token !== run) return finish(false); const p = (performance.now() - t0) / ms; bar.style.width = Math.min(100, p * 100) + "%"; if (p >= 1) return finish(!says); rf = requestAnimationFrame(tick); };
      tick();
    });
  }

  /* =========================== NHẢY CÙNG CÚ =========================== */
  function danceHome() {
    const box = $("danceList"); box.textContent = ""; const k = kid();
    for (const d of C.DANCES) {
      const open = allOpen() || Co.danceOpen(k, d.id), r = k.dance[d.id] || { ph: {}, full: 0 };
      const div = el("div", "dancebox" + (open ? "" : " lock"));
      div.append(el("h3", null, d.emoji + " " + d.title + " · " + d.en + (open ? "" : " 🔒")));
      const row = el("div", "row");
      d.phrases.forEach((p, i) => { const b = el("button", "btn", "Đoạn " + (i + 1) + ": " + p.title + " " + Kit.stars(r.ph[i] || 0)); b.dataset.phrase = d.id + ":" + i; b.onclick = () => open ? go("dance", d.id, i) : toast("Nhảy cả bài trước được 2 sao để mở bài này"); row.append(b); });
      const fOpen = allOpen() || Co.fullOpen(k, d.id);
      const f = el("button", "btn primary", (fOpen ? "▶ Cả bài " : "🔒 Cả bài ") + Kit.stars(r.full || 0)); f.dataset.phrase = d.id + ":full";
      f.onclick = () => fOpen && open ? go("dance", d.id, "full") : toast("Học mỗi đoạn được ít nhất 1 sao để nhảy cả bài");
      row.append(f); div.append(row); box.append(div);
    }
  }
  /* Cú showing a pose on the little playground (buddy.js draws the body) */
  function drawFigure(cv, ang, label) {
    const g = cv.getContext("2d"), Wd = cv.width, H = cv.height;
    g.clearRect(0, 0, Wd, H);
    Buddy.draw(g, P.fromAngles(ang, { cx: 0.5, cy: 0.68, T: 0.21, aspect: Wd / H }), Wd, H, { look: "cu", legs: 0.55, happy: label === "Your turn!" });
    if (label) {
      g.font = "800 " + Math.round(H / 13) + "px 'Baloo 2', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      const w = g.measureText(label).width + H / 11, h = H / 9.5;
      g.fillStyle = label === "Your turn!" ? "#2a9159" : "#3355cc"; g.beginPath(); g.roundRect(Wd / 2 - w / 2, H * 0.02, w, h, h / 2); g.fill();
      g.fillStyle = "#fff"; g.fillText(label, Wd / 2, H * 0.02 + h * 0.54); g.textBaseline = "alphabetic";
    }
  }
  const lerpPose = (a, b, t) => { const o = {}; for (const s of P.SEGS) { const x = a[s] == null ? (s[0] === "a" || s[0] === "f" ? 8 : 4) : a[s], y = b[s] == null ? (s[0] === "a" || s[0] === "f" ? 8 : 4) : b[s]; let d = y - x; if (d > 180) d -= 360; if (d < -180) d += 360; o[s] = x + d * t; } return o; };
  const segColor = d => d < 30 ? "#34b56c" : d < 55 ? "#ffc93c" : "#ff9f6b";
  async function dance(id, part) {
    const token = run, d = C.dance(id); if (!d) return go("danceHome");
    dbg.pose = "stand";
    const learn = part !== "full", bpm = learn ? Math.round(d.bpm * 0.8) : d.bpm;
    $("danceTitle").textContent = d.emoji + " " + d.title + (learn ? " · Đoạn " + (part + 1) + ": " + d.phrases[part].title : " · Cả bài");
    $("danceMode").textContent = learn ? "Chậm " + bpm + " nhịp/phút" : bpm + " nhịp/phút";
    const say = (t, tone) => bubble("danceBubble", t, tone);
    const cv = $("danceCanvas"), fig = $("figure");
    drawFigure(fig, C.POSES.stand, "");
    const cam = await camOn("danceVideo", { poses: 2, note: say }); if (token !== run) return;
    /* the timeline: slots of 2 beats; learning = Cú shows the phrase once (watch), then the child dances it */
    const phrases = learn ? [d.phrases[part]] : d.phrases, slots = [];
    let b = 0;
    if (learn) for (const m of phrases[0].moves) { slots.push(Object.assign({ start: b, end: b + m.beats, scored: false }, m)); b += m.beats; }
    for (const p of phrases) for (const m of p.moves) { slots.push(Object.assign({ start: b, end: b + m.beats, scored: true }, m)); b += m.beats; }
    const endBeat = b;
    const dancers = [[], []];  /* best (held) score per slot for each dancer */
    const holds = [[], []];
    const worst = {}; let lastPop = -1, curSlot = -1, nPeople = 0, combo = 0, lastPose = null;
    const camBox = $("danceCam");
    stops.push(() => { costumeOver = null; FX.big(camBox, null); });
    if (cam) stops.push(Motion.on((poses, t, aspect) => {
      const ps = P.byX(poses).slice(0, 2); nPeople = Math.max(nPeople, ps.length); lastPose = ps[0] || null;
      const bt = Beat.pos(), si = slots.findIndex(s => s.scored && bt >= s.start + 0.35 && bt < s.end + 0.4);
      const colors = ps.map((lm, pi) => {
        const ang = P.angles(lm, aspect); if (!ang || si < 0) return {};
        const want = C.POSES[slots[si].pose], m = P.poseScore(ang, slots[si].pose, C.POSES);
        const hs = holds[pi][si] || (holds[pi][si] = P.sustain(300));
        dancers[pi][si] = hs.push(t, m.score);
        if (pi === 0 && m.score < 0.6 && m.worst) worst[m.worst + (m.off < 0 ? "-" : "+")] = (worst[m.worst + (m.off < 0 ? "-" : "+")] || 0) + 1;
        const c = {}; for (const s of P.SEGS) if (want[s] != null && ang[s] != null) c[s] = segColor(P.diff(ang[s], want[s])); return c;
      });
      Motion.draw(cv, ps, { colors });
    }));
    else cv.getContext("2d").clearRect(0, 0, cv.width, cv.height);
    say(cam ? (learn ? "Xem Cú nhảy trước, rồi tới lượt con!" : "Nhảy cả bài nào! Làm giống Cú nhé.") : "Nhảy theo Cú nhé! (không có camera nên Cú không chấm điểm)");
    const beatsBox = $("beats"); beatsBox.textContent = ""; for (let i = 0; i < 8; i++) beatsBox.append(el("i"));
    Beat.start(bpm, d.root, 4);
    const words = [];
    await new Promise(resolve => {
      const frame = () => {
        if (token !== run) return resolve();
        const bt = Beat.pos();
        const dotsOn = bt < 0 ? -1 : Math.floor(bt) % 8;
        beatsBox.querySelectorAll("i").forEach((x, i) => x.classList.toggle("on", i === dotsOn));
        if (bt < 0) { $("danceCall").textContent = String(Math.ceil(-bt)); drawFigure(fig, C.POSES.stand, "Ready?"); FX.big(camBox, Math.ceil(-bt)); } else FX.big(camBox, null);
        const si = slots.findIndex(s => bt >= s.start && bt < s.end);
        if (si >= 0) {
          const s = slots[si], prev = si > 0 ? C.POSES[slots[si - 1].pose] : C.POSES.stand;
          drawFigure(fig, lerpPose(prev, C.POSES[s.pose], Math.min(1, (bt - s.start) / 0.45)), s.scored ? (learn ? "Your turn!" : "") : "Watch Cú!");
          dbg.pose = s.pose;
          if (si !== curSlot) { costumeOver = s.words.some(w => w === "bird" || w === "fly") ? "wings" : null; if (learn && s.scored && (curSlot < 0 || !slots[curSlot].scored)) say("Tới lượt con! Your turn!", "good"); curSlot = si; $("danceCall").textContent = s.call; Voice.cancel(); Voice.say(s.call, "en", { rate: 1.05 }); words.push(...s.words); }
        }
        /* a pop for the slot that just ended */
        const ended = slots.findIndex(s => s.scored && bt >= s.end + 0.4 && bt < s.end + 1.2);
        if (cam && ended >= 0 && ended !== lastPop) {
          lastPop = ended; const sc = dancers[0][ended] || 0; flash("danceFlash", sc >= 0.78 ? "⭐" : sc >= 0.6 ? "👍" : "💪");
          /* a hit: confetti from the hands, a sound, and a combo when hits come one after another */
          if (sc >= 0.6) {
            combo++; FX.hands(camBox, lastPose, { n: sc >= 0.78 ? 18 : 10 }); FX.sfx(combo >= 3 ? "combo" : "ding");
            if (combo >= 3) FX.cheer(camBox, "Combo x" + combo + "!", combo >= 6 ? "big" : ""); else if (sc >= 0.78) FX.cheer(camBox, "Perfect!");
          } else { if (combo >= 3) FX.cheer(camBox, "💪 Again!", "calm"); combo = 0; }
          dbg.combo = combo;
        }
        $("danceScore").textContent = "";
        if (cam) dancers.slice(0, Math.max(1, nPeople)).forEach((ds, i) => { const sc = slots.map((s, j) => s.scored ? ds[j] || 0 : null).filter((x, j) => x != null && slots[j].end + 0.4 <= bt); const avg = sc.length ? sc.reduce((a, x) => a + x, 0) / sc.length : 0; $("danceScore").append(el("span", null, (nPeople > 1 ? "Bạn " + (i + 1) + ": " : "") + Math.round(avg * 100))); });
        if (bt >= endBeat + 0.6) return resolve();
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    Beat.stop(); if (token !== run) return;
    const scoreOf = ds => { const sc = slots.map((s, j) => s.scored ? ds[j] || 0 : null).filter(x => x != null); return sc.reduce((a, x) => a + x, 0) / sc.length; };
    const scores = cam ? dancers.slice(0, Math.max(1, nPeople)).map(scoreOf) : [];
    const best = cam ? Math.max(...scores) : null;
    const res = Co.danceDone(kid(), id, part, best, words);
    const tipKey = Object.entries(worst).sort((a, b) => b[1] - a[1])[0];
    const tip = tipKey && res.stars < 3 ? P.tip(tipKey[0].slice(0, 2), tipKey[0][2] === "-" ? -1 : 1) : "";
    result({ stars: cam ? res.stars : null, title: cam ? "Điểm nhảy: " + Math.round(best * 100) + (scores.length > 1 ? " (bạn 1: " + Math.round(scores[0] * 100) + ", bạn 2: " + Math.round(scores[1] * 100) + ")" : "") : "Nhảy vui quá!",
      more: cam ? (res.stars >= 2 ? (learn ? "Đoạn này con nhảy tốt rồi! " : "Con nhảy cả bài thật giỏi! ") : "") + (tip ? "Mẹo: " + tip + "." : "") : "Bật camera để Cú chấm điểm và tặng sao nhé.",
      words, again: () => go("dance", id, part), againLabel: "Nhảy lại",
      ctx: { p: "dance", dance: d.en, part: learn ? "phrase " + (part + 1) : "full", score: cam ? Math.round(best * 100) : null, tip },
      comment: cam && res.stars >= 2 ? "Con nhảy đúng nhịp lắm! Nói to cùng Cú: " + (words[0] ? W(words[0]).en : "dance") + "!" : "Nhảy chậm lại, nhìn kỹ tay của Cú rồi làm giống nhé!" });
    if (learn && res.stars >= 2) {
      const nx = part + 1 < d.phrases.length ? part + 1 : res.fullOpen ? "full" : null;
      if (nx != null) { $("resAgain").textContent = nx === "full" ? "▶ Nhảy cả bài" : "▶ Đoạn " + (nx + 1); $("resAgain").onclick = () => { $("result").classList.remove("on"); go("dance", id, nx); }; }
    }
  }

  /* =========================== BẾP NHÍ =========================== */
  let recipeId = C.RECIPES[0].id;
  function kitchen() {
    const box = $("recipes"); box.textContent = ""; const k = kid();
    for (const r of C.RECIPES) {
      const c = k.cook[r.id];
      const b = el("button", "lesson" + (c && c.cooked ? " done" : ""));
      b.dataset.recipe = r.id;
      b.append(el("span", "ico", r.emoji), el("b", null, r.title), el("span", "small", r.en + " · " + r.minutes + " phút"),
        el("span", "small muted", c ? (c.cooked ? "Đã nấu " + c.cooked + " lần" : "") + (c.pretend ? " · Bếp ảo " + Kit.stars(c.pretend) : "") : "Chưa làm"));
      b.onclick = () => go("recipe", r.id);
      box.append(b);
    }
  }
  function recipe(id = recipeId) {
    const r = C.recipe(id) || C.RECIPES[0]; recipeId = r.id;
    $("recipeTitle").textContent = r.emoji + " " + r.title + " · " + r.en;
    const ing = $("ingList"); ing.textContent = "";
    for (const i of r.ing) { const b = el("button", "ing"); b.dataset.word = i.w; b.append(el("span", "e", W(i.w).emoji), el("span", null, ""), ); b.lastChild.append(el("b", null, W(i.w).en), el("br"), el("span", "small", W(i.w).vi + ": " + i.qty)); b.onclick = () => { Voice.say(i.qtyEn ? i.qtyEn.replace(/ (slices?|cubes?|spoons?|pieces?|bowl|cup)$/, "") + ", " + W(i.w).en : W(i.w).en, "en"); Co.word(kid(), i.w, false); }; ing.append(b); }
    const tl = $("toolList"); tl.textContent = "";
    for (const t of r.tools) { const b = el("button", "ing"); b.append(el("span", "e", W(t).emoji), el("span", null, "")); b.lastChild.append(el("b", null, W(t).en), el("br"), el("span", "small", W(t).vi)); b.onclick = () => Voice.say(W(t).en, "en"); tl.append(b); }
    const c = kid().cook[r.id];
    $("recipeStat").textContent = c ? "Bếp ảo " + Kit.stars(c.pretend) + (c.cooked ? " · đã nấu " + c.cooked + " lần" : "") : "";
    $("toPretend").onclick = () => go("pretend", r.id);
    $("toCook").onclick = () => go("cook", r.id);
  }
  async function pretend(id = recipeId) {
    const token = run, r = C.recipe(id); recipeId = r.id;
    const p = C.pretend(r), results = []; let i = 0, wrong = 0;
    $("potIco").textContent = W(p.into).emoji; $("potIn").textContent = "";
    const tiles = $("tiles"); tiles.textContent = "";
    const paint = () => { $("pretendDots").textContent = p.asks.map((_, j) => j < results.length ? (results[j].ok ? "⭐" : "🌱") : "⚪").join(""); };
    const ask = async () => {
      const a = p.asks[i]; const card = $("pretendAsk");
      card.querySelector(".en").textContent = a.en; card.querySelector(".vi").textContent = "";
      await Voice.say(a.en, "en");
    };
    $("pretendHear").onclick = () => Voice.say(p.asks[i] ? p.asks[i].en : "", "en");
    $("pretendVi").onclick = () => { const a = p.asks[i]; if (!a) return; $("pretendAsk").querySelector(".vi").textContent = a.vi; Voice.say(a.vi, "vi"); wrong++; };
    for (const w of p.tiles) {
      const t = el("button", "tile"); t.dataset.word = w; t.append(document.createTextNode(W(w).emoji), el("span", null, W(w).vi));
      t.onclick = async () => {
        if (token !== run || i >= p.asks.length) return;
        const a = p.asks[i];
        if (w === a.w) {
          t.classList.add("gone"); $("potIn").textContent += W(w).emoji; Voice.good();
          results.push({ w, ok: wrong === 0 }); wrong = 0; i++; paint();
          await Voice.say(["Great!", "Yummy!", "Good job!"][i % 3], "en");
          if (token !== run) return;
          if (i < p.asks.length) ask();
          else {
            const res = Co.pretendDone(kid(), r.id, results);
            result({ stars: res.stars, title: "Con cho đúng " + results.filter(x => x.ok).length + "/" + results.length + " món ngay lần đầu!",
              more: "Giờ vào bếp thật với ba mẹ nhé!", words: r.ing.map(x => x.w).concat(["put", p.into]), again: () => go("cook", r.id), againLabel: "👩‍🍳 Nấu thật",
              ctx: { p: "pretend", recipe: r.en, right: results.filter(x => x.ok).length, of: results.length },
              comment: "Con nhớ tên tiếng Anh của các món rất giỏi! " + W(r.ing[0].w).en + " là " + W(r.ing[0].w).vi + "." });
          }
        } else {
          wrong++; t.classList.remove("shake"); void t.offsetWidth; t.classList.add("shake"); Voice.bad();
          await Voice.say("That's " + W(w).en + ".", "en");
        }
      };
      tiles.append(t);
    }
    paint(); await sleep(300); if (token === run) ask();
  }
  let stepI = 0, cookR = null, nextAt = 0;
  function cook(id = recipeId) {
    cookR = C.recipe(id); recipeId = cookR.id; stepI = 0;
    $("cookTitle").textContent = cookR.emoji + " " + cookR.title;
    $("cookBack").onclick = () => go("recipe", cookR.id);
    ["gate1", "gate2", "gate3"].forEach(x => { $(x).checked = false; $(x).onchange = () => $("gateGo").disabled = !["gate1", "gate2", "gate3"].every(y => $(y).checked); });
    $("gateGo").disabled = true; $("cookGate").classList.add("on");
    $("gateGo").onclick = () => { $("cookGate").classList.remove("on"); step(); handsFree(); awake(); };
    $("gateBack").onclick = () => { $("cookGate").classList.remove("on"); go("recipe", cookR.id); };
    $("optWave").checked = !!opts().wave; $("optVoice").checked = !!opts().voice;
    $("stepCard").hidden = false;
  }
  let stepNo = 0;   /* a countdown belongs to one showing of a step: moving on ends it */
  async function step() {
    stepNo++; const s = cookR.steps[stepI], token = run;
    $("cookStep").textContent = "Bước " + (stepI + 1) + "/" + cookR.steps.length;
    $("stepIco").textContent = s.icon; $("stepEn").textContent = s.en; $("stepVi").textContent = s.vi; $("stepGrown").hidden = !s.grown;
    const ws = $("stepWords"); ws.textContent = "";
    for (const w of s.words) { const c = el("button", "chip", W(w).emoji + " " + W(w).en); c.onclick = () => { Co.word(kid(), w, false); sayWord(w); }; ws.append(c); }
    $("stepPrev").disabled = stepI === 0;
    $("stepNext").textContent = stepI === cookR.steps.length - 1 ? "Xong rồi! 🎉" : "Tiếp ▶ Next";
    const tm = $("stepTimer"); tm.hidden = !(s.timer || s.countTo);
    $("timerNum").textContent = s.timer ? s.timer + "s" : "";
    $("timerGo").disabled = false; $("timerGo").textContent = s.timer ? "⏱️ Đếm giờ" : "🔢 Đếm cùng Cú";
    $("timerGo").onclick = () => s.timer ? countdown(s, token) : countAloud(s.countTo, token);
    await Voice.say(s.vi, "vi"); if (token !== run || cookR.steps[stepI] !== s) return;
    await Voice.say(s.en, "en");
  }
  async function countdown(s, token) {
    const no = stepNo;
    $("timerGo").disabled = true;
    for (let n = 1; n <= s.timer && token === run && no === stepNo; n++) {
      $("timerNum").textContent = (s.timer - n + 1) + "s"; Voice.tick();
      if (s.count && n <= 20) Voice.say(C.NUM[n], "en", { rate: 1.2 });
      await sleep(1000);
    }
    if (token !== run || no !== stepNo) return;
    $("timerNum").textContent = "✅"; $("timerGo").disabled = false; Voice.good(); Voice.say("Finished!", "en");
  }
  async function countAloud(n, token) {
    const no = stepNo;
    $("timerGo").disabled = true;
    for (let i = 1; i <= n && token === run && no === stepNo; i++) { $("timerNum").textContent = i + " · " + C.NUM[i]; await Voice.say(C.NUM[i], "en"); await sleep(350); }
    if (no === stepNo) $("timerGo").disabled = false;
  }
  function next() {
    if (Date.now() < nextAt || !cookR || $("cookGate").classList.contains("on")) return; nextAt = Date.now() + 1200;
    Voice.cancel();
    if (stepI < cookR.steps.length - 1) { stepI++; step(); return; }
    const words = cookR.steps.flatMap(s => s.words).concat(cookR.ing.map(i => i.w));
    const res = Co.cooked(kid(), cookR.id, words), r = cookR;
    stopAll();
    result({ stars: 3, title: "Con đã làm xong " + r.title + "!", more: res.first ? "Món mới đầu tiên: được 3 sao! Mời cả nhà cùng ăn nhé." : "Đầu bếp nhí giỏi quá!",
      words, again: () => go("kitchen"), againLabel: "Món khác", ctx: { p: "cook", recipe: r.en, first: res.first },
      comment: "Yummy! Con kể cho ba mẹ nghe bằng tiếng Anh: \"I made " + r.en.toLowerCase() + "!\"" });
  }
  function prev() { if (stepI > 0) { Voice.cancel(); stepI--; step(); } }
  $("stepNext").onclick = next; $("stepPrev").onclick = prev; $("stepHear").onclick = () => { Voice.cancel(); const s = cookR.steps[stepI]; Voice.say(s.vi, "vi").then(() => Voice.say(s.en, "en")); };
  /* hands-free: wave at the camera, or say "next" (only when the device can listen on the device) */
  let hfStop = [];
  async function handsFree() {
    hfStop.forEach(f => f()); hfStop = [];
    const notes = [];
    if (opts().wave) {
      $("cookCam").hidden = false;
      const ok = await camOn("cookVideo", { poses: 1 });
      if (ok) { const wv = P.waver(); const un = Motion.on((poses, t, a) => { Motion.draw($("cookCanvas"), poses.slice(0, 1)); if (poses[0] && wv.push(poses[0], t, a)) next(); }); hfStop.push(un, () => Motion.stop()); stops.push(un); notes.push("Vẫy tay để qua bước"); }
    } else $("cookCam").hidden = true;
    if (opts().voice) {
      const st = await Voice.listen({ lang: "en-US", onText: t => { if (Voice.heard(t, "next")) next(); else if (Voice.heard(t, "back")) prev(); } });
      if (st) { hfStop.push(st); stops.push(st); notes.push("Nói \"Next\" để qua bước"); }
      else notes.push("Máy này chưa nghe được giọng ngay trên máy, dùng nút nhé");
    }
    $("handsFree").textContent = notes.join(" · ");
  }
  $("optWave").onchange = e => { opts().wave = e.target.checked; K.save(); handsFree(); };
  $("optVoice").onchange = e => { opts().voice = e.target.checked; K.save(); handsFree(); };

  /* =========================== SỔ TỪ =========================== */
  const TOPICS = [["body", "🧍 Cơ thể · Body"], ["move", "🤸 Động tác · Moves"], ["number", "🔢 Số · Numbers"], ["size", "📏 To nhỏ · Size"], ["animal", "🐾 Con vật · Animals"], ["thing", "⭐ Đồ vật · Things"], ["kitchen", "🥣 Nhà bếp · Kitchen"], ["food", "🍎 Đồ ăn · Food"],
    ["home", "🏡 Trong nhà · Home"], ["color", "🎨 Màu sắc · Colors"], ["manners", "🙏 Lễ phép · Manners"], ["safety", "🛟 An toàn · Safety"], ["shop", "🛒 Đi chợ · Shopping"], ["place", "🗺️ Nơi chốn · Places"], ["feel", "😊 Cảm xúc · Feelings"], ["shape", "🔷 Hình · Shapes"], ["care", "🪥 Chăm sóc · Self care"], ["science", "🔬 Khoa học · Science"], ["music", "🎵 Âm nhạc · Music"]];
  let canHear = "none";
  async function words() {
    const k = kid(), box = $("wordGrid"); box.textContent = "";
    for (const [t, title] of TOPICS) {
      const keys = Object.keys(C.WORDS).filter(w => W(w).topic === t); if (!keys.length) continue;
      const sec = el("div", "topic"); sec.append(el("h3", null, title));
      const g = el("div", "wgrid");
      for (const w of keys) {
        const st = Co.learned(k, w) ? "learned" : k.words[w] ? "heard" : "new";
        const b = el("button", "word " + st); b.dataset.word = w;
        const tx = el("span"); tx.append(el("b", null, W(w).en + (st === "learned" ? " ⭐" : "")), el("span", "small", W(w).vi));
        b.append(el("span", "e", W(w).emoji), tx);
        b.onclick = () => tryWord(w, b);
        g.append(b);
      }
      sec.append(g); box.append(sec);
    }
    canHear = await Voice.canListen("en-US");
    $("wordsListen").textContent = canHear === "on-device" ? "Máy này nghe được tiếng Anh ngay trên máy: chạm từ rồi nói theo Cú." : "";
  }
  async function tryWord(w, b) {
    await sayWord(w);
    if (canHear !== "on-device") return;
    const token = run; let got = false;
    bubbleToast("🎤 Con nói: " + W(w).en);
    const st = await Voice.listen({ lang: "en-US", continuous: false, onText: t => { if (!got && Voice.heard(t, W(w).en)) { got = true; Co.word(kid(), w, true); K.save(); Voice.good(); toast("Đúng rồi! ⭐"); b.classList.add("learned"); } } });
    if (st) later(() => { st(); if (!got && token === run) toast("Thử lại nhé!"); }, 5000);
  }
  const bubbleToast = t => toast(t);

  /* =========================== THỬ CAMERA =========================== */
  let testBase = null, testFrames = [], testInfo = {};
  function camtest() {
    $("testStats").textContent = "Chưa bật camera."; $("testVoice").textContent = ""; $("testMoves").textContent = ""; $("testReport").value = "";
    testBase = null; testFrames = []; testInfo = {};
    const start = async n => {
      stopAll(); const token = run; $("testStats").textContent = "Đang tải bộ nhìn động tác…";
      const t0 = performance.now(), ok = await camOn("testVideo", { poses: n });
      if (token !== run) return;
      if (!ok) { $("testStats").textContent = "Không bật được camera: " + (Motion.stats.error || "không có camera") + "."; report(); return; }
      testInfo.firstFrameMs = null;
      let people = 0, whole = false, hintAt = 0;
      const box = $("testVideo").parentElement; let hint = box.querySelector(".camhint"); if (!hint) { hint = el("div", "camhint"); box.append(hint); }
      stops.push(() => hint.remove());
      stops.push(Motion.on((poses, t, a) => {
        if (testInfo.firstFrameMs == null) testInfo.firstFrameMs = Math.round(performance.now() - t0);
        people = poses.length; whole = !!poses[0] && P.wholeBody(poses[0]);
        Motion.draw($("testCanvas"), poses);
        if (performance.now() - hintAt > 300) { hintAt = performance.now(); const h = P.frameHint(poses[0], a); hint.textContent = (h.key === "ok" ? "✅ " : "👣 ") + h.vi; hint.className = "camhint " + (h.key === "ok" ? "ok" : ""); testInfo.hint = h.key; }
        if (!testBase && whole) { testFrames.push(poses[0]); if (testFrames.length >= 15) testBase = P.calibrate(testFrames, a); }
        if (poses[0]) { const on = Object.keys(P.DETECT).filter(d => P.detect(poses[0], d, testBase)); const m = $("testMoves"); if (m.dataset.v !== on.join()) { m.dataset.v = on.join(); m.textContent = ""; for (const d of on) m.append(el("span", "chip ok", d)); } }
      }));
      const iv = setInterval(() => {
        const s = Motion.stats;
        testInfo.cam = { loadMs: s.loadMs, delegate: s.delegate, fps: s.fps, inferMs: s.inferMs, size: s.w + "x" + s.h, people, whole };
        $("testStats").textContent = "";
        for (const [a, b] of [["Tải bộ nhìn", s.loadMs + " ms (" + s.delegate + ")"], ["Khung hình đầu", (testInfo.firstFrameMs || "…") + " ms"], ["Tốc độ", s.fps + " hình/giây"], ["Mỗi hình", s.inferMs + " ms"], ["Camera", s.w + "×" + s.h], ["Số người thấy", people], ["Thấy cả người", whole ? "có ✅" : s.h > s.w ? "chưa (xoay máy nằm ngang và lùi xa khoảng 2 mét)" : "chưa (lùi xa hơn)"], ["Đánh giá", s.fps >= 20 ? "Tốt cho nhảy ✅" : s.fps >= 12 ? "Đủ cho Cú bảo, nhảy hơi giật" : "Chậm: nên dùng chế độ không camera"]]) {
          const r = el("div"); r.append(el("b", null, a + ": "), document.createTextNode(String(b))); $("testStats").append(r);
        }
        report();
      }, 600);
      stops.push(() => clearInterval(iv));
    };
    $("testStart").onclick = () => start(1); $("testTwo").onclick = () => start(2);
    $("testSay").onclick = async () => { await Voice.say("Xin chào, Cú đây!", "vi"); await Voice.say("Hello! Clap your hands!", "en"); voiceInfo(); };
    $("testInstall").onclick = async () => { const ok = await Voice.install("en-US"); toast(ok ? "Đã tải gói nghe tiếng Anh" : "Chưa tải được"); voiceInfo(); };
    $("testListen").onclick = async () => {
      const box = $("testVoice"); const line = el("div", null, "🎤 Nói một câu tiếng Anh (ví dụ: next, banana)…"); box.append(line);
      const st = await Voice.listen({ lang: "en-US", continuous: false, onText: (t, fin) => { line.textContent = "🎤 Nghe được: " + t + (fin ? " ✅" : ""); testInfo.heard = t; report(); } });
      if (!st) line.textContent = "🎤 Máy này chưa nghe được giọng ngay trên máy (ứng dụng sẽ dùng nút bấm)."; else later(st, 6000);
    };
    voiceInfo(); report();
  }
  async function voiceInfo() {
    const vs = Voice.voices(), en = vs.filter(v => /^en/i.test(v.lang)), vi = vs.filter(v => /^vi/i.test(v.lang));
    const a = await Voice.canListen("en-US"), b = await Voice.canListen("vi-VN");
    testInfo.voice = { en: en.length, vi: vi.length, enName: (en[0] || {}).name || "", listenEn: a, listenVi: b, api: !!(window.SpeechRecognition || window.webkitSpeechRecognition) };
    const box = $("testVoice"); const keep = Array.from(box.querySelectorAll("div")).filter(d => d.textContent.startsWith("🎤"));
    box.textContent = "";
    for (const [k, v] of [["Giọng tiếng Anh", en.length ? en.length + " (" + en.slice(0, 2).map(x => x.name).join(", ") + ")" : "không có"], ["Giọng tiếng Việt", vi.length ? vi.length + " (" + vi[0].name + ")" : "không có"],
      ["Nghe tiếng Anh trên máy", { "on-device": "có ✅", downloadable: "cần tải gói", none: "không" }[a]], ["Nghe tiếng Việt trên máy", { "on-device": "có ✅", downloadable: "cần tải gói", none: "không" }[b]]]) {
      const r = el("div"); r.append(el("b", null, k + ": "), document.createTextNode(v)); box.append(r);
    }
    keep.forEach(x => box.append(x));
    $("testInstall").hidden = a !== "downloadable";
    report();
  }
  function report() { $("testReport").value = JSON.stringify(Object.assign({ app: "ky-nang 0.6.0", ua: navigator.userAgent, screen: window.screen.width + "x" + window.screen.height }, testInfo), null, 1); }
  $("testCopy").onclick = () => { const t = $("testReport"); t.select(); const old = () => toast(document.execCommand("copy") ? "Đã chép" : "Chưa chép được: giữ vào ô chữ rồi chọn Sao chép."); try { navigator.clipboard.writeText(t.value).then(() => toast("Đã chép"), old); } catch (e) { old(); } };

  const RENDER = { home, simonHome, simon, danceHome, dance, kitchen, recipe, pretend, cook, words, camtest };
  $("simonStop").onclick = () => go("simonHome"); $("danceStop").onclick = () => go("danceHome");
  if (typeof KNWave2 === "function") {
    wave2 = KNWave2({ K, dbg, guide, camOn, bubble, flash, result, later, sleep, until, kid, opts, allOpen, W, sayWord, stops, go, drawFigure, run: () => run });
    Object.assign(RENDER, wave2.screens);
    if (typeof KNWave3 === "function") {
      wave3 = KNWave3({ K, dbg, guide, camOn, bubble, flash, result, later, sleep, until, kid, opts, allOpen, W, sayWord, stops, go, drawFigure, holdBtn: wave2.holdBtn, run: () => run });
      Object.assign(RENDER, wave3.screens);
    }
  }
  if (typeof KNWave4 === "function") {
    wave4 = KNWave4({ K, dbg, guide, camOn, bubble, flash, result, later, sleep, until, kid, opts, allOpen, W, sayWord, stops, go, run: () => run });
    Object.assign(RENDER, wave4.screens);
  }
  Voice.muted = !!opts().mute; Beat.mute = !!opts().mute;
  window.KN = { go, K, dbg, get screen() { return screen; }, next };
  go("home");
  K.ready();
})();
