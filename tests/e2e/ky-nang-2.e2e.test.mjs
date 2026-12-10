// Sân Kỹ Năng, đợt 2, inside the real hub with a pretend camera (?fakecam=1): Yoga thú held with the camera opens
// level 2, a jumping challenge is counted and kept as a record, a chore is confirmed by a grown-up's long press,
// manners and (after a parent opens it) safety, the shop at three kinds of level, and a story goes to the bookshelf.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { launch, findBrowser } from "./cdp.mjs";
import { serve } from "../../tools/serve.mjs";

const OUT = fileURLToPath(new URL("./out/", import.meta.url));
const FAKE = fileURLToPath(new URL("./fake-game/", import.meta.url));
const skip = !findBrowser() && "no Chrome/Edge found";
let srv, br, page;
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(expr, ms = 20000) {
  const t = Date.now();
  while (Date.now() - t < ms) { try { if (await page.eval(expr)) return true; } catch (e) {} await sleep(100); }
  throw new Error("timed out waiting for: " + expr);
}
const G = expr => `(() => { try { return $("gameFrame").contentWindow.eval(${JSON.stringify(expr)}); } catch (e) { return null; } })()`;
const g = expr => page.eval(G(expr));
const click = sel => g(`document.querySelector(${JSON.stringify(sel)}).click(); 1`);
async function snap(name) { await sleep(450); mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }
const resultOn = () => until(G("document.getElementById('result').classList.contains('on')"), 90000);
const closeResult = () => g("document.getElementById('result').classList.remove('on'); 1");
/* a long press on a hold button */
async function hold(sel) { await g(`document.querySelector(${JSON.stringify(sel)}).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); 1`); await sleep(2400); }

before(async () => {
  if (skip) return;
  srv = await serve(0, { "/kana-nhi/": FAKE, "/vuong-quoc-co-nhi/": FAKE });
  br = await launch(); page = br.page;
  page.on(m => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); });
  await page.size(1280, 800);
  await Promise.race([page.goto("http://localhost:" + srv.address().port + "/nha-hoc-nhi/"), sleep(5000)]);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  await page.eval(`(async () => { localStorage.setItem("nhaHocNhi.v1", JSON.stringify({ v: 1, children: [{ id: "cMi", name: "Mi", av: "🐰", age: 5, games: ["ky-nang"], limit: 90 }], pin: null, knownGames: ["conhi", "kana-nhi", "sudoku", "co-tuong", "co-vay", "ky-nang"] }));
    await Family.setPin(FAM, "1357"); location.reload(); return 1; })()`).catch(() => {});
  await sleep(1500);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete' && FAM.children.length === 1");
  await page.eval("FAM.cur = 'cMi'; Screens.openKid(); 1");
  await page.eval("document.querySelector('#kidGames [data-game=ky-nang]').click(); 1");
  await until(G("typeof KN !== 'undefined' && KN.K.childId === 'cMi' && KN.screen === 'home'"));
  await page.eval(`$("gameFrame").src = $("gameFrame").src + "&fakecam=1"; 1`);
  await until(G("typeof KN !== 'undefined' && KN.K.childId === 'cMi' && location.search.includes('fakecam') && KN.screen === 'home'"));
  /* the pretend child: does what the screen asks (yoga pose, the challenge move), else stands */
  await g(`KN.K.DB.opts.mute = true; Voice.muted = true; Beat.mute = true; window.__flip = 0;
    const A = (spec, o) => PoseCore.fromAngles(spec, Object.assign({ aspect: 4 / 3, T: 0.22 }, o));
    setInterval(() => { const d = KN.dbg; let lm = A({});
      if (d.yoga && d.yoga !== "breathe") lm = A(KNContent2.yoga(d.yoga).pose);
      else if (d.move) { __flip++; if (d.move.det === "jump") lm = (__flip >> 3) % 2 ? A({}, { jump: 0.35 }) : A({}); else if (d.move.det === "oneLeg") lm = A({ tL: 85, sL: 0 }); }
      Motion.feed([lm]); }, 40); 1`);
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("home shows the three groups with the six new programs", { skip, timeout: 30000 }, async () => {
  assert.equal(await g("document.querySelectorAll('#home .prog').length"), 17);
  assert.match(await g("document.getElementById('statChores').textContent"), /Hôm nay 0\/3/);
  await snap("k10-ky-nang-home-2");
});

test("Yoga thú level 1 with the camera: every pose held, breathing, 3 stars, level 2 opens", { skip, timeout: 120000 }, async () => {
  await g("KN.go('yogaHome'); 1");
  assert.equal(await g("document.querySelectorAll('#yogaLevels .lock').length"), 2);
  await click("#yogaLevels [data-level='1']");
  await until(G("KN.dbg.yoga && KN.dbg.yoga !== 'breathe'"), 30000);
  await sleep(2500); await snap("k11-yoga");
  await resultOn();
  assert.equal(await g("document.getElementById('resStars').textContent"), "⭐⭐⭐");
  await closeResult(); await g("KN.go('yogaHome'); 1");
  assert.equal(await g("document.querySelectorAll('#yogaLevels .lock').length"), 1);
});

test("jumping challenge: jumps counted with the camera, a record and stars", { skip, timeout: 90000 }, async () => {
  await g("KN.go('moveHome'); 1");
  await click("#moveList [data-challenge='jumps']");
  await until(G("!!KN.dbg.move"), 30000);
  await sleep(6000); await snap("k12-move");
  await resultOn();
  const n = await g("KN.K.kid().moves.jumps.best");
  assert.ok(n >= 20, "counted " + n);
  assert.match(await g("document.getElementById('resMore').textContent"), /Kỷ lục/);
  await closeResult();
});

test("chores: a grown-up's long press confirms a mission and gives a star", { skip, timeout: 30000 }, async () => {
  await g("KN.go('chores'); 1");
  assert.equal(await g("document.querySelectorAll('#choreList .chore').length"), 3);
  const stars = await g("KN.K.kid().stars");
  await click("#choreList .chore .act .btn.primary");
  await hold("#choreList .holdbtn");
  await until(G("document.querySelectorAll('#choreList .chore.done').length === 1"));
  assert.equal(await g("KN.K.kid().stars"), stars + 1);
  await snap("k13-chores");
});

async function answerAll() {
  while (true) {
    const st = await g("KN.dbg.safe ? JSON.stringify(KN.dbg.safe) : (document.getElementById('result').classList.contains('on') ? 'done' : '')");
    if (st === "done") return;
    if (!st) { await sleep(150); continue; }
    const { right } = JSON.parse(st);
    await click(`#safeChoices [data-i='${right}']`);
    await until(G("!document.getElementById('safeNext').hidden"));
    await click("#safeNext"); await sleep(250);
  }
}
test("manners, then safety only after a parent has read it", { skip, timeout: 90000 }, async () => {
  await g("KN.go('safetyMenu'); 1");
  await click("#toPolite"); await answerAll();
  assert.equal(await g("document.getElementById('resStars').textContent"), "⭐⭐⭐");
  await closeResult(); await g("KN.go('safetyMenu'); 1");
  await click("#toSafe");
  assert.equal(await g("KN.screen"), "safetyMenu"); assert.equal(await g("document.getElementById('safeGate').hidden"), false);
  await snap("k14-safety-gate");
  await hold("#safeOpen");
  assert.ok(await g("!!KN.K.DB.opts.safeOK"));
  await click("#toSafe"); await until(G("KN.screen === 'safety' && !!KN.dbg.safe"));
  await snap("k15-safety"); await answerAll();
  assert.equal(await g("KN.K.kid().safe.best"), 3);
  await closeResult();
});

test("the shop: paying exactly opens level 2; change and compare levels answer right", { skip, timeout: 90000 }, async () => {
  const play = async lv => {
    await g(`KN.go('shop', ${lv}); 1`);
    for (let i = 0; i < 5; i++) {
      await until(G("!!KN.dbg.shop"));
      const t = JSON.parse(await g("JSON.stringify(KN.dbg.shop)"));
      if (t.kind === "pay") { for (const v of await g(`KNContent2.notesFor(${t.answer})`)) await click(`#notes [data-note='${v}']`); if (i === 0 && lv === 1) await snap("k16-shop"); await click("#payGo"); }
      else if (t.kind === "change") await click(`#shopChoices [data-v='${t.answer}']`);
      else await click(`#shelf [data-good='${t.answer}']`);
      await until(G("!KN.dbg.shop || document.getElementById('result').classList.contains('on')"));
    }
    await resultOn(); const s = await g("document.getElementById('resStars').textContent"); await closeResult(); return s;
  };
  assert.equal(await play(1), "⭐⭐⭐");
  assert.ok(await g("KNCourse.shopOpen(KN.K.kid(), 2)"));
  assert.equal(await play(3), "⭐⭐⭐");
  assert.equal(await play(4), "⭐⭐⭐");
});

test("a story: pick, read, choose on page 3, saved to the bookshelf", { skip, timeout: 60000 }, async () => {
  await g("KN.go('storyHome'); 1");
  await click("#pickHero [data-pick='dragon']"); await click("#pickPlace [data-pick='space']"); await click("#pickThing [data-pick='umbrella']");
  await click("#storyMake");
  await until(G("KN.screen === 'story'"));
  await click("#pageNext"); await click("#pageNext");
  assert.equal(await g("document.getElementById('pageChoose').hidden"), false);
  assert.ok(await g("document.getElementById('pageNext').disabled"));
  await snap("k17-story");
  await click("#chooseB");
  assert.match(await g("document.getElementById('pageVi').textContent"), /bác Cú/);
  await click("#pageNext");
  assert.equal(await g("document.getElementById('storyPrint').hidden"), false);
  await click("#pageNext"); await resultOn(); await closeResult();
  assert.equal(await g("KN.K.kid().books.length"), 1);
  await g("KN.go('storyHome'); 1");
  assert.equal(await g("document.querySelectorAll('#shelfBooks .bookcard').length"), 1);
  await snap("k18-bookshelf");
});

test("the hub got the summary and no page errors", { skip, timeout: 20000 }, async () => {
  await g("KN.go('home'); 1"); await sleep(300);
  assert.match(await g("document.getElementById('statStory').textContent"), /1 truyện/);
  assert.deepEqual(errors, []);
});
