"use strict";
/* Listening to several strings at once, from about a third of a second of sound:
   - strings(): each string of a tuning, how many cents off (strum all six, see all six needles);
   - chroma() + chord(): which chord rings (major, minor, 7, m7, maj7, sus4, dim) with its bass note;
   - strum(): down or up, from which strings start first (low strings first = down).
   Built on a Hann-windowed Goertzel at any frequency, so no FFT bin grid. No DOM. */
const GPoly = (() => {
  const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  /* the block halved while the rate is above 24 kHz (pairs averaged): plenty for 1.5 kHz and 4x less work */
  function prep(buf, sr) {
    let x = buf, rate = sr;
    while (rate > 24000) { const y = new Float32Array(x.length >> 1); for (let i = 0; i < y.length; i++) y[i] = (x[2 * i] + x[2 * i + 1]) * 0.5; x = y; rate /= 2; }
    const w = new Float32Array(x.length), n = x.length;
    for (let i = 0; i < n; i++) w[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)));
    return { x: w, sr: rate };
  }
  function mag(p, f, from = 0, len = p.x.length) {
    const k = 2 * Math.cos(2 * Math.PI * f / p.sr), x = p.x;
    let s1 = 0, s2 = 0;
    for (let i = from, e = from + len; i < e; i++) { const s0 = x[i] + k * s1 - s2; s2 = s1; s1 = s0; }
    return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - k * s1 * s2)) / len;
  }

  /* ---------- six strings at once ---------- */
  /* midis: the open strings' midi notes (low to high). For each: cents off (null when not heard), strength 0-1 */
  function strings(buf, sr, midis, { a4 = 440 } = {}) {
    const p = prep(buf, sr), ref = a4 / 440, out = [];
    const all = [];
    midis.forEach((m, si) => {
      /* harmonics clear of the other open strings' ones (B and high E share low E's 3rd and 4th) */
      const f0 = hz(m) * ref, hs = si >= 4 ? [2, 3] : [1, 2];
      let best = -1, bc = 0; const curve = [];
      for (let c = -60; c <= 60; c += 2) {
        let s = 0; for (const h of hs) s += mag(p, f0 * h * Math.pow(2, c / 1200)) / Math.sqrt(h);
        curve.push(s); if (s > best) { best = s; bc = c; }
      }
      /* parabolic refinement around the best point */
      const k = (bc + 60) / 2;
      if (k > 0 && k < curve.length - 1) { const a = curve[k - 1], b = curve[k], c = curve[k + 1], d = a - 2 * b + c; if (d < 0) bc += 2 * 0.5 * (a - c) / d; }
      all.push(best);
      out.push({ midi: m, cents: Math.round(bc * 10) / 10, peak: best });
    });
    const top = Math.max(...all, 1e-9);
    return out.map(o => ({ midi: o.midi, cents: o.peak / top > 0.08 ? o.cents : null, strength: Math.round(100 * o.peak / top) / 100 }));
  }

  /* ---------- chords ---------- */
  /* energy per semitone E2..E6 with the 2nd, 3rd and 4th harmonics of lower notes taken out, folded into 12 */
  function semis(buf, sr, from = 40, to = 88) {
    const p = prep(buf, sr), e = [];
    for (let m = from; m <= to; m++) e.push(mag(p, hz(m)));
    const s = e.slice();
    for (let i = 0; i < e.length; i++) for (const [d, w] of [[12, 0.5], [19, 0.35], [24, 0.25], [28, 0.2]]) if (i + d < e.length) s[i + d] = Math.max(0, s[i + d] - w * e[i]);
    return { from, e: s };
  }
  function chroma(buf, sr) {
    const { from, e } = semis(buf, sr), c = new Array(12).fill(0);
    e.forEach((v, i) => { c[(from + i) % 12] += v; });
    const mx = Math.max(...c, 1e-12);
    return { chroma: c.map(v => v / mx), bass: bassOf(from, e) };
  }
  function bassOf(from, e) {
    const mx = Math.max(...e, 1e-12);
    for (let i = 0; i < e.length; i++) if (e[i] > mx * 0.3) return (from + i) % 12;
    return null;
  }
  const KINDS = [["", [0, 4, 7]], ["m", [0, 3, 7]], ["7", [0, 4, 7, 10]], ["m7", [0, 3, 7, 10]], ["maj7", [0, 4, 7, 11]], ["sus4", [0, 5, 7]], ["dim", [0, 3, 6]]];
  /* best template by cosine, a small bonus when the bass is the root; 4-note chords must earn their 4th note */
  function chord(ch) {
    const c = ch.chroma || ch, bass = ch.bass;
    let best = null;
    for (let r = 0; r < 12; r++) for (const [q, iv] of KINDS) {
      const t = new Array(12).fill(0); iv.forEach((d, k) => { t[(r + d) % 12] = k === 0 ? 1.1 : 1; });
      let dot = 0, nt = 0, nc = 0; for (let i = 0; i < 12; i++) { dot += t[i] * c[i]; nt += t[i] * t[i]; nc += c[i] * c[i]; }
      let s = dot / Math.sqrt(nt * nc || 1);
      if (bass === r) s += 0.06;
      if (iv.length === 4 && c[(r + iv[3]) % 12] < 0.25) s -= 0.1;
      if (!best || s > best.score) best = { name: NAMES[r] + q, root: r, kind: q, score: Math.round(s * 100) / 100 };
    }
    return best;
  }

  /* one strum against the shape the learner should hold: notes = [{string, midi}]. ok when every note name of the
     shape is heard and nothing else is about as loud. missing = [{pc, strings}], extra = [pc]. It hears note names,
     not fingers: a string that only doubles another one's note cannot be told apart. */
  function check(buf, sr, notes, { a4 = 440 } = {}) {
    if (!notes || !notes.length) return null;
    const p = prep(buf, sr), ref = a4 / 440, lo = Math.min(...notes.map(n => n.midi)), e = [];
    for (let m = 40; m <= 88; m++) e.push(mag(p, hz(m) * ref));
    const want = new Map(); notes.forEach(n => { const pc = n.midi % 12; if (!want.has(pc)) want.set(pc, []); want.get(pc).push(n); });
    /* a note of the shape: its own pitch, heard before any harmonic is taken away; the rest: a pitch that is an
       overtone of a string of the shape must be over twice as loud as that string to count as a strange note */
    const top = Math.max(...notes.map(n => e[n.midi - 40] || 0), 1e-12), missing = [], extra = [];
    for (const [pc, ns] of want) if (Math.max(...ns.map(n => e[n.midi - 40] || 0)) < top * 0.1) missing.push({ pc, strings: ns.map(n => n.string) });
    const odd = new Array(12).fill(0);
    for (let m = Math.max(40, lo - 7); m <= 72; m++) if (!want.has(m % 12)) {
      const from = notes.filter(n => [12, 19, 24, 28, 31, 34].includes(m - n.midi)).map(n => e[n.midi - 40]);
      if (!from.length || e[m - 40] > 2.2 * Math.max(...from)) odd[m % 12] = Math.max(odd[m % 12], e[m - 40]);
    }
    odd.forEach((v, pc) => { if (v > top * 0.4) extra.push(pc); });
    return { ok: !missing.length && !extra.length, missing, extra };
  }

  /* ---------- strum direction ---------- */
  /* a down strum starts on the low strings, an up strum on the high ones: the pitch centre of the sound (over the
     semitones E2-E5) is lower at the first moments of a down strum than once all strings ring, higher for an up
     strum. Windows of 24 ms every 4 ms from just before the onset. */
  function strum(buf, sr) {
    const p = prep(buf, sr), hop = Math.round(p.sr * 0.004), win = Math.round(p.sr * 0.024), fs = [];
    for (let m = 40; m <= 76; m++) fs.push([m, hz(m)]);
    /* the onset: from the loudest 4 ms block back down to the valley before it (an earlier strum may still ring) */
    const raw = []; for (let i = 0; i + hop <= p.x.length; i += hop) { let q = 0; for (let k = i; k < i + hop; k++) q += p.x[k] * p.x[k]; raw.push(q / hop); }
    const env = raw.map((v, i) => { let q = 0, n = 0; for (let k = Math.max(0, i - 2); k <= Math.min(raw.length - 1, i + 2); k++) { q += raw[k]; n++; } return Math.sqrt(q / n); });
    let k = env.indexOf(Math.max(...env));
    /* the first strong rise: the peak of the strum is reached within ~60 ms of its first string */
    while (k > 0 && env[k - 1] <= env[k] * 1.25) k--;
    const i0 = k * hop;
    /* what is new since the valley: an earlier strum still ringing is taken away */
    const vec = i => fs.map(([m, f]) => mag(p, f, i, win));
    const base = vec(Math.max(0, i0 - win)), rows = [];
    for (let i = Math.max(0, i0 - win + hop); i + win < p.x.length && i < i0 + p.sr * 0.12; i += hop) {
      const v = vec(i); let e = 0, c = 0;
      v.forEach((x, k) => { const y = Math.max(0, x - base[k]); e += y; c += y * fs[k][0]; });
      rows.push({ e, c: e ? c / e : 0 });
    }
    if (rows.length < 6) return null;
    const top = Math.max(...rows.map(r => r.e)); if (!top) return null;
    const early = rows.find(r => r.e >= top * 0.2), full = rows.find(r => r.e >= top * 0.95);
    if (!early || !full) return null;
    const d = full.c - early.c;
    return { dir: d > 1.5 ? "down" : d < -1.5 ? "up" : null, semis: Math.round(d * 10) / 10 };
  }

  const api = { NAMES, hz, strings, chroma, chord, check, strum, mag, prep };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
