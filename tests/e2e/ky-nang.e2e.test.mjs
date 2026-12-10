// Sân Kỹ Năng inside the real hub, with a pretend camera (?fakecam=1: poses fed from the test, built in
// tests/ky-nang-poses.mjs): Cú bảo level 1 done right opens level 2, a trick is caught, the no-camera buttons work,
// a phrase of the dance is scored for two children at once, the pretend kitchen and cooking (waving turns the page),
// Cú's comment goes through the hub with no name, the words book, the camera check page, and the summary reaches the hub.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { launch, findBrowser } from "./cdp.mjs";
import { serve } from "../../tools/serve.mjs";
import { pose, stand } from "../ky-nang-poses.mjs";
import { KNContent as C } from "../helpers.mjs";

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
const setPose = lm => page.eval(G(`window.__pose = ${JSON.stringify([lm])}; 1`));
async function snap(name) { await sleep(450); mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }

before(async () => {
  if (skip) return;
  srv = await serve(0, { "/kana-nhi/": FAKE, "/vuong-quoc-co-nhi/": FAKE });
  br = await launch(); page = br.page;
  page.on(m => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); });
  await page.size(1280, 800);
  await Promise.race([page.goto("http://localhost:" + srv.address().port + "/nha-hoc-nhi/"), sleep(5000)]);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  await page.eval(`(async () => { localStorage.setItem("nhaHocNhi.v1", JSON.stringify({ v: 1, children: [{ id: "cMi", name: "Mi", av: "🐰", age: 5, games: ["sudoku"], limit: 90 }], pin: null, knownGames: ["conhi", "kana-nhi", "sudoku", "co-tuong", "co-vay"] }));
    await Family.setPin(FAM, "1357"); location.reload(); return 1; })()`).catch(() => {});
  await sleep(1500);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete' && FAM.children.length === 1");
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("Sân Kỹ Năng is switched on for the child and opens in the hub", { skip, timeout: 60000 }, async () => {
  assert.deepEqual(await page.eval("FAM.children[0].games"), ["sudoku", "ky-nang"]);
  await page.eval("FAM.cur = 'cMi'; Screens.openKid(); 1");
  await page.eval("document.querySelector('#kidGames [data-game=ky-nang]').click(); 1");
  await until(G("typeof KN !== 'undefined' && KN.K.childId === 'cMi' && KN.screen === 'home'"));
  assert.equal(await page.eval("$('gameFrame').allow.includes('camera')"), true);
  assert.match(await page.eval(G("document.getElementById('coachText').textContent")), /Cú bảo/);
  await snap("k1-ky-nang-home");
  /* the pretend camera from now on: the same page with ?fakecam=1, a pose every 40 ms */
  await page.eval(`$("gameFrame").src = $("gameFrame").src + "&fakecam=1"; 1`);
  await until(G("typeof KN !== 'undefined' && KN.K.childId === 'cMi' && location.search.includes('fakecam')"));
  await page.eval(G(`KN.K.DB.opts.mute = true; Voice.muted = true; Beat.mute = true; window.__pose = null;
    setInterval(() => Motion.feed(window.__pose || [PoseCore.fromAngles({}, { aspect: 4 / 3, T: 0.22 })]), 40); 1`));
});

/* plays one Cú bảo round: does every "Cú says" move; on a trick does it too when `fallForTricks` */
async function playSimon({ fallForTricks = false } = {}) {
  let seen = 0, tricks = 0; const moves = [];
  while (!(await page.eval(G("document.getElementById('result').classList.contains('on')")))) {
    const cur = await page.eval(G("KN.dbg.simon && JSON.stringify(KN.dbg.simon)"));
    if (!cur) { await sleep(60); continue; }
    const s = JSON.parse(cur); seen++; moves.push(s.move);
    if (!s.says) tricks++;
    if (s.says || fallForTricks) {
      /* hold each move until Cú has counted it, then stand until Cú has seen the move end (state, not timing) */
      for (let i = 0; i < s.times; i++) {
        await setPose(pose(s.det));
        await until(G(`!KN.dbg.simon || JSON.stringify(KN.dbg.simon) !== ${JSON.stringify(cur)} || (KN.dbg.hold && KN.dbg.hold.times > ${i})`), 15000);
        await setPose(stand());
        await until(G(`!KN.dbg.simon || JSON.stringify(KN.dbg.simon) !== ${JSON.stringify(cur)} || (KN.dbg.hold && !KN.dbg.hold.on)`), 15000);
      }
    }
    await until(G(`!KN.dbg.simon || JSON.stringify(KN.dbg.simon) !== ${JSON.stringify(cur)}`), 15000);
    await setPose(stand());
  }
  return { seen, tricks, moves };
}

test("Cú bảo level 1 with the camera: every move seen, 3 stars, level 2 opens, words counted", { skip, timeout: 120000 }, async () => {
  await page.eval(G("KN.go('simonHome'); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#simonLevels .lv').length")), 5);
  assert.equal(await page.eval(G("document.querySelectorAll('#simonLevels .lv.lock').length")), 4);
  await page.eval(G("document.querySelector('#simonLevels [data-level=\"1\"]').click(); 1"));
  await until(G("!!KN.dbg.simon"), 20000);
  await snap("k2-simon");
  const r = await playSimon();
  assert.equal(r.seen, 6); assert.equal(r.tricks, 0);
  assert.equal(await page.eval(G("document.getElementById('resStars').textContent")), "⭐⭐⭐");
  assert.match(await page.eval(G("document.getElementById('resAgain').textContent")), /Cấp 2/);
  await snap("k3-simon-result");
  assert.equal(await page.eval(G("KN.K.kid().simon[1].best")), 3);
  /* the round is random: check the words of a move that was really played */
  const w = C.move(r.moves[0]).words[0];
  assert.ok(await page.eval(G(`KN.K.kid().words[${JSON.stringify(w)}].ok`)) >= 1, w);
  /* Cú's comment goes through the hub, without the child's name */
  await page.eval(`window.__asked = []; Account.ask = async b => { __asked.push(JSON.parse(JSON.stringify(b))); return { reply: "Mi giỏi quá! Nose là cái mũi." }; }; 1`);
  await page.eval(G("document.getElementById('resAsk').click(); 1"));
  await until(G("document.getElementById('resCu').textContent.includes('Nose là cái mũi')"));
  const sent = await page.eval("__asked.at(-1)");
  assert.match(sent.context.detail, /ky-nang/); assert.match(sent.context.detail, /simon/); assert.doesNotMatch(JSON.stringify(sent), /"Mi"|cMi/);
});

test("Cú bảo level 2: doing a move Cú did not say 'Cú says' for counts as wrong", { skip, timeout: 120000 }, async () => {
  await page.eval(G("document.getElementById('resAgain').click(); 1"));
  await until(G("!!KN.dbg.simon"), 20000);
  const r = await playSimon({ fallForTricks: true });
  assert.equal(r.seen, 8); assert.equal(r.tricks, 2);
  const res = await page.eval(G("JSON.stringify(KN.K.kid().log[0])"));
  assert.equal(JSON.parse(res).score, 0.75);
  assert.equal(await page.eval(G("document.getElementById('resStars').textContent")), "⭐⭐☆");
});

test("without a camera: Cú bảo with the two buttons", { skip, timeout: 60000 }, async () => {
  await page.eval(G("document.getElementById('result').classList.remove('on'); KN.K.DB.opts.noCam = true; KN.go('simon', 1); 1"));
  await until(G("!!KN.dbg.simon && !document.getElementById('simonManual').hidden"));
  assert.equal(await page.eval(G("document.getElementById('simonCam').classList.contains('off')")), true);
  while (!(await page.eval(G("document.getElementById('result').classList.contains('on')")))) {
    if (await page.eval(G("!!KN.dbg.simon && !document.getElementById('simonManual').hidden"))) await page.eval(G("document.getElementById('simonDid').click(); 1"));
    await sleep(100);
  }
  assert.equal(await page.eval(G("document.getElementById('resStars').textContent")), "⭐⭐⭐");
  await page.eval(G("KN.K.DB.opts.noCam = false; document.getElementById('result').classList.remove('on'); 1"));
});

test("Nhảy cùng Cú: a phrase, Cú shows it first, two children scored, the one who follows Cú gets the stars", { skip, timeout: 90000 }, async () => {
  await page.eval(G("KN.go('danceHome'); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('.dancebox').length")), 3);
  assert.equal(await page.eval(G("document.querySelectorAll('.dancebox.lock').length")), 2);
  await page.eval(G("document.querySelector('[data-phrase=\"animals:0\"]').click(); 1"));
  /* child 1 (left) copies Cú, child 2 (right) stands still */
  await page.eval(G(`clearInterval(window.__dancer); window.__dancer = setInterval(() => { window.__pose = [
      PoseCore.fromAngles(KNContent.POSES[KN.dbg.pose || "stand"], { aspect: 4 / 3, T: 0.15, cx: 0.3, cy: 0.5 }),
      PoseCore.fromAngles({}, { aspect: 4 / 3, T: 0.15, cx: 0.72, cy: 0.5 }) ]; }, 40); 1`));
  await until(G("Beat.pos() > 9"), 30000);
  await snap("k4-dance");
  await until(G("document.getElementById('result').classList.contains('on')"), 40000);
  await page.eval(G("clearInterval(window.__dancer); window.__pose = null; 1"));
  const title = await page.eval(G("document.getElementById('resText').textContent"));
  assert.match(title, /bạn 1: \d+, bạn 2: \d+/);
  const [a, b] = title.match(/bạn 1: (\d+), bạn 2: (\d+)/).slice(1).map(Number);
  assert.ok(a >= 78 && b < 40, title);
  assert.equal(await page.eval(G("KN.K.kid().dance.animals.ph[0]")), 3);
  assert.match(await page.eval(G("document.getElementById('resAgain').textContent")), /Đoạn 2/);
  await snap("k5-dance-result");
});

test("Bếp Nhí: the pretend kitchen in English, then cooking with the grown-up check, waving turns the page", { skip, timeout: 120000 }, async () => {
  await page.eval(G("document.getElementById('result').classList.remove('on'); KN.go('kitchen'); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#recipes [data-recipe]').length")), 5);
  await page.eval(G("document.querySelector('[data-recipe=\"fruit-salad\"]').click(); 1"));
  await until(G("KN.screen === 'recipe' && document.querySelectorAll('#ingList .ing').length === 5"));
  await snap("k6-recipe");
  await page.eval(G("document.getElementById('toPretend').click(); 1"));
  let wrongDone = false;
  for (let i = 0; i < 5; i++) {
    await until(G("/^Put the /.test(document.querySelector('#pretendAsk .en').textContent)"));
    const ask = await page.eval(G("document.querySelector('#pretendAsk .en').textContent"));
    const want = Object.keys(C.WORDS).find(k => ask === "Put the " + C.WORDS[k].en + " in the bowl.");
    assert.ok(want, ask);
    if (!wrongDone) { wrongDone = true; await page.eval(G(`[...document.querySelectorAll('#tiles .tile:not(.gone)')].find(t => t.dataset.word !== ${JSON.stringify(want)}).click(); 1`)); await sleep(200); }
    await page.eval(G(`document.querySelector('#tiles [data-word="${want}"]').click(); 1`));
    if (i < 4) await until(G(`document.querySelector('#pretendAsk .en').textContent !== ${JSON.stringify(ask)}`));
  }
  await until(G("document.getElementById('result').classList.contains('on')"));
  assert.equal(await page.eval(G("document.getElementById('resStars').textContent")), "⭐⭐☆");
  await page.eval(G("document.getElementById('resAgain').click(); 1"));
  await until(G("KN.screen === 'cook' && document.getElementById('cookGate').classList.contains('on')"));
  assert.equal(await page.eval(G("document.getElementById('gateGo').disabled")), true);
  await page.eval(G("['gate1','gate2','gate3'].forEach(id => { const c = document.getElementById(id); c.checked = true; c.onchange(); }); document.getElementById('gateGo').click(); 1"));
  await until(G("document.getElementById('cookStep').textContent === 'Bước 1/9'"));
  /* waving at the camera: the hand goes left and right above the shoulder */
  await page.eval(G("const o = document.getElementById('optWave'); o.checked = true; o.onchange({ target: o }); 1"));
  await until(G("!document.getElementById('cookCam').hidden"));
  for (let i = 0; i < 6; i++) {
    const lm = stand(); lm[16] = Object.assign({}, lm[16], { x: i % 2 ? 0.62 : 0.38, y: 0.2 });
    await setPose(lm); await sleep(220);
  }
  await until(G("document.getElementById('cookStep').textContent === 'Bước 2/9'"));
  await setPose(stand());
  await page.eval(G("const o = document.getElementById('optWave'); o.checked = false; o.onchange({ target: o }); 1"));
  await snap("k7-cook-step");
  for (let i = 2; i <= 9; i++) {
    await sleep(1250);
    await page.eval(G("document.getElementById('stepNext').click(); 1"));
    if (i < 9) await until(G(`document.getElementById('cookStep').textContent === 'Bước ${i + 1}/9'`));
  }
  await until(G("document.getElementById('result').classList.contains('on')"));
  assert.equal(await page.eval(G("KN.K.kid().cook['fruit-salad'].cooked")), 1);
  await snap("k8-cook-done");
});

test("the words book, the camera check, and the summary in the hub", { skip, timeout: 60000 }, async () => {
  await page.eval(G("document.getElementById('result').classList.remove('on'); KN.go('words'); 1"));
  await until(G(`document.querySelectorAll('#wordGrid .word').length === ${Object.keys(C.WORDS).length}`));
  assert.ok(await page.eval(G("document.querySelectorAll('#wordGrid .word.heard').length")) >= 10);
  await snap("k9-words");
  await page.eval(G("KN.go('camtest'); document.getElementById('testStart').click(); 1"));
  await until(G("document.getElementById('testStats').textContent.includes('fake')"));
  await until(G("document.getElementById('testReport').value.includes('\"cam\"')"));
  await snap("k10-camtest");
  await page.eval(G("KN.go('home'); 1"));
  await page.eval("Play.leave(); 1");
  await until(`!!Family.summary(FAM, "ky-nang", "cMi")`);
  assert.match(await page.eval(`Family.summary(FAM, "ky-nang", "cMi").label`), /1 món đã nấu/);
  assert.deepEqual(errors, []);
});
