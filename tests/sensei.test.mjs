// Cú Sensei: the context sent to the AI (no names), the built-in answers, and the Edge Function's input cleaning and prompt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Family, Sensei, CATALOG } from "./helpers.mjs";
import * as P from "../supabase/functions/cu-sensei/prompt.ts";

function fam(today = 0) {
  const f = Family.newFamily(), now = Date.now();
  const c = Family.addChild(f, { name: "Bin Nguyễn", games: ["conhi", "kana-nhi"], limit: 30, age: 6 });
  Family.putSummary(f, "kana-nhi", { childId: c.id, name: "Bin Nguyễn", minutesToday: 5, minutesWeek: 40, streak: 3, done: 20, total: 142, label: "Thuộc 20/142 chữ", next: "Tập chữ さ し す", weak: ["ぬ", "め"] }, now);
  Family.putSummary(f, "conhi", { childId: c.id, name: "Bin Nguyễn", minutesToday: 12, minutesWeek: 60, streak: 0, done: 5, total: 40, label: "Qua 5/40 màn", next: "Màn 6: con mã", weak: [] }, now - (4 - 4 * today) * 864e5);
  return { f, c };
}

test("context: age, time left and each allowed game's summary, and never the child's name", () => {
  const { f, c } = fam();
  const ctx = Sensei.context(f, c, CATALOG.GAMES);
  assert.equal(ctx.age, 6); assert.equal(ctx.minutesLeft, 30); assert.equal(ctx.games.length, 2);
  assert.equal(ctx.games.find(g => g.id === "conhi").updatedDaysAgo, 4);
  assert.doesNotMatch(JSON.stringify(ctx), /Bin|Nguyễn/);
});
test("rules: suggest the game with a next lesson played least today; stop when time is up", () => {
  { const { f, c } = fam(); assert.equal(Sensei.pick(Sensei.context(f, c, CATALOG.GAMES)).id, "conhi", "12 minutes of four days ago are not today's"); }
  const { f, c } = fam(1);
  const ctx = Sensei.context(f, c, CATALOG.GAMES);
  assert.equal(Sensei.pick(ctx).id, "kana-nhi");
  assert.match(Sensei.answer(ctx, "today"), /Kana Nhí.*さ し す/);
  assert.match(Sensei.answer(ctx, "weak"), /ぬ, め/);
  assert.match(Sensei.answer(ctx, "good"), /Kana Nhí|Cờ Nhí/);
  Family.addUsage(f, c.id, 30 * 60);
  const late = Sensei.context(f, c, CATALOG.GAMES);
  assert.equal(Sensei.pick(late), null); assert.match(Sensei.answer(late, "today"), /đủ giờ/);
});
test("rules: a parent note with numbers, days away and next week's plan", () => {
  const { f, c } = fam();
  const t = Sensei.parentNote(Sensei.context(f, c, CATALOG.GAMES), c.name);
  assert.match(t, /20\/142/); assert.match(t, /4 ngày không chơi/); assert.match(t, /Tuần tới/);
});

test("edge function input: only known fields, numbers clamped, text cut, junk refused", () => {
  assert.throws(() => P.clean(null)); assert.throws(() => P.clean({ question: "  " }));
  const x = P.clean({ mode: "evil", question: "a".repeat(500), context: { age: 99, hour: 30, minutesLeft: -4, games: Array(9).fill({ id: "conhi", name: "Cờ", percent: 400, weak: ["x\u0000y"] }), detail: "d".repeat(4000), secret: 1 }, history: [{ role: "system", text: "hi" }] });
  assert.equal(x.mode, "kid"); assert.equal(x.question.length, 200); assert.equal(x.context.age, 15); assert.equal(x.context.hour, 23);
  assert.equal(x.context.minutesLeft, 0); assert.equal(x.context.games.length, 6); assert.equal(x.context.games[0].percent, 100);
  assert.equal(x.context.games[0].weak[0], "x y"); assert.equal(x.context.detail.length, 1500); assert.equal(x.history[0].role, "user");
  assert.equal("secret" in x.context, false);
});
test("edge function prompt: data block first, turns alternate, question last; kid and parent systems differ", () => {
  const { f, c } = fam();
  const input = P.clean({ question: "Con nên học gì?", context: Sensei.context(f, c, CATALOG.GAMES), history: [{ role: "assistant", text: "Chào!" }, { role: "user", text: "Cú ơi" }, { role: "assistant", text: "Ừ?" }] });
  const m = P.messages(input);
  assert.equal(m[0].role, "user"); assert.match(m[0].content, /<du_lieu_tien_do>[\s\S]*Kana Nhí[\s\S]*さ し す/);
  for (let i = 1; i < m.length; i++) assert.notEqual(m[i].role, m[i - 1].role);
  assert.equal(m[m.length - 1].role, "user"); assert.match(m[m.length - 1].content, /Con nên học gì\?$/);
  assert.doesNotMatch(JSON.stringify(m), /Bin/);
  assert.notEqual(P.system("kid"), P.system("parent")); assert.match(P.system("kid"), /không hỏi tên/);
  const kana = P.clean({ question: "Hôm nay con học gì?", context: { detail: JSON.stringify({ app: "kana-nhi", age: 6, today: { newLetters: ["さ"] } }) } }).context;
  assert.match(P.system("kid", kana), /Kana Nhí \(tập đọc, viết chữ Nhật/); assert.match(P.system("kid", kana), /không hỏi tên/);
  const par = P.clean({ question: "Viết lời nhắn", context: { detail: JSON.stringify({ app: "kana-nhi", forParent: true, weekNote: "Tuần này bé học 3/5 ngày." }) } }).context;
  assert.match(P.system("kid", par), /weekNote/); assert.doesNotMatch(P.system("kid", par), /nói chuyện trực tiếp với một bé/);
  assert.equal(P.system("kid", { age: null, hour: 9, minutesLeft: null, games: [], detail: "" }), P.system("kid"));
  assert.equal(P.tidy("**Chào** con", "kid"), "Chào con");
});

test("families' own keys: sealed per account, never readable with another account or another secret; key shapes", async () => {
  const env = { AI_KEYS_SECRET: "a-long-random-secret-for-tests-123456" };
  globalThis.Deno = { env: { get: k => env[k] } };
  const K = await import("../supabase/functions/cu-sensei/keys.ts");
  const key = "sk-ant-api03-" + "x".repeat(40) + "WXYZ";
  const s = await K.seal(key, "user-a");
  assert.match(s, /^v1\./); assert.doesNotMatch(s, /sk-ant|WXYZ/);
  assert.equal(await K.open(s, "user-a"), key);
  await assert.rejects(K.open(s, "user-b"));
  env.AI_KEYS_SECRET = "another-secret-entirely-000000000000"; await assert.rejects(K.open(s, "user-a"));
  env.AI_KEYS_SECRET = "short"; await assert.rejects(K.seal(key, "user-a"));
  assert.equal(K.last4(key), "WXYZ");
  assert.ok(K.plausibleKey("anthropic", key)); assert.equal(K.plausibleKey("anthropic", "AIza" + "x".repeat(35)), false);
  assert.ok(K.plausibleKey("gemini", "AIza" + "x".repeat(35))); assert.equal(K.plausibleKey("anthropic", "sk-ant- with space " + "x".repeat(20)), false);
});

test("edge function prompt: Guitar AI Tutor gets its own teacher for the grown-up, kid and parent wording for children", () => {
  const ctx = d => ({ age: null, hour: 20, minutesLeft: null, games: [], detail: JSON.stringify(d) });
  assert.match(P.system("parent", ctx({ app: "guitar", adult: true })), /thầy dạy guitar/);
  assert.match(P.system("parent", ctx({ app: "guitar", adult: true })), /"review": đó là bảng chấm/);
  assert.match(P.system("parent", ctx({ app: "guitar", adult: true })), /"song": đó là phân tích một bài \(không có lời\)/);
  assert.match(P.system("kid", ctx({ app: "guitar", adult: false })), /Guitar AI Tutor \(tập đàn guitar 8 chặng\)/);
  assert.match(P.system("parent", ctx({ app: "guitar", adult: false })), /ngồi tập cùng bé/);
  assert.doesNotMatch(P.system("kid", ctx({ app: "kana-nhi" })), /tập đàn guitar 8 chặng/);
});
