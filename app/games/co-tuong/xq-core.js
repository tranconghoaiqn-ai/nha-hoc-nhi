"use strict";
/* Cờ tướng (xiangqi) rules: the board, legal moves, check, checkmate (a side with no legal move loses, as in xiangqi),
   the facing-generals rule, Vietnamese move names (P2-5, M8.7, X1/2), and a material + position score for the computer.
   No DOM: loads in the page, in the Web Worker and in Node tests.
   Board: 90 squares, index = row * 9 + col; row 0 is Black's back rank (top), row 9 is Red's (bottom), col 0 is the left
   seen by Red. Piece = type | colour: type K=1 A=2 B=3 N=4 R=5 C=6 P=7, colour 0 Red, 8 Black. Side to move: 0 Red, 1 Black.
   A move is from * 128 + to. Square names use files a-i (left to right for Red) and ranks 0-9 (Red's back rank is 0). */
const XQ = (() => {
  const K = 1, A = 2, B = 3, N = 4, R = 5, C = 6, P = 7, BLACK = 8;
  const VALUE = [0, 0, 120, 120, 400, 900, 450, 100];
  const LETTER = ".kabnrcp";                 // FEN letters (lower = Black)
  const VN = ["", "Tg", "S", "T", "M", "X", "P", "B"];   // Vietnamese notation letters
  const NAME = ["", "Tướng", "Sĩ", "Tượng", "Mã", "Xe", "Pháo", "Tốt"];
  const HAN = { 1: "帥", 2: "仕", 3: "相", 4: "傌", 5: "俥", 6: "炮", 7: "兵", 9: "將", 10: "士", 11: "象", 12: "馬", 13: "車", 14: "砲", 15: "卒" };
  const START = "rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w";
  const row = s => (s / 9) | 0, col = s => s % 9;
  const sq = (r, c) => r * 9 + c;
  const on = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
  const side = p => p >> 3;                  // 0 red, 1 black (only for p != 0)
  const type = p => p & 7;
  const mv = (f, t) => f * 128 + t, from = m => (m / 128) | 0, to = m => m % 128;
  const inPalace = (r, c, s) => c >= 3 && c <= 5 && (s === 0 ? r >= 7 : r <= 2);
  const ownHalf = (r, s) => s === 0 ? r >= 5 : r <= 4;
  /* square names: "e0" = Red's general at the start */
  const name = s => "abcdefghi"[col(s)] + (9 - row(s));
  const parse = n => { const c = "abcdefghi".indexOf(n[0]), r = 9 - Number(n.slice(1)); return on(r, c) ? sq(r, c) : -1; };

  function fromFen(fen) {
    const [rows, turn] = fen.trim().split(/\s+/), b = new Array(90).fill(0);
    rows.split("/").forEach((line, r) => {
      let c = 0;
      for (const ch of line) {
        if (/\d/.test(ch)) { c += Number(ch); continue; }
        const lower = ch.toLowerCase(), t = LETTER.indexOf(lower === "e" ? "b" : lower === "h" ? "n" : lower);
        if (t > 0) b[sq(r, c)] = t | (ch === lower ? BLACK : 0);
        c++;
      }
    });
    return { b, turn: turn === "b" ? 1 : 0 };
  }
  function toFen(pos) {
    const out = [];
    for (let r = 0; r < 10; r++) {
      let line = "", gap = 0;
      for (let c = 0; c < 9; c++) {
        const p = pos.b[sq(r, c)];
        if (!p) { gap++; continue; }
        if (gap) { line += gap; gap = 0; }
        const l = LETTER[type(p)]; line += side(p) ? l : l.toUpperCase();
      }
      out.push(line + (gap || ""));
    }
    return out.join("/") + (pos.turn ? " b" : " w");
  }
  /* "Ke0 Ra0 ke9 pe6" plus the side to move: the lessons' way of writing a position */
  function fromList(list, turn = 0) {
    const b = new Array(90).fill(0);
    for (const t of list.trim().split(/\s+/)) {
      const ch = t[0], lower = ch.toLowerCase(), ty = LETTER.indexOf(lower), s = parse(t.slice(1));
      if (ty > 0 && s >= 0) b[s] = ty | (ch === lower ? BLACK : 0);
    }
    return { b, turn };
  }
  const copy = pos => ({ b: pos.b.slice(), turn: pos.turn });
  const kingOf = (b, s) => { const k = K | (s ? BLACK : 0); for (const x of s ? [3, 4, 5, 12, 13, 14, 21, 22, 23] : [66, 67, 68, 75, 76, 77, 84, 85, 86]) if (b[x] === k) return x; return b.indexOf(k); };

  const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]], DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const HORSE = [[-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0], [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1]];
  /* moves that follow how each piece moves, without asking whether the own general is left in check */
  function pseudo(pos, s, capsOnly = false) {
    const b = pos.b, out = [];
    const add = (f, t) => { const q = b[t]; if (q && side(q) === s) return; if (capsOnly && !q) return; out.push(mv(f, t)); };
    for (let f = 0; f < 90; f++) {
      const p = b[f]; if (!p || side(p) !== s) continue;
      const r = row(f), c = col(f), t = type(p);
      if (t === K) { for (const [dr, dc] of ORTH) if (on(r + dr, c + dc) && inPalace(r + dr, c + dc, s)) add(f, sq(r + dr, c + dc)); }
      else if (t === A) { for (const [dr, dc] of DIAG) if (on(r + dr, c + dc) && inPalace(r + dr, c + dc, s)) add(f, sq(r + dr, c + dc)); }
      else if (t === B) {
        for (const [dr, dc] of DIAG) { const rr = r + 2 * dr, cc = c + 2 * dc; if (on(rr, cc) && ownHalf(rr, s) && !b[sq(r + dr, c + dc)]) add(f, sq(rr, cc)); }
      } else if (t === N) {
        for (const [dr, dc, lr, lc] of HORSE) { const rr = r + dr, cc = c + dc; if (on(rr, cc) && !b[sq(r + lr, c + lc)]) add(f, sq(rr, cc)); }
      } else if (t === R || t === C) {
        for (const [dr, dc] of ORTH) {
          let rr = r + dr, cc = c + dc, screen = false;
          while (on(rr, cc)) {
            const q = b[sq(rr, cc)];
            if (t === R) { if (!q) { if (!capsOnly) out.push(mv(f, sq(rr, cc))); } else { if (side(q) !== s) out.push(mv(f, sq(rr, cc))); break; } }
            else if (!screen) { if (!q) { if (!capsOnly) out.push(mv(f, sq(rr, cc))); } else screen = true; }
            else if (q) { if (side(q) !== s) out.push(mv(f, sq(rr, cc))); break; }
            rr += dr; cc += dc;
          }
        }
      } else if (t === P) {
        const fw = s === 0 ? -1 : 1;
        if (on(r + fw, c)) add(f, sq(r + fw, c));
        if (!ownHalf(r, s)) { if (c > 0) add(f, sq(r, c - 1)); if (c < 8) add(f, sq(r, c + 1)); }
      }
    }
    return out;
  }
  /* is the general of side s attacked (or facing the other general on an open file)? */
  function inCheck(pos, s) {
    const b = pos.b, k = kingOf(b, s); if (k < 0) return true;
    const kr = row(k), kc = col(k), o = s ? 0 : BLACK;
    for (const [dr, dc] of ORTH) {
      let rr = kr + dr, cc = kc + dc, screens = 0;
      while (on(rr, cc)) {
        const q = b[sq(rr, cc)];
        if (q) {
          if (screens === 0 && (q === (R | o) || q === (K | o))) return true;
          if (screens === 0 && q === (P | o) && dr === (s === 0 ? -1 : 1) && rr === kr + dr) return true;
          if (screens === 1 && q === (C | o)) return true;
          if (++screens > 1) break;
        }
        rr += dr; cc += dc;
      }
    }
    for (const dc of [-1, 1]) if (on(kr, kc + dc) && b[sq(kr, kc + dc)] === (P | o)) return true;
    for (const [dr, dc] of [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [1, -2], [-1, 2], [1, 2]]) {
      const nr = kr + dr, nc = kc + dc;
      if (!on(nr, nc) || b[sq(nr, nc)] !== (N | o)) continue;
      const lr = nr + (Math.abs(dr) === 2 ? -Math.sign(dr) : 0), lc = nc + (Math.abs(dc) === 2 ? -Math.sign(dc) : 0);
      if (!b[sq(lr, lc)]) return true;
    }
    return false;
  }
  function make(pos, m) { const f = from(m), t = to(m), cap = pos.b[t]; pos.b[t] = pos.b[f]; pos.b[f] = 0; pos.turn ^= 1; return cap; }
  function unmake(pos, m, cap) { const f = from(m), t = to(m); pos.b[f] = pos.b[t]; pos.b[t] = cap; pos.turn ^= 1; }
  function legal(pos, capsOnly = false) {
    const s = pos.turn, out = [];
    for (const m of pseudo(pos, s, capsOnly)) { const cap = make(pos, m); if (!inCheck(pos, s)) out.push(m); unmake(pos, m, cap); }
    return out;
  }
  const isLegal = (pos, m) => legal(pos).includes(m);
  const givesCheck = (pos, m) => { const cap = make(pos, m), c = inCheck(pos, pos.turn); unmake(pos, m, cap); return c; };
  /* "mate" = in check with no move, "stalemate" = no move (also a loss in xiangqi), else null */
  function status(pos) { if (legal(pos).length) return null; return inCheck(pos, pos.turn) ? "mate" : "stalemate"; }
  const key = pos => pos.b.join(",") + "|" + pos.turn;
  /* only the moving side moves (the lessons where Black's pieces stand still) */
  function play(pos, m, { still = false } = {}) { const p = copy(pos); make(p, m); if (still) p.turn ^= 1; return p; }

  /* position tables (Red's point of view, row 0 = top); Black reads them mirrored */
  const PST = { [P]: [], [N]: [], [C]: [], [R]: [] };
  for (let r = 0; r < 10; r++) for (let c = 0; c < 9; c++) {
    const mid = 4 - Math.abs(4 - c), adv = 9 - r;
    PST[P][sq(r, c)] = r >= 5 ? 0 : r >= 3 ? 90 + mid * 6 : r >= 1 ? 110 + mid * 12 - (r === 1 ? 0 : 0) : 30;
    PST[N][sq(r, c)] = mid * 6 + (r >= 2 && r <= 6 ? 12 : 0) + (r <= 2 ? 6 : 0) - (c === 0 || c === 8 ? 12 : 0);
    PST[C][sq(r, c)] = (c === 4 ? 14 : 0) + (r <= 2 ? 8 : 0) + mid * 2;
    PST[R][sq(r, c)] = mid * 3 + (adv >= 5 ? 10 : 0) + (r === 1 ? 8 : 0);
  }
  /* score for the side to move, in centipawns */
  function evaluate(pos) {
    let s = 0; const b = pos.b;
    for (let i = 0; i < 90; i++) {
      const p = b[i]; if (!p) continue;
      const t = type(p), red = !side(p), j = red ? i : 89 - i;
      const v = VALUE[t] + (PST[t] ? PST[t][j] : 0);
      s += red ? v : -v;
    }
    return pos.turn ? -s : s;
  }

  /* Vietnamese notation: piece, file (counted from the mover's right, 1-9), then . forward, / back, - sideways,
     then the file it lands on (sideways and for M, T, S) or the number of steps (forward/back for Tg, X, P, B) */
  function moveName(pos, m) {
    const f = from(m), t = to(m), p = pos.b[f]; if (!p) return "?";
    const s = side(p), ty = type(p);
    const file = c => s === 0 ? 9 - c : c + 1;
    const fr = row(f), tr = row(t), fwd = s === 0 ? fr - tr : tr - fr;
    let dir = fwd > 0 ? "." : fwd < 0 ? "/" : "-";
    const diag = ty === N || ty === B || ty === A;
    const last = dir === "-" || diag ? file(col(t)) : Math.abs(fwd);
    /* two of the same piece on one file: t (front) / s (back) */
    let pre = VN[ty] + file(col(f));
    const same = []; for (let r = 0; r < 10; r++) if (pos.b[sq(r, col(f))] === p) same.push(r);
    if (same.length === 2 && ty !== B && ty !== A) { const front = s === 0 ? Math.min(...same) : Math.max(...same); pre = VN[ty] + (fr === front ? "t" : "s"); }
    return pre + dir + last;
  }
  /* plain words for children: "Xe đi tới e7", "Pháo ăn Mã ở h2" */
  function moveWords(pos, m) {
    const p = pos.b[from(m)], q = pos.b[to(m)];
    return NAME[type(p)] + (q ? " ăn " + NAME[type(q)] + " ở " : " đi tới ") + name(to(m));
  }
  const material = (pos, s) => pos.b.reduce((a, p) => a + (p && side(p) === s ? VALUE[type(p)] : 0), 0);

  const api = { K, A, B, N, R, C, P, BLACK, VALUE, NAME, VN, HAN, START, row, col, sq, on, side, type, mv, from, to, name, parse,
    fromFen, toFen, fromList, copy, kingOf, pseudo, legal, isLegal, inCheck, givesCheck, make, unmake, status, key, play, evaluate, moveName, moveWords, material };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
if (typeof self !== "undefined" && typeof module === "undefined") self.XQ = XQ;
