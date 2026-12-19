"use strict";
/* Variations of the accompaniment styles, the 4-bar editor's helpers, automatic variation, and the bar-by-bar
   reading of a take ("Cú thẩm định" without AI). Patterns use the GPatterns notation (B, 1-6, X, L, Đ, P, S, -).
   No DOM. */
const GVary = (() => {
  const P = (typeof GPatterns !== "undefined") ? GPatterns : require("./patterns.js");

  /* lvl 1 easy .. 3 hard. A variation may be 1, 2 or 4 bars; it is repeated to fill 4 bars. */
  const LIB = {
    ballad: [
      { id: "b-quat", name: "Quạt cơ bản", lvl: 1, text: "X - X L - L X L" },
      { id: "b-rai", name: "Rải 8 cú", lvl: 1, text: "B 3 2 3 1 3 2 3" },
      { id: "b-43234", name: "Rải B 43234", lvl: 2, text: "B 4 3 2 3 4 3 2" },
      { id: "b-kep", name: "Rải 2 dây (B 3 21)", lvl: 2, text: "B 3 21 3 B 3 21 3" },
      { id: "b-bass", name: "Rải bass luân phiên", lvl: 2, text: "B 3 2 1 4 3 2 1" },
      { id: "b-chan", name: "Chặn phách 2 và 4", lvl: 2, text: "X - Đ L - L Đ L" },
      { id: "b-palm", name: "Palm + slap", lvl: 3, text: "P - P L S - P L" },
      { id: "b-raiquat", name: "Rải sang quạt (2 ô)", lvl: 3, text: "B 3 2 3 1 3 2 3 X - X L - L X L" }
    ],
    slowrock: [
      { id: "s-quat", name: "Quạt cơ bản", lvl: 1, text: "X X L X X L X X L X X L" },
      { id: "s-rai", name: "Rải 6 nốt", lvl: 1, text: "B 3 2 1 2 3 B 3 2 1 2 3" },
      { id: "s-43234", name: "Rải B 43234", lvl: 2, text: "B 4 3 2 3 4 B 4 3 2 3 4" },
      { id: "s-nghi", name: "Quạt nghỉ giữa", lvl: 2, text: "X - L X - L X - L X - L" },
      { id: "s-bass", name: "Bass + quạt", lvl: 2, text: "B X L X X L B X L X X L" },
      { id: "s-chan", name: "Chặn phách 2 và 4", lvl: 3, text: "X X L Đ X L X X L Đ X L" },
      { id: "s-raiquat", name: "Rải sang quạt (2 ô)", lvl: 3, text: "B 3 2 1 2 3 B 3 2 1 2 3 X X L Đ X L X X L Đ X L" }
    ],
    bolero: [
      { id: "o-rai", name: "Rải B 321", lvl: 1, text: "B 3 2 1 B 1 2 3" },
      { id: "o-quat", name: "Bass + quạt", lvl: 1, text: "B - X L Đ - X L" },
      { id: "o-bass", name: "Bass đôi", lvl: 2, text: "B - X L B - X L" },
      { id: "o-luan", name: "Rải bass luân phiên", lvl: 2, text: "B 3 2 3 4 3 2 3" },
      { id: "o-chan", name: "Chặn kép", lvl: 2, text: "B - Đ L Đ - Đ L" },
      { id: "o-thung", name: "Gõ thùng", lvl: 3, text: "B - S L B - S L" },
      { id: "o-dan", name: "Quạt dày", lvl: 3, text: "B X L X Đ X L X" }
    ],
    valse: [
      { id: "v-rai", name: "Rải B 3232", lvl: 1, text: "B - 3 2 3 2" },
      { id: "v-quat", name: "Bass + 2 quạt", lvl: 1, text: "B - X - X -" },
      { id: "v-ql", name: "Quạt xuống lên", lvl: 2, text: "B - X L X L" },
      { id: "v-rai6", name: "Rải 6 nốt", lvl: 2, text: "B 3 2 1 2 3" },
      { id: "v-kep", name: "Rải 2 dây", lvl: 2, text: "B 3 21 3 21 3" },
      { id: "v-chan", name: "Chặn", lvl: 3, text: "B - Đ - Đ -" },
      { id: "v-mix", name: "Quạt + chặn", lvl: 3, text: "B - X L Đ L" }
    ],
    bossa: [
      { id: "n-rai", name: "Rải cơ bản", lvl: 1, text: "B 3 2 B - 3 B 3" },
      { id: "n-quat", name: "Bass + bấm", lvl: 1, text: "B X - X B - X -" },
      { id: "n-day", name: "Bấm dày", lvl: 2, text: "B X - X B X - X" },
      { id: "n-kep", name: "Bấm 2 dây", lvl: 2, text: "B 32 - 32 B - 32 -" },
      { id: "n-2o", name: "Bossa 2 ô", lvl: 3, text: "B X - X B - X - B - X - B X - X" },
      { id: "n-nghi", name: "Bấm nghỉ cuối", lvl: 3, text: "B X - X B X - -" }
    ],
    rumba: [
      { id: "r-rai", name: "Rải B 32", lvl: 1, text: "B 3 2 B 3 2 B 3" },
      { id: "r-quat", name: "Quạt 3-3-2", lvl: 1, text: "X - - X - - X -" },
      { id: "r-ql", name: "Quạt có lên", lvl: 2, text: "X - L X - L X L" },
      { id: "r-rai2", name: "Rải 3-3-2 kín", lvl: 2, text: "B 3 2 B 3 2 3 2" },
      { id: "r-chan", name: "Chặn Rumba", lvl: 2, text: "B - - Đ - L Đ L" },
      { id: "r-xen", name: "Quạt chặn xen", lvl: 3, text: "X - Đ X - Đ X L" },
      { id: "r-raiquat", name: "Rải quạt xen kẽ (2 ô)", lvl: 3, text: "B 3 2 B 3 2 B 3 X - L X - L X L" }
    ],
    disco: [
      { id: "d-quat", name: "Quạt đều móc đơn", lvl: 1, text: "X L X L X L X L" },
      { id: "d-rai", name: "Rải bass + 3 dây", lvl: 1, text: "B 3 2 3 B 3 2 3" },
      { id: "d-bass", name: "Bass + quạt", lvl: 2, text: "B L X L B L X L" },
      { id: "d-chan", name: "Chặn phách 2 và 4", lvl: 2, text: "B L Đ L B L Đ L" },
      { id: "d-palm", name: "Palm nảy", lvl: 2, text: "P L P L P L P L" },
      { id: "d-slap", name: "Bass + slap", lvl: 3, text: "B L S L B L S L" },
      { id: "d-2o", name: "Bass luân phiên + chặn (2 ô)", lvl: 3, text: "B L Đ L 4 L Đ L B L Đ L 4 L Đ L" }
    ],
    chacha: [
      { id: "c-quat", name: "Quạt 1 2 3-và 4", lvl: 1, text: "X - X - X L X -" },
      { id: "c-rai", name: "Rải cha cha", lvl: 1, text: "B 3 2 3 B 3 2 1" },
      { id: "c-chan", name: "Bass + chặn", lvl: 2, text: "B - Đ - B L Đ -" },
      { id: "c-bass", name: "Bass luân phiên", lvl: 2, text: "B - X - 4 X X -" },
      { id: "c-palm", name: "Palm + chặn", lvl: 2, text: "P - Đ - P L Đ -" },
      { id: "c-2o", name: "Quạt sang chặn (2 ô)", lvl: 3, text: "X - X - X L X - B - Đ - B L Đ -" }
    ],
    tango: [
      { id: "t-quat", name: "Quạt 4 phách dứt khoát", lvl: 1, text: "X - X - X - X -" },
      { id: "t-rai", name: "Rải tango", lvl: 1, text: "B - 3 2 B - 3 2" },
      { id: "t-l", name: "Quạt + lên cuối ô", lvl: 2, text: "X - X - X - X L" },
      { id: "t-chan", name: "Chặn phách 2 và 4", lvl: 2, text: "X - Đ - X - Đ L" },
      { id: "t-bass", name: "Bass luân phiên", lvl: 2, text: "B - X - 4 - X L" },
      { id: "t-2o", name: "Quạt sang chặn (2 ô)", lvl: 3, text: "X - X - X - X L X - Đ - X L X -" }
    ],
    blues: [
      { id: "bl-quat", name: "Quạt shuffle", lvl: 1, text: "X - L X - L X - L X - L" },
      { id: "bl-rai", name: "Rải shuffle", lvl: 1, text: "B - 3 2 - 3 B - 3 2 - 3" },
      { id: "bl-shuf", name: "Bass shuffle", lvl: 2, text: "B - 4 B - 4 B - 4 B - 4" },
      { id: "bl-chan", name: "Chặn phách 2 và 4", lvl: 2, text: "X - L Đ - L X - L Đ - L" },
      { id: "bl-palm", name: "Palm shuffle", lvl: 2, text: "P - P P - P P - P P - P" },
      { id: "bl-2o", name: "Quạt sang bass shuffle (2 ô)", lvl: 3, text: "X - L X - L X - L X - L B - 4 B - 4 B - 4 B - 4" }
    ],
    fox: [
      { id: "f-rai", name: "Bass + nốt", lvl: 1, text: "B 3 B 3" },
      { id: "f-quat", name: "Bass + quạt", lvl: 1, text: "B X B X" },
      { id: "f-luan", name: "Bass luân phiên", lvl: 2, text: "B X 4 X" },
      { id: "f-kep", name: "Bass + 2 dây", lvl: 2, text: "B 32 B 32" },
      { id: "f-chan", name: "Bass + chặn", lvl: 2, text: "B Đ B Đ" },
      { id: "f-luan-chan", name: "Luân phiên + chặn", lvl: 3, text: "B Đ 4 Đ" },
      { id: "f-2o", name: "Đi bass 2 ô", lvl: 3, text: "B X B X 4 X 4 X" }
    ]
  };
  const lib = id => LIB[id] || [];

  const per = (meter, sub) => meter * sub;
  /* text -> list of bars (arrays of slots) */
  function bars(text, meter, sub) {
    const s = P.parse(text), n = per(meter, sub), out = [];
    for (let i = 0; i < s.length; i += n) out.push(s.slice(i, i + n));
    return out;
  }
  /* repeat a 1-, 2- or 3-bar pattern to `n` bars */
  function toBars(text, meter, sub, n = 4) {
    const b = bars(text, meter, sub); if (!b.length) return "";
    const out = []; for (let i = 0; i < n; i++) out.push(b[i % b.length].join(" "));
    return out.join(" ");
  }

  /* the editor's tools (one tap paints a slot with the chosen one; tapping the same again clears it) */
  const TOOLS = ["B", "X", "L", "Đ", "P", "S", "1", "2", "3", "4", "21", "32", "-"];

  /* a small seeded random, so a test can repeat a variation */
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const isPick = t => /^[1-6]+$/.test(t);
  const isStrum = t => /^[XLP]$/.test(t);

  /* automatic variation of a pattern over 4 bars. The frame of the style stays: the first slot of every bar and every
     bass note. Level 1 changes one slot in bars 2-4, level 2 two slots in every bar and ends bar 4 with a fill, level 3
     three slots per bar, a fill, and may shift a stroke off the beat. */
  function vary(text, meter, sub, level = 2, seed = Date.now()) {
    const R = rng(seed), src = bars(toBars(text, meter, sub, 4), meter, sub), n = per(meter, sub);
    if (src.length !== 4) return text;
    const all = src.flat(), pick = all.filter(isPick).length > all.filter(isStrum).length;
    const choose = a => a[Math.floor(R() * a.length)];
    const beatOf = k => Math.floor(k / sub), onBeat = k => k % sub === 0;
    const strokes = b => b.filter(t => t !== "-").length;
    /* the changes one slot can take */
    function change(bar, k) {
      const t = bar[k];
      if (k === 0 || t === "B") return null;
      const opts = [];
      if (pick) {
        if (t === "-") opts.push(choose(["3", "2", "1"]));
        else if (isPick(t)) {
          const d = +t[0];
          if (t.length === 1) { if (d > 1) opts.push(String(d - 1)); if (d < 4) opts.push(String(d + 1)); opts.push(t + String(Math.max(1, d - 1)).replace(t, "")); }
          else opts.push(t[0]);
          if (strokes(bar) > 3 && !onBeat(k)) opts.push("-");
          if (onBeat(k) && beatOf(k) === Math.floor(meter / 2) && meter > 2) opts.push("4");
        }
      } else {
        /* the strumming hand is a pendulum: down on the beat, up on the "and". A variation may skip a stroke or
           change its colour (muted, palm), never turn the hand round (0.20; before, an up could become a down
           on the "and" and the learner's hand had to stop) */
        const down = onBeat(k) || sub === 3;
        if (t === "-") opts.push(down ? "X" : "L");
        else if (t === "X") { if (onBeat(k) && (beatOf(k) % 2 === 1 || meter === 3)) opts.push("Đ"); if (onBeat(k)) opts.push("P"); if (strokes(bar) > 3 && k % sub !== 0) opts.push("-"); if (strokes(bar) > 3 && beatOf(k) !== 0 && onBeat(k)) opts.push("-"); }
        else if (t === "L") { if (strokes(bar) > 3) opts.push("-"); if (down) opts.push("X"); }
        else if (t === "P") opts.push("X");
        else if (t === "Đ") opts.push(level >= 3 ? "S" : "X");
        else if (t === "S") opts.push("Đ");
      }
      const o = opts.filter(x => x && x !== t && /^(-|[BXLĐPS]|[1-6]{1,3})$/.test(x));
      return o.length ? choose(o) : null;
    }
    function fill(bar) {
      const last = (meter - 1) * sub;
      const run = pick ? ["3", "2", "1"] : ["X", "L", "X"];
      for (let j = 0; j < sub; j++) if (last + j > 0 && bar[last + j] !== "B") bar[last + j] = run[j % run.length];
    }
    for (let tries = 0; tries < 8; tries++) {
      const out = src.map(b => b.slice());
      out.forEach((bar, bi) => {
        let todo = level === 1 ? (bi === 0 ? 0 : 1) : level === 2 ? 2 : 3;
        for (let guard = 0; todo > 0 && guard < 20; guard++) {
          const k = Math.floor(R() * n), c = change(bar, k);
          if (c != null) { bar[k] = c; todo--; }
        }
        if (bi === 3 && level >= 2) fill(bar);
        /* level 3: the last beat pushed half a beat early (anticipation). On the "and" the hand is going up, so
           the pushed stroke is an up stroke (strum) or the same string (picking) */
        if (level >= 3 && bi === 1 && sub > 1) {
          const k = (meter - 1) * sub; if (bar[k] !== "-" && bar[k - 1] === "-" && bar[k] !== "B") { bar[k - 1] = pick ? bar[k] : "L"; bar[k] = "-"; }
        }
        if (strokes(bar) < 2) bar[0] = bar[0] === "-" ? (pick ? "B" : "X") : bar[0];
      });
      const txt = out.map(b => b.join(" ")).join(" ");
      if (txt !== toBars(text, meter, sub, 4) && !P.check(txt, meter, sub)) return txt;
    }
    return toBars(text, meter, sub, 4);
  }

  /* "Xoay vòng": 4 variations one after another, 4 bars each = 16 bars without stopping */
  function rotation(list, meter, sub, seed = Date.now()) {
    const R = rng(seed), pool = list.slice(), picked = [];
    while (picked.length < 4 && pool.length) picked.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
    while (picked.length < 4 && picked.length) picked.push(picked[picked.length % picked.length]);
    return { names: picked.map(v => v.name), text: picked.map(v => toBars(v.text, meter, sub, 4)).join(" ") };
  }

  /* ---------- reading a take bar by bar ---------- */
  const cls = t => /^[1-6]+$/.test(t) ? "pick" : /^\d+:\d+$/.test(t) ? "note" : t;
  const CLS_NAME = { X: "quạt xuống (X)", L: "quạt lên (L)", B: "bass (B)", pick: "nốt rải", Đ: "chặn (Đ)", P: "palm (P)", S: "slap (S)", note: "nốt" };
  const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  /* plan + res from GPatterns -> per-bar numbers, per-stroke-kind numbers, drift, and what to work on */
  function analyse(plan, res, { notesPerBar = 4 } = {}) {
    const barOf = r => { const e = plan.expected[r.i]; return e && e.bar != null ? e.bar : Math.floor(r.i / notesPerBar); };
    const B = [];
    for (const r of res.rows) {
      const b = barOf(r), x = B[b] || (B[b] = { bar: b, n: 0, ok: 0, miss: 0, devs: [], wrong: 0 });
      x.n++; if (r.ok) x.ok++; if (!r.hit) x.miss++; else x.devs.push(r.dev); if (r.hit && r.note === false) x.wrong++;
    }
    const list = B.filter(Boolean).map(x => ({ bar: x.bar, n: x.n, ok: x.ok, miss: x.miss, wrong: x.wrong, lean: x.devs.length ? Math.round(x.devs.reduce((q, d) => q + d, 0) / x.devs.length) : null, score: Math.round(100 * x.ok / x.n) }));
    const kinds = {};
    for (const r of res.rows) { const c = cls(r.tok), k = kinds[c] || (kinds[c] = { n: 0, miss: 0, devs: [] }); k.n++; if (!r.hit) k.miss++; else k.devs.push(r.dev); }
    const byKind = Object.entries(kinds).map(([c, k]) => ({ cls: c, name: CLS_NAME[c] || c, n: k.n, miss: k.miss, lean: median(k.devs) }));
    const worst = list.length ? list.slice().sort((a, b) => a.score - b.score || Math.abs(b.lean || 0) - Math.abs(a.lean || 0))[0] : null;
    const a = list[0], z = list[list.length - 1];
    const drift = list.length >= 2 && a.lean != null && z.lean != null ? z.lean - a.lean : 0;
    const tips = [];
    if (worst && worst.score < 85 && list.length > 1) tips.push("Ô nhịp " + (worst.bar + 1) + " yếu nhất: đúng " + worst.ok + "/" + worst.n + (worst.miss ? ", sót " + worst.miss : "") + (worst.lean != null && Math.abs(worst.lean) >= 30 ? ", " + (worst.lean > 0 ? "trễ " : "sớm ") + Math.abs(worst.lean) + " ms" : "") + ".");
    if (drift >= 30) tips.push("Càng về sau càng chậm dần (ô cuối trễ hơn ô đầu " + drift + " ms): tay mỏi hoặc chờ nghe click. Giữ cổ tay vung đều, đếm thầm.");
    else if (drift <= -30) tips.push("Càng về sau càng vội (ô cuối sớm hơn ô đầu " + -drift + " ms): thả lỏng vai, bám click.");
    const X = byKind.find(k => k.cls === "X"), L = byKind.find(k => k.cls === "L");
    if (X && L && X.lean != null && L.lean != null && L.lean - X.lean >= 30) tips.push("Cú quạt lên trễ hơn quạt xuống khoảng " + (L.lean - X.lean) + " ms: tay vung lên chậm. Cổ tay đi xuống-lên đều như con lắc.");
    if (X && L && X.lean != null && L.lean != null && X.lean - L.lean >= 30) tips.push("Cú quạt xuống trễ hơn quạt lên khoảng " + (X.lean - L.lean) + " ms: đừng dừng tay ở dưới, vung xuống ngay.");
    for (const k of byKind) if (k.n >= 3 && k.miss / k.n >= 0.3) tips.push("Sót nhiều " + k.name + ": " + k.miss + "/" + k.n + (k.cls === "L" ? ". Quạt lên chỉ cần chạm 3-4 dây trên nhưng phải chạm." : k.cls === "pick" ? ". Gảy rõ từng dây, móng chạm dây rồi mới bật." : k.cls === "P" ? ". Palm vẫn phải gảy dứt khoát." : "."));
    const wrong = list.reduce((s, x) => s + x.wrong, 0);
    if (wrong) tips.push("Sai nốt " + wrong + " lần, nhiều nhất ở ô nhịp " + (list.slice().sort((p, q) => q.wrong - p.wrong)[0].bar + 1) + ".");
    if (!tips.length) tips.push(res.pass ? "Đều tay cả " + list.length + " ô nhịp. Tăng 5 BPM hoặc thử một biến tấu khó hơn." : "Chưa thấy lỗi lặp lại ở một chỗ. Chơi lại chậm hơn 5 BPM.");
    const focus = worst && worst.score < 85 && list.length > 1 ? worst.bar : null;
    return { bars: list, byKind, worst, drift, tips, focus };
  }
  /* the slots of one bar of a pattern of `ex` (for "Tập riêng ô nhịp này") */
  function barOfPattern(slots, meter, sub, b) {
    const n = per(meter, sub), len = slots.length, inPat = Math.max(1, Math.round(len / n));
    const i = (b % inPat) * n; return slots.slice(i, i + n).join(" ");
  }

  const api = { LIB, lib, TOOLS, bars, toBars, vary, rotation, analyse, barOfPattern, rng };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
