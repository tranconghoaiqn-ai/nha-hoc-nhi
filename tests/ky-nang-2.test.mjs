// Sân Kỹ Năng, đợt 2: content (every word known, safety answers, shop sums, stories) and Cú's rules for yoga,
// challenges, chores, safety, the shop and the bookshelf.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PoseCore as P, KNContent as C, KNContent2 as C2, KNCourse as Co } from "./helpers.mjs";

const known = w => assert.ok(C.WORDS[w], "unknown word " + w);

test("wave 2 content: words known, yoga poses drawable, challenges have detectors, one right answer per safety scene", () => {
  for (const y of C2.YOGA) { y.words.forEach(known); assert.ok(y.pose && P.SEGS.every(s => typeof y.pose[s] === "number"), y.id); }
  for (const L of C2.YLEVELS) for (const id of L.poses) assert.ok(C2.yoga(id), id);
  for (const c of C2.CHALLENGES) { c.words.forEach(known); assert.ok(P.DETECT[c.det], c.det); assert.ok(c.goal[0] < c.goal[1] && c.goal[1] < c.goal[2]); }
  for (const c of C2.CHORES) c.words.forEach(known);
  for (const s of C2.SAFETY) { s.words.forEach(known); assert.equal(s.choices.filter(c => c[1]).length, 1, s.id); }
  for (const p of C2.POLITE) { assert.ok(p.words.length); assert.ok(!p.wrong.includes(p.en)); }
  for (const g of C2.GOODS) known(g.w);
});

test("a yoga pose drawn as a child matches itself and not another animal", () => {
  const tree = P.angles(P.fromAngles(C2.yoga("giraffe").pose, { aspect: 4 / 3, T: 0.2 }), 4 / 3);
  assert.ok(P.match(tree, C2.yoga("giraffe").pose).score > 0.9);
  assert.ok(P.match(tree, C2.yoga("frog").pose).score < 0.6);
});

test("chores of the day: three, the same all day, never above the child's age", () => {
  const a = C2.choresFor("2026-12-09", 4), b = C2.choresFor("2026-12-09", 4);
  assert.deepEqual(a, b); assert.equal(new Set(a).size, 3);
  for (let d = 1; d <= 28; d++) for (const id of C2.choresFor("2026-12-" + String(d).padStart(2, "0"), 4)) assert.ok(C2.chore(id).age <= 4);
});

test("shop tasks add up; change is paid minus total; notesFor makes the sum", () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 200; i++) for (const L of C2.SHOP) {
    const t = C2.shopTask(L.lv, rnd);
    if (t.kind === "compare") { assert.notEqual(t.items[0].price, t.items[1].price); const want = (t.cheap ? Math.min : Math.max)(t.items[0].price, t.items[1].price); assert.equal(t.items.find(g => g.w === t.answer).price, want); continue; }
    const sum = t.items.reduce((a, g) => a + g.price, 0); assert.equal(t.total, sum); assert.ok(sum <= L.maxSum);
    if (t.kind === "change") { assert.ok(t.paid > t.total); assert.equal(t.answer, t.paid - t.total); } else assert.equal(t.answer, sum);
  }
  assert.equal(C2.notesFor(38).reduce((a, x) => a + x, 0), 38);
});

test("stories: 5 pages for every choice, the decision on page 3, the two endings differ, words known", () => {
  for (const h of C2.HEROES) for (const p of C2.PLACES) for (const t of C2.THINGS) {
    const a = C2.story(h, p, t, "a"), b = C2.story(h, p, t, "b");
    assert.equal(a.pages.length, 5); assert.ok(a.pages[2].choose); assert.notEqual(a.pages[3].vi, b.pages[3].vi);
    for (const pg of a.pages.concat(b.pages)) { pg.words.forEach(known); assert.ok(!/undefined/.test(pg.vi + pg.en), pg.vi); }
  }
});

test("Cú's rules for wave 2: yoga levels, records, chores per day, safety, shop levels, books", () => {
  const k = Co.newKid("Na"), t0 = Date.UTC(2026, 11, 9, 3), day = 864e5;
  assert.ok(Co.yogaOpen(k, 1) && !Co.yogaOpen(k, 2));
  let r = Co.yogaDone(k, 1, C2.YLEVELS[0].poses.map(id => ({ id, held: 1 })), t0);
  assert.equal(r.stars, 3); assert.equal(r.opened, 2); assert.ok(Co.yogaOpen(k, 2));
  assert.equal(Co.yogaDone(k, 2, [{ id: "tree", held: null }], t0).stars, 0, "no camera: no stars");
  r = Co.moveDone(k, "jumps", 12, t0); assert.equal(r.stars, 1); assert.ok(r.record && r.first);
  r = Co.moveDone(k, "jumps", 9, t0); assert.ok(!r.record); assert.equal(r.best, 12);
  r = Co.moveDone(k, "jumps", 25, t0); assert.equal(r.stars, 2); assert.ok(r.record);
  const st = k.stars;
  assert.equal(Co.choreDone(k, "toys", t0).today, 1); assert.ok(Co.choreDone(k, "toys", t0).again);
  Co.choreDone(k, "socks", t0 + day);
  assert.equal(k.stars, st + 2);
  const wk = Co.choreWeek(k, t0 + day); assert.equal(wk.length, 7); assert.equal(wk.reduce((a, d) => a + d.ids.length, 0), 2);
  assert.equal(Co.safeDone(k, "safe", C2.SAFETY.map(s => ({ id: s.id, ok: true })), t0).stars, 3);
  assert.equal(Co.safeDone(k, "polite", [{ id: "hello", ok: true }, { id: "sorry", ok: false }], t0).stars, 1);
  assert.ok(Co.shopOpen(k, 1) && !Co.shopOpen(k, 2));
  assert.equal(Co.shopDone(k, 1, [1, 1, 1, 1, 0].map(ok => ({ ok: !!ok, words: ["milk"] })), t0).opened, 2);
  for (let i = 0; i < 12; i++) Co.bookDone(k, { hero: "cat", place: "sea", thing: "key", choice: i % 2 ? "a" : "b" }, t0);
  assert.equal(k.books.length, 10);
  const s = Co.summary("cNa", k, t0);
  assert.ok(s.done >= 1 + 1 + 1 + 1 + 1, "yoga 1, jumps, safety, shop 1, a book");
  const ctx = Co.context(k, t0); assert.equal(ctx.books, 10); assert.equal(ctx.records.jumps, 25); assert.ok(!JSON.stringify(ctx).includes("Na\""));
});

test("Cú suggests the new programs after moving and cooking", () => {
  const k = Co.newKid(), t0 = Date.UTC(2026, 11, 9, 3);
  k.log.push({ p: "simon", at: t0 }, { p: "cook", at: t0 });
  assert.equal(Co.recommend(k, t0).kind, "chores");
  k.log.push({ p: "chore", at: t0 });
  assert.equal(Co.recommend(k, t0).kind, "yoga");
  k.log.push({ p: "yoga", at: t0 });
  assert.equal(Co.recommend(k, t0).kind, "care");
  k.log.push({ p: "care", at: t0 });
  assert.equal(Co.recommend(k, t0).kind, "feel");
  k.log.push({ p: "checkin", at: t0 });
  assert.ok(["shop", "story"].includes(Co.recommend(k, t0).kind));
});
