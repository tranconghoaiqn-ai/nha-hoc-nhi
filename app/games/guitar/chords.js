"use strict";
/* Chords of a key, common progressions, and which shapes to play with a capo. */
const Chords = (() => {
  const roots = GMusic.SHARP.map((n, i) => [i, n === GMusic.FLAT[i] ? n : n + " / " + GMusic.FLAT[i]]);
  for (const [i, n] of roots) $("kRoot").append(new Option(n, i));
  $("kRoot").value = 9; $("kMode").value = 1;
  function draw() {
    const root = +$("kRoot").value, minor = $("kMode").value === "1";
    const chart = $("kChart"); chart.textContent = "";
    for (const r of GMusic.keyChart(root, minor)) { const c = el("div", "kc"); c.append(el("small", null, r.deg), el("b", null, r.chord)); chart.append(c); }
    const prog = $("kProg"); prog.textContent = "";
    for (const p of GMusic.progressions(root, minor)) { const r = el("div", "kp"); r.append(el("small", "muted", p.label), el("b", null, p.chords.join(" – "))); prog.append(r); }
    const capo = $("kCapo"); capo.textContent = "";
    for (const c of GMusic.capoTable({ root, minor })) { const r = el("div", "kk" + (c.easy ? " easy" : "")); r.append(el("small", null, c.capo ? "Capo " + c.capo : "Không capo"), el("b", null, c.shapeKey)); capo.append(r); }
  }
  $("kRoot").onchange = draw; $("kMode").onchange = draw;
  draw();
  return { draw };
})();
