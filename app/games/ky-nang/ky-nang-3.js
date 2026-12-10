"use strict";
/* Sân Kỹ Năng, đợt 3: the screens of Săn đồ, Tự chăm sóc, Họa sĩ nhí, Cảm xúc, Nhà khoa học nhí and Nhạc cùng Cú.
   Content in kn-content3.js, progress rules in kn-course.js. ky-nang.js calls KNWave3(h) with its helpers. */
const KNWave3 = h => {
  const { $, el, toast } = Kit;
  const C = KNContent, C3 = KNContent3, Co = KNCourse, P = PoseCore;
  const { K, dbg, camOn, bubble, flash, result, later, sleep, kid, opts, allOpen, W, sayWord, stops, go, holdBtn } = h;
  const run = () => h.run();
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const num = n => n < C.NUM.length ? C.NUM[n] : String(n);
  const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const chip = w => { const c = el("button", "chip", W(w).emoji + " " + W(w).en); c.onclick = () => sayWord(w); return c; };
  const levelList = (box, levels, rec, open, label, onGo) => {
    $(box).textContent = "";
    for (const L of levels) {
      const ok = allOpen() || open(L.lv), s = rec[L.lv];
      const b = el("button", "lv" + (ok ? "" : " lock") + (s && s.best >= 2 ? " pass" : "")); b.dataset.level = L.lv;
      b.append(el("span", "small muted", label + " " + L.lv), el("b", null, (ok ? "" : "🔒 ") + L.title), el("span", "small", L.about || ""), el("span", "small muted", s ? Kit.stars(s.best) + " · chơi " + s.plays + " lần" : ""));
      b.onclick = () => ok ? onGo(L.lv) : toast("Được 2 sao ở " + label.toLowerCase() + " " + (L.lv - 1) + " để mở");
      $(box).append(b);
    }
  };

  /* =========================== SĂN ĐỒ =========================== */
  function huntHome() { const k = kid(); levelList("huntLevels", C3.HUNT, k.hunt, lv => Co.huntOpen(k, lv), "Cấp", lv => go("hunt", lv)); }
  async function hunt(lv) {
    const token = run(), L = C3.HUNT.find(x => x.lv === lv) || C3.HUNT[0], round = C3.huntRound(L.lv), results = [];
    $("huntTitle").textContent = "Cấp " + L.lv + ": " + L.title;
    const say = (t, tone) => bubble("huntBubble", t, tone);
    const paint = () => { $("huntDots").textContent = round.map((_, i) => i < results.length ? (results[i].ok ? "🟢" : "⚪") : "▫️").join(""); };
    for (const it of round) {
      if (token !== run()) return; paint();
      const card = $("huntCard"), w = W(it.w);
      card.querySelector(".ico").textContent = w.topic === "color" ? "" : L.lv === 3 ? "❓" : w.emoji;
      card.style.setProperty("--sw", (C3.PALETTE.find(p => p[0] === it.w) || [0, "transparent"])[1]);
      card.classList.toggle("swatch", w.topic === "color");
      card.querySelector(".en").textContent = it.en; card.querySelector(".vi").textContent = L.noVi ? "" : it.vi;
      $("huntVi").onclick = () => { card.querySelector(".vi").textContent = it.vi + " " + w.emoji; Voice.say(it.vi, "vi"); };
      $("huntHear").onclick = () => Voice.say(it.en, "en");
      say("Chạy đi tìm rồi mang về đây nhé! Ready, go!");
      dbg.hunt = { w: it.w, i: results.length };
      const t0 = Date.now();
      const ok = await new Promise(res => {
        let done = false; const fin = v => { if (done) return; done = true; clearInterval(iv); res(v); };
        const iv = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); $("huntTime").textContent = "⏱ " + s; if (s >= 90) fin(false); }, 250);
        stops.push(() => fin(false));
        holdBtn($("huntFound"), 2000, () => fin(true));
        $("huntSkip").onclick = () => fin(false);
        Voice.say(it.en, "en");
      });
      dbg.hunt = null;
      if (token !== run()) return;
      results.push({ w: it.w, ok, secs: Math.round((Date.now() - t0) / 1000) }); paint();
      if (ok) { Voice.good(); say("Giỏi quá! " + w.en + "!", "good"); await Voice.say("Great! You found it! " + w.en + "!", "en"); }
      else { say("Không sao! Đó là: " + w.vi + " " + w.emoji, "bad"); await Voice.say("That's OK!", "en"); }
      await sleep(300);
    }
    if (token !== run()) return;
    const r = Co.huntDone(kid(), L.lv, results), fast = results.filter(x => x.ok).sort((a, b) => a.secs - b.secs)[0];
    result({ stars: r.stars, title: "Tìm được " + results.filter(x => x.ok).length + "/" + results.length + " món!",
      more: (r.opened ? "Mở cấp " + r.opened + " rồi! " : "") + (fast ? "Nhanh nhất: " + W(fast.w).en + " trong " + fast.secs + " giây. " : "") + "Nhớ cất đồ về chỗ cũ nhé!",
      words: round.map(x => x.w), again: () => go("hunt", r.opened || L.lv), againLabel: r.opened ? "▶ Cấp " + r.opened : "Săn tiếp",
      ctx: { p: "hunt", level: L.lv, found: results.filter(x => x.ok).length, of: results.length }, comment: "Con là thợ săn giỏi! Giờ mình cùng dọn đồ: tidy up!" });
  }

  /* =========================== TỰ CHĂM SÓC =========================== */
  function careHome() {
    const box = $("careList"), k = kid(); box.textContent = "";
    for (const c of C3.CARE) {
      const rec = k.care[c.id], today = rec && rec.days.includes(dayKey()), st = rec ? Co.dayStreak(rec.days) : 0;
      const b = el("button", "lesson" + (today ? " done" : "")); b.dataset.care = c.id;
      b.append(el("span", "ico", c.emoji), el("b", null, c.title), el("span", "small", c.en + " · " + c.minutes + " phút"),
        el("span", "small muted", today ? "✅ Hôm nay xong" + (st > 1 ? " · 🔥 " + st + " ngày liền" : "") : rec ? "Đã làm " + rec.times + " lần" : "Chưa làm"));
      b.onclick = () => go("care", c.id); box.append(b);
    }
  }
  let careR = null, careI = 0;
  function care(id) { careR = C3.care(id) || C3.CARE[0]; careI = 0; $("careTitle").textContent = careR.emoji + " " + careR.title + " · " + careR.en; careStep(); }
  async function careStep() {
    const s = careR.steps[careI], token = run();
    $("careStep").textContent = "Bước " + (careI + 1) + "/" + careR.steps.length;
    $("careIco").textContent = s.icon; $("careEn").textContent = s.en; $("careVi").textContent = s.vi;
    const ws = $("careWords"); ws.textContent = ""; for (const w of s.words.filter(W)) ws.append(chip(w));
    $("carePrev").disabled = careI === 0; $("careNext").textContent = careI === careR.steps.length - 1 ? "Xong rồi! 🎉" : "Tiếp ▶ Next";
    $("careTimer").hidden = !s.secs; $("careNum").textContent = s.secs ? s.secs + "s" : "";
    $("careGo").disabled = false;
    $("careGo").onclick = async () => {
      $("careGo").disabled = true;
      for (let n = 1; n <= s.secs && token === run() && careR.steps[careI] === s; n++) { $("careNum").textContent = n <= 20 ? n + " · " + num(n) : n + "s"; if (n <= 20) Voice.say(num(n), "en", { rate: 1.2 }); else Voice.tick(); await sleep(1000); }
      if (token === run()) { $("careNum").textContent = "✅"; Voice.good(); $("careGo").disabled = false; }
    };
    await Voice.say(s.vi, "vi"); if (token !== run() || careR.steps[careI] !== s) return;
    await Voice.say(s.en, "en");
  }
  $("carePrev").onclick = () => { if (careI > 0) { Voice.cancel(); careI--; careStep(); } };
  $("careHear").onclick = () => { Voice.cancel(); const s = careR.steps[careI]; Voice.say(s.vi, "vi").then(() => Voice.say(s.en, "en")); };
  $("careNext").onclick = () => {
    Voice.cancel(); if (!careR) return;
    if (careI < careR.steps.length - 1) { careI++; return careStep(); }
    const r = Co.careDone(kid(), careR.id), c = careR;
    result({ stars: r.again ? null : 3, title: r.again ? "Hôm nay con đã " + c.title.toLowerCase() + " rồi, giỏi quá!" : "Con tự " + c.title.toLowerCase() + " xong rồi!",
      more: (r.first ? "Lần đầu tiên: được 3 ⭐! " : r.again ? "" : "Thêm 1 ⭐. ") + (r.streak > 1 ? "🔥 " + r.streak + " ngày liền!" : "Mai mình làm tiếp nhé!"),
      words: c.steps.flatMap(s => s.words), again: () => go("careHome"), againLabel: "Việc khác",
      ctx: { p: "care", routine: c.en, streak: r.streak }, comment: "Clean and happy! Con tự chăm sóc mình giỏi lắm." });
  };

  /* =========================== HỌA SĨ NHÍ =========================== */
  const todayPrompt = () => { let h2 = 0; for (const ch of dayKey()) h2 = (h2 * 31 + ch.charCodeAt(0)) >>> 0; return h2 % C3.DRAW.length; };
  function artHome() {
    const k = kid(), pi = todayPrompt(), pr = C3.DRAW[pi];
    $("artPromptText").textContent = pr.en + " · " + pr.vi;
    $("artPromptGo").onclick = () => go("art", pi); $("artFree").onclick = () => go("art", -1);
    const box = $("shapeList"); box.textContent = "";
    for (const s of C3.SHAPES) {
      const r = k.shapes[s.id], b = el("button", "lv" + (r && r.best >= 2 ? " pass" : "")); b.dataset.shape = s.id;
      b.append(el("span", "big-ico", W(s.word).emoji), el("b", null, W(s.word).en), el("span", "small", W(s.word).vi), el("span", "small muted", r ? Kit.stars(r.best) : ""));
      b.onclick = () => go("art", "trace:" + s.id); box.append(b);
    }
    const g = $("gallery"); g.textContent = "";
    if (!k.gallery.length) g.append(el("p", "small muted", "Chưa có tranh nào. Vẽ rồi bấm \"Cất tranh\" nhé!"));
    k.gallery.forEach(p => { const f = el("figure"); const im = el("img"); im.src = p.img; im.alt = p.prompt || "Tranh của con"; f.append(im, el("figcaption", "small", p.prompt || "Vẽ tự do")); g.append(f); });
  }
  let color = "#e53935", size = 14, strokes = [], cur = null, mode = "free", traceId = null, artPromptI = -1;
  const cv = () => $("artCanvas");
  function redraw() {
    const c = cv(), g = c.getContext("2d"); g.fillStyle = "#fffdf7"; g.fillRect(0, 0, c.width, c.height);
    if (mode === "trace") {
      const s = C3.shape(traceId), m = Math.min(c.width, c.height), ox = (c.width - m) / 2, oy = (c.height - m) / 2;
      g.save(); g.setLineDash([14, 14]); g.strokeStyle = "#c9b48f"; g.lineWidth = 26; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
      s.path.forEach(([x, y], i) => i ? g.lineTo(ox + x * m, oy + y * m) : g.moveTo(ox + x * m, oy + y * m)); g.stroke(); g.restore();
      const [x0, y0] = s.path[0]; g.fillStyle = "#2f9e62"; g.beginPath(); g.arc(ox + x0 * m, oy + y0 * m, 16, 0, 7); g.fill();
    }
    for (const st of strokes) { g.strokeStyle = st.c; g.lineWidth = st.s; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); st.p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (st.p.length === 1) g.lineTo(st.p[0][0] + 0.1, st.p[0][1]); g.stroke(); }
  }
  const pos = e => { const c = cv(), r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  cv().addEventListener("pointerdown", e => { e.preventDefault(); cv().setPointerCapture && e.pointerId != null && cv().setPointerCapture(e.pointerId); cur = { c: color, s: mode === "trace" ? 18 : size, p: [pos(e)] }; strokes.push(cur); redraw(); });
  cv().addEventListener("pointermove", e => { if (!cur) return; cur.p.push(pos(e)); redraw(); });
  const up = () => { if (!cur) return; cur = null; if (mode === "trace") checkTrace(false); };
  cv().addEventListener("pointerup", up); cv().addEventListener("pointercancel", up); cv().addEventListener("pointerleave", up);
  const pal = $("palette");
  for (const [w, hex] of C3.PALETTE) { const b = el("button", "swatchbtn"); b.style.background = hex; b.dataset.color = w; b.title = W(w).en; b.onclick = () => { color = hex; pal.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); Voice.say(W(w).en, "en"); Co.word(kid(), w, true); }; pal.append(b); }
  document.querySelectorAll("[data-size]").forEach(b => b.onclick = () => { size = +b.dataset.size; Voice.say(size < 10 ? "small" : size > 20 ? "big" : "medium", "en"); });
  $("artUndo").onclick = () => { strokes.pop(); redraw(); };
  $("artClear").onclick = () => { strokes = []; redraw(); };
  function art(arg) {
    strokes = []; cur = null;
    if (typeof arg === "string" && arg.startsWith("trace:")) { mode = "trace"; traceId = arg.slice(6); const s = C3.shape(traceId); $("artTitle").textContent = "✏️ " + W(s.word).en + " · " + W(s.word).vi; bubble("artBubble", "Bắt đầu ở chấm xanh, đi theo đường chấm nhé! Trace the " + W(s.word).en + "."); Voice.say("Trace the " + W(s.word).en + "!", "en"); $("artSave").textContent = "✅ Xong · Done"; }
    else { mode = "free"; artPromptI = arg >= 0 ? arg : -1; const p = C3.DRAW[artPromptI]; $("artTitle").textContent = p ? "🖌️ " + p.en : "🖍️ Vẽ tự do · Free drawing"; bubble("artBubble", p ? p.vi : "Con vẽ gì cũng được! Chạm màu để nghe tên tiếng Anh."); if (p) Voice.say(p.en, "en"); $("artSave").textContent = "💾 Cất tranh"; }
    redraw();
  }
  function traceScore() {
    const c = cv(), m = Math.min(c.width, c.height), ox = (c.width - m) / 2, oy = (c.height - m) / 2;
    const pts = strokes.flatMap(s => s.p).map(([x, y]) => [(x - ox) / m, (y - oy) / m]);
    return C3.traceScore(traceId, pts);
  }
  function checkTrace(final) {
    const sc = traceScore(); dbg.trace = sc;
    if (!final) { if (sc.cover >= 0.92) finishTrace(sc); return; }
    finishTrace(sc);
  }
  function finishTrace(sc) {
    const s = C3.shape(traceId), r = Co.shapeDone(kid(), traceId, sc.score);
    result({ stars: r.stars, title: (r.stars >= 2 ? "Đẹp quá! " : "Gần được rồi! ") + "A " + W(s.word).en + "!", more: "Phủ kín " + Math.round(sc.cover * 100) + "% hình, gọn " + Math.round(sc.neat * 100) + "%.",
      words: [s.word], again: () => go("art", "trace:" + traceId), againLabel: "Tô lại", ctx: { p: "shape", shape: s.word, score: Math.round(sc.score * 100) },
      comment: "Con tìm xem trong nhà có đồ gì hình " + W(s.word).vi.replace(/^hình /, "") + " không nhé!" });
  }
  $("artSave").onclick = () => {
    if (mode === "trace") return checkTrace(true);
    if (!strokes.length) return toast("Con vẽ gì đó trước nhé!");
    const c = cv(), t = document.createElement("canvas"); t.width = 300; t.height = Math.round(300 * c.height / c.width);
    t.getContext("2d").drawImage(c, 0, 0, t.width, t.height);
    const p = C3.DRAW[artPromptI], r = Co.artSave(kid(), t.toDataURL("image/jpeg", 0.7), p ? p.en : "");
    if (!r.saved) return toast("Chưa cất được tranh");
    const used = [...new Set(strokes.map(s => (C3.PALETTE.find(x => x[1] === s.c) || [])[0]).filter(Boolean))];
    result({ stars: r.first ? 2 : null, title: "Tranh đã vào phòng tranh!", more: used.length ? "Con dùng màu: " + used.map(w => W(w).en).join(", ") + "." : "",
      words: used.concat(p ? p.words : []), again: () => go("artHome"), againLabel: "🖼️ Phòng tranh", ctx: { p: "draw", prompt: p ? p.en : "free", colors: used.map(w => W(w).en) },
      comment: "Con kể cho ba mẹ nghe về bức tranh nhé. Mở đầu bằng: \"This is my picture!\"" });
  };

  /* =========================== CẢM XÚC =========================== */
  const FACE = f => W(f).emoji;
  function feelHome() {
    const k = kid(), today = (k.feel.diary || {})[dayKey()], box = $("feelFaces"); box.textContent = "";
    for (const f of C3.FEELS) {
      const b = el("button", "face" + (today === f ? " on" : "")); b.dataset.feel = f; b.append(el("span", "e", FACE(f)), el("b", null, W(f).en), el("span", "small", W(f).vi));
      b.onclick = () => { Co.feelToday(kid(), f); K.save(); K.sendSummary(); Voice.say("I feel " + W(f).en + ".", "en"); feelHome();
        toast(f === "sad" || f === "angry" || f === "scared" || f === "tired" ? "Cảm ơn con đã kể. Vào Góc bình tĩnh với Cú nhé 🫂" : "Thật tuyệt! " + FACE(f)); };
      box.append(b);
    }
    const wk = $("feelWeek"); wk.textContent = ""; const names = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
    for (let i = 6; i >= 0; i--) { const t = Date.now() - i * 864e5, d = dayKey(t), f = (k.feel.diary || {})[d]; const c = el("div", "day" + (i === 0 ? " today" : "")); c.append(el("b", null, names[new Date(t).getDay()]), el("span", null, f ? FACE(f) : "·")); wk.append(c); }
    const q = k.feel.quiz; $("statFeelQuiz").textContent = q ? Kit.stars(q.best) + " · chơi " + q.plays + " lần" : "Chưa chơi";
    $("toFeelQuiz").onclick = () => go("feel");
    Voice.say("How do you feel today?", "en");
  }
  async function feel() {
    const token = run(), items = shuffle(C3.FEEL_SCENES).slice(0, 6), results = [];
    const paint = () => { $("feelDots").textContent = items.map((_, i) => i < results.length ? (results[i].ok ? "🟢" : "🟡") : "⚪").join(""); };
    for (const it of items) {
      if (token !== run()) return; paint();
      const card = $("feelCard"); card.querySelector(".ico").textContent = it.emoji; card.querySelector(".vi-big").textContent = it.vi;
      $("feelWhy").hidden = true; $("feelNext").hidden = true;
      const opts4 = shuffle([it.answer].concat(shuffle(C3.FEELS.filter(f => f !== it.answer)).slice(0, 3)));
      const box = $("feelChoices"); box.textContent = ""; box.classList.remove("done");
      dbg.feel = { id: it.id, answer: it.answer };
      let first = true, nextR; const next = new Promise(r => { nextR = r; });
      for (const f of opts4) {
        const b = el("button", "face"); b.dataset.feel = f; b.append(el("span", "e", FACE(f)), el("b", null, W(f).en), el("span", "small", W(f).vi));
        b.onclick = async () => {
          if (box.classList.contains("done")) return;
          Voice.say(W(f).en, "en");
          if (f === it.answer) {
            box.classList.add("done"); b.classList.add("on"); Voice.good(); results.push({ id: it.id, ok: first }); paint();
            const why = $("feelWhy"); why.hidden = false; why.className = "bubble good"; why.textContent = ""; why.append(el("span", "owl", "🦉"), el("span", "words", it.en + " " + it.tip));
            await Voice.say(it.en, "en"); if (token === run()) await Voice.say(it.tip, "vi");
            $("feelNext").hidden = false; $("feelNext").onclick = () => nextR();
          } else { first = false; b.disabled = true; b.classList.add("no"); Voice.bad(); }
        };
        box.append(b);
      }
      await Voice.say(it.vi, "vi"); if (token !== run()) return; await Voice.say("How do you feel?", "en");
      await next; dbg.feel = null;
    }
    if (token !== run()) return;
    paint(); const r = Co.feelDone(kid(), results);
    result({ stars: r.stars, title: "Đoán đúng ngay " + results.filter(x => x.ok).length + "/" + results.length + " lần!", more: "Mọi cảm xúc đều bình thường. Quan trọng là con nói ra: \"I feel…\"",
      words: items.flatMap(x => x.words), again: () => go("feel"), againLabel: "Chơi lại", ctx: { p: "feel", right: results.filter(x => x.ok).length, of: results.length },
      comment: "Khi buồn hay giận, con nhớ vào Góc bình tĩnh: hít thở thật chậm cùng Cú nhé." });
  }
  function calm() {
    const box = $("calmTools"); box.textContent = ""; $("calmStage").hidden = true;
    for (const t of C3.CALM) {
      const b = el("button", "prog"); b.style.setProperty("--c", "#2f9e62"); b.dataset.calm = t.id;
      b.append(el("span", "ico", t.emoji), el("b", null, t.en), el("span", "small muted", t.vi)); b.onclick = () => calmDo(t); box.append(b);
    }
  }
  async function calmDo(t) {
    const token = run(), st = $("calmStage"), txt = $("calmTxt"); st.hidden = false; st.scrollIntoView({ behavior: "smooth", block: "center" });
    await Voice.say(t.vi, "vi");
    if (t.id === "balloon") for (let i = 0; i < 3 && token === run(); i++) { st.className = "breath big-breath in"; txt.textContent = "Breathe in… 🎈"; Voice.say("Breathe in", "en"); await sleep(3500); if (token !== run()) return; st.className = "breath big-breath out"; txt.textContent = "Breathe out… 💨"; Voice.say("Breathe out", "en"); await sleep(3500); }
    else if (t.id === "count") for (let n = 1; n <= 5 && token === run(); n++) { txt.textContent = n + " · " + num(n); st.className = "breath big-breath " + (n % 2 ? "in" : "out"); await Voice.say(num(n), "en"); await sleep(900); }
    else if (t.id === "hug") { txt.textContent = "🤗 Big hug!"; st.className = "breath big-breath in"; await Voice.say("Big hug! I love you.", "en"); await sleep(3000); }
    else for (let i = 0; i < 2 && token === run(); i++) { txt.textContent = "✊ Squeeze… 1, 2, 3"; st.className = "breath big-breath out"; await Voice.say("Squeeze! One, two, three.", "en"); txt.textContent = "🖐️ Let go!"; st.className = "breath big-breath in"; await Voice.say("Let go!", "en"); await sleep(1200); }
    if (token !== run()) return;
    txt.textContent = "😌 I feel calm."; st.className = "breath big-breath"; Voice.say("I feel calm.", "en"); Co.word(kid(), "calm", true); K.save();
  }

  /* =========================== NHÀ KHOA HỌC NHÍ =========================== */
  function sciHome() {
    const box = $("sciList"), k = kid(); box.textContent = "";
    for (const e of C3.SCI) { const r = k.sci[e.id], b = el("button", "lesson" + (r ? " done" : "")); b.dataset.sci = e.id; b.append(el("span", "ico", e.emoji), el("b", null, e.title), el("span", "small", e.en), el("span", "small muted", r ? "Đã làm " + r.times + " lần" : "Chưa làm")); b.onclick = () => go("sci", e.id); box.append(b); }
  }
  /* asks one question with buttons; resolves the value picked */
  function ask(q, icon, options, label) {
    const card = $("sciCard"); card.querySelector(".ico").textContent = icon; card.querySelector(".vi-big").textContent = q; card.querySelector(".q").textContent = "";
    const box = $("sciChoices"); box.textContent = "";
    return new Promise(res => { for (const o of options) { const b = el("button", "choice", label(o)); b.dataset.v = o; b.onclick = () => { if (W(o)) Voice.say(W(o).en, "en"); res(o); }; box.append(b); } stops.push(() => res(null)); });
  }
  const nextBtn = text => new Promise(res => { const b = $("sciNext"); b.hidden = false; b.textContent = text; b.onclick = () => { b.hidden = true; res(true); }; stops.push(() => res(false)); });
  async function sci(id) {
    const token = run(), e = C3.sci(id) || C3.SCI[0], data = { guess: {}, real: {} };
    $("sciTitle").textContent = e.emoji + " " + e.title + " · " + e.en; $("sciBoard").textContent = ""; $("sciNext").hidden = true; $("sciChoices").textContent = "";
    bubble("sciNeed", "Chuẩn bị: " + e.need); Voice.say(e.en, "en");
    const card = $("sciCard"); card.querySelector(".ico").textContent = e.emoji; card.querySelector(".vi-big").textContent = "Ba mẹ cùng con chuẩn bị đồ nhé!"; card.querySelector(".q").textContent = "";
    dbg.sci = { id: e.id, phase: "ready" };
    if (!(await nextBtn("👩 Chuẩn bị xong · Ready"))) return;
    const lab = o => e.labels && e.labels[o] ? e.labels[o] : W(o) ? W(o).emoji + " " + W(o).en + " · " + W(o).vi : o;
    const board = $("sciBoard");
    if (e.kind === "sort") {
      $("sciPhase").textContent = "1. Đoán · Guess";
      for (const [w] of e.items) { dbg.sci = { id: e.id, phase: "guess", w }; const g = await ask("The " + W(w).en + ": float or sink?", W(w).emoji, e.options, lab); if (g == null || token !== run()) return; data.guess[w] = g; }
      $("sciPhase").textContent = "2. Thử · Try"; card.querySelector(".vi-big").textContent = "Giờ thả từng thứ vào chậu nước. Chuyện gì xảy ra?";
      for (const [w] of e.items) { dbg.sci = { id: e.id, phase: "real", w }; const r = await ask("Thả " + W(w).vi + " vào nước: nổi hay chìm?", W(w).emoji, e.options, lab); if (r == null || token !== run()) return; data.real[w] = r; }
      for (const [w, right] of e.items) { const row = el("div", "scirow"); row.append(el("span", "e", W(w).emoji), el("b", null, W(w).en), el("span", null, "Đoán: " + W(data.guess[w]).en), el("span", null, "Thật: " + W(data.real[w]).en + (data.real[w] === right ? "" : " (thường là " + W(right).en + ")")), el("span", null, data.guess[w] === data.real[w] ? "🎯" : "🤔")); board.append(row); }
    } else if (e.kind === "pick") {
      $("sciPhase").textContent = "1. Đoán · Guess"; dbg.sci = { id: e.id, phase: "guess" };
      data.guess.v = await ask(e.q, e.emoji, e.options, lab); if (data.guess.v == null || token !== run()) return;
      $("sciPhase").textContent = "2. Thử · Try"; card.querySelector(".vi-big").textContent = "Làm cùng ba mẹ rồi bấm Tiếp nhé."; $("sciChoices").textContent = "";
      dbg.sci = { id: e.id, phase: "doing" };
      if (!(await nextBtn("✅ Làm xong rồi"))) return;
      dbg.sci = { id: e.id, phase: "real" };
      data.real.v = await ask("Kết quả: " + e.q, e.emoji, e.options, lab); if (data.real.v == null || token !== run()) return;
      board.append(el("div", "scirow", "Con đoán: " + lab(data.guess.v) + " · Kết quả: " + lab(data.real.v) + (data.guess.v === data.real.v ? " 🎯" : "")));
    } else if (e.kind === "mix") {
      $("sciPhase").textContent = "Đoán rồi pha · Guess and mix";
      for (const [a, b, out] of e.pairs) {
        const others = shuffle(C3.PALETTE.map(p => p[0]).filter(x => x !== out && x !== a && x !== b && x !== "black" && x !== "white")).slice(0, 2);
        dbg.sci = { id: e.id, phase: "guess", answer: out };
        const g = await ask(W(a).en + " + " + W(b).en + " = ?", W(a).emoji + "➕" + W(b).emoji, shuffle([out].concat(others)), lab); if (g == null || token !== run()) return;
        data.guess[a + "+" + b] = g; const ok = g === out; if (ok) Voice.good(); else Voice.bad();
        const hex = (C3.PALETTE.find(p => p[0] === out) || [])[1];
        const row = el("div", "scirow"); const sw = el("span", "sw"); sw.style.background = hex; row.append(el("span", null, W(a).emoji + " + " + W(b).emoji + " ="), sw, el("b", null, W(out).en), el("span", null, ok ? "🎯" : "🤔")); board.append(row);
        await Voice.say(W(a).en + " and " + W(b).en + " make " + W(out).en + "!", "en");
      }
    } else if (e.kind === "diary") {
      $("sciPhase").textContent = "Nhật ký " + e.days + " ngày";
      const old = (kid().sci[e.id] || {}).data || { log: {} }; data.log = Object.assign({}, old.log);
      dbg.sci = { id: e.id, phase: "diary" };
      const g = await ask("Hôm nay hạt đậu trông thế nào?", "🌱", ["seed", "sprout", "small", "big"], o => ({ seed: "🫘 Vẫn là hạt", sprout: "🌱 Nhú mầm", small: "🌿 Cây nhỏ", big: "🪴 Cây cao" })[o]);
      if (g == null || token !== run()) return; data.log[dayKey()] = g;
      Object.keys(data.log).sort().slice(-e.days).forEach((d, i) => board.append(el("div", "scirow", "Ngày " + (i + 1) + " (" + d.slice(5) + "): " + ({ seed: "🫘", sprout: "🌱", small: "🌿", big: "🪴" })[data.log[d]])));
    }
    dbg.sci = null; $("sciChoices").textContent = "";
    card.querySelector(".vi-big").textContent = e.why; Voice.say(e.why, "vi");
    const r = Co.sciDone(kid(), e.id, data), hits = Object.keys(data.real).filter(k2 => data.real[k2] === data.guess[k2]).length;
    result({ stars: r.first ? 3 : null, title: "Thí nghiệm \"" + e.title + "\" xong rồi!", more: e.why, words: e.words, again: () => go("sciHome"), againLabel: "Thí nghiệm khác",
      ctx: { p: "sci", experiment: e.en, guessesRight: hits }, comment: "Nhà khoa học nhí ơi, con kể lại cho ba mẹ: con đoán gì, và điều gì đã xảy ra?" });
  }

  /* =========================== NHẠC CÙNG CÚ =========================== */
  const freq = semi => 523.25 * Math.pow(2, semi / 12);
  const play = i => { const [, semi] = C3.NOTES[i]; Voice.tone([freq(semi)], { dur: 0.45, type: "triangle", vol: 0.25 }); };
  function xylo(box, onTap, span = 8) {
    $(box).textContent = "";
    C3.NOTES.slice(0, span).forEach(([w], i) => { const b = el("button", "bar"); b.dataset.note = i; b.style.background = C3.NOTE_HEX[w]; b.style.height = (100 - i * 6) + "%"; b.append(el("span", null, W(w).en)); b.onpointerdown = e => { e.preventDefault(); light(b); play(i); onTap(i); }; $(box).append(b); });
  }
  const light = b => { b.classList.add("hit"); setTimeout(() => b.classList.remove("hit"), 220); };
  function musicHome() {
    const k = kid();
    xylo("xylo", i => { const w = C3.NOTES[i][0]; if (Math.random() < 0.34) Voice.say(W(w).en, "en"); });
    levelList("echoLevels", C3.MLEVELS.map(L => Object.assign({ about: "Cú đánh " + L.n + " nốt, con đánh lại" }, L)), k.echo, lv => Co.echoOpen(k, lv), "Cấp", lv => go("echo", lv));
    $("statClap").textContent = k.clap.plays ? "Tốt nhất " + Kit.stars(k.clap.best || 0) : "";
    $("toClap").onclick = () => go("clap");
  }
  async function echo(lv) {
    const token = run(), L = C3.MLEVELS.find(x => x.lv === lv) || C3.MLEVELS[0], N = 5, results = [];
    $("echoTitle").textContent = "Cấp " + L.lv + ": " + L.title;
    const say = (t, tone) => bubble("echoBubble", t, tone);
    let want = null, got = [], resolveRound = null, listening = false;
    xylo("echoXylo", i => { if (!listening) return; got.push(i); if (got[got.length - 1] !== want[got.length - 1]) resolveRound(false); else if (got.length === want.length) resolveRound(true); }, L.span);
    const bars = () => $("echoXylo").querySelectorAll(".bar");
    const playTune = async () => { listening = false; for (const i of want) { if (token !== run()) return; light(bars()[i]); play(i); await sleep(520); } listening = true; got = []; };
    $("echoHear").onclick = () => { if (want) playTune(); };
    const paint = () => { $("echoDots").textContent = Array.from({ length: N }, (_, i) => i < results.length ? (results[i].ok ? "🟢" : "🟡") : "⚪").join(""); };
    for (let r = 0; r < N; r++) {
      if (token !== run()) return; paint();
      want = C3.tune(L.n, Math.random, L.span); dbg.echo = { want: want.slice() };
      say("Nghe Cú đánh nè… Listen!"); await Voice.say("Listen!", "en"); if (token !== run()) return;
      await playTune(); if (token !== run()) return;
      say("Tới lượt con! Your turn!");
      let first = true, ok = false;
      for (let tries = 0; tries < 2 && !ok; tries++) {
        ok = await new Promise(res => { resolveRound = res; stops.push(() => res(false)); });
        if (token !== run()) return;
        if (!ok) { first = false; Voice.bad(); listening = false; if (tries === 0) { say("Gần đúng rồi! Nghe lại nhé. Again!", "bad"); await sleep(500); await playTune(); } }
      }
      listening = false; dbg.echo = null; results.push({ ok: ok && first }); paint();
      if (ok) { Voice.good(); say("Đúng rồi! Great!", "good"); } else say("Không sao, mình chơi bài khác nhé!", "bad");
      await sleep(700);
    }
    if (token !== run()) return;
    const res = Co.echoDone(kid(), L.lv, results);
    result({ stars: res.stars, title: "Đánh lại đúng ngay " + results.filter(x => x.ok).length + "/" + N + " lần!", more: (res.opened ? "Mở cấp " + res.opened + " rồi! " : "") + "Con nghe nhạc rất tinh!",
      words: ["music", "again", "listen"], again: () => go("echo", res.opened || L.lv), againLabel: res.opened ? "▶ Cấp " + res.opened : "Chơi lại",
      ctx: { p: "echo", level: L.lv, right: results.filter(x => x.ok).length, of: N }, comment: "Con thử hát theo các nốt nhạc nhé: la la la! Sing with me!" });
  }
  async function clap() {
    const token = run(), say = (t, tone) => bubble("clapBubble", t, tone), { bpm, beats } = C3.CLAP;
    const box = $("clapBeats"); box.textContent = ""; for (let i = 0; i < 8; i++) box.append(el("i"));
    const cam = await camOn("clapVideo", { poses: 1, note: say }); if (token !== run()) return;
    const claps = []; let was = false;
    $("clapTap").hidden = cam; $("clapTap").onpointerdown = e => { e.preventDefault(); claps.push(Beat.pos()); flash("clapFlash", "👏"); };
    if (cam) stops.push(Motion.on((poses, t, a) => { const lm = poses[0]; Motion.draw($("clapCanvas"), lm ? [lm] : []); const on = !!lm && P.detect(lm, "clap"); if (on && !was) { claps.push(Beat.pos()); flash("clapFlash", "👏"); FX.hands($("clapCam"), lm, { n: 8, power: 0.6 }); } was = on; }));
    say(cam ? "Vỗ tay mỗi khi nghe tiếng trống: one, two, three, four!" : "Không có camera: bấm nút 👏 theo nhịp nhé!");
    await Voice.say("Clap to the beat!", "en"); if (token !== run()) return;
    Beat.start(bpm, 0, 4); dbg.clap = { bpm };
    await new Promise(res => { const f = () => { if (token !== run()) return res(); const bt = Beat.pos(); const i = bt < 0 ? -1 : Math.floor(bt) % 8; box.querySelectorAll("i").forEach((x, j) => x.classList.toggle("on", j === i)); $("clapCall").textContent = bt < 0 ? String(Math.ceil(-bt)) : num((Math.floor(bt) % 4) + 1); if (bt >= beats + 0.5) return res(); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    Beat.stop(); dbg.clap = null; if (token !== run()) return;
    /* a beat counts when a clap fell within 0.3 beat of it */
    let hit = 0; for (let b = 0; b < beats; b++) if (claps.some(c => Math.abs(c - b) <= 0.3)) hit++;
    const extra = Math.max(0, claps.filter(c => c >= -0.3).length - hit), acc = Math.max(0, (hit - extra * 0.5) / beats);
    const r = Co.clapDone(kid(), acc);
    result({ stars: r.stars, title: "Vỗ đúng nhịp " + hit + "/" + beats + " lần!", more: extra > 2 ? "Con vỗ hơi nhiều: chỉ vỗ khi nghe tiếng trống nhé." : "Con giữ nhịp tốt lắm!",
      words: ["clap", "drum", "music"], again: () => go("clap"), againLabel: "Vỗ lại", ctx: { p: "clap", hit, of: beats, extra }, comment: "Clap, clap! Con là tay trống nhí. Đếm cùng Cú: one, two, three, four!" });
  }

  function stats(k) {
    const hb = Math.max(0, ...Object.entries(k.hunt).filter(([, x]) => x.best >= 2).map(([lv]) => +lv)); $("statHunt").textContent = hb ? "Qua cấp " + hb + "/" + C3.HUNT.length : "Chưa săn";
    const done = C3.CARE.filter(c => k.care[c.id] && k.care[c.id].days.includes(dayKey())).length; $("statCare").textContent = "Hôm nay " + done + "/" + C3.CARE.length + " việc";
    $("statArt").textContent = k.gallery.length ? k.gallery.length + " bức tranh" : "Chưa vẽ";
    const f = (k.feel.diary || {})[dayKey()]; $("statFeel").textContent = f ? "Hôm nay: " + W(f).emoji + " " + W(f).en : "Hôm nay con thấy thế nào?";
    $("statSci").textContent = Object.keys(k.sci).length ? Object.keys(k.sci).length + "/" + C3.SCI.length + " thí nghiệm" : "Chưa làm";
    const eb = Math.max(0, ...Object.entries(k.echo).filter(([, x]) => x.best >= 2).map(([lv]) => +lv)); $("statMusic").textContent = eb ? "Qua cấp " + eb + "/" + C3.MLEVELS.length : "Chưa chơi";
  }

  return { screens: { huntHome, hunt, careHome, care, artHome, art, feelHome, feel, calm, sciHome, sci, musicHome, echo, clap }, stats,
    playing: s => !["careHome", "artHome", "feelHome", "sciHome", "musicHome", "calm"].includes(s) };
};
if (typeof module !== "undefined") module.exports = KNWave3;
