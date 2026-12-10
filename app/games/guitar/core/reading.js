"use strict";
/* Đọc tiết tấu: rhythm reading, step by step (quarter notes and rests, half, whole, eighths, eighth rests,
   syncopation, dotted notes, sixteenths). Each level draws a fresh 4-bar exercise from its own rhythm cells; the
   learner strums (or taps) every note on time while the clicks keep the beat. A rest is silence: a stroke there is
   counted as extra. Notes are written in 16ths: w 16, hd 12, h 8, qd 6, q 4, ed 3, e 2, s 1; "r" before = rest. */
const GRead = (() => {
  const D = { w: 16, hd: 12, h: 8, qd: 6, q: 4, ed: 3, e: 2, s: 1 };
  const NAME = { w: "nốt tròn", hd: "nốt trắng chấm dôi", h: "nốt trắng", qd: "nốt đen chấm dôi", q: "nốt đen", ed: "móc đơn chấm dôi", e: "móc đơn", s: "móc kép" };
  /* cells: tokens that fill whole beats; at = beats the cell may start on (default any); w = how often */
  const C = (t, w = 1, at = null) => ({ t: t.split(" "), w, at });
  const LEVELS = [
    { name: "Nốt đen và lặng đen", bpm: 70, feature: "rq", cells: [C("q", 3), C("rq", 1)],
      about: "Nốt đen dài 1 phách: gảy đúng lúc click. Lặng đen (dấu như chữ z): im 1 phách, tay vẫn đếm." },
    { name: "Nốt trắng", bpm: 70, feature: "h", cells: [C("q", 2), C("h", 2, [0, 2]), C("rq", 1), C("rh", 0.5, [0, 2])],
      about: "Nốt trắng (đầu rỗng, có đuôi) dài 2 phách: gảy một lần rồi để ngân qua phách sau. Lặng trắng: im 2 phách." },
    { name: "Nốt tròn", bpm: 72, feature: "w", cells: [C("w", 1.5, [0]), C("h", 2, [0, 2]), C("q", 2), C("rq", 1), C("rw", 0.4, [0])],
      about: "Nốt tròn (đầu rỗng, không đuôi) dài cả 4 phách: gảy ở phách 1, đếm 2 3 4 không gảy. Lặng tròn treo dưới dòng kẻ." },
    { name: "Móc đơn", bpm: 66, feature: "e e", cells: [C("e e", 3), C("q", 2), C("h", 1, [0, 2]), C("rq", 0.6)],
      about: "Móc đơn dài nửa phách: hai nốt một phách, đếm \"1 và 2 và\". Gảy xuống ở số, gảy lên ở \"và\"." },
    { name: "Lặng móc đơn", bpm: 66, feature: "re e", cells: [C("re e", 3), C("e re", 1.5), C("e e", 1.5), C("q", 1.5), C("rq", 0.6)],
      about: "Lặng móc đơn im nửa phách. \"Lặng rồi móc\" là gảy ở \"và\": tay vẫn vung xuống ở số nhưng không chạm dây." },
    { name: "Đảo phách", bpm: 64, feature: "e q e", cells: [C("e q e", 3, [0, 2]), C("re q e", 1.5, [0, 2]), C("e e", 1), C("q", 1.5), C("h", 0.6, [0, 2])],
      about: "Đảo phách: nốt đen bắt đầu ở \"và\" rồi ngân qua số kế tiếp, \"1 và (2) và\". Cảm giác hụt nhịp là đúng: đừng gảy ở số 2." },
    { name: "Chấm dôi", bpm: 64, feature: "qd e", cells: [C("qd e", 3, [0, 2]), C("hd", 1, [0]), C("q", 1.5), C("e e", 1), C("h", 0.6, [0, 2])],
      about: "Dấu chấm dôi thêm nửa độ dài: đen chấm dôi = 1 phách rưỡi, rồi móc đơn ở \"và\" của phách 2. Trắng chấm dôi = 3 phách." },
    { name: "Móc kép", bpm: 56, feature: "s s s s", cells: [C("s s s s", 2), C("e s s", 2), C("s s e", 2), C("ed s", 1.5), C("q", 1.5), C("e e", 1)],
      about: "Móc kép dài 1/4 phách: bốn nốt một phách, đếm \"1 e và a\". Tập chậm, tay quạt đều xuống lên liên tục." }
  ];
  const beatsOf = cell => cell.t.reduce((a, k) => a + D[k.replace(/^r/, "")], 0) / 4;
  function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  /* one level's exercise: bars of tokens, each bar meter beats long; at least one note per bar, the level's
     own figure at least twice */
  function make(n, { bars = 4, meter = 4, seed = 1 } = {}) {
    const L = LEVELS[n - 1]; if (!L) return null;
    for (let tries = 0; tries < 60; tries++) {
      const r = rng(seed + tries * 7919), out = [];
      for (let b = 0; b < bars; b++) {
        const bar = []; let pos = 0;
        while (pos < meter) {
          const fit = L.cells.filter(c => pos + beatsOf(c) <= meter && (!c.at || c.at.includes(pos)));
          let x = r() * fit.reduce((a, c) => a + c.w, 0), pick = fit[0];
          for (const c of fit) { x -= c.w; if (x <= 0) { pick = c; break; } }
          bar.push(...pick.t); pos += beatsOf(pick);
        }
        out.push(bar);
      }
      const flat = out.map(b => b.join(" ")).join(" | ");
      const feat = (flat.match(new RegExp("(^| )" + L.feature.replace(/ /g, " ") + "(?= |$)", "g")) || []).length;
      if (out.every(b => b.some(k => k[0] !== "r")) && feat >= 2 && (n === 1 || out.some(b => b.join(" ") !== "q q q q"))) return out;
    }
    return [["q", "q", "q", "q"]];
  }
  /* bars -> the slots the grader uses: 4 per beat, X where a note starts */
  function slots(bars) {
    const out = [];
    for (const bar of bars) for (const k of bar) { const d = D[k.replace(/^r/, "")]; out.push(k[0] === "r" ? "-" : "X"); for (let i = 1; i < d; i++) out.push("-"); }
    return out;
  }
  /* each token with where it starts (16ths from the start) and how to count it */
  const SYL = ["", "e", "và", "a"];
  function notes(bars) {
    const out = []; let p = 0;
    bars.forEach((bar, b) => { let q = 0; for (const k of bar) { const rest = k[0] === "r", base = k.replace(/^r/, ""), d = D[base];
      out.push({ k, base, rest, d, bar: b, at: p, inBar: q, count: q % 4 === 0 ? String(q / 4 + 1) : SYL[q % 4] });
      p += d; q += d; } });
    return out;
  }
  const describe = k => (k[0] === "r" ? "lặng " : "") + (NAME[k.replace(/^r/, "")] || k).replace(/^nốt /, k[0] === "r" ? "" : "nốt ");

  /* a one-line percussion staff as SVG text; every token has data-at (its first 16th) for lighting and marks */
  function svg(bars, { unit = 15, meter = 4 } = {}) {
    const per = meter * 4, padL = 34, barW = per * unit + 16, W = padL + bars.length * barW + 4, Y = 46;
    const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 86" class="read-svg" role="img" aria-label="Bản tiết tấu ${bars.length} ô nhịp">`,
      `<line x1="2" y1="${Y}" x2="${W - 2}" y2="${Y}" stroke="currentColor" stroke-width="1.2"/>`,
      `<text x="10" y="${Y - 4}" font-size="15" font-weight="700" fill="currentColor">${meter}</text><text x="10" y="${Y + 14}" font-size="15" font-weight="700" fill="currentColor">4</text>`];
    for (const n of notes(bars)) {
      const x = padL + n.bar * barW + 8 + n.inBar * unit, g = [];
      const hollow = n.base === "w" || n.base === "h" || n.base === "hd";
      if (!n.rest) {
        g.push(`<ellipse cx="${x + 6}" cy="${Y}" rx="6.2" ry="4.4" transform="rotate(-22 ${x + 6} ${Y})" fill="${hollow ? "var(--paper, #fff)" : "currentColor"}" stroke="currentColor" stroke-width="1.6"/>`);
        if (n.base !== "w") g.push(`<line x1="${x + 11.6}" y1="${Y - 1}" x2="${x + 11.6}" y2="${Y - 30}" stroke="currentColor" stroke-width="1.5"/>`);
        const flags = { e: 1, ed: 1, s: 2 }[n.base] || 0;
        for (let f = 0; f < flags; f++) g.push(`<path d="M${x + 11.6} ${Y - 30 + f * 7} q 8 6 6 16" fill="none" stroke="currentColor" stroke-width="2"/>`);
      } else if (n.base === "w") g.push(`<rect x="${x}" y="${Y}" width="13" height="5.5" fill="currentColor"/>`);
      else if (n.base === "h" || n.base === "hd") g.push(`<rect x="${x}" y="${Y - 5.5}" width="13" height="5.5" fill="currentColor"/>`);
      else if (n.base === "q" || n.base === "qd") g.push(`<path d="M${x + 3} ${Y - 14} l6 7 l-5 6 l6 7 q-7 -3 -4 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>`);
      else { const k = n.base === "s" ? 2 : 1; for (let f = 0; f < k; f++) g.push(`<circle cx="${x + 4 - f * 2}" cy="${Y - 9 + f * 7}" r="2.4" fill="currentColor"/>`);
        g.push(`<line x1="${x + 11}" y1="${Y - 11}" x2="${x + 4}" y2="${Y + 10}" stroke="currentColor" stroke-width="1.6"/>`); }
      if (/d$/.test(n.base)) g.push(`<circle cx="${x + 17}" cy="${Y - 2}" r="1.9" fill="currentColor"/>`);
      g.push(`<text x="${x + 6}" y="${Y + 32}" font-size="12" text-anchor="middle" fill="currentColor" class="cnt">${n.rest ? "(" + n.count + ")" : n.count}</text>`);
      parts.push(`<g class="tok${n.rest ? " rest" : ""}" data-at="${n.at}"><title>${describe(n.k)}</title>${g.join("")}</g>`);
    }
    for (let b = 1; b <= bars.length; b++) { const x = padL + b * barW - 2; parts.push(`<line x1="${x}" y1="${Y - 16}" x2="${x}" y2="${Y + 16}" stroke="currentColor" stroke-width="${b === bars.length ? 3 : 1.2}"/>`); }
    parts.push("</svg>");
    return parts.join("");
  }

  const api = { D, LEVELS, make, slots, notes, svg, describe };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
