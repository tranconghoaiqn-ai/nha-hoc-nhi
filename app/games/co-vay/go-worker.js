"use strict";
/* Cờ vây Nhí's thinking runs here so the board never freezes.
   { id, kind: "move", board, level, target } -> { id, move, why, winrate }
   { id, kind: "score", board }               -> { id, dead: [points], black, white, diff, owner: [..] } */
importScripts("go-core.js", "go-ai.js");
function load(d) {
  const b = new GO.Board(d.n, d.komi);
  b.setup(d.black, d.white, d.turn);
  b.ko = d.ko; b.caps = d.caps.slice(); b.passes = d.passes; b.last = d.last; b.moves = d.moves;
  return b;
}
onmessage = e => {
  const m = e.data;
  try {
    const b = load(m.board);
    if (m.kind === "move") { const r = GOAI.choose(b, { level: m.level, target: m.target || 0 }); postMessage(Object.assign({ id: m.id }, r)); return; }
    if (m.kind === "score") {
      const own = GOAI.ownership(b, 400), dead = GOAI.deadStones(b, own), sc = b.score(dead);
      postMessage({ id: m.id, dead, black: sc.black, white: sc.white, diff: sc.diff, owner: Array.from(sc.owner) });
    }
  } catch (err) { postMessage({ id: m.id, error: String(err) }); }
};
