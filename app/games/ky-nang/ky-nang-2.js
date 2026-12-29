"use strict";
/* Sân Kỹ Năng, đợt 2: the screens of Yoga thú, Thử thách vận động, Siêu nhân việc nhà, An toàn và lễ phép, Bé đi chợ and
   Kể chuyện cùng Cú. Content in kn-content2.js, progress rules in kn-course.js. ky-nang.js calls KNWave2(h) with its
   helpers (camera, Cú's bubble, results, timers) and adds the returned screens to its RENDER table. */
const KNWave2 = h => {
  const { $, el, toast } = Kit;
  const C = KNContent, C2 = KNContent2, Co = KNCourse, P = PoseCore;
  const { K, dbg, guide, camOn, bubble, flash, result, later, sleep, until, kid, opts, allOpen, W, sayWord, stops, go, drawFigure } = h;
  const run = () => h.run();
  const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const num = n => n < C.NUM.length ? C.NUM[n] : String(n);

  /* a button a grown-up holds for `ms` to confirm (children tap, they rarely hold) */
  function holdBtn(b, ms, done) {
    let t0 = 0, raf = 0; const bar = b.querySelector("i");
    const stop = () => { cancelAnimationFrame(raf); t0 = 0; if (bar) bar.style.width = "0"; };
    const tick = () => { const p = (performance.now() - t0) / ms; if (bar) bar.style.width = Math.min(100, p * 100) + "%"; if (p >= 1) { stop(); done(); return; } raf = requestAnimationFrame(tick); };
    b.onpointerdown = e => { e.preventDefault(); t0 = performance.now(); tick(); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
    b.oncontextmenu = e => e.preventDefault();
  }

  /* the camera with calibration (stand still), shared by Yoga and the challenges */
  async function camera(video, canvas, say, token) {
    const cam = await camOn(video, { poses: 1, note: say }); if (token !== run()) return null;
    const st = { cam, latest: null, aspect: 4 / 3, base: null, listeners: new Set() };
    if (cam) stops.push(Motion.on((poses, t, a) => { st.latest = poses[0] || null; st.aspect = a; Motion.draw($(canvas), st.latest ? [st.latest] : []); for (const f of st.listeners) f(st.latest, t, a); }));
    else $(canvas).getContext("2d").clearRect(0, 0, 640, 480);
    if (!cam) return st;
    const whole = await guide($(video).parentElement, () => st.latest, { token, say });
    if (token !== run()) return null;
    if (!whole) say("Cú chưa thấy chân con, nhưng mình vẫn chơi nhé!");
    say("Đứng thẳng, hai tay xuôi. Stand still!"); await Voice.say("Stand still!", "en");
    const frames = [], f = lm => { if (lm) frames.push(lm); }; st.listeners.add(f);
    await sleep(1200); st.listeners.delete(f); if (token !== run()) return null;
    st.base = P.calibrate(frames, st.aspect);
    return st;
  }

  /* =========================== YOGA THÚ =========================== */
  function yogaHome() {
    const box = $("yogaLevels"); box.textContent = ""; const k = kid();
    for (const L of C2.YLEVELS) {
      const open = allOpen() || Co.yogaOpen(k, L.lv), y = k.yoga[L.lv];
      const b = el("button", "lv" + (open ? "" : " lock") + (y && y.best >= 2 ? " pass" : "")); b.dataset.level = L.lv;
      b.append(el("span", "small muted", "Bài " + L.lv), el("b", null, (open ? "" : "🔒 ") + L.title), el("span", "small", L.about),
        el("span", "small", L.poses.map(id => C2.yoga(id).emoji).join(" ")), el("span", "small muted", y ? Kit.stars(y.best) + " · tập " + y.plays + " lần" : ""));
      b.onclick = () => open ? go("yoga", L.lv) : toast("Được 2 sao ở bài " + (L.lv - 1) + " để mở bài này");
      box.append(b);
    }
  }
  const RING = 2 * Math.PI * 44;
  const ring = p => { $("yogaRing").style.strokeDasharray = RING; $("yogaRing").style.strokeDashoffset = RING * (1 - Math.max(0, Math.min(1, p))); };
  async function yoga(lv) {
    const token = run(), L = C2.YLEVELS.find(x => x.lv === lv) || C2.YLEVELS[0];
    const say = (t, tone) => bubble("yogaBubble", t, tone);
    $("yogaTitle").textContent = "Bài " + L.lv + ": " + L.title; $("breath").hidden = true; $("yogaManual").hidden = true;
    const card = $("yogaCard"); card.className = "cmd"; card.querySelector(".ico").textContent = "🧘"; card.querySelector(".en").textContent = "Animal Yoga"; card.querySelector(".vi").textContent = "";
    drawFigure($("yogaFig"), C.POSES.stand, ""); ring(0); $("yogaCount").textContent = "";
    const st = await camera("yogaVideo", "yogaCanvas", say, token); if (!st) return;
    const results = [];
    const paint = () => { $("yogaDots").textContent = L.poses.map((_, i) => i < results.length ? (results[i].held == null || results[i].held >= 1 ? "⭐" : "🌱") : "⚪").join(""); };
    paint();
    for (const id of L.poses) {
      if (token !== run()) return;
      const y = C2.yoga(id);
      card.className = "cmd says"; card.querySelector(".ico").textContent = y.emoji; card.querySelector(".en").textContent = y.en; card.querySelector(".vi").textContent = y.vi;
      drawFigure($("yogaFig"), y.pose, ""); ring(0); $("yogaCount").textContent = "";
      say(y.tip); dbg.yoga = id;
      await Voice.say(y.en, "en"); if (token !== run()) return;
      await Voice.say(y.vi, "vi"); if (token !== run()) return;
      let held;
      if (st.cam) held = await holdPose(st, y, L, token);
      else held = await new Promise(res => { $("yogaManual").hidden = false; $("yogaDid").onclick = () => { $("yogaManual").hidden = true; res(null); }; stops.push(() => res(null)); });
      if (token !== run()) return;
      results.push({ id, held }); paint(); dbg.yoga = null;
      if (held == null || held >= 1) { FX.sfx("ding"); FX.hands($("yogaCam"), st.latest, { n: 22 }); FX.cheer($("yogaCam"), "Great " + C.WORDS[y.words[0]].en + "!"); flash("yogaFlash", "⭐"); say("Giỏi quá! " + C.WORDS[y.words[0]].en + "!", "good"); await Voice.say("Great! You are a " + C.WORDS[y.words[0]].en + "!", "en"); }
      else { say("Gần được rồi! Lần sau giữ lâu hơn chút nhé.", "bad"); await Voice.say("Good try!", "en"); }
      await sleep(300);
    }
    if (token !== run()) return;
    /* the breathing at the end: 3 slow breaths */
    dbg.yoga = "breathe"; $("breath").hidden = false; card.querySelector(".ico").textContent = "🌬️"; card.querySelector(".en").textContent = "Breathe in, breathe out"; card.querySelector(".vi").textContent = "Hít vào thật sâu, thở ra thật chậm";
    for (let i = 0; i < 3 && token === run(); i++) {
      $("breath").className = "breath in"; $("breathTxt").textContent = "Breathe in… 🌸"; Voice.say("Breathe in", "en"); await sleep(3200); if (token !== run()) return;
      $("breath").className = "breath out"; $("breathTxt").textContent = "Breathe out… 🕯️"; Voice.say("Breathe out", "en"); await sleep(3200);
    }
    if (token !== run()) return;
    $("breath").hidden = true; dbg.yoga = null;
    const r = Co.yogaDone(kid(), L.lv, results);
    const weak = results.filter(x => x.held != null && x.held < 1).map(x => C2.yoga(x.id).emoji + " " + C.WORDS[C2.yoga(x.id).words[0]].en);
    result({ stars: st.cam ? r.stars : null, title: st.cam ? "Giữ được " + r.done + "/" + results.length + " tư thế!" : "Tập yoga xong rồi!",
      more: (r.opened ? "Mở bài " + r.opened + " rồi! " : "") + (st.cam ? (weak.length ? "Lần sau tập thêm: " + weak.join(", ") : "Con giữ thăng bằng rất giỏi!") : "Bật camera để Cú tính giờ giữ và tặng sao nhé."),
      words: L.poses.flatMap(id => C2.yoga(id).words).concat(["breathe"]), again: () => go("yoga", r.opened || L.lv), againLabel: r.opened ? "▶ Bài " + r.opened : "Tập lại",
      ctx: { p: "yoga", level: L.lv, held: r.done, of: results.length, weak },
      comment: "Con thở chậm như vậy là cơ thể đã thư giãn rồi. Nói cùng Cú nhé: \"I am calm!\"" });
  }
  /* time held in the pose (score ≥ 0.6, short slips forgiven) / the hold wanted; stops at L.max seconds */
  function holdPose(st, y, L, token) {
    return new Promise(resolve => {
      let acc = 0, last = null, slip = 0, said = 0, done = false; const t0 = performance.now();
      const finish = v => { if (done) return; done = true; st.listeners.delete(on); resolve(v); };
      const on = (lm, t, a) => {
        if (token !== run()) return finish(0);
        const now = performance.now(), dt = last == null ? 0 : Math.min(0.25, (now - last) / 1000); last = now;
        const ang = lm && P.angles(lm, a), m = ang ? P.strict(ang, y.pose) : { score: 0 };
        if (m.score >= 0.6) { acc += dt; slip = 0; } else { slip += dt; if (slip > 0.6) acc = Math.max(0, acc - dt * 0.5); }
        const p = acc / L.hold; ring(p);
        const s = Math.floor(acc); if (s > said && s <= L.hold) { said = s; $("yogaCount").textContent = s; Voice.say(num(s), "en", { rate: 1.1 }); }
        if (p >= 1) return finish(1);
        if ((now - t0) / 1000 > L.max) return finish(p);
      };
      st.listeners.add(on);
      later(() => finish(acc / L.hold), (L.max + 2) * 1000);
    });
  }

  /* =========================== THỬ THÁCH VẬN ĐỘNG =========================== */
  function moveHome() {
    const box = $("moveList"); box.textContent = ""; const k = kid();
    for (const ch of C2.CHALLENGES) {
      const m = k.moves[ch.id];
      const b = el("button", "lv" + (m && m.stars >= 2 ? " pass" : "")); b.dataset.challenge = ch.id;
      b.append(el("span", "ico big-ico", ch.emoji), el("b", null, ch.en), el("span", "small", ch.vi),
        el("span", "small muted", "Mục tiêu: " + ch.goal.join(" · ") + (ch.kind === "hold" ? " giây" : " lần")),
        el("span", "small", m ? "🏆 Kỷ lục " + m.best + (ch.kind === "hold" ? " giây" : " lần") + " · " + Kit.stars(m.stars) : "Chưa thử"));
      b.onclick = () => go("move", ch.id);
      box.append(b);
    }
  }
  async function move(id) {
    const token = run(), ch = C2.challenge(id); if (!ch) return go("moveHome");
    const say = (t, tone) => bubble("moveBubble", t, tone), k = kid(), m = k.moves[id];
    const unit = ch.kind === "hold" ? " giây" : " lần";
    $("moveTitle").textContent = ch.emoji + " " + ch.en; $("moveBest").textContent = m ? "🏆 " + m.best + unit : "Lần đầu";
    const card = $("moveCard"); card.querySelector(".ico").textContent = ch.emoji; card.querySelector(".en").textContent = ch.en; card.querySelector(".vi").textContent = ch.vi;
    $("moveNum").textContent = "0"; $("moveWord").textContent = ""; $("moveBar").style.width = "0"; $("moveManual").hidden = true;
    const st = await camera("moveVideo", "moveCanvas", say, token); if (!st) return;
    say(st.cam ? "Sẵn sàng chưa? Ready?" : "Không có camera: ba mẹ bấm " + (ch.kind === "hold" ? "\"Ngã rồi\" khi con ngã nhé." : "+1 mỗi lần con làm nhé."));
    for (const n of [3, 2, 1]) { if (token !== run()) return; $("moveNum").textContent = n; FX.big($("moveCam"), n); FX.sfx("tick"); Voice.say(num(n), "en"); await sleep(900); }
    FX.big($("moveCam"), null);
    if (token !== run()) return;
    $("moveNum").textContent = "0"; Voice.say("Go!", "en"); flash("moveFlash", "🏁");
    dbg.move = { det: ch.det, kind: ch.kind };
    let value = 0; const t0 = performance.now();
    const show = v => { if (v === value) return; value = v; $("moveNum").textContent = v; if (ch.kind === "count") { $("moveWord").textContent = num(v); if (v > 0) { FX.sfx("pop"); FX.burst($("moveCam"), 0.5, 0.25, { n: 10, power: 0.7 }); if (v % 5 === 0) FX.cheer($("moveCam"), v + "! Great!"); } if (v <= 20) Voice.say(num(v), "en", { rate: 1.25 }); else Voice.tick(); if (m && v === m.best + 1) flash("moveFlash", "🏆"); } };
    await new Promise(resolve => {
      let end = false; const fin = () => { if (end) return; end = true; resolve(); };
      if (ch.kind === "count") {
        if (st.cam) { const c = P.counter(ch.det, st.base); const on = lm => { if (lm) show(c.push(lm, performance.now())); }; st.listeners.add(on); stops.push(() => st.listeners.delete(on)); }
        else { $("moveManual").hidden = false; $("moveFell").hidden = true; $("movePlus").hidden = false; $("movePlus").onclick = () => show(value + 1); }
      } else {
        let since = null, lost = null, best = 0;
        if (st.cam) {
          const on = lm => { const now = performance.now(), ok = !!lm && P.detect(lm, ch.det, st.base);
            if (ok) { if (since == null) since = now; lost = null; } else if (since != null) { if (lost == null) lost = now; if (now - lost > 400) { since = null; lost = null; } }
            const cur = since == null ? 0 : Math.floor((now - since) / 1000); best = Math.max(best, cur);
            if (cur !== +$("moveNum").textContent) { $("moveNum").textContent = cur; if (cur > 0) { $("moveWord").textContent = num(cur); if (cur <= 20) Voice.say(num(cur), "en", { rate: 1.2 }); } }
            value = best; };
          st.listeners.add(on); stops.push(() => st.listeners.delete(on));
        } else {
          $("moveManual").hidden = false; $("movePlus").hidden = true; $("moveFell").hidden = false;
          $("moveFell").onclick = () => { value = Math.floor((performance.now() - t0) / 1000); fin(); };
          const iv = setInterval(() => { const s = Math.floor((performance.now() - t0) / 1000); $("moveNum").textContent = s; value = s; }, 250); stops.push(() => clearInterval(iv));
        }
      }
      const tick = () => { if (token !== run() || end) return fin(); const p = (performance.now() - t0) / (ch.secs * 1000); $("moveBar").style.width = Math.min(100, p * 100) + "%"; if (p >= 1) return fin(); requestAnimationFrame(tick); };
      tick();
    });
    dbg.move = null; $("moveManual").hidden = true;
    if (token !== run()) return;
    Voice.say("Stop! Time's up!", "en");
    const r = Co.moveDone(kid(), id, value);
    result({ stars: r.stars, title: (ch.kind === "hold" ? "Con giữ được " : "Con làm được ") + value + unit + "!",
      more: (r.record && !r.first ? "🏆 Kỷ lục mới! " : r.first ? "Kỷ lục đầu tiên của con! " : "Kỷ lục vẫn là " + r.best + unit + ". ") + (r.stars < 3 ? "Mục tiêu sao tiếp theo: " + ch.goal[r.stars] + unit + "." : "Đủ 3 sao rồi, siêu quá!"),
      words: ch.words, again: () => go("move", id), againLabel: "Thử lại",
      ctx: { p: "move", challenge: ch.en, value, unit: ch.kind === "hold" ? "seconds" : "times", record: r.record },
      comment: "Con đếm cùng Cú bằng tiếng Anh nhé: one, two, three… " + num(Math.min(Math.max(value, 3), 20)) + "!" });
  }

  /* =========================== SIÊU NHÂN VIỆC NHÀ =========================== */
  function chores() {
    const k = kid(), today = dayKey(), done = k.chores[today] || [], box = $("choreList"); box.textContent = "";
    for (const id of C2.choresFor(today, k.age || 5)) {
      const ch = C2.chore(id), isDone = done.includes(id);
      const c = el("div", "chore" + (isDone ? " done" : "")); c.dataset.chore = id;
      const tx = el("div", "txt"); tx.append(el("b", "en", ch.en), el("p", null, ch.vi), el("span", "small muted", "Khoảng " + ch.minutes + " phút"));
      const ws = el("div", "chips"); for (const w of ch.words) { const b = el("button", "chip", W(w).emoji + " " + W(w).en); b.onclick = () => sayWord(w); ws.append(b); } tx.append(ws);
      const act = el("div", "act");
      const hear = el("button", "btn", "🔊"); hear.onclick = () => Voice.say(ch.en, "en").then(() => Voice.say(ch.vi, "vi"));
      act.append(hear);
      if (isDone) act.append(el("span", "stamp", "⭐ Xong!"));
      else {
        const b = el("button", "btn primary", "✅ Con làm xong!"); b.onclick = () => confirm(ch, c, act); act.append(b);
      }
      c.append(el("span", "ico", ch.emoji), tx, act); box.append(c);
    }
    const wk = $("choreWeek"); wk.textContent = "";
    const names = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
    for (const d of Co.choreWeek(k)) {
      const dt = new Date(d.day + "T12:00:00"), cell = el("div", "day" + (d.day === today ? " today" : ""));
      cell.append(el("b", null, names[dt.getDay()]), el("span", null, d.ids.length ? d.ids.map(id => C2.chore(id).emoji).join("") : "·"), el("span", "small", d.ids.length ? "⭐".repeat(d.ids.length) : ""));
      wk.append(cell);
    }
    const all = $("choreAll"); all.textContent = "";
    for (const ch of C2.CHORES) all.append(el("span", "chip", ch.emoji + " " + ch.vi + (ch.age > 4 ? " (" + ch.age + "+)" : "")));
    Voice.say("Hello, super helper!", "en");
  }
  function confirm(ch, card, act) {
    act.textContent = "";
    const b = el("button", "btn good holdbtn"); b.append(el("i"), el("span", null, "👩 Ba mẹ giữ 2 giây"));
    const no = el("button", "btn small", "Chưa"); no.onclick = () => chores();
    holdBtn(b, 2000, () => {
      const r = Co.choreDone(kid(), ch.id); if (r.again) return chores();
      K.save(); K.sendSummary(); K.emit("activity", { kind: "chore" }); Voice.good(); Voice.fanfare();
      toast("⭐ Siêu nhân giỏi quá! Super helper!"); Voice.say("Thank you, super helper!", "en");
      chores();
      if (r.today === 3) later(() => result({ stars: 3, title: "Xong cả 3 nhiệm vụ hôm nay!", more: "Con là siêu nhân việc nhà thật rồi!", words: ["thanks", "help"],
        again: () => go("chores"), againLabel: "Xem bảng tuần", ctx: { p: "chore", today: 3 }, comment: "Thank you for helping! Ba mẹ cảm ơn con nhiều lắm." }), 600);
    });
    act.append(b, no);
  }

  /* =========================== AN TOÀN VÀ LỄ PHÉP =========================== */
  function safetyMenu() {
    const k = kid(), ok = allOpen() || opts().safeOK;
    $("statPolite").textContent = k.polite.plays ? Kit.stars(k.polite.best) + " · chơi " + k.polite.plays + " lần" : "Chưa chơi";
    $("statSafe").textContent = !ok ? "🔒 Ba mẹ đọc trước" : k.safe.plays ? Kit.stars(k.safe.best) + " · chơi " + k.safe.plays + " lần" : "Chưa chơi";
    $("safeGate").hidden = true;
    $("toPolite").onclick = () => go("safety", "polite");
    $("toSafe").onclick = () => {
      if (allOpen() || opts().safeOK) return go("safety", "safe");
      const ol = $("safeList"); ol.textContent = "";
      for (const s of C2.SAFETY) { const li = el("li"); li.append(el("b", null, s.emoji + " " + s.vi + " "), document.createTextNode("Đáp án: " + s.choices.find(c => c[1])[0] + ". " + s.why)); ol.append(li); }
      $("safeGate").hidden = false; $("safeGate").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    holdBtn($("safeOpen"), 2000, () => { opts().safeOK = Date.now(); K.save(); toast("Đã mở phần An toàn"); safetyMenu(); });
  }
  async function safety(part = "polite") {
    const token = run(), polite = part === "polite";
    if (!polite && !(allOpen() || opts().safeOK)) return go("safetyMenu");
    const items = polite ? shuffle(C2.POLITE).slice(0, 6) : shuffle(C2.SAFETY), results = [];
    $("safeTitle").textContent = polite ? "🙏 Lễ phép · Good manners" : "🚦 An toàn · Stay safe";
    const paint = () => { $("safeDots").textContent = items.map((_, i) => i < results.length ? (results[i].ok ? "⭐" : "🌱") : "⚪").join(""); };
    for (let i = 0; i < items.length; i++) {
      if (token !== run()) return;
      const it = items[i]; paint();
      const card = $("safeCard"); card.querySelector(".ico").textContent = it.emoji; card.querySelector(".vi-big").textContent = it.vi; card.querySelector(".q").textContent = polite ? "Con nói gì? What do you say?" : it.q;
      $("safeWhy").hidden = true; $("safeNext").hidden = true;
      const choices = polite ? shuffle([[it.en, 1], ...it.wrong.map(w => [w, 0])]) : shuffle(it.choices);
      const box = $("safeChoices"); box.textContent = "";
      dbg.safe = { id: it.id, right: choices.findIndex(c => c[1]) };
      let first = true, resolveNext;
      const next = new Promise(r => { resolveNext = r; });
      choices.forEach(([txt, right], j) => {
        const b = el("button", "choice", txt); b.dataset.i = j;
        b.onclick = async () => {
          if (token !== run() || box.classList.contains("done")) return;
          if (polite) Voice.say(txt, "en");
          if (right) {
            box.classList.add("done"); b.classList.add("ok"); Voice.good();
            results.push({ id: it.id, ok: first }); paint();
            const why = $("safeWhy"); why.hidden = false; why.className = "bubble good"; why.textContent = "";
            why.append(el("span", "owl", "🦉"), el("span", "words", polite ? "Đúng rồi! Con nói theo Cú nhé: \"" + it.en + "\"" : it.why + " Nói theo Cú: \"" + it.en + "\""));
            await Voice.say(polite ? "Yes! " + it.en : it.en, "en"); if (!polite && token === run()) await Voice.say(it.why, "vi");
            $("safeNext").hidden = false; $("safeNext").onclick = () => resolveNext();
          } else {
            first = false; b.classList.add("no"); b.disabled = true; Voice.bad();
            if (!polite) Voice.say("Chưa đúng. Con nghĩ lại nhé: cách nào giữ con an toàn?", "vi");
          }
        };
        if (!polite) { box.append(b); return; }
        /* hear an answer before choosing it, for a child who cannot read yet */
        const r = el("div", "sayrow"), h2 = el("button", "btn say", "🔊"); h2.setAttribute("aria-label", "Nghe câu này"); h2.onclick = () => { Voice.cancel(); Voice.say(txt, "en"); };
        r.append(h2, b); box.append(r);
      });
      box.classList.remove("done");
      await Voice.say(it.vi, "vi"); if (token !== run()) return;
      if (!polite) await Voice.say(it.q, "vi"); else await Voice.say("What do you say?", "en");
      await next; dbg.safe = null;
    }
    if (token !== run()) return;
    paint();
    const r = Co.safeDone(kid(), part, results);
    result({ stars: r.stars, title: "Đúng ngay lần đầu " + results.filter(x => x.ok).length + "/" + results.length + "!",
      more: polite ? "Nhớ dùng những câu này với cô giáo và bạn bè nhé!" : "Con kể lại cho ba mẹ nghe: gặp người lạ thì làm gì? Bị lạc thì làm gì?",
      words: items.flatMap(x => x.words), again: () => go("safety", part), againLabel: "Chơi lại",
      ctx: { p: polite ? "manners" : "safety", right: results.filter(x => x.ok).length, of: results.length },
      comment: polite ? "Con lễ phép quá! Please và thank you là hai từ thần kỳ đó." : "Con nhớ nhé: Stop, look, listen! Và luôn kể với ba mẹ." });
  }

  /* =========================== BÉ ĐI CHỢ =========================== */
  function shopHome() {
    const box = $("shopLevels"); box.textContent = ""; const k = kid();
    for (const L of C2.SHOP) {
      const open = allOpen() || Co.shopOpen(k, L.lv), s = k.shop[L.lv];
      const b = el("button", "lv" + (open ? "" : " lock") + (s && s.best >= 2 ? " pass" : "")); b.dataset.level = L.lv;
      b.append(el("span", "small muted", "Cấp " + L.lv), el("b", null, (open ? "" : "🔒 ") + L.title), el("span", "small", L.about), el("span", "small muted", s ? Kit.stars(s.best) + " · chơi " + s.plays + " lần" : ""));
      b.onclick = () => open ? go("shop", L.lv) : toast("Được 2 sao ở cấp " + (L.lv - 1) + " để mở cấp này");
      box.append(b);
    }
  }
  const note = (v, onclick) => { const b = el("button", "note"); b.style.setProperty("--n", C2.NOTE_COLOR[v]); b.dataset.note = v; b.append(el("b", null, v), el("span", null, "nghìn")); if (onclick) b.onclick = onclick; return b; };
  const goodsCard = (g, extra) => { const c = el("div", "good"); c.dataset.good = g.w; c.append(el("span", "e", W(g.w).emoji), el("b", null, W(g.w).en), el("span", "price", g.price + "k")); if (extra) c.append(extra); return c; };
  async function shop(lv) {
    const token = run(), L = C2.SHOP.find(x => x.lv === lv) || C2.SHOP[0], N = 5, results = [];
    $("shopTitle").textContent = "Cấp " + L.lv + ": " + L.title;
    const say = (t, tone) => bubble("shopBubble", t, tone);
    const paint = () => { $("shopDots").textContent = Array.from({ length: N }, (_, i) => i < results.length ? (results[i].ok ? "⭐" : "🌱") : "⚪").join(""); };
    for (let i = 0; i < N; i++) {
      if (token !== run()) return; paint();
      const t = C2.shopTask(L.lv), ask = $("shopAsk");
      ask.querySelector(".en").textContent = t.en; ask.querySelector(".vi").textContent = t.vi;
      const shelf = $("shelf"); shelf.textContent = ""; $("shopChoices").textContent = ""; $("payBox").hidden = t.kind !== "pay";
      let first = true, finish; const done = new Promise(r => { finish = r; });
      const right = async () => { Voice.cancel(); Voice.good(); results.push({ ok: first, words: t.items.map(g => g.w) }); paint(); say("Đúng rồi! Thank you!", "good"); await Voice.say("Thank you! Here you are.", "en"); finish(); };
      const wrong = msg => { first = false; Voice.bad(); say(msg, "bad"); };
      dbg.shop = { kind: t.kind, answer: t.answer };
      if (t.kind === "compare") {
        for (const g of t.items) { const c = goodsCard(g); c.classList.add("tap"); c.onclick = () => { Voice.say(W(g.w).en + ", " + C2.sayPrice(g.price), "en"); if (g.w === t.answer) { c.classList.add("ok"); right(); } else { c.classList.add("no"); wrong(g.price + " nghìn " + (t.cheap ? "đắt hơn" : "rẻ hơn") + " đó. Con so lại số nhé."); } }; shelf.append(c); }
      } else {
        for (const g of t.items) shelf.append(goodsCard(g));
        if (t.kind === "pay") {
          let tray = [];
          const paintTray = () => { $("tray").textContent = ""; tray.forEach((v, j) => $("tray").append(note(v, () => { tray.splice(j, 1); paintTray(); }))); $("traySum").textContent = tray.reduce((a, x) => a + x, 0) + " nghìn"; };
          const notes = $("notes"); notes.textContent = "";
          for (const v of C2.NOTES.filter(v => v <= Math.max(10, L.maxSum))) notes.append(note(v, () => { if (tray.length < 12) { tray.push(v); paintTray(); Voice.tick(); } }));
          $("trayClear").onclick = () => { tray = []; paintTray(); };
          $("payGo").onclick = () => { const sum = tray.reduce((a, x) => a + x, 0); if (sum === t.total) right(); else wrong(sum < t.total ? "Chưa đủ tiền. Cộng lại giá các món nhé: " + t.items.map(g => g.price).join(" + ") + "." : "Con đưa nhiều quá rồi. Bỏ bớt một tờ nhé."); };
          paintTray();
        } else {
          shelf.append(el("div", "paid", "Con đưa: "), note(t.paid));
          const opts = shuffle([...new Set([t.answer, Math.max(0, t.answer - 1), t.answer + 1, t.answer + 2])]).slice(0, 3);
          if (!opts.includes(t.answer)) opts[0] = t.answer;
          for (const v of shuffle(opts)) { const b = el("button", "choice", "Thối " + v + " nghìn"); b.dataset.v = v; b.onclick = () => v === t.answer ? (b.classList.add("ok"), right()) : (b.classList.add("no"), b.disabled = true, wrong("Tính lại nhé: " + t.paid + " − " + t.total + " = ?")); $("shopChoices").append(b); }
        }
      }
      $("shopHear").onclick = () => { Voice.cancel(); Voice.say(t.en, "en").then(() => t.vi && Voice.say(t.vi, "vi")); };
      say(t.kind === "compare" ? "Chạm vào món con chọn." : t.kind === "pay" ? "How much is it? Tổng cộng bao nhiêu?" : "Cô bán hàng phải thối lại bao nhiêu?");
      await Voice.say(t.en, "en"); if (token !== run()) return;
      if (results.length === i && t.vi) await Voice.say(t.vi, "vi"); if (token !== run()) return;
      if (results.length === i && t.kind !== "compare") await Voice.say("How much is it?", "en");
      await done; dbg.shop = null;
      await sleep(500);
    }
    if (token !== run()) return;
    paint();
    const r = Co.shopDone(kid(), L.lv, results);
    result({ stars: r.stars, title: "Đúng ngay lần đầu " + results.filter(x => x.ok).length + "/" + N + " lần mua!",
      more: (r.opened ? "Mở cấp " + r.opened + " rồi! " : "") + "Lần tới đi chợ với ba mẹ, con thử tự trả tiền nhé!",
      words: [...new Set(results.flatMap(x => x.words))].concat(["money", "buy"]), again: () => go("shop", r.opened || L.lv), againLabel: r.opened ? "▶ Cấp " + r.opened : "Chơi lại",
      ctx: { p: "shop", level: L.lv, right: results.filter(x => x.ok).length, of: N },
      comment: "Ở cửa hàng con hỏi: \"How much is it?\" nghĩa là \"Cái này bao nhiêu tiền?\"" });
  }

  /* =========================== KỂ CHUYỆN CÙNG CÚ =========================== */
  const pickState = { hero: "bunny", place: "forest", thing: "hat" };
  function storyHome() {
    const mk = (box, list, key) => {
      $(box).textContent = "";
      for (const w of list) { const b = el("button", "pk" + (pickState[key] === w ? " on" : "")); b.dataset.pick = w; b.append(el("span", "e", W(w).emoji), el("b", null, W(w).en), el("span", "small", W(w).vi)); b.onclick = () => { pickState[key] = w; Voice.say(W(w).en, "en"); mk(box, list, key); }; $(box).append(b); }
    };
    mk("pickHero", C2.HEROES, "hero"); mk("pickPlace", C2.PLACES, "place"); mk("pickThing", C2.THINGS, "thing");
    $("storyMake").onclick = () => go("story", Object.assign({}, pickState, { choice: null }));
    const box = $("shelfBooks"); box.textContent = ""; const k = kid();
    if (!k.books.length) box.append(el("p", "small muted", "Chưa có truyện nào. Chọn nhân vật rồi bấm \"Cú kể truyện\" nhé!"));
    k.books.forEach((b, i) => { const s = C2.story(b.hero, b.place, b.thing, b.choice); const c = el("button", "bookcard"); c.dataset.book = i; c.append(el("span", "e", W(b.hero).emoji + W(b.thing).emoji), el("b", null, s.title), el("span", "small", s.en)); c.onclick = () => go("story", Object.assign({}, b, { saved: true })); box.append(c); });
  }
  let book = null, page = 0;
  function story(b) {
    book = Object.assign({ extra: [] }, b || pickState); page = 0;
    renderPage();
  }
  function storyNow() { return C2.story(book.hero, book.place, book.thing, book.choice || "a"); }
  async function renderPage() {
    const s = storyNow(), pages = s.pages.slice(), token = run();
    for (const x of book.extra || []) pages.push({ pic: "🦉✨", vi: x, en: "", words: [] });
    $("storyTitle").textContent = s.title; $("storyPage").textContent = "Trang " + (page + 1) + "/" + pages.length;
    const p = pages[page], choosing = p.choose && !book.choice;
    $("pagePic").textContent = p.pic; $("pageVi").textContent = p.vi; $("pageEn").textContent = p.en;
    const ws = $("pageWords"); ws.textContent = ""; for (const w of p.words.filter(W)) { const c = el("button", "chip", W(w).emoji + " " + W(w).en); c.onclick = () => sayWord(w); ws.append(c); }
    $("pageChoose").hidden = !choosing;
    $("chooseA").onclick = () => { book.choice = "a"; page++; renderPage(); };
    $("chooseB").onclick = () => { book.choice = "b"; page++; renderPage(); };
    $("pagePrev").disabled = page === 0; $("pageNext").disabled = choosing;
    const last = page === pages.length - 1;
    $("pageNext").textContent = last ? "✅ Xong" : "▶";
    $("pageNext").onclick = () => last ? finishStory() : (page++, renderPage());
    $("pagePrev").onclick = () => { if (page > 0) { page--; renderPage(); } };
    $("pageHear").onclick = () => readPage(p);
    $("storyMore").hidden = !(last && K.hub && (book.extra || []).length < 3); $("storyPrint").hidden = !last;
    $("storyMore").onclick = more; $("storyPrint").onclick = printStory;
    if (choosing) { await readPage(p); if (token === run()) Voice.say("Con chọn đi: tự giúp bạn, hay nhờ bác Cú?", "vi"); }
    else readPage(p);
  }
  async function readPage(p) { Voice.cancel(); await Voice.say(p.vi, "vi"); if (p.en) await Voice.say(p.en, "en"); }
  async function more() {
    const s = storyNow(), b = $("storyMore"); b.disabled = true; b.textContent = "🦉 Cú đang nghĩ…";
    const r = await K.ask("Kể tiếp truyện này thêm một đoạn ngắn (3 câu tiếng Việt đơn giản cho bé 4-7 tuổi, kèm 1 câu tiếng Anh rất ngắn ở cuối). Không dùng tên thật của bé.",
      Object.assign(Co.context(kid()), { story: { title: s.en, hero: W(book.hero).en, place: W(book.place).en, thing: W(book.thing).en, choice: book.choice === "b" ? "asked Cú for help" : "helped the friend" } }));
    b.disabled = false; b.textContent = "🦉 Cú kể thêm";
    if (!r || !r.text) return toast("Cú chưa nghĩ ra, thử lại sau nhé");
    book.extra = (book.extra || []).concat([String(r.text).slice(0, 300)]);
    page = s.pages.length + book.extra.length - 1; renderPage();
  }
  function finishStory() {
    Voice.cancel();
    const s = storyNow();
    if (!book.saved) { const r = Co.bookDone(kid(), book); book.saved = true; result({ stars: r.first ? 3 : null, title: "Truyện \"" + s.title + "\" đã vào tủ sách!", more: "Con kể lại cho ba mẹ nghe bằng lời của con nhé.",
      words: s.pages.flatMap(p => p.words), again: () => go("storyHome"), againLabel: "📚 Tủ sách", ctx: { p: "story", title: s.en },
      comment: "The end! Con thích nhất trang nào? Kể cho Cú nghe nhé." }); }
    else go("storyHome");
  }
  function printStory() {
    const s = storyNow(), box = $("storyPrintable"); box.textContent = "";
    box.append(el("h1", null, s.title), el("h2", null, s.en));
    for (const p of s.pages) { const d = el("div", "ppage"); d.append(el("div", "pp", p.pic), el("p", null, p.vi), el("p", "en", p.en)); box.append(d); }
    for (const x of book.extra || []) box.append(el("p", null, x));
    document.body.classList.add("printing"); window.print(); setTimeout(() => document.body.classList.remove("printing"), 500);
  }

  /* home-tile lines */
  function stats(k) {
    const yb = Math.max(0, ...Object.entries(k.yoga).filter(([, y]) => y.best >= 2).map(([lv]) => +lv));
    $("statYoga").textContent = yb ? "Qua bài " + yb + "/" + C2.YLEVELS.length : "Chưa tập";
    const rec = Object.keys(k.moves).length; $("statMove").textContent = rec ? rec + " kỷ lục · " + Object.values(k.moves).reduce((a, m) => a + m.stars, 0) + "⭐" : "Chưa thử";
    const today = (k.chores[dayKey()] || []).length; $("statChores").textContent = "Hôm nay " + today + "/3 nhiệm vụ";
    $("statSafety").textContent = k.polite.plays || k.safe.plays ? "Lễ phép " + Kit.stars(k.polite.best || 0) + " · An toàn " + (allOpen() || opts().safeOK ? Kit.stars(k.safe.best || 0) : "🔒") : "Chưa chơi";
    const sb = Math.max(0, ...Object.entries(k.shop).filter(([, s]) => s.best >= 2).map(([lv]) => +lv)); $("statShop").textContent = sb ? "Qua cấp " + sb + "/" + C2.SHOP.length : "Chưa đi chợ";
    $("statStory").textContent = k.books.length ? k.books.length + " truyện trong tủ sách" : "Chưa có truyện";
  }

  return { holdBtn, screens: { yogaHome, yoga, moveHome, move, chores, safetyMenu, safety, shopHome, shop, storyHome, story }, stats, playing: s => s !== "chores" && s !== "safetyMenu" };
};
if (typeof module !== "undefined") module.exports = KNWave2;
