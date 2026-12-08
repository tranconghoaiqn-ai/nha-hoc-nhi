"use strict";
/* Cờ vây (Go) rules on boards from 5×5 to 13×13: placing stones, liberties ("khí"), captures, no suicide, the ko rule,
   passing, area scoring (stones + surrounded points, as in Chinese rules) with komi, and the capture game used to teach
   beginners ("cờ ăn quân": the first to capture N stones wins). No DOM: loads in the page, the Web Worker and Node.
   A board is a padded array: point = (y + 1) * (n + 2) + (x + 1), x from the left, y from the top; 3 marks the edge.
   Colours: 1 black (moves first), 2 white. Names: letters a-n without i (left to right) + row from the bottom, e.g. "c3". */
const GO = (() => {
  const EMPTY = 0, BLACK = 1, WHITE = 2, EDGE = 3, PASS = -1;
  const LETTERS = "abcdefghjklmnopqrst";
  const opp = c => 3 - c;

  class Board {
    constructor(n = 9, komi = null) {
      this.n = n; this.w = n + 2; this.size = this.w * this.w;
      this.c = new Uint8Array(this.size).fill(EDGE);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) this.c[this.pt(x, y)] = EMPTY;
      this.next = new Int32Array(this.size);       // stones of one chain in a circular list
      this.head = new Int32Array(this.size);       // the chain each stone belongs to
      this.mark = new Int32Array(this.size); this.stamp = 1;
      this.turn = BLACK; this.ko = -1; this.caps = [0, 0, 0]; this.passes = 0; this.last = PASS; this.moves = 0;
      this.komi = komi == null ? (n >= 9 ? 6.5 : 0.5) : komi;
      this.dirs = [-this.w, 1, this.w, -1];
    }
    pt(x, y) { return (y + 1) * this.w + (x + 1); }
    xy(p) { return [p % this.w - 1, ((p / this.w) | 0) - 1]; }
    name(p) { if (p === PASS) return "pass"; const [x, y] = this.xy(p); return LETTERS[x] + (this.n - y); }
    parse(s) { if (s === "pass") return PASS; const x = LETTERS.indexOf(s[0]), y = this.n - Number(s.slice(1)); return x >= 0 && x < this.n && y >= 0 && y < this.n ? this.pt(x, y) : null; }
    points() { const out = []; for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) out.push(this.pt(x, y)); return out; }
    clone() {
      const b = new Board(this.n, this.komi);
      b.c.set(this.c); b.next.set(this.next); b.head.set(this.head);
      b.turn = this.turn; b.ko = this.ko; b.caps = this.caps.slice(); b.passes = this.passes; b.last = this.last; b.moves = this.moves;
      return b;
    }
    /* put stones without playing (lesson set-ups); then rebuild the chains */
    setup(black = [], white = [], turn = BLACK) {
      for (const s of black) this.c[typeof s === "string" ? this.parse(s) : s] = BLACK;
      for (const s of white) this.c[typeof s === "string" ? this.parse(s) : s] = WHITE;
      this.rebuild(); this.turn = turn; this.ko = -1; return this;
    }
    rebuild() {
      for (const p of this.points()) { this.head[p] = 0; this.next[p] = p; }
      for (const p of this.points()) {
        if (this.c[p] === EMPTY || this.head[p]) continue;
        const col = this.c[p], stack = [p], list = []; this.head[p] = p;
        while (stack.length) { const q = stack.pop(); list.push(q); for (const d of this.dirs) { const r = q + d; if (this.c[r] === col && !this.head[r]) { this.head[r] = p; stack.push(r); } } }
        for (let i = 0; i < list.length; i++) this.next[list[i]] = list[(i + 1) % list.length];
      }
    }
    /* the stones of the chain at p */
    stones(p) { const out = []; let q = p; do { out.push(q); q = this.next[q]; } while (q !== p); return out; }
    /* liberties of the chain at p; stop counting at max */
    libs(p, max = 999) {
      const st = ++this.stamp; let n = 0, q = p;
      do {
        for (const d of this.dirs) { const r = q + d; if (this.c[r] === EMPTY && this.mark[r] !== st) { this.mark[r] = st; if (++n >= max) return n; } }
        q = this.next[q];
      } while (q !== p);
      return n;
    }
    libList(p) {
      const st = ++this.stamp, out = []; let q = p;
      do { for (const d of this.dirs) { const r = q + d; if (this.c[r] === EMPTY && this.mark[r] !== st) { this.mark[r] = st; out.push(r); } } q = this.next[q]; } while (q !== p);
      return out;
    }
    /* can the side to move (or col) play at p? (empty, not the ko point, not suicide) */
    legal(p, col = this.turn) {
      if (p === PASS) return true;
      if (this.c[p] !== EMPTY || p === this.ko) return false;
      const o = opp(col);
      for (const d of this.dirs) {
        const r = p + d, v = this.c[r];
        if (v === EMPTY) return true;
        if (v === col && this.libs(r, 2) >= 2) return true;
        if (v === o && this.libs(r, 2) === 1) return true;
      }
      return false;
    }
    /* plays a move for the side to move; returns the number of stones captured, or -1 if not allowed */
    play(p) {
      const col = this.turn, o = opp(col);
      if (p === PASS) { this.passes++; this.ko = -1; this.turn = o; this.last = PASS; this.moves++; return 0; }
      if (!this.legal(p, col)) return -1;
      this.c[p] = col; this.head[p] = p; this.next[p] = p;
      let captured = 0, lastCap = -1;
      for (const d of this.dirs) {
        const r = p + d, v = this.c[r];
        if (v === col && this.head[r] !== this.head[p]) this.merge(p, r);
        else if (v === o && this.libs(r, 1) === 0) { const s = this.remove(r); captured += s; lastCap = r; }
      }
      /* ko: a single stone captured a single stone and now has one liberty */
      this.ko = captured === 1 && this.stones(p).length === 1 && this.libs(p, 2) === 1 ? lastCap : -1;
      this.caps[col] += captured; this.passes = 0; this.last = p; this.moves++; this.turn = o;
      return captured;
    }
    merge(a, b) {
      const ha = this.head[a], hb = this.head[b]; if (ha === hb) return;
      let q = b; do { this.head[q] = ha; q = this.next[q]; } while (q !== b);
      const na = this.next[a]; this.next[a] = this.next[b]; this.next[b] = na;
    }
    remove(p) { const list = this.stones(p); for (const q of list) { this.c[q] = EMPTY; this.head[q] = 0; this.next[q] = q; } return list.length; }
    /* an empty point whose four neighbours are col (or the edge) and whose diagonals are mostly col: a real eye */
    isEye(p, col) {
      if (this.c[p] !== EMPTY) return false;
      for (const d of this.dirs) { const v = this.c[p + d]; if (v !== col && v !== EDGE) return false; }
      let bad = 0, edge = 0;
      for (const d of [-this.w - 1, -this.w + 1, this.w - 1, this.w + 1]) { const v = this.c[p + d]; if (v === EDGE) edge = 1; else if (v === opp(col)) bad++; }
      return bad + edge < 2;
    }
    moveList(col = this.turn) { return this.points().filter(p => this.legal(p, col)); }
    /* area score: stones + empty regions touching only one colour; dead = points of stones to treat as captured.
       Returns { black, white, diff (black - white - komi), owner: Int8Array per point (1, 2 or 0) } */
    score(dead = []) {
      const c = this.c.slice(), D = new Set(dead);
      for (const p of D) if (c[p] === BLACK || c[p] === WHITE) c[p] = EMPTY;
      const owner = new Int8Array(this.size), seen = new Uint8Array(this.size);
      let black = 0, white = 0;
      for (const p of this.points()) {
        if (c[p] === BLACK) { owner[p] = BLACK; black++; continue; }
        if (c[p] === WHITE) { owner[p] = WHITE; white++; continue; }
        if (seen[p]) continue;
        const region = [], stack = [p]; let touch = 0; seen[p] = 1;
        while (stack.length) {
          const q = stack.pop(); region.push(q);
          for (const d of this.dirs) { const r = q + d, v = c[r]; if (v === EMPTY && !seen[r]) { seen[r] = 1; stack.push(r); } else if (v === BLACK || v === WHITE) touch |= v; }
        }
        if (touch === BLACK || touch === WHITE) { for (const q of region) owner[q] = touch; if (touch === BLACK) black += region.length; else white += region.length; }
      }
      return { black, white, diff: black - white - this.komi, owner };
    }
  }

  /* the capture game: the first side to have captured `target` stones wins */
  const captureWinner = (b, target) => b.caps[BLACK] >= target ? BLACK : b.caps[WHITE] >= target ? WHITE : 0;

  const api = { EMPTY, BLACK, WHITE, EDGE, PASS, LETTERS, opp, Board, captureWinner };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
if (typeof self !== "undefined" && typeof module === "undefined") self.GO = GO;
