"use strict";
/* Chords of a key, common progressions, and which shapes to play with a capo. */
const Chords = (() => {
  const roots = GMusic.SHARP.map((n, i) => [i, n === GMusic.FLAT[i] ? n : n + " / " + GMusic.FLAT[i]]);
  for (const [i, n] of roots) $("kRoot").append(new Option(n, i));
  $("kRoot").value = 9; $("kMode").value = 1;
  /* 0.26.0: the last song opened in Sổ bài sets the key once when this tool opens (the shapes the learner holds,
     after shift and capo), and its chords get a mark in the chart; picking another key by hand stays */
  const tag = ch => { const c = GMusic.parse(ch); return c ? c.root + (GMusic.isMinor(c) ? "m" : "") : ""; };
  function songKey() {
    const s = DB.set.lastSong && DB.items.find(i => i.id === DB.set.lastSong); if (!s) return null;
    /* the chord sheet (written at the sounding key, moved by shift and capo); with none, the chord names over the tab (already the shapes held) */
    let chords = GMusic.chordsOf(GMusic.parseSheet(s.sheet || s.chart || "")), move = (s.shift || 0) - (s.capo || 0);
    if (!chords.length && s.tab && typeof GTabScore !== "undefined") { try { chords = GTabScore.parse(s.tab).chords.map(c => c.name); move = 0; } catch (e) { chords = []; } }
    const key = GMusic.keyOf(chords); if (!key) return null;
    const shape = { root: GMusic.mod(key.root + move), minor: key.minor }, capo = s.capo || 0;
    return { s, shape, capo, sounding: { root: GMusic.mod(shape.root + capo), minor: key.minor }, used: new Set(chords.map(c => tag(GMusic.transpose(c, move)))) };
  }
  let followed = null;
  function follow() {
    const sk = songKey(), box = $("kSong"); box.textContent = ""; box.hidden = !sk; if (!sk) return;
    if (followed !== sk.s.id) { followed = sk.s.id; $("kRoot").value = sk.shape.root; $("kMode").value = sk.shape.minor ? "1" : "0"; $("kRoot").dispatchEvent(new Event("change")); return; }
    const same = +$("kRoot").value === sk.shape.root && ($("kMode").value === "1") === sk.shape.minor;
    box.append(el("span", null, "🎵 Theo bài " + sk.s.title + ": giọng " + GMusic.keyName(sk.sounding) + (sk.capo ? ", capo " + sk.capo + " nên bấm thế " + GMusic.keyName(sk.shape) : "") + ". " + (same ? "Ô viền cam là hợp âm có trong bài." : "")));
    if (!same) { const b = el("button", "btn small", "Về giọng của bài"); b.onclick = () => { followed = null; follow(); }; box.append(b); }
  }
  function draw() {
    const root = +$("kRoot").value, minor = $("kMode").value === "1";
    const chart = $("kChart"); chart.textContent = "";
    const sk = songKey(), used = sk && sk.shape.root === root && sk.shape.minor === minor ? sk.used : null;
    for (const r of GMusic.keyChart(root, minor)) { const c = el("div", "kc" + (used && used.has(tag(r.chord)) ? " in-song" : "")); c.append(el("small", null, r.deg), el("b", null, r.chord)); chart.append(c); }
    const prog = $("kProg"); prog.textContent = "";
    for (const p of GMusic.progressions(root, minor)) { const r = el("div", "kp"); r.append(el("small", "muted", p.label), el("b", null, p.chords.join(" – "))); prog.append(r); }
    const capo = $("kCapo"); capo.textContent = "";
    for (const c of GMusic.capoTable({ root, minor })) { const r = el("div", "kk" + (c.easy ? " easy" : "")); r.append(el("small", null, c.capo ? "Capo " + c.capo : "Không capo"), el("b", null, c.shapeKey)); capo.append(r); }
  }
  $("kRoot").onchange = () => { draw(); follow(); }; $("kMode").onchange = () => { draw(); follow(); };
  draw();
  Tabs.on("chords", follow);
  return { draw, follow, songKey };
})();
