"use strict";
/* Sân Kỹ Năng: the cartoon body. One round, friendly owl drawn from the 33 body points (pose-core.js), used for
   - Cú showing a dance or yoga pose (drawFigure), and
   - "Hoạt hình": the child sees a little owl friend copy every move instead of the camera picture.
   With the camera picture on, only soft mittens and arm ribbons are drawn (mitts): never bones over a child. */
const Buddy = (() => {
  const LOOKS = {
    cu: { body: "#c27a3e", dark: "#a9652f", belly: "#ffe3b8", foot: "#f59a1c", scarf: "#3f62d8", hat: true },
    be1: { body: "#5aa9f2", dark: "#3b86d6", belly: "#e6f4ff", foot: "#f59a1c", scarf: "#ffc93c" },
    be2: { body: "#ff93b4", dark: "#e96f96", belly: "#ffeaf1", foot: "#f59a1c", scarf: "#7a5be0" }
  };
  const seen = p => !!p && (p.visibility == null || p.visibility >= 0.4);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  /* size and places in pixels; null when the shoulders are not seen */
  function measure(lm, W, H) {
    if (!lm || !seen(lm[11]) || !seen(lm[12])) return null;
    const P = lm.map(p => p && { x: p.x * W, y: p.y * H });
    const sh = mid(P[11], P[12]), sw = Math.hypot(P[11].x - P[12].x, P[11].y - P[12].y);
    const hip = seen(lm[23]) && seen(lm[24]) ? mid(P[23], P[24]) : { x: sh.x, y: sh.y + sw * 1.3 };
    const T = Math.max(Math.hypot(hip.x - sh.x, hip.y - sh.y), sw * 0.9); if (T < 8) return null;
    const head = seen(lm[0]) ? { x: P[0].x, y: P[0].y - T * 0.16 } : { x: sh.x, y: sh.y - T * 0.66 };
    return { P, sh, hip, T, head, r: T * 0.7 };
  }
  function limb(g, pts, w, c) {
    g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 3) { const a = pts[1], b = pts[2]; g.lineTo(a.x, a.y); g.lineTo(b.x, b.y); } else for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
    g.stroke();
  }
  const dot = (g, x, y, r, c, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };

  function draw(g, lm, W, H, { look = "be1", arms = {}, happy = false, legs = 0.7 } = {}) {
    const m = measure(lm, W, H); if (!m) return null;
    /* short, round legs: knees and feet are pulled up towards the hips */
    if (legs !== 1) for (const [h, k, a] of [[23, 25, 27], [24, 26, 28]]) for (const i of [k, a]) if (m.P[i]) m.P[i] = { x: m.P[h].x + (m.P[i].x - m.P[h].x) * legs, y: m.P[h].y + (m.P[i].y - m.P[h].y) * legs };
    const { P, sh, hip, T, head, r } = m, L = LOOKS[look] || LOOKS.be1, ok = i => seen(lm[i]);
    /* hands high above the head go round it, not across the eyes */
    for (const [e, w, d] of [[13, 15, -1], [14, 16, 1]]) if (ok(e) && ok(w) && P[w].y < head.y - T * 0.25) for (const [i, k] of [[e, 0.62], [w, 0.5]]) { const x = head.x + d * T * k; P[i] = { x: d < 0 ? Math.min(P[i].x, x - T * 0.2) : Math.max(P[i].x, x + T * 0.2), y: P[i].y }; }
    g.save();
    /* a soft shadow on the ground */
    const feet = [27, 28].filter(ok).map(i => P[i]);
    if (feet.length) { const y = Math.max(...feet.map(p => p.y)) + T * 0.12, x = feet.reduce((a, p) => a + p.x, 0) / feet.length; dot(g, x, y, T * 0.85, "#2b2f4a22", T * 0.12); }
    /* legs and shoes */
    for (const [h, k, a, s] of [[23, 25, 27, -1], [24, 26, 28, 1]]) {
      if (!ok(k)) continue;
      const top = { x: P[h].x + s * T * 0.02, y: P[h].y };
      limb(g, ok(a) ? [top, P[k], P[a]] : [top, P[k]], T * 0.4, L.dark);
      if (ok(a)) { g.fillStyle = L.foot; g.beginPath(); g.ellipse(P[a].x + s * T * 0.09, P[a].y + T * 0.08, T * 0.32, T * 0.18, 0, 0, 7); g.fill(); }
    }
    /* the body: an egg from the shoulders to the hips */
    const cx = (sh.x + hip.x) / 2, cy = (sh.y + hip.y) / 2, tilt = Math.atan2(hip.x - sh.x, hip.y - sh.y), len = Math.hypot(hip.x - sh.x, hip.y - sh.y);
    g.save(); g.translate(cx, cy); g.rotate(-tilt);
    g.fillStyle = L.body; g.beginPath(); g.ellipse(0, len * 0.04, T * 0.72, len * 0.5 + T * 0.32, 0, 0, 7); g.fill();
    g.fillStyle = L.belly; g.beginPath(); g.ellipse(0, len * 0.2, T * 0.5, len * 0.36 + T * 0.16, 0, 0, 7); g.fill();
    g.strokeStyle = L.dark + "66"; g.lineWidth = T * 0.03; g.lineCap = "round";
    for (const [x, y] of [[-0.16, 0.12], [0, 0.12], [0.16, 0.12], [-0.08, 0.28], [0.08, 0.28]]) { g.beginPath(); g.arc(x * T, y * T, T * 0.055, 0.25, Math.PI - 0.25); g.stroke(); }
    g.restore();
    /* scarf */
    limb(g, [{ x: sh.x - T * 0.46, y: sh.y + T * 0.06 }, { x: sh.x, y: sh.y + T * 0.17 }, { x: sh.x + T * 0.46, y: sh.y + T * 0.06 }], T * 0.17, L.scarf);
    /* head */
    for (const s of [-1, 1]) {
      g.fillStyle = L.body; g.beginPath(); g.moveTo(head.x + s * r * 0.95, head.y - r * 0.2); g.quadraticCurveTo(head.x + s * r * 1.05, head.y - r * 0.95, head.x + s * r * 0.86, head.y - r * 1.18);
      g.quadraticCurveTo(head.x + s * r * 0.5, head.y - r * 1.08, head.x + s * r * 0.24, head.y - r * 0.82); g.closePath(); g.fill();
      dot(g, head.x + s * r * 0.75, head.y - r * 0.86, r * 0.12, "#ffb7a0", r * 0.16);
    }
    dot(g, head.x, head.y, r * 1.04, L.body, r * 0.95);
    for (const s of [-1, 1]) dot(g, head.x + s * r * 0.4, head.y + r * 0.02, r * 0.5, L.belly, r * 0.52);
    for (const s of [-1, 1]) {
      const ex = head.x + s * r * 0.38, ey = head.y;
      dot(g, ex, ey, r * 0.34, "#fff");
      if (happy) { g.strokeStyle = "#2b2f4a"; g.lineWidth = r * 0.1; g.lineCap = "round"; g.beginPath(); g.arc(ex, ey + r * 0.09, r * 0.17, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
      else { dot(g, ex - s * r * 0.04, ey + r * 0.01, r * 0.2, "#2b2f4a", r * 0.23); dot(g, ex - s * r * 0.04 + r * 0.07, ey - r * 0.08, r * 0.075, "#fff"); }
      dot(g, head.x + s * r * 0.76, head.y + r * 0.4, r * 0.15, "#ff8f8f99", r * 0.1);
    }
    g.fillStyle = "#f59a1c"; g.beginPath(); g.moveTo(head.x - r * 0.15, head.y + r * 0.2); g.quadraticCurveTo(head.x, head.y + r * 0.1, head.x + r * 0.15, head.y + r * 0.2); g.quadraticCurveTo(head.x + r * 0.1, head.y + r * 0.42, head.x, head.y + r * 0.46); g.quadraticCurveTo(head.x - r * 0.1, head.y + r * 0.42, head.x - r * 0.15, head.y + r * 0.2); g.fill();
    if (L.hat) {
      const y = head.y - r * 0.86;
      g.fillStyle = "#28336f"; g.beginPath(); g.moveTo(head.x - r * 0.5, y - r * 0.05); g.lineTo(head.x + r * 0.5, y - r * 0.05); g.lineTo(head.x + r * 0.5, y + r * 0.16); g.quadraticCurveTo(head.x, y + r * 0.34, head.x - r * 0.5, y + r * 0.16); g.fill();
      g.fillStyle = "#33408f"; g.beginPath(); g.moveTo(head.x, y - r * 0.42); g.lineTo(head.x + r * 0.9, y - r * 0.1); g.lineTo(head.x, y + r * 0.2); g.lineTo(head.x - r * 0.9, y - r * 0.1); g.closePath(); g.fill();
      g.strokeStyle = "#ffd23f"; g.lineWidth = r * 0.06; g.beginPath(); g.moveTo(head.x + r * 0.78, y - r * 0.1); g.lineTo(head.x + r * 0.78, y + r * 0.22); g.stroke(); dot(g, head.x + r * 0.78, y + r * 0.26, r * 0.08, "#ffd23f");
    }
    /* wings in front, so a hand on the head or the tummy can be seen; the tip is the lighter mitten */
    for (const [s, e, w, a, f, d] of [[11, 13, 15, "aL", "fL", -1], [12, 14, 16, "aR", "fR", 1]]) {
      if (!ok(e)) continue;
      const top = { x: P[s].x + d * T * 0.2, y: P[s].y + T * 0.08 }, end = ok(w) ? P[w] : null;
      limb(g, end ? [top, P[e], end] : [top, P[e]], T * 0.36, "#ffffffb0");
      if (end) limb(g, [P[e], end], T * 0.3, arms[f] || L.dark);
      limb(g, [top, P[e]], T * 0.3, arms[a] || L.dark);
      if (end) { dot(g, end.x, end.y, T * 0.2, L.belly); g.strokeStyle = L.dark; g.lineWidth = T * 0.035; g.stroke(); }
    }
    g.restore();
    return m;
  }
  /* over the camera picture: a glowing mitten on each hand, and (dance) a soft ribbon along each arm in its colour */
  function mitts(g, lm, W, H, { arms = {} } = {}) {
    const m = measure(lm, W, H); if (!m) return null;
    const { P, T } = m;
    g.save();
    for (const [a, b, c] of [[11, 13, arms.aL], [13, 15, arms.fL], [12, 14, arms.aR], [14, 16, arms.fR]]) {
      if (!c || !seen(lm[a]) || !seen(lm[b])) continue;
      g.globalAlpha = 0.5; limb(g, [P[a], P[b]], T * 0.2, c);
    }
    g.globalAlpha = 1;
    for (const w of [15, 16]) {
      if (!seen(lm[w])) continue;
      const { x, y } = P[w], r = Math.max(10, T * 0.2), h = g.createRadialGradient(x, y, r * 0.2, x, y, r * 1.7);
      h.addColorStop(0, "#fff6c4ee"); h.addColorStop(1, "#ffd23f00"); g.fillStyle = h; g.beginPath(); g.arc(x, y, r * 1.7, 0, 7); g.fill();
      g.fillStyle = "#ffc93c"; g.strokeStyle = "#fff"; g.lineWidth = r * 0.16; g.lineJoin = "round"; g.beginPath();
      for (let i = 0; i < 10; i++) { const t = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r * 0.92; g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); }
      g.closePath(); g.fill(); g.stroke();
    }
    g.restore();
    return m;
  }
  return { draw, mitts, measure, LOOKS };
})();
