"use strict";
/* Sân Kỹ Năng: the fun layer. Feedback appears ON the camera picture, where the child is looking:
   - burst(): confetti shot from a point (the child's hands), one light canvas per camera box, at most 140 bits
   - cheer(): a big word that pops up in the middle ("Great!", "Combo x3!")
   - big(): a big count-down number that stays until changed; countdown() = 3, 2, 1, Go! with ticks
   - sfx(): little sounds made on the spot (no files): pop, ding, combo, whoosh, win, miss
   - COSTUMES + dress(): a crown, cat or bunny ears, a wizard hat, a cape or bird wings drawn on the child, following
     the body. Opened with the stars the child has (stars are never spent).
   Points are screen landmarks 0..1 (mirrored, like the canvas). Turned off motion: no confetti, words still show. */
const FX = (() => {
  const reduce = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const layers = new Map(); let raf = 0;
  const COLORS = ["#e53935", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#f06292", "#fb8c00"];

  function layer(box) {
    let L = layers.get(box);
    if (!L || !box.contains(L.cv)) {
      const cv = document.createElement("canvas"); cv.className = "fxcv"; box.append(cv);
      L = { cv, bits: [] }; layers.set(box, L);
    }
    const r = box.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (L.cv.width !== w || L.cv.height !== h) { L.cv.width = w; L.cv.height = h; }
    return L;
  }
  function loop() {
    raf = 0; let alive = false;
    for (const [box, L] of layers) {
      const g = L.cv.getContext("2d"), W = L.cv.width, H = L.cv.height;
      g.clearRect(0, 0, W, H);
      L.bits = L.bits.filter(b => (b.life -= 1 / 60) > 0);
      for (const b of L.bits) {
        b.vy += 0.0009; b.x += b.vx; b.y += b.vy; b.rot += b.vr;
        g.save(); g.globalAlpha = Math.min(1, b.life * 2); g.translate(b.x * W, b.y * H); g.rotate(b.rot); g.fillStyle = b.c;
        if (b.star) { star(g, 0, 0, b.s * W * 0.6); g.fill(); } else g.fillRect(-b.s * W / 2, -b.s * W / 4, b.s * W, b.s * W / 2);
        g.restore();
      }
      if (L.bits.length) alive = true;
      if (!box.isConnected) layers.delete(box);
    }
    if (alive) raf = requestAnimationFrame(loop);
  }
  function star(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
  }
  /* x, y: 0..1 inside the box. n bits; stars: some bits are little stars */
  function burst(box, x = 0.5, y = 0.5, { n = 26, stars = true, colors = COLORS, power = 1 } = {}) {
    if (!box || reduce()) return;
    const L = layer(box);
    for (let i = 0; i < n && L.bits.length < 140; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.006 + Math.random() * 0.012) * power;
      L.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.008 * power, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
        s: 0.012 + Math.random() * 0.012, c: colors[i % colors.length], star: stars && i % 3 === 0, life: 0.9 + Math.random() * 0.5 });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  /* bursts at both hands of a pose (screen landmarks), or the middle when no pose */
  function hands(box, lm, o) {
    if (typeof Motion !== "undefined") Motion.happy = performance.now() + 900;   /* the cartoon friend smiles */
    const pts = lm ? [lm[15], lm[16]].filter(p => p && (p.visibility == null || p.visibility > 0.4)) : [];
    if (!pts.length) return burst(box, 0.5, 0.45, o);
    for (const p of pts) burst(box, p.x, p.y, Object.assign({ n: 16 }, o));
  }
  function cheer(box, text, tone = "") {
    if (!box) return;
    const old = box.querySelector(".cheer"); if (old) old.remove();
    const e = document.createElement("div"); e.className = "cheer " + tone; e.textContent = text; box.append(e);
    setTimeout(() => e.remove(), 1300);
  }
  function big(box, text) {
    if (!box) return;
    let e = box.querySelector(".bignum");
    if (text == null || text === "") { if (e) e.remove(); return; }
    if (!e) { e = document.createElement("div"); e.className = "bignum"; box.append(e); }
    if (e.textContent !== String(text)) { e.textContent = text; e.classList.remove("tick"); void e.offsetWidth; e.classList.add("tick"); }
  }
  /* 3, 2, 1, Go! about 0.7 s each; alive() false = stop (the screen changed) */
  async function countdown(box, { from = 3, alive = () => true, go = "Go!" } = {}) {
    for (let i = from; i > 0; i--) { if (!alive()) return big(box, null); big(box, i); sfx("tick"); await new Promise(r => setTimeout(r, 700)); }
    if (!alive()) return big(box, null);
    big(box, go); sfx("go"); await new Promise(r => setTimeout(r, 450)); big(box, null);
  }

  /* ---------- sounds ---------- */
  function sfx(kind) {
    if (typeof Voice === "undefined" || Voice.muted) return;
    const a = Voice.ctx(); if (!a) return;
    const t = a.currentTime;
    if (kind === "pop") {
      /* a short noise burst + a falling blip */
      const n = Math.floor(a.sampleRate * 0.08), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      const s = a.createBufferSource(), g = a.createGain(); s.buffer = buf; g.gain.value = 0.35; s.connect(g).connect(a.destination); s.start(t);
      const o = a.createOscillator(), g2 = a.createGain(); o.type = "sine"; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.12);
      g2.gain.setValueAtTime(0.2, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.14); o.connect(g2).connect(a.destination); o.start(t); o.stop(t + 0.16);
      return;
    }
    if (kind === "whoosh") {
      const o = a.createOscillator(), g = a.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(1400, t + 0.25);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.32); return;
    }
    const T = (f, o) => Voice.tone(f, o);
    if (kind === "ding") return T([1320, 1760], { dur: 0.22, gap: 0.07, vol: 0.16 });
    if (kind === "combo") return T([660, 830, 990, 1320], { dur: 0.14, gap: 0.06, type: "square", vol: 0.07 });
    if (kind === "win") return T([523, 659, 784, 1047, 1319], { dur: 0.3, gap: 0.11 });
    if (kind === "miss") return T([300, 220], { type: "triangle", dur: 0.18, gap: 0.1, vol: 0.1 });
    if (kind === "tick") return T([880], { dur: 0.09, vol: 0.12 });
    if (kind === "go") return T([1047, 1568], { dur: 0.25, gap: 0.05, vol: 0.16 });
  }

  /* ---------- costumes ---------- */
  const COSTUMES = [
    { id: "none", name: "Không mặc", emoji: "🙂", need: 0 },
    { id: "crown", name: "Vương miện", emoji: "👑", need: 0 },
    { id: "cat", name: "Tai mèo", emoji: "🐱", need: 3 },
    { id: "bunny", name: "Tai thỏ", emoji: "🐰", need: 6 },
    { id: "wizard", name: "Nón phù thủy", emoji: "🧙", need: 10 },
    { id: "cape", name: "Áo choàng siêu nhân", emoji: "🦸", need: 15 },
    { id: "wings", name: "Cánh chim", emoji: "🪽", need: 20 }
  ];
  const costume = id => COSTUMES.find(c => c.id === id) || COSTUMES[1];
  const opened = (id, stars) => (costume(id).need || 0) <= (stars || 0);
  const vis = p => p && (p.visibility == null || p.visibility > 0.4);
  /* g = the skeleton canvas, lm = one pose (screen 0..1), W, H = canvas size */
  function dress(g, lm, W, H, id) {
    if (!lm || !id || id === "none") return;
    const P = i => ({ x: lm[i].x * W, y: lm[i].y * H });
    if (!vis(lm[11]) || !vis(lm[12])) return;
    const shL = P(11), shR = P(12), sw = Math.hypot(shL.x - shR.x, shL.y - shR.y);
    if (sw < 4) return;
    const nose = vis(lm[0]) ? P(0) : { x: (shL.x + shR.x) / 2, y: (shL.y + shR.y) / 2 - sw * 0.7 };
    const head = { x: nose.x, y: nose.y - sw * 0.45 }, hw = sw * 0.62;   /* top of the head, head width */
    g.save(); g.lineJoin = "round"; g.lineWidth = Math.max(2, sw * 0.03);
    if (id === "crown") {
      const y0 = head.y + sw * 0.02, h = sw * 0.36, x0 = head.x - hw / 2;
      g.fillStyle = "#fdd835"; g.strokeStyle = "#b8860b";
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y0 - h * 0.55);
      for (let i = 0; i < 5; i++) { const x = x0 + (i + 0.5) * hw / 5; g.lineTo(x, y0 - (i % 2 ? h * 0.5 : h)); g.lineTo(x0 + (i + 1) * hw / 5, y0 - h * 0.55); }
      g.lineTo(x0 + hw, y0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#e53935"; for (const i of [0, 2, 4]) { g.beginPath(); g.arc(x0 + (i + 0.5) * hw / 5, y0 - h * 0.25, sw * 0.035, 0, 7); g.fill(); }
    } else if (id === "cat" || id === "bunny") {
      for (const s of [-1, 1]) {
        const bx = head.x + s * hw * 0.32, by = head.y + sw * 0.05;
        if (id === "cat") {
          g.fillStyle = "#795548"; g.strokeStyle = "#4e342e";
          g.beginPath(); g.moveTo(bx - s * hw * 0.2, by); g.lineTo(bx + s * hw * 0.05, by - sw * 0.38); g.lineTo(bx + s * hw * 0.22, by); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = "#f8bbd0"; g.beginPath(); g.moveTo(bx - s * hw * 0.1, by - sw * 0.02); g.lineTo(bx + s * hw * 0.05, by - sw * 0.25); g.lineTo(bx + s * hw * 0.13, by - sw * 0.02); g.closePath(); g.fill();
        } else {
          g.fillStyle = "#fafafa"; g.strokeStyle = "#bdbdbd";
          g.beginPath(); g.ellipse(bx, by - sw * 0.42, hw * 0.14, sw * 0.42, s * 0.15, 0, 7); g.fill(); g.stroke();
          g.fillStyle = "#f8bbd0"; g.beginPath(); g.ellipse(bx, by - sw * 0.42, hw * 0.07, sw * 0.3, s * 0.15, 0, 7); g.fill();
        }
      }
    } else if (id === "wizard") {
      const y0 = head.y + sw * 0.08;
      g.fillStyle = "#5e35b1"; g.strokeStyle = "#311b92";
      g.beginPath(); g.moveTo(head.x - hw * 0.62, y0); g.lineTo(head.x + hw * 0.1, y0 - sw * 0.95); g.lineTo(head.x + hw * 0.62, y0); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(head.x, y0, hw * 0.8, sw * 0.08, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#fdd835"; star(g, head.x, y0 - sw * 0.4, sw * 0.09); g.fill(); star(g, head.x - hw * 0.25, y0 - sw * 0.15, sw * 0.05); g.fill();
    } else if (id === "cape") {
      if (vis(lm[23]) && vis(lm[24])) {
        const hL = P(23), hR = P(24), drop = Math.hypot(hL.x - shL.x, hL.y - shL.y) * 0.5;
        g.globalAlpha = 0.75; g.fillStyle = "#e53935";
        g.beginPath(); g.moveTo(shL.x, shL.y); g.lineTo(shR.x, shR.y);
        g.quadraticCurveTo(hR.x + sw * 0.5, hR.y + drop, hR.x + sw * 0.35, hR.y + drop * 1.6);
        g.lineTo(hL.x - sw * 0.35, hL.y + drop * 1.6); g.quadraticCurveTo(hL.x - sw * 0.5, hL.y + drop, shL.x, shL.y); g.closePath(); g.fill();
        g.globalAlpha = 1; g.fillStyle = "#fdd835"; star(g, (shL.x + shR.x) / 2, (shL.y + shR.y) / 2 + sw * 0.25, sw * 0.16); g.fill();
      }
    } else if (id === "wings") {
      /* feathers hang from each arm, from the shoulder to the hand */
      for (const [s, e, w] of [[11, 13, 15], [12, 14, 16]]) {
        if (!vis(lm[e]) || !vis(lm[w])) continue;
        const S = P(s), E = P(e), Wr = P(w);
        for (let i = 0; i < 6; i++) {
          const f = i / 5, A = i < 3 ? S : E, B = i < 3 ? E : Wr, k = (i % 3) / 2;
          const x = A.x + (B.x - A.x) * k, y = A.y + (B.y - A.y) * k, len = sw * (0.85 - f * 0.4);
          g.fillStyle = i % 2 ? "#90caf9" : "#e3f2fd"; g.strokeStyle = "#64b5f6";
          g.beginPath(); g.ellipse(x, y + len / 2, sw * 0.14, len / 2, 0, 0, 7); g.fill(); g.stroke();
        }
      }
    }
    g.restore();
  }

  return { burst, hands, cheer, big, countdown, sfx, COSTUMES, costume, opened, dress, reduce };
})();
