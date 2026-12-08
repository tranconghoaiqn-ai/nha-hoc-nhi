"use strict";
/* The computer player for Cờ tướng: alpha-beta search with iterative deepening, captures searched to the end
   (quiescence), best-capture-first ordering, killer moves and a small hash table. Eight levels, from a beginner who
   often blunders (shallow search plus noise) to a timed search a few plies deep. Also: forced mate in N (to check the
   lessons) and a quick score of every move (for hints and the game review). Needs XQ (xq-core.js). */
const XQAI = (() => {
  const X = typeof XQ !== "undefined" ? XQ : require("./xq-core.js");
  const MATE = 30000;
  const LEVELS = [
    { id: 1, name: "Gà con", depth: 1, noise: 400, quiet: false, about: "Mới biết đi quân, hay để mất quân." },
    { id: 2, name: "Thỏ nhỏ", depth: 1, noise: 160, quiet: true, about: "Biết ăn quân, chưa biết giữ quân." },
    { id: 3, name: "Mèo mướp", depth: 2, noise: 90, quiet: true, about: "Nhìn trước một nước của con." },
    { id: 4, name: "Cáo nhỏ", depth: 2, noise: 30, quiet: true, about: "Ít khi để mất quân không công." },
    { id: 5, name: "Gấu nâu", depth: 3, noise: 15, quiet: true, about: "Biết đòn hai nước." },
    { id: 6, name: "Hổ con", depth: 4, noise: 6, quiet: true, about: "Tính bốn nước, chơi chắc." },
    { id: 7, name: "Đại bàng", depth: 7, ms: 1200, noise: 0, quiet: true, about: "Suy nghĩ khoảng một giây." },
    { id: 8, name: "Rồng vàng", depth: 9, ms: 2600, noise: 0, quiet: true, about: "Mạnh nhất, nghĩ hơn hai giây." }
  ];

  /* Zobrist keys */
  let seed = 0x9e3779b9;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
  const Z = []; for (let p = 0; p < 16; p++) { Z[p] = []; for (let s = 0; s < 90; s++) Z[p][s] = rnd(); }
  const ZTURN = rnd();
  const hashOf = pos => { let h = pos.turn ? ZTURN : 0; for (let s = 0; s < 90; s++) if (pos.b[s]) h ^= Z[pos.b[s]][s]; return h >>> 0; };

  function search(pos, opt = {}) {
    const lv = opt.level ? LEVELS[Math.max(0, Math.min(7, opt.level - 1))] : null;
    const maxDepth = opt.depth || (lv ? lv.depth : 4), ms = opt.ms != null ? opt.ms : lv && lv.ms ? lv.ms : 0;
    const quiet = opt.quiet != null ? opt.quiet : lv ? lv.quiet : true, noise = opt.noise != null ? opt.noise : lv ? lv.noise : 0;
    const rand = opt.random || Math.random;
    const t0 = Date.now(), tt = new Map(), killers = [];
    let nodes = 0, stop = false, h = hashOf(pos);
    const history = new Set(opt.history || []);          // earlier positions: going back to one counts as a draw
    const timeUp = () => ms && (nodes & 1023) === 0 && Date.now() - t0 > ms;
    const order = (ms_, ply, best) => {
      const sc = ms_.map(m => {
        if (m === best) return 1e6;
        const v = pos.b[X.to(m)];
        if (v) return 1e5 + X.VALUE[X.type(v)] * 10 - X.VALUE[X.type(pos.b[X.from(m)])];
        return killers[ply] && killers[ply].includes(m) ? 5e4 : 0;
      });
      return ms_.map((m, i) => [sc[i], m]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    };
    const doMove = m => { const f = X.from(m), t = X.to(m), p = pos.b[f], c = pos.b[t]; h ^= Z[p][f] ^ Z[p][t] ^ ZTURN; if (c) h ^= Z[c][t]; X.make(pos, m); return c; };
    const undo = (m, c) => { X.unmake(pos, m, c); const f = X.from(m), t = X.to(m), p = pos.b[f]; h ^= Z[p][f] ^ Z[p][t] ^ ZTURN; if (c) h ^= Z[c][t]; };

    function qs(alpha, beta, ply) {
      nodes++;
      if (timeUp()) stop = true;
      const stand = X.evaluate(pos);
      if (!quiet || ply > 12) return stand;
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      for (const m of order(X.pseudo(pos, pos.turn, true), ply, 0)) {
        const victim = pos.b[X.to(m)];
        if (X.type(victim) === X.K) return MATE - ply;
        const s = pos.turn, c = doMove(m);
        if (X.inCheck(pos, s)) { undo(m, c); continue; }
        const v = -qs(-beta, -alpha, ply + 1);
        undo(m, c);
        if (stop) return 0;
        if (v >= beta) return v;
        if (v > alpha) alpha = v;
      }
      return alpha;
    }
    function ab(depth, alpha, beta, ply) {
      if (ply && history.has(h)) return 0;
      const s = pos.turn, check = X.inCheck(pos, s);
      if (check && ply < 24) depth++;
      if (depth <= 0 || ply > 40) return qs(alpha, beta, ply);
      nodes++;
      if (timeUp()) { stop = true; return 0; }
      const e = tt.get(h);
      if (e && e.d >= depth && ply) { if (e.f === 0) return e.v; if (e.f === 1 && e.v >= beta) return e.v; if (e.f === -1 && e.v <= alpha) return e.v; }
      let best = -MATE, bestM = 0, any = false; const a0 = alpha;
      history.add(h);
      for (const m of order(X.pseudo(pos, s), ply, e ? e.m : 0)) {
        const c = doMove(m);
        if (X.inCheck(pos, s)) { undo(m, c); continue; }
        any = true;
        const v = -ab(depth - 1, -beta, -alpha, ply + 1);
        undo(m, c);
        if (stop) { history.delete(h); return 0; }
        if (v > best) { best = v; bestM = m; }
        if (v > alpha) alpha = v;
        if (alpha >= beta) { if (!pos.b[X.to(m)]) { const k = killers[ply] || (killers[ply] = []); if (!k.includes(m)) { k.unshift(m); k.length = Math.min(k.length, 2); } } break; }
      }
      history.delete(h);
      if (!any) return -(MATE - ply);                 // no legal move: lost (mate or stalemate)
      if (tt.size > 400000) tt.clear();
      tt.set(h, { d: depth, v: best, f: best <= a0 ? -1 : best >= beta ? 1 : 0, m: bestM });
      return best;
    }

    /* root: every move gets a score; with noise the computer sometimes picks a worse one, like a beginner */
    history.add(h);
    const root = X.legal(pos);
    if (!root.length) return { move: 0, score: -MATE, depth: 0, nodes, scores: [] };
    let scored = root.map(m => ({ m, v: 0 })), done = 0;
    for (let d = 1; d <= maxDepth; d++) {
      const next = [];
      for (const { m } of scored) {
        const c = doMove(m);
        const v = -ab(d - 1, -MATE, MATE, 1);
        undo(m, c);
        if (stop) break;
        next.push({ m, v });
      }
      if (stop && next.length < scored.length) {
        /* keep the finished part of this depth when it found something better */
        if (next.length && next[0].v > scored[0].v) scored = next.concat(scored.filter(x => !next.some(y => y.m === x.m)));
        break;
      }
      scored = next.sort((a, b) => b.v - a.v); done = d;
      if (Math.abs(scored[0].v) > MATE - 100) break;
      if (ms && Date.now() - t0 > ms * 0.55) break;
    }
    let pick = scored[0];
    if (noise) {
      const noisy = scored.map(x => ({ m: x.m, v: x.v, n: x.v + (rand() * 2 - 1) * noise })).sort((a, b) => b.n - a.n);
      /* never miss a mate in one, never walk into a mate it saw */
      if (scored[0].v < MATE - 100) pick = noisy.find(x => x.v > -(MATE - 100)) || noisy[0];
    }
    return { move: pick.m, score: pick.v, best: scored[0].m, bestScore: scored[0].v, depth: done, nodes, ms: Date.now() - t0, scores: scored };
  }

  /* can the side to move force mate within n of its own moves? (n = 1: mate in one). Returns the first move or 0. */
  function mateIn(pos, n) {
    const s = pos.turn;
    for (const m of X.legal(pos)) {
      const c = X.make(pos, m);
      const ok = forced(pos, n - 1);
      X.unmake(pos, m, c);
      if (ok) return m;
    }
    return 0;
    function forced(p, left) {
      const replies = X.legal(p);
      if (!replies.length) return true;           // the defender has no move: mate (or stalemate, also a loss)
      if (left <= 0) return false;
      for (const r of replies) {
        const c = X.make(p, r);
        let any = false;
        for (const m of X.legal(p)) { const c2 = X.make(p, m); any = forced(p, left - 1); X.unmake(p, m, c2); if (any) break; }
        X.unmake(p, r, c);
        if (!any) return false;
      }
      return true;
    }
  }

  const api = { LEVELS, MATE, search, mateIn, hashOf };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
if (typeof self !== "undefined" && typeof module === "undefined") self.XQAI = XQAI;
