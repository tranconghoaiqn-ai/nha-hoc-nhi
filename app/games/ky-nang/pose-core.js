"use strict";
/* Sân Kỹ Năng: the maths of a child's body pose, with no camera and no DOM (loads in the page and in Node tests).
   Input = the 33 landmarks of MediaPipe Pose Landmarker, already turned into SCREEN coordinates: the picture is shown
   mirrored like a mirror, so x' = 1 - x; y goes down; both 0..1 of the video. The child's own LEFT side (landmarks 11,
   13, 15, 23, 25, 27) is then on the left of the screen.
   T = torso length (middle of the shoulders to middle of the hips): every distance is measured in T, so a child near or
   far from the tablet gives the same numbers.
   Segment angles, in degrees, per side: 0 = pointing down, 90 = pointing out (away from the body), 180 = up,
   negative = across the body. A dance pose = these 8 angles (arms + legs), so the stick figure, the scoring and the
   test poses all come from one description. */
const PoseCore = (() => {
  const I = { nose: 0, eyeL: 2, eyeR: 5, earL: 7, earR: 8, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, ixL: 19, ixR: 20,
    hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28, heL: 29, heR: 30, ftL: 31, ftR: 32 };
  /* segment -> [from, to, side] ; side -1 = screen left (the child's left), +1 = screen right */
  const SEG = { aL: [I.shL, I.elL, -1], fL: [I.elL, I.wrL, -1], aR: [I.shR, I.elR, 1], fR: [I.elR, I.wrR, 1],
    tL: [I.hipL, I.knL, -1], sL: [I.knL, I.anL, -1], tR: [I.hipR, I.knR, 1], sR: [I.knR, I.anR, 1] };
  const SEGS = Object.keys(SEG);
  const ARM = new Set(["aL", "fL", "aR", "fR"]);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const vis = p => p && (p.visibility == null ? 1 : p.visibility);
  const seen = (p, min = 0.5) => !!p && vis(p) >= min;

  /* torso length, centre and the other body measures of one frame; null when the shoulders or hips are not seen */
  function frame(lm, aspect = 1) {
    if (!lm || lm.length < 29) return null;
    /* aspect = video width / height, so x and y distances are in the same unit */
    const P = lm.map(p => ({ x: p.x * aspect, y: p.y, visibility: vis(p) }));
    const shM = mid(P[I.shL], P[I.shR]), hipM = mid(P[I.hipL], P[I.hipR]);
    const T = dist(shM, hipM);
    if (!(T > 0.02) || !seen(P[I.shL], 0.4) || !seen(P[I.shR], 0.4)) return null;
    return { P, T, shM, hipM, shW: dist(P[I.shL], P[I.shR]) / T, aspect };
  }
  const n = (f, a, b) => dist(f.P[a], f.P[b]) / f.T;

  /* whole body in the picture: head, hands and feet seen and inside the frame */
  function wholeBody(lm) {
    if (!lm || lm.length < 29) return false;
    return [I.nose, I.shL, I.shR, I.hipL, I.hipR, I.knL, I.knR, I.anL, I.anR].every(i => seen(lm[i], 0.5) && lm[i].y > 0.01 && lm[i].y < 0.99 && lm[i].x > 0.01 && lm[i].x < 0.99);
  }

  /* where the child should move so Cú sees the whole body: { ok, key, vi, en }. aspect = video width / height */
  function frameHint(lm, aspect = 4 / 3) {
    const no = { ok: false, key: "none", vi: "Cú chưa thấy con. Đứng trước máy nhé!", en: "Where are you?" };
    if (!lm || lm.length < 29 || !seen(lm[I.shL], 0.4) || !seen(lm[I.shR], 0.4)) return no;
    if (wholeBody(lm)) {
      const xs = [I.shL, I.shR, I.hipL, I.hipR].map(i => lm[i].x), cx = xs.reduce((a, x) => a + x, 0) / 4;
      const top = lm[I.nose].y, bottom = Math.max(lm[I.anL].y, lm[I.anR].y), hgt = bottom - top;
      if (hgt < 0.3) return { ok: true, key: "near", vi: "Tốt rồi! Lại gần thêm một bước cho Cú nhìn rõ.", en: "Come closer!" };
      if (cx < 0.25) return { ok: true, key: "right", vi: "Bước sang phải một chút.", en: "Step to the right!" };
      if (cx > 0.75) return { ok: true, key: "left", vi: "Bước sang trái một chút.", en: "Step to the left!" };
      return { ok: true, key: "ok", vi: "Tuyệt! Cú thấy cả người con rồi.", en: "Great! I can see you!" };
    }
    const feet = [I.anL, I.anR].every(i => seen(lm[i], 0.5) && lm[i].y < 0.99), head = seen(lm[I.nose], 0.5) && lm[I.nose].y > 0.01;
    const portrait = aspect < 1;
    if (!feet || !head) return { ok: false, key: "back", vi: portrait ? "Xoay máy nằm ngang, rồi lùi ra xa để Cú thấy cả chân." : "Lùi ra xa thêm để Cú thấy cả " + (head ? "chân" : "đầu và chân") + ".", en: "Step back!" };
    const sideIn = [I.shL, I.shR, I.hipL, I.hipR].every(i => lm[i].x > 0.01 && lm[i].x < 0.99);
    if (!sideIn) return { ok: false, key: lm[I.nose].x < 0.5 ? "right" : "left", vi: lm[I.nose].x < 0.5 ? "Bước sang phải để vào giữa khung." : "Bước sang trái để vào giữa khung.", en: "Move to the middle!" };
    return { ok: false, key: "back", vi: "Lùi ra xa thêm một chút.", en: "Step back!" };
  }

  function angleOf(f, s) {
    const [a, b, side] = SEG[s], A = f.P[a], B = f.P[b];
    return Math.atan2((B.x - A.x) * (side === -1 ? -1 : 1), B.y - A.y) * 180 / Math.PI;
  }
  /* the 8 segment angles; a segment whose ends are not seen is left out */
  function angles(lm, aspect = 1) {
    const f = frame(lm, aspect); if (!f) return null;
    const out = {};
    for (const s of SEGS) { const [a, b] = SEG[s]; if (seen(f.P[a]) && seen(f.P[b])) out[s] = angleOf(f, s); }
    return out;
  }
  const diff = (a, b) => { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

  /* how close a child's pose is to a target pose: 0..1, and the segment furthest off.
     Arms count 1, legs count `legs` (0.5): small children bend their legs a lot without meaning to. */
  function match(got, want, { legs = 0.5, tol = 80 } = {}) {
    if (!got || !want) return { score: 0, worst: null, off: 0 };
    let sum = 0, w = 0, worst = null, worstD = -1, off = 0;
    for (const s of SEGS) {
      if (want[s] == null || got[s] == null) continue;
      const k = ARM.has(s) ? 1 : legs, d = diff(got[s], want[s]);
      sum += k * Math.max(0, 1 - d / tol); w += k;
      if (k * d > worstD) { worstD = k * d; worst = s; off = got[s] - want[s]; }
    }
    if (!w) return { score: 0, worst: null, off: 0 };
    return { score: sum / w, worst, off: ((off + 540) % 360) - 180, worstD };
  }

  /* the strict check used for scoring (dance, yoga): a segment within `ok` degrees is right, at `tol` degrees or more
     it is wrong; an arm Cú asks for but cannot see counts as wrong; the score is 30% the average and 70% the WORST
     arm, so one arm in the wrong place cannot be made up by the others. */
  function strict(got, want, { ok = 15, tol = 42, legs = 0.5 } = {}) {
    if (!got || !want) return { score: 0, worst: null, off: 0 };
    let sum = 0, w = 0, minArm = 1, worst = null, worstD = -1, off = 0;
    for (const s of SEGS) {
      if (want[s] == null) continue;
      const k = ARM.has(s) ? 1 : legs;
      if (got[s] == null) { if (ARM.has(s)) { minArm = 0; w += k; if (worstD < 180) { worstD = 180; worst = s; off = 0; } } continue; }
      const d = diff(got[s], want[s]), c = d <= ok ? 1 : Math.max(0, 1 - (d - ok) / (tol - ok));
      sum += k * c; w += k; if (ARM.has(s)) minArm = Math.min(minArm, c);
      if (k * d > worstD) { worstD = k * d; worst = s; off = got[s] - want[s]; }
    }
    if (!w) return { score: 0, worst: null, off: 0 };
    return { score: 0.3 * (sum / w) + 0.7 * minArm, worst, off: ((off + 540) % 360) - 180, worstD };
  }
  /* scoring one frame against the pose Cú asks for, among the other poses of the game: when the child is clearly
     doing ANOTHER pose (it fits better by 0.1 or more), the frame gets only half: no mixing up wings and standing. */
  function poseScore(got, wantId, poses, o) {
    const m = strict(got, poses[wantId], o);
    if (m.score <= 0) return m;
    let other = 0, otherId = null;
    for (const id in poses) { if (id === wantId) continue; const s = strict(got, poses[id], o).score; if (s > other) { other = s; otherId = id; } }
    if (other >= m.score + 0.1) return Object.assign({}, m, { score: m.score * 0.5, like: otherId });
    return m;
  }
  /* a pose counts only when it is HELD: the score of a slot is the best, over the slot, of the lowest score inside a
     `ms` window (one lucky frame no longer counts) */
  function sustain(ms = 300) {
    let buf = [], best = 0;
    return {
      push(t, s) {
        buf.push({ t, s }); while (buf.length && t - buf[0].t > ms) buf.shift();
        if (buf.length >= 2 && t - buf[0].t >= ms * 0.7) best = Math.max(best, Math.min(...buf.map(x => x.s)));
        return best;
      },
      get best() { return best; }
    };
  }

  /* a full set of 33 landmarks (screen coordinates) built from segment angles: draws the stick figure and makes the
     poses the tests and the camera check feed in. cx, cy = middle of the hips, T = torso length, all 0..1. */
  function fromAngles(spec, { cx = 0.5, cy = 0.55, T = 0.22, aspect = 1, lean = 0, jump = 0 } = {}) {
    const A = Object.assign({ aL: 10, fL: 10, aR: 10, fR: 10, tL: 4, sL: 4, tR: 4, sR: 4 }, spec);
    const L = { a: 0.62, f: 0.58, t: 0.9, s: 0.85 };
    const pts = Array.from({ length: 33 }, () => ({ x: cx, y: cy, z: 0, visibility: 0.99 }));
    const put = (i, x, y) => { pts[i] = { x, y, z: 0, visibility: 0.99 }; };
    const y0 = cy - jump * T;
    const hipM = { x: cx * aspect, y: y0 }, shM = { x: hipM.x + Math.sin(lean * Math.PI / 180) * T, y: y0 - Math.cos(lean * Math.PI / 180) * T };
    const shW = 0.78 * T, hipW = 0.5 * T;
    const shL = { x: shM.x - shW / 2, y: shM.y }, shR = { x: shM.x + shW / 2, y: shM.y };
    const hipL = { x: hipM.x - hipW / 2, y: hipM.y }, hipR = { x: hipM.x + hipW / 2, y: hipM.y };
    const go = (p, ang, len, side) => { const r = ang * Math.PI / 180; return { x: p.x + side * Math.sin(r) * len * T, y: p.y + Math.cos(r) * len * T }; };
    const elL = go(shL, A.aL, L.a, -1), wrL = go(elL, A.fL, L.f, -1), elR = go(shR, A.aR, L.a, 1), wrR = go(elR, A.fR, L.f, 1);
    const knL = go(hipL, A.tL, L.t, -1), anL = go(knL, A.sL, L.s, -1), knR = go(hipR, A.tR, L.t, 1), anR = go(knR, A.sR, L.s, 1);
    const ixL = go(wrL, A.fL, 0.16, -1), ixR = go(wrR, A.fR, 0.16, 1);
    const nose = { x: shM.x, y: shM.y - 0.5 * T };
    const set = (i, p) => put(i, p.x / aspect, p.y);
    set(I.shL, shL); set(I.shR, shR); set(I.hipL, hipL); set(I.hipR, hipR); set(I.elL, elL); set(I.elR, elR); set(I.wrL, wrL); set(I.wrR, wrR);
    set(I.knL, knL); set(I.knR, knR); set(I.anL, anL); set(I.anR, anR); set(I.ixL, ixL); set(I.ixR, ixR); set(17, ixL); set(18, ixR); set(21, ixL); set(22, ixR);
    set(I.heL, { x: anL.x, y: anL.y + 0.05 * T }); set(I.heR, { x: anR.x, y: anR.y + 0.05 * T });
    set(I.ftL, { x: anL.x - 0.12 * T, y: anL.y + 0.06 * T }); set(I.ftR, { x: anR.x + 0.12 * T, y: anR.y + 0.06 * T });
    set(I.nose, nose);
    for (const [i, dx, dy] of [[1, -.06, -.05], [2, -.09, -.05], [3, -.12, -.05], [4, .06, -.05], [5, .09, -.05], [6, .12, -.05], [7, -.18, 0], [8, .18, 0], [9, -.05, .08], [10, .05, .08]])
      set(i, { x: nose.x + dx * T, y: nose.y + dy * T });
    return pts;
  }
  /* raw MediaPipe landmarks (not mirrored) -> screen landmarks, and back (the same flip) */
  const mirror = lm => lm && lm.map(p => Object.assign({}, p, { x: 1 - p.x }));

  /* ---------- Simon Says: is the child doing this right now? ---------- */
  /* base = the child standing still at the start: { T, hipY, shW, thigh } measured by calibrate() */
  function calibrate(frames, aspect = 1) {
    const fs = frames.map(lm => frame(lm, aspect)).filter(Boolean);
    if (fs.length < 3) return null;
    const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
    return { T: med(fs.map(f => f.T)), hipY: med(fs.map(f => f.hipM.y)), shW: med(fs.map(f => f.shW)),
      thigh: med(fs.map(f => ((f.P[I.knL].y + f.P[I.knR].y) / 2 - f.hipM.y) / f.T)), aspect };
  }
  const near = (f, a, b, r) => seen(f.P[a], 0.3) && seen(f.P[b], 0.3) && n(f, a, b) < r;
  const hand = (f, side) => side === "L" ? [I.wrL, I.ixL] : [I.wrR, I.ixR];
  const handNear = (f, side, target, r) => hand(f, side).some(h => near(f, h, target, r));
  const above = (f, a, b, m = 0) => seen(f.P[a], 0.3) && f.P[a].y < f.P[b].y - m * f.T;
  const clapHigh = f => near(f, I.wrL, I.wrR, 0.3) && f.P[I.wrL].y < f.hipM.y - 0.55 * f.T && f.P[I.wrR].y < f.hipM.y - 0.55 * f.T;
  const DETECT = {
    /* both hands high over the head (hands ON the head is "head", not this) and the elbows up too */
    handsUp: f => above(f, I.wrL, I.nose, 0.45) && above(f, I.wrR, I.nose, 0.45) && above(f, I.elL, I.shL, 0.1) && above(f, I.elR, I.shR, 0.1),
    leftUp: f => above(f, I.wrL, I.nose, 0.1) && !above(f, I.wrR, I.shR, 0),
    rightUp: f => above(f, I.wrR, I.nose, 0.1) && !above(f, I.wrL, I.shL, 0),
    nose: f => (handNear(f, "L", I.nose, 0.32) || handNear(f, "R", I.nose, 0.32)) && !DETECT.ears(f),
    head: f => {
      const top = { x: f.P[I.nose].x, y: f.P[I.nose].y - 0.38 * f.T };
      return [I.wrL, I.wrR, I.ixL, I.ixR].some(h => seen(f.P[h], 0.3) && Math.hypot(f.P[h].x - top.x, f.P[h].y - top.y) / f.T < 0.42) && !DETECT.nose(f);
    },
    ears: f => handNear(f, "L", I.earL, 0.3) && handNear(f, "R", I.earR, 0.3),
    shoulders: f => (handNear(f, "L", I.shL, 0.38) || handNear(f, "L", I.shR, 0.38)) && (handNear(f, "R", I.shR, 0.38) || handNear(f, "R", I.shL, 0.38)),
    tummy: f => { const c = mid(f.shM, f.hipM); c.y = f.hipM.y - 0.3 * f.T; return [I.wrL, I.wrR].every(h => seen(f.P[h], 0.3) && Math.hypot(f.P[h].x - c.x, f.P[h].y - c.y) / f.T < 0.45) && !clapHigh(f) && !DETECT.hips(f); },
    knees: f => handNear(f, "L", I.knL, 0.42) || handNear(f, "R", I.knR, 0.42) || handNear(f, "L", I.knR, 0.42) || handNear(f, "R", I.knL, 0.42),
    toes: f => [I.wrL, I.wrR].some(h => seen(f.P[h], 0.3) && (near(f, h, I.anL, 0.5) || near(f, h, I.anR, 0.5))),
    /* hands together in front, higher than the tummy (hands together ON the tummy is "tummy") */
    clap: f => clapHigh(f),
    armsOut: f => [[I.wrL, I.shL], [I.wrR, I.shR]].every(([w, s]) => seen(f.P[w], 0.3) && Math.abs(f.P[w].y - f.P[s].y) < 0.32 * f.T) && n(f, I.wrL, I.wrR) > 2.0,
    hips: (f, b) => [[I.wrL, I.hipL], [I.wrR, I.hipR]].every(([w, h]) => seen(f.P[w], 0.3) && n(f, w, h) < 0.42) && n(f, I.elL, I.elR) > f.shW + 0.35 && !DETECT.turn(f, b),
    oneLeg: f => seen(f.P[I.anL], 0.3) && seen(f.P[I.anR], 0.3) && Math.abs(f.P[I.anL].y - f.P[I.anR].y) > 0.28 * f.T,
    leftLeg: f => DETECT.oneLeg(f) && f.P[I.anL].y < f.P[I.anR].y,
    rightLeg: f => DETECT.oneLeg(f) && f.P[I.anR].y < f.P[I.anL].y,
    /* BOTH knees bent (one knee up is standing on one leg) */
    squat: (f, b) => { const th = (Math.max(f.P[I.knL].y, f.P[I.knR].y) - f.hipM.y) / f.T; return !DETECT.oneLeg(f) && (th < (b ? b.thigh : 0.85) * 0.55 || (!!b && (f.hipM.y - b.hipY) / b.T > 0.4)); },
    jump: (f, b) => !!b && (b.hipY - f.hipM.y) / b.T > 0.14,
    turn: (f, b) => (b ? f.shW < b.shW * 0.45 : f.shW < 0.3) || !seen(f.P[I.nose], 0.35)
  };
  /* one frame: which of the asked moves are seen. lm = screen landmarks */
  function detect(lm, id, base) {
    const f = frame(lm, base ? base.aspect : 1); if (!f) return false;
    const d = DETECT[id]; return d ? !!d(f, base) : false;
  }
  /* a move counts when it is seen for `hold` ms. events: pushes frames, says when the move is done.
     count = how many separate times (for "jump 3 times", "clap 2 times"); a time ends when the move is not seen for 120 ms */
  function holder(id, base, { hold = 300, count = 1 } = {}) {
    let since = null, gone = null, times = 0, up = false;
    return {
      push(lm, t) {
        const on = detect(lm, id, base);
        if (on) { gone = null; if (since == null) since = t; if (!up && t - since >= hold) { up = true; times++; } }
        else { if (gone == null) gone = t; if (t - gone >= 120) { since = null; up = false; } }
        return times >= count;
      },
      get times() { return times; }, get on() { return up; }
    };
  }

  /* ---------- waving a hand (to turn a page in the kitchen) ---------- */
  function waver({ need = 3, span = 1800 } = {}) {
    let xs = [];
    return {
      push(lm, t, aspect = 1) {
        const f = frame(lm, aspect); if (!f) return false;
        const w = [I.wrL, I.wrR].find(h => seen(f.P[h], 0.4) && f.P[h].y < f.shM.y);
        if (w == null) { xs = []; return false; }
        xs.push({ t, x: f.P[w].x / f.T }); xs = xs.filter(p => t - p.t <= span);
        let turns = 0, dir = 0, last = xs[0] && xs[0].x;
        for (const p of xs) { const d = p.x - last; if (Math.abs(d) > 0.22) { const s = Math.sign(d); if (dir && s !== dir) turns++; dir = s; last = p.x; } }
        if (turns >= need - 1) { xs = []; return true; }
        return false;
      }
    };
  }

  /* ---------- counting repetitions (Thử thách vận động later uses this too) ---------- */
  function counter(id, base) { const h = holder(id, base, { hold: 80, count: 1e9 }); return { push: (lm, t) => (h.push(lm, t), h.times), get times() { return h.times; } }; }

  /* two children dancing: the poses sorted left to right on screen */
  const byX = poses => (poses || []).slice().sort((a, b) => mid(a[I.shL], a[I.shR]).x - mid(b[I.shL], b[I.shR]).x);
  /* words for the segment furthest off, for a small child */
  function tip(worst, off) {
    if (!worst) return "";
    const part = { aL: "cánh tay", fL: "bàn tay", aR: "cánh tay", fR: "bàn tay", tL: "chân", sL: "chân", tR: "chân", sR: "chân" }[worst];
    const side = worst.endsWith("L") ? "bên trái màn hình" : "bên phải màn hình";
    const way = ARM.has(worst) ? (off < 0 ? "giơ cao hơn" : "hạ thấp hơn") : (Math.abs(off) > 0 ? "giống Cú hơn" : "");
    return part[0].toUpperCase() + part.slice(1) + " " + side + " " + way + " nhé";
  }
  const api = { I, SEG, SEGS, frame, wholeBody, frameHint, angles, match, strict, poseScore, sustain, diff, fromAngles, mirror, calibrate, detect, DETECT, holder, waver, counter, byX, tip };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
