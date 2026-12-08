"use strict";
/* Cờ tướng Nhí's thinking runs here so the board never freezes.
   { id, kind: "move", fen, level, history } -> { id, move, score }
   { id, kind: "best", fen, depth }        -> { id, move, score }   (hints and the defence in mate lessons)
   { id, kind: "review", fens, moves, side } -> { id, list: [{ ply, played, best, loss }] }  (the game review) */
importScripts("xq-core.js", "xq-ai.js");
onmessage = e => {
  const m = e.data;
  try {
    if (m.kind === "move" || m.kind === "best") {
      const pos = XQ.fromFen(m.fen);
      const r = XQAI.search(pos, m.kind === "move" ? { level: m.level, history: m.history || [] } : { depth: m.depth || 4 });
      postMessage({ id: m.id, move: r.move, score: r.score, best: r.best });
      return;
    }
    if (m.kind === "review") {
      /* for each of the child's moves: the best score before it, and what the played move kept */
      const out = [];
      for (let i = 0; i < m.moves.length; i++) {
        const pos = XQ.fromFen(m.fens[i]);
        if (pos.turn !== m.side) continue;
        const r = XQAI.search(pos, { depth: 3 });
        const played = r.scores.find(x => x.m === m.moves[i]);
        if (!played || !r.scores.length) continue;
        const loss = r.scores[0].v - played.v;
        if (loss >= 150 && r.scores[0].m !== m.moves[i]) out.push({ ply: i, played: m.moves[i], best: r.scores[0].m, loss });
      }
      out.sort((a, b) => b.loss - a.loss);
      postMessage({ id: m.id, list: out.slice(0, 3).sort((a, b) => a.ply - b.ply) });
    }
  } catch (err) { postMessage({ id: m.id, error: String(err) }); }
};
