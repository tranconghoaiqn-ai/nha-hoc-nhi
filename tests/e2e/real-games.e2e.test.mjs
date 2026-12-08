// The hub with the real games next to it, as on GitHub Pages: Kana Nhí and Vương Quốc Cờ Nhí in their own folders.
// Runs only when both game folders are found (KANA_DIR and CONHI_DIR, or the repos next to this one; see tools/serve.mjs).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { launch, findBrowser } from "./cdp.mjs";
import { serve, mounts } from "../../tools/serve.mjs";

const OUT = fileURLToPath(new URL("./out/", import.meta.url));
const M = mounts();
const skip = !findBrowser() ? "no Chrome/Edge found" : !(M["/kana-nhi/"] && M["/vuong-quoc-co-nhi/"]) ? "game folders not found (set KANA_DIR and CONHI_DIR)" : false;
let srv, br, page, url;
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(expr, ms = 15000) {
  const t = Date.now();
  while (Date.now() - t < ms) { try { if (await page.eval(expr)) return true; } catch (e) {} await sleep(120); }
  throw new Error("timed out waiting for: " + expr);
}
async function snap(name) { mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }
const inGame = expr => `(() => { try { return $("gameFrame").contentWindow.eval(${JSON.stringify(expr)}); } catch (e) { return null; } })()`;

before(async () => {
  if (skip) return;
  srv = await serve(0);
  url = "http://localhost:" + srv.address().port + "/nha-hoc-nhi/";
  br = await launch(); page = br.page;
  page.on(m => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
  });
  await page.size(1280, 800);
  await page.goto(url);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  /* a family that already played Cờ Nhí before the hub existed: one profile named "bin" */
  await page.eval(`(async () => { localStorage.setItem("coNhi", JSON.stringify({ profiles: [{ id: "pOld", name: "bin", av: "🐼", done: { "0-0": 3, "0-1": 2 }, bot: 0, wins: 0, games: 0, created: 1 }], settings: {}, ts: 0 }));
    FAM = Family.newFamily(); await Family.setPin(FAM, "2468"); Family.addChild(FAM, { name: "Bin", av: "🦊", games: ["conhi", "kana-nhi"] }); save(); Screens.openWho(); return 1; })()`);
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("Kana Nhí inside the hub: no 'who is learning' screen, a profile linked to the child, a summary back", { skip }, async () => {
  const id = await page.eval("FAM.children[0].id");
  await page.eval(`FAM.cur = FAM.children[0].id; Screens.openKid(); Play.open(CATALOG.get("kana-nhi"), FAM.children[0]); 1`);
  /* Kana Nhí 0.3+: a child new to Kana meets Cú Sensei first (age, goal, pace); finish it here, then the home screen opens */
  await until(inGame("location.pathname.includes('kana-nhi') && typeof DATA !== 'undefined' && DATA.profiles.length === 1 && (on('home') || on('onboard'))"));
  await page.eval(inGame("(() => { if (on('onboard')) { Object.assign(me(), { onboarded: true, goal: 'hira', pace: { min: 10, days: 5 } }); save(); openHome(); } return 1; })()"));
  await until(inGame("on('home')"));
  assert.equal(await page.eval(inGame("DATA.profiles[0].childId")), id);
  assert.equal(await page.eval(inGame("DATA.profiles[0].name")), "Bin");
  assert.equal(await page.eval(inGame("document.documentElement.classList.contains('in-hub')")), true);
  await until(`!!Family.summary(FAM, "kana-nhi", "${id}")`);
  assert.equal(await page.eval(`Family.summary(FAM, "kana-nhi", "${id}").label`), "Thuộc 0/142 chữ");
  assert.match(await page.eval(`Family.summary(FAM, "kana-nhi", "${id}").next`), /^(Tập chữ |Trạm )/);
  await snap("r1-kana-in-hub");
  /* "Hỏi Cú Sensei" in Kana Nhí goes through the hub (which holds the family sign-in); the learner's name is not passed on */
  await page.eval(`window.__asked = []; Account.ask = async b => { __asked.push(JSON.parse(JSON.stringify(b))); return { reply: "Cú nói: tập chữ あ nhé!" }; }; 1`);
  assert.equal(await page.eval(inGame("$('coachAsk').hidden")), false);
  await page.eval(inGame("$('coachAsk').click(); 1"));
  await until(inGame("$('coachAi').textContent.includes('Cú nói: tập chữ あ nhé!')"));
  const sent = await page.eval("__asked.at(-1)");
  assert.equal(sent.mode, "kid"); assert.match(sent.context.detail, /kana-nhi/); assert.doesNotMatch(JSON.stringify(sent), /Bin/);
  /* AI unavailable: the hub's rules answer instead */
  await page.eval(`Account.ask = async () => { throw new Error("off"); }; 1`);
  await page.eval(inGame("$('coachAsk').click(); 1"));
  await until(inGame("$('coachAi').textContent.length > 10 && !/đang nghĩ|Cú nói/.test($('coachAi').textContent)"), 8000);
  /* time is up: the writing pad closes */
  await page.eval(inGame("Learn.start(['あ'], 0, true); 1"));
  await until(inGame("on('learn')"));
  await page.eval("Play.timeUp(); 1");
  await until(inGame("on('home')"), 5000);
  await page.eval("Play.leave(); 1");
  await until("on('kid')");
});

test("Cờ Nhí inside the hub: the old profile with the same name is linked, not duplicated, and its stars count", { skip }, async () => {
  const id = await page.eval("FAM.children[0].id");
  await page.eval(`FAM.cur = FAM.children[0].id; Play.open(CATALOG.get("conhi"), FAM.children[0]); 1`);
  await until(inGame("location.pathname.includes('vuong-quoc-co-nhi') && typeof DATA !== 'undefined' && DATA.profiles.some(p => p.childId)"), 25000);
  assert.equal(await page.eval(inGame("DATA.profiles.length")), 1);
  assert.equal(await page.eval(inGame("DATA.profiles[0].id")), "pOld");
  assert.equal(await page.eval(inGame("DATA.profiles[0].childId")), id);
  await until(inGame("on('world')"));
  /* Cờ Nhí 1.5+ points to the hub from its home screen, but not while it is inside the hub */
  assert.equal(await page.eval(inGame("!document.getElementById('hubBtn') || document.getElementById('hubBtn').hidden")), true);
  await until(`!!Family.summary(FAM, "conhi", "${id}")`);
  assert.match(await page.eval(`Family.summary(FAM, "conhi", "${id}").label`), /^Qua 2\/\d+ màn$/);
  await snap("r2-conhi-in-hub");
  await page.eval("Play.leave(); 1");
  await until("on('kid')");
});

test("quiet refresh loads both real games hidden and gets every linked child's summary", { skip }, async () => {
  await page.eval(`FAM.summaries = {}; save(); 1`);
  const res = await page.eval("Link.refreshAll()");
  assert.ok(res["kana-nhi"] >= 1 && res.conhi >= 1, JSON.stringify(res));
  assert.equal(await page.eval("Object.keys(FAM.summaries).length"), 2);
  assert.deepEqual(errors, []);
});
