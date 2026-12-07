"use strict";
/* Telling children apart by face, from 128-number face descriptors (made on this device by face-api, see game/face-cam.js).
   Only the numbers are kept, never a photo. This file has no DOM and no camera, so the Node tests run it.
   Distances: about 0.3 for two shots of the same face, 0.6 or more for different adults. Children, and above all
   brothers and sisters, sit closer together, so the owl only says a name when the best match is close (THRESHOLD)
   AND clearly closer than the next child (MARGIN), and only after several camera frames agree (Vote). */
const Faces = (() => {
  const THRESHOLD = 0.48, MARGIN = 0.07, SAMPLES = 5, KEEP = 12;

  function distance(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); }
  function mean(list) {
    const m = new Array(list[0].length).fill(0);
    for (const v of list) for (let i = 0; i < m.length; i++) m[i] += v[i] / list.length;
    return m;
  }
  const valid = v => (Array.isArray(v) || ArrayBuffer.isView(v)) && v.length === 128 && Array.prototype.every.call(v, Number.isFinite);

  /* every enrolled child, nearest first: { id, d } where d is the distance to that child's closest sample */
  function rank(probe, enrolled) {
    const out = [];
    for (const [id, list] of Object.entries(enrolled || {})) {
      if (!list || !list.length) continue;
      let d = Infinity; for (const s of list) d = Math.min(d, distance(probe, s));
      out.push({ id, d });
    }
    return out.sort((a, b) => a.d - b.d);
  }
  /* one frame: { id } when sure, else { id: null, why: "nobody-enrolled" | "unknown" | "unsure" } */
  function decide(probe, enrolled, { threshold = THRESHOLD, margin = MARGIN } = {}) {
    const r = rank(probe, enrolled);
    if (!r.length) return { id: null, why: "nobody-enrolled" };
    const [a, b] = r;
    if (a.d > threshold) return { id: null, why: "unknown", d: a.d };
    if (b && b.d - a.d < margin) return { id: null, why: "unsure", d: a.d, near: b.id };
    return { id: a.id, d: a.d };
  }

  /* several frames in a row: a name only when `need` of the last `of` frames agree and none named someone else */
  function Vote({ need = 3, of = 4, giveUp = 8 } = {}) {
    let recent = [], faceless = 0, strangers = 0;
    return {
      push(frame) {          // frame: null (no face in view) or the result of decide()
        if (!frame) { faceless++; return { state: "looking" }; }
        recent.push(frame.id); if (recent.length > of) recent.shift();
        if (!frame.id) strangers++; else strangers = 0;
        const named = recent.filter(Boolean);
        if (named.length >= need && named.every(x => x === named[0])) return { state: "known", id: named[0] };
        if (strangers >= giveUp) return { state: "stranger" };
        return { state: frame.id ? "almost" : "looking" };
      },
      reset() { recent = []; faceless = 0; strangers = 0; }
    };
  }

  /* enrolment: the samples must all be the same face (nobody swapped in front of the camera) */
  function consistent(samples, limit = 0.55) {
    for (let i = 0; i < samples.length; i++) for (let j = i + 1; j < samples.length; j++) if (distance(samples[i], samples[j]) > limit) return false;
    return true;
  }
  /* enrolment: is this face already another child's? Returns that child's id or null. Guards against one child, two profiles. */
  function duplicateOf(samples, enrolled, selfId, { threshold = THRESHOLD } = {}) {
    const others = Object.fromEntries(Object.entries(enrolled || {}).filter(([id]) => id !== selfId));
    let hit = null, best = Infinity;
    for (const s of samples) { const r = rank(s, others)[0]; if (r && r.d < best) { best = r.d; hit = r.id; } }
    return best <= threshold ? hit : null;
  }
  /* what to keep for a child: the new samples plus some older ones, at most KEEP (faces change as children grow) */
  function merge(old, fresh) { return (old || []).concat(fresh).slice(-KEEP).map(v => Array.from(v, x => Math.round(x * 1e5) / 1e5)); }

  const api = { THRESHOLD, MARGIN, SAMPLES, KEEP, distance, mean, valid, rank, decide, Vote, consistent, duplicateOf, merge };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
