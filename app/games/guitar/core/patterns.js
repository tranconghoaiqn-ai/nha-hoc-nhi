"use strict";
/* Accompaniment patterns written the way the learner writes them, and scoring a take against one.
   A pattern is slots separated by spaces, one slot per subdivision of the beat ("móc đơn" = 2 per beat, slow rock = 3):
     B = bass note, 1..6 = a string (43 = two strings together), X = strum down, L = strum up, Đ = muted hit (chặn/chát),
     P = palm mute, - = rest. Timing is what gets scored: every slot that is not "-" must sound on time.
   Melodic exercises (scales) are lists of notes as "string:fret" and are scored on time AND pitch. No DOM. */
const GPatterns = (() => {
  /* the styles of the learner's sheet; tempos and patterns are starting points to edit in the app */
  const STYLES = [
    { id: "ballad", name: "Ballad", meter: 4, sub: 2, bpm: 72, pick: "B 3 2 3 1 3 2 3", strum: "X - X L - L X L", adv: "B - Đ L - L Đ L" },
    { id: "slowrock", name: "Slow rock", meter: 4, sub: 3, bpm: 60, pick: "B 4 3 2 3 4 B 4 3 2 3 4", strum: "X X L X X L X X L X X L", adv: "X X L Đ X L X X L Đ X L" },
    { id: "bolero", name: "Bolero", meter: 4, sub: 2, bpm: 66, pick: "B 3 2 1 B 1 2 3", strum: "B - X L Đ - X L", adv: "B X L X Đ X L X" },
    { id: "valse", name: "Valse", meter: 3, sub: 2, bpm: 120, pick: "B - 3 2 3 2", strum: "B - X L X L", adv: "B - Đ - Đ -" },
    { id: "bossa", name: "Bossa nova", meter: 4, sub: 2, bpm: 120, pick: "B 3 2 B - 3 B 3", strum: "B X - X B - X -", adv: "B X - X B X - X" },
    { id: "rumba", name: "Rumba", meter: 4, sub: 2, bpm: 100, pick: "B 3 2 B 3 2 B 3", strum: "X - - X - - X -", adv: "X - L X - L X L" },
    { id: "fox", name: "Fox", meter: 4, sub: 1, bpm: 120, pick: "B 3 B 3", strum: "B X B X", adv: "B Đ B Đ" },
    { id: "disco", name: "Disco", meter: 4, sub: 2, bpm: 120, pick: "B 3 2 3 B 3 2 3", strum: "X L X L X L X L", adv: "B L Đ L B L Đ L" },
    { id: "chacha", name: "Cha cha cha", meter: 4, sub: 2, bpm: 116, pick: "B 3 2 3 B 3 2 1", strum: "X - X - X L X -", adv: "B - Đ - B L Đ -" },
    { id: "tango", name: "Tango", meter: 4, sub: 2, bpm: 120, pick: "B - 3 2 B - 3 2", strum: "X - X - X - X L", adv: "X - Đ - X - Đ L" },
    { id: "blues", name: "Blues", meter: 4, sub: 3, bpm: 80, pick: "B - 3 2 - 3 B - 3 2 - 3", strum: "X - L X - L X - L X - L", adv: "X - L Đ - L X - L Đ - L" }
  ];
  const style = id => STYLES.find(s => s.id === id) || null;
  const byName = n => STYLES.find(s => s.name === n) || null;
  /* the five levels of every style: picking and strumming each slow then at tempo, then the advanced pattern */
  const LEVELS = [
    { n: 1, kind: "pick", speed: 0.75, name: "Rải chậm" },
    { n: 2, kind: "pick", speed: 1, name: "Rải đúng tốc độ" },
    { n: 3, kind: "strum", speed: 0.75, name: "Quạt chậm" },
    { n: 4, kind: "strum", speed: 1, name: "Quạt đúng tốc độ" },
    { n: 5, kind: "adv", speed: 1, name: "Nâng cao" }
  ];

  /* scales and finger drills, standard tuning; "6:5" = string 6, fret 5 */
  const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
  const up = list => list.split(" ");
  const SCALES = [
    { id: "chromatic", name: "Ngón 1-2-3-4 (dây 6 → 1)", bpm: 60, notes: up("6:1 6:2 6:3 6:4 5:1 5:2 5:3 5:4 4:1 4:2 4:3 4:4 3:1 3:2 3:3 3:4 2:1 2:2 2:3 2:4 1:1 1:2 1:3 1:4") },
    { id: "penta-am", name: "Pentatonic La thứ (ngăn 5)", bpm: 70, notes: (() => { const u = up("6:5 6:8 5:5 5:7 4:5 4:7 3:5 3:7 2:5 2:8 1:5 1:8"); return u.concat(u.slice().reverse()); })() },
    { id: "c-major", name: "Âm giai Đô trưởng (thế C)", bpm: 70, notes: (() => { const u = up("5:3 4:0 4:2 4:3 3:0 3:2 2:0 2:1"); return u.concat(u.slice().reverse()); })() },
    { id: "penta-am-fast", name: "Pentatonic La thứ nhanh", bpm: 100, notes: (() => { const u = up("6:5 6:8 5:5 5:7 4:5 4:7 3:5 3:7 2:5 2:8 1:5 1:8"); return u.concat(u.slice().reverse()); })() },
    { id: "a-minor", name: "Âm giai La thứ (ngăn 5)", bpm: 90, notes: (() => { const u = up("6:5 6:7 6:8 5:5 5:7 5:8 4:5 4:7"); return u.concat(u.slice().reverse()); })() }
  ];
  /* CAGED: the five boxes of C major (filled in by GTheory when it is loaded) */
  const T = (typeof GTheory !== "undefined") ? GTheory : (typeof require !== "undefined" ? require("./theory.js") : null);
  if (T) T.CAGED.forEach((c, i) => SCALES.push({ id: "caged-" + i, name: c.name, bpm: 70, notes: c.notes.concat(c.notes.slice(0, -1).reverse()) }));
  const scale = id => SCALES.find(s => s.id === id) || null;
  /* techniques from the learner's sheet. Rhythm ones are scored on time (S = slap, P = palm mute, "|" changes the
     pattern from one bar to the next); bass walks are melodic, so the bass NOTE is checked too. All open from the start. */
  const TECH = [
    { id: "rai-quat", name: "Rải sang quạt (Ballad, như Lạ lùng)", meter: 4, sub: 2, bpm: 72, text: "B 3 2 3 1 3 2 3 B 3 2 3 1 3 2 3 X - X L - L X L X - X L - L X L" },
    { id: "rumba-xen", name: "Rumba rải quạt xen kẽ", meter: 4, sub: 2, bpm: 96, text: "B 3 2 B 3 2 B 3 X - L X - L X L" },
    { id: "palm-slap", name: "Palm + slap Ballad 4/4", meter: 4, sub: 2, bpm: 72, text: "P X L S X L P L" },
    { id: "go-thung", name: "Gõ thùng Bolero", meter: 4, sub: 2, bpm: 66, text: "B - S L B - S L" },
    { id: "bass-slow", name: "Đổi bass Slow rock (C)", melodic: true, bpm: 60, notes: up("5:3 4:2 5:3 6:3 5:3 4:2 5:3 6:3") },
    { id: "bass-bolero", name: "Đi bass Bolero Dm → G → A", melodic: true, bpm: 66, notes: up("4:0 5:3 5:2 5:0 6:3 6:2 6:0 5:0") }
  ];
  const tech = id => TECH.find(t => t.id === id) || null;
  const midiOf = sf => { const [s, f] = sf.split(":").map(Number); return OPEN[s] + f; };

  /* "B 3 2 - X" -> ["B","3","2","-","X"] */
  const parse = text => String(text || "").trim().split(/\s+/).filter(Boolean);
  /* how a pattern string is checked: slots fill whole beats of the meter */
  function check(text, meter, sub) {
    const s = parse(text), per = meter * sub;
    if (!s.length) return "Mẫu đang trống.";
    if (s.length % per) return "Cần " + per + " ô cho một ô nhịp (" + meter + " phách × " + sub + "), hiện có " + s.length + ".";
    if (s.some(t => !/^(-|[BXLĐDPSxlđps]|[1-6]{1,3}|[BXLĐPS][1-6]*)$/.test(t))) return "Chỉ dùng B, 1-6, X, L, Đ, P, S và - (nghỉ).";
    if (s.every(t => t === "-")) return "Cần ít nhất một tiếng gảy.";
    return null;
  }
  /* the plan of one take: count-in bar, then `bars` bars of the pattern. Times in seconds from t0 (first count-in click) */
  function takePlan({ slots, meter, sub, bpm, bars = 4, countIn = 1 }) {
    const slot = 60 / bpm / sub, perBar = meter * sub, bar = slot * perBar;
    const clicks = [], expected = [];
    for (let b = 0; b < countIn + bars; b++) for (let k = 0; k < meter; k++) clicks.push({ t: b * bar + k * sub * slot, accent: k === 0, count: b < countIn });
    const len = slots.length, barsInPattern = Math.max(1, Math.round(len / perBar));
    for (let b = 0; b < bars; b++) for (let k = 0; k < perBar; k++) {
      const tok = slots[((b % barsInPattern) * perBar + k) % len];
      if (tok !== "-") expected.push({ t: (countIn + b) * bar + k * slot, tok, i: expected.length, slot: (b % barsInPattern) * perBar + k, bar: b });
    }
    return { slot, bar, clicks, expected, end: (countIn + bars) * bar };
  }
  /* a melodic take: one note per beat (sub 1) */
  function melodyPlan({ notes, bpm, countIn = 1, meter = 4, sub = 1 }) {
    const beat = 60 / bpm, step = beat / sub, clicks = [], expected = [];
    const bars = Math.ceil(notes.length / (meter * sub));
    for (let b = 0; b < countIn + bars; b++) for (let k = 0; k < meter; k++) clicks.push({ t: (b * meter + k) * beat, accent: k === 0, count: b < countIn });
    notes.forEach((sf, i) => expected.push({ t: countIn * meter * beat + i * step, tok: sf, midi: midiOf(sf), i, slot: i }));
    return { slot: step, bar: beat * meter, clicks, expected, end: (countIn + bars) * meter * beat };
  }

  /* score: hits = onset times (same clock as `expected`, latency already taken away). readings = [{t, midi}] from the
     pitch tracker for melodic takes. Each expected slot takes the nearest free onset within the window.
     tol = on time (ms). Returns per-slot results and totals. */
  function grade(plan, hits, { tol = 60, readings = null } = {}) {
    const win = Math.min(0.15, plan.slot * 0.45), used = new Set(), rows = [];
    for (const e of plan.expected) {
      let best = -1;
      hits.forEach((h, j) => { if (!used.has(j) && Math.abs(h - e.t) <= win && (best < 0 || Math.abs(h - e.t) < Math.abs(hits[best] - e.t))) best = j; });
      const r = { i: e.i, slot: e.slot, tok: e.tok, t: e.t, hit: best >= 0, dev: null, ok: false };
      if (best >= 0) { used.add(best); r.dev = Math.round((hits[best] - e.t) * 1000); r.ok = Math.abs(r.dev) <= tol; }
      if (readings && e.midi != null) {
        const at = best >= 0 ? hits[best] : e.t;
        const ms = readings.filter(x => x.t >= at + 0.06 && x.t <= at + 0.3).map(x => x.midi).sort((a, b) => a - b);
        r.heard = ms.length ? ms[ms.length >> 1] : null; r.want = e.midi; r.note = r.heard === e.midi;
        if (!r.note) r.ok = false;
      }
      rows.push(r);
    }
    const t0 = plan.expected.length ? plan.expected[0].t - win : 0, t1 = plan.end;
    const extra = hits.filter((h, j) => !used.has(j) && h >= t0 && h <= t1).length;
    const n = rows.length, hit = rows.filter(r => r.hit).length, ok = rows.filter(r => r.ok).length;
    const devs = rows.filter(r => r.hit).map(r => r.dev), sorted = devs.slice().sort((a, b) => a - b);
    const lean = sorted.length ? sorted[sorted.length >> 1] : 0;
    const score = n ? Math.max(0, Math.round(100 * (ok - 0.5 * extra) / n)) : 0;
    const res = { rows, n, hit, ok, miss: n - hit, extra, score, lean,
      avg: devs.length ? Math.round(devs.reduce((a, d) => a + Math.abs(d), 0) / devs.length) : null,
      wrongNotes: readings ? rows.filter(r => r.hit && r.note === false).length : 0 };
    res.stars = score >= 90 ? 3 : score >= 75 ? 2 : score >= 60 ? 1 : 0;
    res.pass = score >= 85 && extra <= Math.ceil(n * 0.15);
    return res;
  }
  /* readings from the pitch tracker -> [{t, midi}] where the note is steady (same midi on 2 readings in a row) */
  function steady(raw) {
    const out = [];
    for (let i = 1; i < raw.length; i++) if (raw[i].midi != null && raw[i].midi === raw[i - 1].midi) out.push(raw[i]);
    return out;
  }
  const api = { STYLES, style, byName, LEVELS, SCALES, scale, TECH, tech, midiOf, parse, check, takePlan, melodyPlan, grade, steady };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
