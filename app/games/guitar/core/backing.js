"use strict";
/* 🥁 Nhạc đệm under the tab player: a small band from the tab's chords and meter. Kick on the strong beats, hi-hat
   on the off-beats, bass on the root (and the fifth in 2/4 and 4/4), soft chord strums between. Gives the events
   only (beats from the start of the tab); GAudio plays them. No DOM. */
const GBacking = (() => {
  const M = typeof GMusic !== "undefined" ? GMusic : require("./music.js");
  /* chord tones (pitch classes from the root) of a chord's quality text */
  function tones(q) {
    const minor = /^m(?!aj)/.test(q), dim = /dim|°/.test(q), sus = /sus4/.test(q) ? 5 : /sus2/.test(q) ? 2 : null;
    const t = [0, sus != null ? sus : minor || dim ? 3 : 4, dim ? 6 : /\+|aug/.test(q) ? 8 : 7];
    if (/maj7/.test(q)) t.push(11); else if (/7/.test(q)) t.push(dim ? 9 : 10);
    if (/6/.test(q) && !/7/.test(q)) t.push(9);
    return t;
  }
  /* the chord as notes: bass in E2-D#3, the rest stacked from E3 up */
  function voice(name) {
    const c = M.parse(name); if (!c) return null;
    const root = c.root, bassPc = c.bass != null ? c.bass : root;
    const bass = 40 + M.mod(bassPc - 4), fifth = 40 + M.mod(root + 7 - 4);
    const up = tones(c.q).map(d => 52 + M.mod(root + d - 4)).sort((a, b) => a - b);
    return { bass, fifth, notes: up };
  }
  const PAT = {
    4: [[0, "kick"], [0, "bass"], [0.5, "hat"], [1, "strum"], [1.5, "hat"], [1.5, "up"], [2, "kick"], [2, "fifth"], [2.5, "hat"], [3, "strum"], [3.5, "hat"], [3.5, "up"]],
    3: [[0, "kick"], [0, "bass"], [1, "strum"], [2, "strum"]],
    2: [[0, "kick"], [0, "bass"], [0.5, "hat"], [0.5, "up"], [1, "fifth"], [1.5, "hat"], [1.5, "up"]],
    6: [[0, "kick"], [0, "bass"], [1, "strum"], [2, "strum"], [3, "fifth"], [4, "strum"], [5, "strum"]]
  };
  /* chordAt(beat) -> chord name or null */
  function events({ meter = 4, from = 0, to, chordAt }) {
    const pat = PAT[meter] || PAT[4], out = [];
    for (let bar = Math.floor(from / meter) * meter; bar < to; bar += meter) {
      for (const [off, kind] of pat) {
        const b = bar + off; if (b < from - 1e-9 || b >= to - 1e-9) continue;
        if (kind === "kick" || kind === "hat") { out.push({ beat: b, kind }); continue; }
        const name = chordAt(b), v = name && voice(name); if (!v) continue;
        if (kind === "bass") out.push({ beat: b, kind: "bass", midi: v.bass });
        else if (kind === "fifth") out.push({ beat: b, kind: "bass", midi: v.fifth });
        else out.push({ beat: b, kind: "strum", midis: v.notes, up: kind === "up" });
      }
    }
    return out;
  }
  const api = { tones, voice, events, PAT };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
