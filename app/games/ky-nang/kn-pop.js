"use strict";
/* Sân Kỹ Năng: Đập bong bóng (balloon pop). Balloons rise in the camera picture; the child pops them with a hand.
   Pure rules here (spawn, rise, hit, stars), drawn and played by ky-nang-4.js. Coordinates: x 0..aspect, y 0..1
   (aspect = picture width / height), so a round balloon stays round. rnd = random 0..1 (tests pass their own). */
const KNPop = (() => {
  const C = typeof KNContent !== "undefined" ? KNContent : require("./kn-content.js");
  if (typeof KNContent3 === "undefined" && typeof require !== "undefined") require("./kn-content3.js");
  Object.assign(C.WORDS, { balloon: { en: "balloon", vi: "quả bóng bay", emoji: "🎈", topic: "thing" }, pop: { en: "pop", vi: "làm nổ, bụp", emoji: "💥", topic: "move" } });
  const COLORS = [["red", "#e53935"], ["blue", "#1e88e5"], ["yellow", "#fdd835"], ["green", "#43a047"], ["purple", "#8e24aa"], ["pink", "#f06292"], ["orangeC", "#fb8c00"]];
  /* mode: free = every balloon counts; color = only the colour Cú calls; number = only the number Cú calls.
     goal = scores for 1, 2, 3 stars */
  const LEVELS = [
    { lv: 1, title: "Bong bóng bay", about: "Chạm tay làm nổ thật nhiều bong bóng!", mode: "free", secs: 40, every: 0.9, speed: 0.13, goal: [6, 12, 18], colors: 4 },
    { lv: 2, title: "Đúng màu", about: "Cú gọi màu tiếng Anh: \"Pop the red one!\"", mode: "color", secs: 45, every: 0.8, speed: 0.12, goal: [4, 8, 12], colors: 5 },
    { lv: 3, title: "Đúng số", about: "Cú gọi số: \"Pop number three!\"", mode: "number", secs: 50, every: 0.85, speed: 0.11, goal: [4, 7, 10], colors: 7 }
  ];
  const level = lv => LEVELS.find(L => L.lv === lv) || LEVELS[0];

  function make(lv, { aspect = 4 / 3, rnd = Math.random } = {}) {
    const L = level(lv);
    const s = { L, aspect, t: 0, nextAt: 0.3, id: 0, balloons: [], score: 0, wrong: 0, popped: 0, target: null, over: false };
    return s;
  }
  function spawn(s, rnd = Math.random) {
    const L = s.L, r = 0.075 + rnd() * 0.025;
    const c = COLORS[Math.floor(rnd() * Math.min(L.colors, COLORS.length))];
    const b = { id: ++s.id, x: r + rnd() * (s.aspect - 2 * r), y: 1 + r, r, color: c[0], hex: c[1], num: 1 + Math.floor(rnd() * 5),
      vy: L.speed * (0.8 + rnd() * 0.5), wob: rnd() * 6.28 };
    /* keep the called target reachable: every third balloon is one */
    if (s.target && s.id % 3 === 0) { if (L.mode === "color") { b.color = s.target; b.hex = (COLORS.find(x => x[0] === s.target) || c)[1]; } else if (L.mode === "number") b.num = s.target; }
    s.balloons.push(b);
    return b;
  }
  /* moves time on by dt seconds; returns the balloons that floated away */
  function step(s, dt, rnd = Math.random) {
    if (s.over) return [];
    s.t += dt;
    while (s.t >= s.nextAt) { spawn(s, rnd); s.nextAt += s.L.every; }
    for (const b of s.balloons) { b.y -= b.vy * dt; b.wob += dt * 2.2; }
    const gone = s.balloons.filter(b => b.y < -b.r);
    s.balloons = s.balloons.filter(b => b.y >= -b.r);
    if (s.t >= s.L.secs) s.over = true;
    return gone;
  }
  const xOf = b => b.x + Math.sin(b.wob) * 0.02;
  /* hands = points {x, y} in the same units. Returns [{ b, ok }]: ok = it counted (free mode, or the called target) */
  function hit(s, hands, rnd = Math.random) {
    const out = [];
    for (const p of hands) {
      for (const b of s.balloons) {
        if (b.dead) continue;
        if (Math.hypot(p.x - xOf(b), p.y - b.y) <= b.r * 1.15) {
          b.dead = true;
          const ok = s.L.mode === "free" || (s.L.mode === "color" ? b.color === s.target : b.num === s.target);
          if (ok) s.score++; else s.wrong++;
          s.popped++; out.push({ b, ok });
        }
      }
    }
    s.balloons = s.balloons.filter(b => !b.dead);
    if (out.some(x => x.ok) && s.L.mode !== "free") pickTarget(s, rnd);
    return out;
  }
  /* the next thing Cú calls: one that is on screen if possible */
  function pickTarget(s, rnd = Math.random) {
    const L = s.L; if (L.mode === "free") return (s.target = null);
    const on = s.balloons.map(b => L.mode === "color" ? b.color : b.num);
    const all = L.mode === "color" ? COLORS.slice(0, L.colors).map(c => c[0]) : [1, 2, 3, 4, 5];
    const pool = on.length ? on : all;
    let t; do { t = pool[Math.floor(rnd() * pool.length)]; } while (pool.length > 1 && t === s.target && new Set(pool).size > 1);
    return (s.target = t);
  }
  const stars = (lv, score) => { const g = level(lv).goal; return score >= g[2] ? 3 : score >= g[1] ? 2 : score >= g[0] ? 1 : 0; };

  const api = { COLORS, LEVELS, level, make, spawn, step, hit, pickTarget, stars, xOf };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
