import test from "node:test";
import assert from "node:assert/strict";
import { GPatterns as P, GCoach as C, GSongbook as S } from "./helpers.mjs";

test("every default pattern fits its meter", () => {
  for (const s of P.STYLES) for (const k of ["pick", "strum", "adv"]) assert.equal(P.check(s[k], s.meter, s.sub), null, s.id + " " + k);
  assert.match(P.check("X L", 4, 2), /Cần 8 ô/);
  assert.match(P.check("X Q X L X L X L", 4, 2), /Chỉ dùng/);
});

test("a perfect take passes, a sloppy one does not", () => {
  const plan = P.takePlan({ slots: P.parse("X - X L - L X L"), meter: 4, sub: 2, bpm: 72, bars: 2 });
  assert.equal(plan.expected.length, 12);
  const perfect = P.grade(plan, plan.expected.map(e => e.t + 0.01));
  assert.equal(perfect.score, 100); assert.ok(perfect.pass); assert.equal(perfect.stars, 3);
  const late = P.grade(plan, plan.expected.map(e => e.t + 0.09));
  assert.ok(!late.pass); assert.equal(late.lean, 90);
  const missUps = P.grade(plan, plan.expected.filter(e => e.tok !== "L").map(e => e.t));
  assert.equal(missUps.miss, 6); assert.ok(!missUps.pass);
  const extra = P.grade(plan, plan.expected.map(e => e.t).concat([plan.expected[1].t + 0.2, plan.expected[4].t + 0.2]));
  assert.equal(extra.extra, 2); assert.equal(extra.score, 92);
});

test("melodic takes check the note too", () => {
  const plan = P.melodyPlan({ notes: ["6:5", "6:8", "5:5"], bpm: 60 });
  const hits = plan.expected.map(e => e.t);
  const readings = plan.expected.flatMap((e, i) => [0.1, 0.15, 0.2].map(d => ({ t: e.t + d, midi: i === 2 ? 49 : e.midi })));
  const r = P.grade(plan, hits, { readings });
  assert.equal(r.wrongNotes, 1); assert.equal(r.ok, 2);
  assert.equal(P.midiOf("6:5"), 45);
});

test("levels open in order and become solid on a second day", () => {
  const prog = C.newProg(), day1 = new Date(2026, 11, 1, 20).getTime(), day2 = day1 + 864e5;
  assert.equal(C.state(prog, "ballad", 1), "open"); assert.equal(C.state(prog, "ballad", 2), "lock");
  assert.equal(C.state(prog, "ballad", 5), "lock"); assert.equal(C.state(prog, "scale", 2), "lock");
  const good = { score: 92, pass: true, stars: 3, n: 8, rows: Array(8).fill({ hit: true, dev: 10 }) };
  const r1 = C.record(prog, "ballad", 1, good, { now: day1 });
  assert.ok(r1.firstPass); assert.deepEqual(r1.unlocked, ["ballad:2"]);
  assert.equal(C.state(prog, "ballad", 1), "pass");
  C.record(prog, "ballad", 1, good, { now: day1 + 3600e3 });
  assert.equal(C.state(prog, "ballad", 1), "pass", "same day does not count twice");
  const r3 = C.record(prog, "ballad", 1, good, { now: day2 });
  assert.ok(r3.solidNow); assert.equal(C.state(prog, "ballad", 1), "solid");
  const slow = C.record(prog, "ballad", 2, good, { now: day2, counted: false });
  assert.ok(!slow.firstPass); assert.equal(C.state(prog, "ballad", 2), "open");
  assert.ok(prog.skills.pick.v > 0 && prog.skills.time.v === 100);
});

test("placement passes what the learner already plays", () => {
  const prog = C.place(C.newProg(), { time: 88, strum: 90, pick: 70, scale: 40 }, { barre: 2, change: 1, bass: 0 });
  assert.equal(C.state(prog, "ballad", 4), "pass"); assert.equal(C.state(prog, "ballad", 2), "lock");
  assert.equal(prog.skills.barre.v, 85); assert.equal(prog.skills.bass.v, 20);
  const plan = C.todayPlan(prog, []);
  assert.ok(plan.some(x => x.type === "level"), "suggests a level");
  assert.ok(!plan.some(x => x.type === "placement"));
});

test("a song gets a step-by-step plan", () => {
  const prog = C.newProg();
  const song = S.item({ title: "Lạ lùng", styles: ["Ballad"], status: "can", links: ["https://youtu.be/abc"], sheet: "[Am]Lời [F]một [C]hai [G]ba [Am]bốn [F]năm" });
  const sp = C.songPlan(song, prog, [song, S.item({ kind: "lesson", title: "Ballad: quạt", styles: ["Ballad"] })]);
  assert.equal(sp.style.id, "ballad");
  assert.deepEqual(sp.steps.map(s => s.id), ["watch", "sheet", "rhythm", "hard", "changes", "along", "intro", "slow", "full"]);
  assert.match(sp.steps.find(s => s.id === "hard").title, /capo ngăn 5 \(bấm thế Em\)/);
  assert.equal(sp.steps.find(s => s.id === "along").bpm, 60);
  assert.equal(sp.info.keyName, "Am");
  assert.ok(sp.steps.find(s => s.id === "sheet").done);
  assert.match(sp.steps.find(s => s.id === "changes").title, /Am ↔ F/);
  assert.equal(sp.related.length, 1); assert.equal(sp.next.id, "watch");
  const none = C.songPlan(S.item({ title: "X" }), prog, []);
  assert.equal(none.steps[0].id, "style");
  const guess = C.songPlan(S.item({ title: "Y", sheet: "[Am]a [Dm]b [E7]c [Am]d" }), prog, []);
  assert.equal(guess.steps[0].guess, "Bolero");
  const today = C.todayPlan(prog, [song]);
  assert.equal(today[0].type, "placement"); assert.ok(today.some(x => x.type === "song" && x.itemId === song.id));

  /* 0.25.1: two songs started (one opened from a file) both get their next step; a third waits */
  const b = S.item({ title: "Bài hai", sheet: "[Em]a [Am]b [B7]c [Em]d" }), c = S.item({ title: "Bài ba", sheet: "[C]a [G]b" });
  b.plan = { at: 2e12 }; song.plan = Object.assign({}, song.plan, { at: 1e12 });
  const two = C.todayPlan(prog, [song, b, c]).filter(x => x.type === "song").map(x => x.itemId);
  assert.deepEqual(two.sort(), [b.id, song.id].sort());
});

test("comments name the problem", () => {
  const plan = P.takePlan({ slots: P.parse("X - X L - L X L"), meter: 4, sub: 2, bpm: 72, bars: 1 });
  const r = P.grade(plan, plan.expected.filter(e => e.tok !== "L").map(e => e.t + 0.03));
  assert.match(C.comment(r), /quạt lên/);
  assert.equal(C.streak({ days: { [C.dayKey()]: 60, [C.dayKey(Date.now() - 864e5)]: 30 } }), 2);
});

test("0.9.1: techniques, clicks heard through the speaker, one minute of changes, fading skills", async () => {
  for (const t of P.TECH) if (!t.melodic) assert.equal(P.check(t.text, t.meter, t.sub), null, t.id);
  const prog = C.newProg();
  assert.deepEqual(C.levelsOf("tech"), [1, 2, 3, 4, 5, 6]);
  assert.equal(C.state(prog, "tech", 6), "open");
  assert.equal(C.exercise(prog, "tech", 6).melodic, true);
  assert.equal(C.exercise(prog, "tech", 1).kind, "change");
  C.changes(prog, ["C", "F"], 15);
  assert.equal(prog.skills.change.v, 50); assert.equal(prog.changes["C-F"].best, 15);
  const now = Date.now();
  C.skill(prog, "strum", 90, now - 30 * 864e5);
  assert.equal(C.skillV(prog, "strum", now), 70);
  C.skill(prog, "barre", 85, now - 60 * 864e5);
  assert.equal(C.skillV(prog, "barre", now), 85, "self-assessed skills do not fade");
  C.tuned(prog, 45); assert.equal(prog.skills.tune.v, 100);
  /* Runner.dropClicks lives in the page; the rule: a hit on a click with no stroke due there is the click */
  const plan = P.takePlan({ slots: P.parse("X - - - X - - -"), meter: 4, sub: 2, bpm: 60, bars: 1 });
  const onClick = plan.clicks.filter(c => !c.count).map(c => c.t);
  const kept = onClick.filter(h => { const c = plan.clicks.find(k => Math.abs(k.t - h) < 0.025); return !c || plan.expected.some(e => Math.abs(e.t - c.t) < 0.03); });
  assert.equal(kept.length, 2, "beats 1 and 3 have strokes; beats 2 and 4 are only clicks");
});

test("0.3.0: chord shapes, tabs, CAGED boxes, quizzes, clean-chord comments", async () => {
  const { GTheory: T } = await import("./helpers.mjs");
  assert.deepEqual(T.shapeTab("Am"), ["5:0", "4:2", "3:2", "2:1", "1:0"]);
  assert.equal(T.shapeNotes("F").length, 6);
  const cols = T.parseTab("e|-----0-----|\nB|---1---1---|\nG|-0-------0-|\nD|-----------|\nA|3----------|\nE|-----------|");
  assert.deepEqual(T.tabNotes(cols), ["5:3", "3:0", "2:1", "1:0", "2:1", "3:0"]);
  const two = T.parseTab("e|--12--|\nB|------|\nG|------|\nD|------|\nA|------|\nE|------|");
  assert.deepEqual(T.tabNotes(two), ["1:12"], "two-digit frets");
  assert.equal(T.CAGED.length, 5);
  assert.ok(P.SCALES.length >= 10 && P.SCALES.some(s => /CAGED|thế/.test(s.name)));
  const plan = P.melodyPlan({ notes: ["5:3", "3:0", "2:1", "1:0"], bpm: 60, sub: 2 });
  assert.equal(plan.expected[1].t - plan.expected[0].t, 0.5);
  let seed = 1; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const k of Object.keys(T.QUIZ)) for (let i = 0; i < 30; i++) {
    const q = T.QUIZ[k](rng);
    assert.ok(q.choices.includes(q.answer), k); assert.equal(new Set(q.choices).size, q.choices.length, k + " " + q.choices);
  }
  const prog = C.newProg();
  assert.deepEqual(C.levelsOf("chord").length, C.CHORDS.length);
  const ex = C.exercise(prog, "chord", 9);
  assert.equal(ex.chord, "F"); assert.equal(ex.notes.length, 6);
  const mp = P.melodyPlan({ notes: ex.notes, bpm: 50 });
  const readings = mp.expected.flatMap((e, i) => [0.1, 0.15].map(d => ({ t: e.t + d, midi: i === 4 ? e.midi - 1 : e.midi })));
  const r = P.grade(mp, mp.expected.map(e => e.t), { readings });
  assert.match(C.comment(r, ex), /Dây 2 chưa vang/);
  C.quiz(prog, "ear", 7, 10); assert.equal(prog.skills.ear.v, 70);
});

test("0.4.0: 8 stages, habits with drills, the 15-minute session, Hỏi Cú rules, hub summary, brief has no name", () => {
  const prog = C.newProg(); prog.kid = true;
  let st = C.stage(prog, []);
  assert.equal(st.done, 0); assert.equal(st.cur.id, 1);
  C.tuned(prog, 90);
  const good = { score: 95, pass: true, stars: 3, n: 4, lean: 0, extra: 0, rows: Array(4).fill(0).map((_, i) => ({ hit: true, dev: 5, ok: true, tok: "X", slot: i })) };
  C.record(prog, "nhi", 1, good); C.record(prog, "nhi", 2, good);
  st = C.stage(prog, []); assert.equal(st.done, 2); assert.equal(st.cur.name, "Chạy nốt");
  assert.equal(C.todayPlan(prog, [])[0].type, "stage");
  /* missed up-strums again and again -> a habit with a drill */
  const bad = { score: 50, pass: false, stars: 0, n: 6, lean: 80, extra: 0, rows: [
    { hit: true, dev: 90, ok: false, tok: "X", slot: 0 }, { hit: false, tok: "L", slot: 1 }, { hit: true, dev: 85, ok: false, tok: "X", slot: 2 },
    { hit: false, tok: "L", slot: 3 }, { hit: true, dev: 70, ok: false, tok: "X", slot: 4 }, { hit: false, tok: "L", slot: 5 }] };
  for (let i = 0; i < 3; i++) C.record(prog, "nhi", 6, bad);
  const hs = C.habits(prog).map(h => h.id);
  assert.ok(hs.includes("ups") && hs.includes("late"), hs.join());
  assert.match(C.answer(prog, "late"), /trễ/);
  const steps = C.session(prog, []);
  assert.deepEqual(steps.map(s => s.id), ["tune", "warm", "new", "song", "wrap"]);
  assert.equal(steps.reduce((a, s) => a + s.min, 0), 15);
  const sum = C.summary(prog, [], "cBin");
  assert.equal(sum.done, 2); assert.equal(sum.total, 8); assert.match(sum.label, /Chặng 3/);
  const b = JSON.stringify(C.brief(prog, [S.item({ title: "Lạ lùng" })]));
  assert.match(b, /"app":"guitar"/); assert.match(b, /"adult":false/); assert.doesNotMatch(b, /Lạ lùng/, "song titles are not sent");
  assert.match(C.weekNote(prog), /lần chơi có chấm/);
  assert.equal(C.levelsOf("nhi").length, 6);
  assert.equal(C.exercise(prog, "nhi", 3).notes.length, 32);
});

test("0.11.0: the grown-up's map of 7 areas plus rhythm reading", () => {
  const prog = C.newProg();
  let m = C.adultMap(prog, []);
  assert.deepEqual(m.map(r => r.id), ["dieu", "rai", "chuyen", "intro", "amgiai", "hoaam", "solo", "doc"]);
  assert.deepEqual(m[7].go, { area: "doc", n: 1 });
  assert.ok(m.every(r => r.pct === 0));
  assert.deepEqual(m[0].go, { area: "ballad", n: 1 });
  const good = { score: 95, pass: true, stars: 3, n: 4, lean: 0, extra: 0, bpm: 90, rows: Array(4).fill(0).map((_, i) => ({ hit: true, dev: 5, ok: true, tok: "X", slot: i })) };
  C.record(prog, "ballad", 1, good);
  assert.equal(prog.levels["ballad:1"].bpm, 90);
  m = C.adultMap(prog, [S.item({ title: "Intro Am", tabBest: 90 })]);
  assert.equal(m[0].have, 1); assert.equal(m[1].have, 1); assert.equal(m[3].have, 1);
});

test("0.11.2: today's plan offers the next rhythm-reading level once placed", () => {
  const prog = C.newProg(); prog.placed = true;
  const even = new Date(2026, 11, 10).getTime();
  const lv = C.todayPlan(prog, [], even).find(x => x.area === "doc");
  assert.ok(lv); assert.equal(lv.n, 1); assert.match(lv.title, /Đọc tiết tấu/);
  const fresh = C.newProg();
  assert.ok(!C.todayPlan(fresh, [], even).some(x => x.area === "doc"));
});
