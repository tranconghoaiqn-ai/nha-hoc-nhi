"use strict";
/* Sân Kỹ Năng, đợt 4: Đập bong bóng. Balloons rise in the camera picture and the child pops them with a hand.
   Rules in kn-pop.js, progress in kn-course.js (popOpen, popDone), confetti and sounds in fx.js.
   Without a camera the child taps the balloons on the screen. ky-nang.js calls KNWave4(h) with its helpers. */
const KNWave4 = h => {
  const { $, el, toast } = Kit;
  const CP = KNPop, Co = KNCourse;
  const { dbg, camOn, guide, bubble, result, kid, allOpen, W, stops, go } = h;
  const run = () => h.run();
  const NUMW = ["", "one", "two", "three", "four", "five"];

  function popHome() {
    const k = kid(), box = $("popLevels"); box.textContent = "";
    for (const L of CP.LEVELS) {
      const ok = allOpen() || Co.popOpen(k, L.lv), s = k.pop[L.lv];
      const b = el("button", "lv" + (ok ? "" : " lock") + (s && s.best >= 2 ? " pass" : "")); b.dataset.level = L.lv;
      b.append(el("span", "small muted", "Cấp " + L.lv), el("b", null, (ok ? "" : "🔒 ") + L.title), el("span", "small", L.about),
        el("span", "small muted", s ? Kit.stars(s.best) + " · kỷ lục " + (s.top || 0) + " quả" : ""));
      b.onclick = () => ok ? go("pop", L.lv) : toast("Được 2 sao ở cấp " + (L.lv - 1) + " để mở cấp này");
      box.append(b);
    }
  }

  /* what Cú calls in English and Vietnamese */
  function call(s) {
    const L = s.L;
    if (L.mode === "free") return { en: "Pop the balloons!", vi: "Làm nổ thật nhiều bong bóng!", ico: "🎈" };
    if (L.mode === "color") { const w = W(s.target); return { en: "Pop the " + w.en + " one!", vi: "Làm nổ bóng " + w.vi + "!", ico: w.emoji }; }
    return { en: "Pop number " + NUMW[s.target] + "!", vi: "Làm nổ bóng số " + s.target + "!", ico: String(s.target) };
  }
  function drawBalloons(cv, s) {
    const g = cv.getContext("2d"), Wd = cv.width, H = cv.height;
    g.clearRect(0, 0, Wd, H);
    for (const b of s.balloons) {
      const x = CP.xOf(b) / s.aspect * Wd, y = b.y * H, r = b.r * H;
      g.strokeStyle = "#ffffffaa"; g.lineWidth = Math.max(1.5, r * 0.04);
      g.beginPath(); g.moveTo(x, y + r * 1.15); g.quadraticCurveTo(x - r * 0.2, y + r * 1.6, x + r * 0.05, y + r * 2.1); g.stroke();
      g.fillStyle = b.hex; g.beginPath(); g.ellipse(x, y, r * 0.88, r * 1.05, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(x - r * 0.12, y + r * 1.15); g.lineTo(x + r * 0.12, y + r * 1.15); g.lineTo(x, y + r * 1.0); g.fill();
      g.fillStyle = "#ffffff66"; g.beginPath(); g.ellipse(x - r * 0.32, y - r * 0.4, r * 0.18, r * 0.3, -0.4, 0, 7); g.fill();
      if (s.L.mode === "number") {
        g.fillStyle = b.color === "yellow" || b.color === "pink" ? "#222" : "#fff"; g.font = "bold " + Math.round(r * 1.0) + "px system-ui, sans-serif";
        g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(b.num), x, y + r * 0.05);
      }
    }
  }

  async function pop(lv) {
    const token = run(), L = CP.level(lv), box = $("popCam");
    $("popTitle").textContent = "Cấp " + L.lv + ": " + L.title; $("popScore").textContent = "0"; $("popWord").textContent = ""; $("popTime").textContent = L.secs + " giây";
    const say = (t, tone) => bubble("popBubble", t, tone);
    const bc = $("popBalloons"); bc.getContext("2d").clearRect(0, 0, bc.width, bc.height);
    const cam = await camOn("popVideo", { poses: 1, note: say }); if (token !== run()) return;
    let latest = null;
    if (cam) {
      stops.push(Motion.on(poses => { latest = poses[0] || null; Motion.draw($("popCanvas"), latest ? [latest] : []); }));
      await guide(box, () => latest, { token, say, max: 8000 }); if (token !== run()) return;
    } else $("popCanvas").getContext("2d").clearRect(0, 0, 640, 480);
    $("popManual").hidden = cam;
    const s = CP.make(lv, { aspect: cam ? Motion.aspect() : bc.width / bc.height });
    if (L.mode !== "free") CP.pickTarget(s);
    const card = $("popCard");
    const showCall = (speak = true) => { const c = call(s); card.querySelector(".ico").textContent = c.ico; card.querySelector(".en").textContent = c.en; card.querySelector(".vi").textContent = c.vi; if (speak) Voice.say(c.en, "en"); };
    showCall(false);
    say(cam ? "Giơ tay chạm vào bóng nhé! Ready?" : "Chạm vào bóng trên màn hình nhé!");
    await Voice.say(call(s).en, "en");
    await FX.countdown(box, { alive: () => token === run() }); if (token !== run()) return;
    const words = new Set(["balloon", "pop"]); let lastSaid = 0, lastTarget = s.target;
    const onPops = pops => {
      for (const { b, ok } of pops) {
        FX.burst(box, CP.xOf(b) / s.aspect, b.y, { n: 18, colors: [b.hex, "#ffffff", "#fdd835"], stars: ok });
        FX.sfx(ok ? "pop" : "miss");
        if (ok) {
          if (L.mode !== "free") { words.add(L.mode === "color" ? b.color : NUMW[b.num]); FX.cheer(box, "Yes! " + (L.mode === "color" ? W(b.color).en : NUMW[b.num]) + "!"); }
          else if (Date.now() - lastSaid > 1500) { lastSaid = Date.now(); words.add(b.color); $("popWord").textContent = W(b.color).emoji + " " + W(b.color).en; Voice.say(W(b.color).en, "en", { rate: 1.1 }); }
        } else { say("Ối, đó là " + (L.mode === "color" ? "màu " + W(b.color).vi : "số " + b.num) + ". " + call(s).vi, "bad"); }
      }
      $("popScore").textContent = s.score;
      if ([5, 10, 15, 20].includes(s.score) && pops.some(x => x.ok)) { FX.cheer(box, s.score + " 🎈 Great!", "big"); FX.sfx("combo"); }
      if (s.target !== lastTarget) { lastTarget = s.target; showCall(true); }
    };
    if (!cam) {
      const tap = e => {
        const r = bc.getBoundingClientRect(), p = { x: (e.clientX - r.left) / r.width * s.aspect, y: (e.clientY - r.top) / r.height };
        onPops(CP.hit(s, [p]));
      };
      bc.addEventListener("pointerdown", tap); stops.push(() => bc.removeEventListener("pointerdown", tap));
    }
    let last = performance.now();
    await new Promise(resolve => {
      const frame = () => {
        if (token !== run()) return resolve();
        const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
        CP.step(s, dt);
        if (cam && latest) {
          const hands = [15, 16, 19, 20].map(i => latest[i]).filter(p => p && (p.visibility == null || p.visibility > 0.4)).map(p => ({ x: p.x * s.aspect, y: p.y }));
          const pops = CP.hit(s, hands); if (pops.length) onPops(pops);
        }
        drawBalloons(bc, s);
        $("popTime").textContent = Math.max(0, Math.ceil(L.secs - s.t)) + " giây";
        dbg.pop = { lv, score: s.score, target: s.target, balloons: s.balloons.map(b => ({ x: CP.xOf(b) / s.aspect, y: b.y, color: b.color, num: b.num })) };
        if (s.over) return resolve();
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    dbg.pop = null;
    if (token !== run()) return;
    bc.getContext("2d").clearRect(0, 0, bc.width, bc.height);
    const r = Co.popDone(kid(), lv, s.score, [...words]);
    result({ stars: r.stars, title: "Con làm nổ " + s.score + " quả bóng!" + (s.wrong ? " (" + s.wrong + " quả nhầm)" : ""),
      more: (r.opened ? "Mở cấp " + r.opened + " rồi! " : "") + "Kỷ lục của con: " + r.top + " quả.",
      words: [...words], again: () => go("pop", lv), againLabel: r.opened ? "▶ Cấp " + r.opened : "Chơi lại",
      ctx: { p: "pop", level: lv, score: s.score, wrong: s.wrong },
      comment: r.stars >= 2 ? "Tay con nhanh quá! Nói to cùng Cú: balloon, pop!" : "Lùi xa một chút và giơ cao tay để chạm bóng nhé!" });
    if (r.opened) $("resAgain").onclick = () => { $("result").classList.remove("on"); go("pop", r.opened); };
  }

  function stats(k) {
    const b = Math.max(0, ...Object.entries(k.pop).filter(([, x]) => x.best >= 2).map(([lv]) => +lv));
    const top = Math.max(0, ...Object.values(k.pop).map(x => x.top || 0));
    $("statPop").textContent = b ? "Qua cấp " + b + "/" + CP.LEVELS.length + " · kỷ lục " + top : top ? "Kỷ lục " + top + " quả" : "Chưa chơi";
  }
  return { screens: { popHome, pop }, stats, playing: s => s !== "popHome" };
};
