"use strict";
/* The computer player for Cờ vây. Levels 1-2 use simple rules (capture when it can, run when in atari, else a random
   move, so a child can win). Levels 3-8 use Monte Carlo tree search: many quick random games ("playouts") from each
   candidate move, with RAVE so few playouts still pick sensible moves; more playouts = stronger. The same playouts
   estimate who owns each point, used to find dead stones when the game is counted. Works for the normal game and for
   the capture game (first to capture N stones). Needs GO (go-core.js). */
const GOAI = (() => {
  const G = typeof GO !== "undefined" ? GO : require("./go-core.js");
  const { BLACK, WHITE, EMPTY, PASS, opp } = G;
  const LEVELS = [
    { id: 1, name: "Gà con", rule: 1, about: "Đi lung tung, thấy quân là ăn." },
    { id: 2, name: "Thỏ nhỏ", rule: 2, about: "Biết ăn quân và chạy khi bị dọa." },
    { id: 3, name: "Mèo mướp", playouts: 400, about: "Bắt đầu biết vây đất." },
    { id: 4, name: "Cáo nhỏ", playouts: 1200, about: "Biết bắt quân và cứu quân." },
    { id: 5, name: "Gấu nâu", playouts: 3000, about: "Chơi chắc trên bàn nhỏ." },
    { id: 6, name: "Hổ con", playouts: 7000, ms: 2500, about: "Đọc khá xa." },
    { id: 7, name: "Đại bàng", playouts: 16000, ms: 3500, about: "Nghĩ khoảng ba giây." },
    { id: 8, name: "Rồng vàng", playouts: 40000, ms: 6000, about: "Mạnh nhất, nghĩ lâu hơn." }
  ];
  let seed = 12345;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
  const ri = n => (rand() * n) | 0;

  /* moves that capture something (enemy chain next to p with one liberty) */
  function captureMoves(b, col = b.turn) {
    const out = [], o = opp(col), seen = new Set();
    for (const p of b.points()) {
      if (b.c[p] !== o) continue;
      const h = b.head[p]; if (seen.has(h)) continue; seen.add(h);
      if (b.libs(p, 2) === 1) { const l = b.libList(p)[0]; if (b.legal(l, col)) out.push({ p: l, size: b.stones(p).length }); }
    }
    return out.sort((a, c) => c.size - a.size);
  }
  /* own chains in atari: the liberty that gets them to 2+ liberties */
  function escapeMoves(b, col = b.turn) {
    const out = [], seen = new Set();
    for (const p of b.points()) {
      if (b.c[p] !== col) continue;
      const h = b.head[p]; if (seen.has(h)) continue; seen.add(h);
      if (b.libs(p, 2) !== 1) continue;
      const l = b.libList(p)[0]; if (!b.legal(l, col)) continue;
      const t = b.clone(); t.turn = col; t.play(l);
      if (t.c[p] === col && t.libs(p, 3) >= 2) out.push({ p: l, size: b.stones(p).length });
    }
    return out.sort((a, c) => c.size - a.size);
  }
  /* a random legal move that does not fill an own eye and is not a big self-atari; PASS when none */
  function randomMove(b) {
    const col = b.turn, pts = b.points();
    for (let i = pts.length - 1; i > 0; i--) { const j = ri(i + 1); const t = pts[i]; pts[i] = pts[j]; pts[j] = t; }
    for (const p of pts) if (b.c[p] === EMPTY && !b.isEye(p, col) && b.legal(p, col)) return p;
    return PASS;
  }
  /* playout policy: capture after the last move, run from atari next to it, else random */
  function policyMove(b) {
    const col = b.turn, last = b.last;
    if (last !== PASS && last >= 0 && rand() < 0.9) {
      for (const d of b.dirs) {
        const r = last + d;
        if (b.c[r] === col && b.libs(r, 2) === 1) { const l = b.libList(r)[0]; if (b.legal(l, col) && countAfter(b, l, col) >= 2) return l; }
      }
      if (b.c[last] === opp(col) && b.libs(last, 2) === 1) { const l = b.libList(last)[0]; if (b.legal(l, col)) return l; }
      for (const d of b.dirs) { const r = last + d; if (b.c[r] === opp(col) && b.libs(r, 2) === 1) { const l = b.libList(r)[0]; if (b.legal(l, col)) return l; } }
    }
    return randomMove(b);
  }
  /* liberties the new stone's chain would have (counting captures roughly as enough) */
  function countAfter(b, p, col) {
    const st = ++b.stamp; let n = 0;
    for (const d of b.dirs) {
      const r = p + d, v = b.c[r];
      if (v === EMPTY) { if (b.mark[r] !== st) { b.mark[r] = st; n++; } }
      else if (v === col) { for (const l of b.libList(r)) if (l !== p && b.mark[l] !== st) { b.mark[l] = st; n++; } }
      else if (v === opp(col) && b.libs(r, 2) === 1) n += 2;
    }
    return n;
  }
  /* plays to the end; returns the winner and fills own[] (+1 black, -1 white) and the AMAF first-player map */
  function playout(b, target, amaf, own) {
    const maxMoves = b.n * b.n * 3; let moves = 0;
    while (moves < maxMoves) {
      if (target && G.captureWinner(b, target)) break;
      if (b.passes >= 2) break;
      const col = b.turn, p = policyMove(b);
      if (p !== PASS && amaf && !amaf.has(p)) amaf.set(p, col);
      b.play(p); moves++;
    }
    if (target) { const w = G.captureWinner(b, target); if (w) return w; }
    const sc = b.score();
    if (own) for (const p of b.points()) own[p] += sc.owner[p] === BLACK ? 1 : sc.owner[p] === WHITE ? -1 : 0;
    if (target) return sc.diff > 0 ? BLACK : WHITE;   // capture game that ran out of moves: more area wins
    return sc.diff > 0 ? BLACK : WHITE;
  }

  /* Monte Carlo tree search with RAVE */
  function mcts(root, { playouts = 1000, ms = 0, target = 0 } = {}) {
    const t0 = Date.now(), me = root.turn;
    const node = () => ({ n: 0, w: 0, kids: null, rn: new Map(), rw: new Map() });
    const top = node(); let done = 0;
    const own = new Float64Array(root.size);
    const cands = b => {
      const list = [];
      for (const p of b.points()) if (b.c[p] === EMPTY && !b.isEye(p, b.turn) && b.legal(p, b.turn)) list.push(p);
      return list;
    };
    /* small priors: captures and escapes are good, the first line early is poor */
    const prior = (b, p) => {
      const [x, y] = b.xy(p), edge = Math.min(x, y, b.n - 1 - x, b.n - 1 - y);
      let pw = 0, pn = 0;
      if (b.n >= 9 && b.moves < b.n * 2 && edge === 0) { pn += 10; }
      if (b.n >= 9 && b.moves < b.n && edge === 1) { pn += 4; pw += 1; }
      return [pw, pn];
    };
    const expand = (nd, b) => {
      nd.kids = cands(b).map(p => { const k = node(); const [pw, pn] = prior(b, p); k.p = p; k.w = pw; k.n = pn; return k; });
      for (const c of captureMoves(b)) { const k = nd.kids.find(k => k.p === c.p); if (k) { k.w += 8 + c.size; k.n += 8 + c.size; } }
      for (const c of escapeMoves(b)) { const k = nd.kids.find(k => k.p === c.p); if (k) { k.w += 5 + c.size; k.n += 5 + c.size; } }
    };
    while (done < playouts && !(ms && Date.now() - t0 > ms)) {
      const b = root.clone(), path = [top]; let nd = top;
      while (nd.kids && nd.kids.length) {
        if (target && G.captureWinner(b, target)) break;
        const col = b.turn; let best = null, bv = -1;
        const ln = Math.log(nd.n + 1);
        for (const k of nd.kids) {
          const rn = nd.rn.get(k.p) || 0, rw = nd.rw.get(k.p) || 0;
          const beta = rn / (rn + k.n + 1e-9 + rn * k.n / 1200);
          const q = k.n ? k.w / k.n : 0.5, r = rn ? rw / rn : 0.5;
          const v = (1 - beta) * q + beta * r + 0.25 * Math.sqrt(ln / (k.n + 1));
          if (v > bv) { bv = v; best = k; }
        }
        b.play(best.p); nd = best; path.push(nd);
      }
      if (!nd.kids && nd.n >= 1 && !(target && G.captureWinner(b, target))) { expand(nd, b); if (nd.kids.length) { const k = nd.kids[ri(nd.kids.length)]; b.play(k.p); nd = k; path.push(nd); } }
      const amaf = new Map();
      const winner = playout(b, target, amaf, own);
      /* update: each node's wins are counted for the player who moved into it */
      for (let i = 0; i < path.length; i++) {
        const n = path[i]; n.n++;
        const mover = i === 0 ? opp(me) : (i % 2 === 1 ? me : opp(me));
        if (winner === mover) n.w++;
        if (n.kids) {
          const toMove = opp(mover);
          for (const [p, col] of amaf) if (col === toMove) { n.rn.set(p, (n.rn.get(p) || 0) + 1); if (winner === toMove) n.rw.set(p, (n.rw.get(p) || 0) + 1); }
        }
      }
      done++;
    }
    for (let i = 0; i < own.length; i++) own[i] /= Math.max(1, done);
    const kids = (top.kids || []).filter(k => k.n > 0).sort((a, c) => c.n - a.n);
    return { kids, playouts: done, ms: Date.now() - t0, own, top };
  }

  /* who owns each point after many random finishes: +1 black ... -1 white */
  function ownership(b, n = 300, target = 0) {
    const own = new Float64Array(b.size);
    for (let i = 0; i < n; i++) { const t = b.clone(); t.passes = 0; playout(t, target, null, own); }
    for (let i = 0; i < own.length; i++) own[i] /= n;
    return own;
  }
  /* stones that are very likely dead at the end of the game */
  function deadStones(b, own = ownership(b)) {
    const dead = [];
    for (const p of b.points()) { const v = b.c[p]; if ((v === BLACK && own[p] < -0.4) || (v === WHITE && own[p] > 0.4)) dead.push(p); }
    return dead;
  }

  /* the computer's move: { move, why, winrate? }. pass when the game is settled */
  function choose(b, { level = 3, target = 0, seed: s } = {}) {
    if (s != null) seed = s >>> 0 || 1;
    const L = LEVELS[Math.max(0, Math.min(7, level - 1))], col = b.turn;
    if (L.rule) {
      const caps = captureMoves(b);
      if (caps.length && (L.rule === 2 || rand() < 0.6)) return { move: caps[0].p, why: "capture" };
      if (L.rule === 2) { const esc = escapeMoves(b); if (esc.length && rand() < 0.85) return { move: esc[0].p, why: "escape" }; }
      /* near the action: random among points next to stones, else anywhere */
      const near = b.points().filter(p => b.c[p] === EMPTY && !b.isEye(p, col) && b.legal(p, col) && b.dirs.some(d => b.c[p + d] === BLACK || b.c[p + d] === WHITE));
      if (near.length && rand() < 0.7) return { move: near[ri(near.length)], why: "random" };
      return { move: randomMove(b), why: "random" };
    }
    const r = mcts(b, { playouts: L.playouts, ms: L.ms || 0, target });
    if (!r.kids.length) return { move: PASS, why: "no-move" };
    const best = r.kids[0], wr = best.w / best.n;
    /* settled board: every empty point clearly owned, and the opponent passed or the best move is inside settled land */
    if (!target) {
      const settled = b.points().every(p => b.c[p] !== EMPTY || Math.abs(r.own[p]) > 0.85);
      if (b.passes >= 1 && (settled || wr > 0.97 || wr < 0.03)) {
        const sc = b.score(deadStones(b, r.own)), ahead = (sc.diff > 0) === (col === BLACK);
        if (ahead || settled || wr < 0.03) return { move: PASS, why: "pass", winrate: wr };
      }
    }
    return { move: best.p, why: "search", winrate: wr, playouts: r.playouts, ms: r.ms };
  }

  const api = { LEVELS, captureMoves, escapeMoves, randomMove, playout, mcts, ownership, deadStones, choose, setSeed: s => { seed = s >>> 0 || 1; } };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
if (typeof self !== "undefined" && typeof module === "undefined") self.GOAI = GOAI;
