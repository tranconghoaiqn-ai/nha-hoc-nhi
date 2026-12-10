// The family record: children, allowed games, daily time, PIN, and the summaries games send.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Family, CATALOG } from "./helpers.mjs";

const T = new Date(2026, 11, 6, 15, 0).getTime();
const fam = () => Family.newFamily();

test("adding children: name is required, trimmed, unique (ignoring case); at most 8", () => {
  const f = fam();
  const a = Family.addChild(f, { name: "  Bin  ", games: ["conhi"] }, T);
  assert.equal(a.name, "Bin"); assert.equal(a.limit, 30); assert.deepEqual(a.games, ["conhi"]); assert.ok(a.av);
  assert.throws(() => Family.addChild(f, { name: "bin" }), /duplicate/);
  assert.throws(() => Family.addChild(f, { name: "   " }), /name/);
  for (let i = 0; i < 7; i++) Family.addChild(f, { name: "Bé " + i }, T + i);
  assert.throws(() => Family.addChild(f, { name: "Thêm" }), /full/);
  assert.equal(new Set(f.children.map(c => c.id)).size, 8);
});

test("editing and removing a child also removes their time and summaries", () => {
  const f = fam(), a = Family.addChild(f, { name: "Bin", games: ["conhi"] }, T), b = Family.addChild(f, { name: "Na" }, T);
  assert.throws(() => Family.updateChild(f, b.id, { name: "BIN" }), /duplicate/);
  Family.updateChild(f, a.id, { name: "Bin Bin", limit: 45, games: ["conhi", "kana-nhi"] });
  assert.equal(a.name, "Bin Bin"); assert.equal(a.limit, 45); assert.equal(a.games.length, 2);
  Family.updateChild(f, a.id, { limit: 37 }); assert.equal(a.limit, 45, "only listed limits");
  Family.addUsage(f, a.id, 60, T); Family.putSummary(f, "conhi", { childId: a.id, done: 3, total: 10 }, T); f.cur = a.id;
  Family.removeChild(f, a.id);
  assert.equal(f.children.length, 1); assert.equal(f.cur, null); assert.equal(f.usage[a.id], undefined); assert.equal(Family.summary(f, "conhi", a.id), null);
});

test("daily time: counted per day, extra time from a parent, no limit means Infinity", () => {
  const f = fam(), a = Family.addChild(f, { name: "Bin", limit: 15 }, T);
  assert.equal(Family.remaining(f, a.id, T), 900);
  Family.addUsage(f, a.id, 600, T); Family.addUsage(f, a.id, 400, T);
  assert.equal(Family.remaining(f, a.id, T), 0);
  Family.grant(f, a.id, 15, T); assert.equal(Family.remaining(f, a.id, T), 800);
  const tomorrow = T + 864e5;
  assert.equal(Family.remaining(f, a.id, tomorrow), 900, "a new day starts fresh, extra time does not carry over");
  assert.equal(Family.weekSec(f, a.id, tomorrow), 1000);
  Family.updateChild(f, a.id, { limit: 0 }); assert.equal(Family.remaining(f, a.id, T), Infinity);
});

test("usage keeps only the last 60 days", () => {
  const f = fam(), a = Family.addChild(f, { name: "Bin" }, T);
  for (let i = 0; i < 70; i++) Family.addUsage(f, a.id, 10, T - i * 864e5);
  assert.equal(Object.keys(f.usage[a.id]).length, 60);
});

test("summaries from games are cleaned: unknown children ignored, numbers clamped, text cut", () => {
  const f = fam(), a = Family.addChild(f, { name: "Bin", games: ["kana-nhi"] }, T);
  assert.equal(Family.putSummary(f, "kana-nhi", { childId: "nobody", done: 1 }, T), null);
  assert.equal(Family.putSummary(f, "kana-nhi", "junk", T), null);
  const s = Family.putSummary(f, "kana-nhi", { childId: a.id, done: 12.4, total: 142, minutesToday: -5, label: "x".repeat(300), weak: ["あ", 5, "い"], evil: "<b>" }, T);
  assert.equal(s.done, 12); assert.equal(s.minutesToday, 0); assert.equal(s.label.length, 80); assert.deepEqual(s.weak, ["あ", "い"]); assert.equal(s.evil, undefined); assert.equal(s.at, T);
  assert.equal(Family.percent(s), 8);
  assert.equal(Family.percent(null), 0);
});

test("overview gives one row per child with every game; byGame puts allowed and further-along children first", () => {
  const f = fam(), a = Family.addChild(f, { name: "Bin", games: ["conhi"] }, T), b = Family.addChild(f, { name: "Na", games: ["conhi", "kana-nhi"] }, T), c = Family.addChild(f, { name: "Tí", games: [] }, T);
  Family.putSummary(f, "conhi", { childId: a.id, done: 2, total: 10 }, T); Family.putSummary(f, "conhi", { childId: b.id, done: 8, total: 10 }, T);
  Family.addUsage(f, a.id, 300, T);
  const ov = Family.overview(f, CATALOG.GAMES, T);
  assert.equal(ov.length, 3); assert.equal(ov[0].games.length, CATALOG.GAMES.length); assert.equal(ov[0].minutesToday, 5);
  assert.equal(ov[0].games.find(g => g.game.id === "kana-nhi").allowed, false);
  assert.deepEqual(Family.byGame(f, "conhi").map(r => r.child.name), ["Na", "Bin", "Tí"]);
  assert.deepEqual(Family.gamesOf(f, b, CATALOG.GAMES).map(g => g.id), ["conhi", "kana-nhi"]);
  assert.equal(c.games.length, 0);
});

test("PIN: 4 digits, stored salted and hashed, checked", async () => {
  const f = fam();
  await assert.rejects(Family.setPin(f, "12a4"), /pin/);
  await Family.setPin(f, "2468");
  assert.ok(!JSON.stringify(f).includes("2468")); assert.equal(f.pin.hash.length, 64);
  assert.equal(await Family.checkPin(f, "2468"), true);
  assert.equal(await Family.checkPin(f, "2469"), false);
  assert.equal(await Family.checkPin(f, "246"), false);
});

test("repair turns an old or broken record into a whole one", () => {
  assert.deepEqual(Family.repair(null).children, []);
  const r = Family.repair({ children: [{ id: "c1", name: "Bin", limit: 7 }, { name: "no id" }, null], cur: "gone", usage: 5 });
  assert.equal(r.children.length, 1); assert.equal(r.children[0].limit, 30); assert.deepEqual(r.children[0].games, []); assert.equal(r.cur, null); assert.deepEqual(r.usage, {});
});

test("catalog: every game has a folder next to the hub (or inside it, like Sudoku Nhí) and a game URL carries embed, hub and the child", () => {
  for (const g of CATALOG.GAMES) { assert.match(g.path, /^(\.\.\/[a-z-]+\/|\.\/games\/[a-z-]+\/)$/); assert.ok(g.source && g.name && g.icon); }
  assert.equal(new URL(CATALOG.url(CATALOG.get("sudoku"), "https://x.github.io/nha-hoc-nhi/")).pathname, "/nha-hoc-nhi/games/sudoku/");
  const u = new URL(CATALOG.url(CATALOG.get("kana-nhi"), "https://x.github.io/nha-hoc-nhi/", { child: "c1" }));
  assert.equal(u.pathname, "/kana-nhi/"); assert.equal(u.searchParams.get("embed"), "1"); assert.equal(u.searchParams.get("child"), "c1"); assert.equal(u.searchParams.get("hub"), "1");
  assert.equal(new URL(CATALOG.url(CATALOG.get("conhi"), "https://x.github.io/nha-hoc-nhi/index.html", { quiet: true })).searchParams.get("quiet"), "1");
});

test("child code, sign-in log and fallback by login mode", async () => {
  const f = Family.newFamily();
  const a = Family.addChild(f, { name: "An", age: 7 }), b = Family.addChild(f, { name: "Bo", age: 42 });
  assert.equal(a.age, 7); assert.equal(b.age, null);
  await assert.rejects(Family.setKidPin(f, a.id, "12"));
  await Family.setKidPin(f, a.id, "2468");
  assert.ok(await Family.checkKidPin(f, a.id, "2468")); assert.equal(await Family.checkKidPin(f, a.id, "1111"), false); assert.equal(await Family.checkKidPin(f, b.id, "2468"), false);
  assert.doesNotMatch(JSON.stringify(f), /2468/);
  assert.equal(f.login, "face", "new families sign children in by face");
  assert.equal(Family.fallbackFor(f, a.id), "code"); assert.equal(Family.fallbackFor(f, b.id), "parent");
  f.login = "tap"; assert.equal(Family.fallbackFor(f, a.id), "tap");
  /* the code says which child it is; a code is never shared */
  assert.equal(await Family.kidByPin(f, "2468"), a.id); assert.equal(await Family.kidByPin(f, "1111"), null);
  assert.equal(await Family.pinTaken(f, "2468", b.id), true); assert.equal(await Family.pinTaken(f, "2468", a.id), false);
  for (let i = 0; i < 105; i++) Family.logIn(f, i % 2 ? a.id : b.id, "face");
  assert.equal(f.log.length, 100); assert.equal(Family.logIn(f, a.id, "magic"), null);
  Family.removeChild(f, b.id); assert.ok(f.log.every(e => e.child === a.id));
  const r = Family.repair({ children: [{ id: "x", name: "X", kidPin: {} }], login: "laser" });
  assert.equal(r.login, "face"); assert.equal(r.children[0].kidPin, null); assert.equal(r.children[0].faceAt, 0);
});

test("privacy agreement: recorded with the policy version; a missing or old one does not count", () => {
  const f = fam();
  assert.equal(Family.agreed(f), false);
  Family.agree(f, T);
  assert.deepEqual(f.terms, { v: Family.TERMS_V, at: T });
  assert.equal(Family.agreed(f), true);
  assert.equal(Family.agreed(Family.repair(JSON.parse(JSON.stringify(f)))), true);
  f.terms.v = "2020-01-01"; assert.equal(Family.agreed(f), false);
  assert.equal(Family.repair({ terms: "yes" }).terms, null);
});

test("a backup from another device keeps the children but not their faces", () => {
  const f = fam(); const a = Family.addChild(f, { name: "Bin" }, T); a.faceAt = T; f.faceConsent = { at: T }; f.login = "face"; Family.agree(f, T);
  const g = Family.fromBackup(JSON.parse(JSON.stringify(f)), { salt: "s", hash: "h" });
  assert.equal(g.children[0].id, a.id); assert.equal(g.children[0].faceAt, 0); assert.equal(g.faceConsent, null);
  assert.equal(g.login, "face"); assert.equal(Family.agreed(g), true); assert.deepEqual(g.pin, { salt: "s", hash: "h" });
  assert.throws(() => Family.fromBackup({ hello: 1 }));
});

test("families from before 0.20.0 move to face sign-in once; a parent who then picks tap keeps it", () => {
  for (const login of ["tap", "face", "face-strict"]) { const r = Family.repair({ children: [], login }); assert.equal(r.login, "face"); assert.equal(r.loginV, 2); }
  const kept = Family.repair({ children: [], login: "tap", loginV: 2 }); assert.equal(kept.login, "tap");
});

test("parents' faces: at most two, ids in the face store's own space, kept through repair, faces not carried by a backup", () => {
  const f = Family.newFamily();
  const p = Family.addParent(f, "  Mẹ  "), q = Family.addParent(f, "");
  assert.deepEqual([p.id, p.name, q.id, q.name], ["parent:1", "Mẹ", "parent:2", "Ba mẹ"]);
  assert.throws(() => Family.addParent(f, "Bà"));
  assert.ok(Family.isParentId(p.id)); assert.equal(Family.isParentId("c123"), false);
  p.faceAt = 5;
  const r = Family.repair(JSON.parse(JSON.stringify(f))); assert.equal(Family.parent(r, "parent:1").faceAt, 5);
  assert.equal(Family.fromBackup(JSON.parse(JSON.stringify(f)), null).parents[0].faceAt, 0);
  Family.removeParent(f, p.id); assert.deepEqual(f.parents.map(x => x.id), ["parent:2"]);
  assert.deepEqual(Family.repair({ children: [], parents: [{ id: "evil", name: "x" }] }).parents, []);
});
