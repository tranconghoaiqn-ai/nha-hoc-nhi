// Sân Kỹ Năng, đợt 3, inside the real hub: a treasure hunt confirmed by a grown-up's long press, a self-care routine,
// tracing a circle and saving a drawing, feelings (check-in and quiz), an experiment, echoing a tune and clapping.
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
const press = sel => g(`document.querySelector(${JSON.stringify(sel)}).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); 1`);
async function snap(name) { await sleep(450); mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }
const resultOn = () => until(G("document.getElementById('result').classList.contains('on')"), 90000);
const closeResult = () => g("document.getElementById('result').classList.remove('on'); 1");
const stars = () => g("document.getElementById('resStars').textContent");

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
  /* the pretend child claps on every beat when asked */
  await g(`KN.K.DB.opts.mute = true; Voice.muted = true; Beat.mute = true;
    const A = (o) => PoseCore.fromAngles({}, Object.assign({ aspect: 4 / 3, T: 0.22 }, o));
    setInterval(() => { let lm = A({});
      if (KN.dbg.clap) { const b = Beat.pos(); if (b > -0.5 && Math.abs(b - Math.round(b)) < 0.12) { lm = PoseCore.fromAngles({ aL: 30, fL: -60, aR: 30, fR: -60 }, { aspect: 4 / 3, T: 0.22 }); const I = PoseCore.I; for (const i of [I.wrL, I.wrR, 19, 20]) lm[i] = Object.assign({}, lm[i], { x: (lm[I.shL].x + lm[I.shR].x) / 2, y: lm[I.shL].y + 0.05 }); } }
      /* balloon pop: the right hand goes to a balloon that counts */
      const bp = KN.dbg.pop; if (bp && bp.balloons.length && window.REACH) { const b = bp.balloons.find(x => bp.target == null || x.color === bp.target || x.num === bp.target);
        if (b) { lm = lm.slice(); for (const i of [16, 20]) lm[i] = Object.assign({}, lm[i], { x: b.x, y: b.y, visibility: 0.99 }); } }
      if (window.SHIFT) lm = lm.map(p => Object.assign({}, p, { x: p.x + window.SHIFT }));
      Motion.feed([lm]); }, 40); 1`);
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("home has the six new programs", { skip, timeout: 30000 }, async () => {
  assert.equal(await g("document.querySelectorAll('#home .prog').length"), 17);
  await snap("k20-ky-nang-home-3");
});

test("treasure hunt: a grown-up confirms each find, level 2 opens", { skip, timeout: 90000 }, async () => {
  await g("KN.go('hunt', 1); 1");
  for (let i = 0; i < 5; i++) {
    await until(G(`!!KN.dbg.hunt && KN.dbg.hunt.i === ${i}`));
    if (i === 0) await snap("k21-hunt");
    await press("#huntFound"); await sleep(2300);
    await until(G(`!KN.dbg.hunt || KN.dbg.hunt.i > ${i}`));
  }
  await resultOn(); assert.equal(await stars(), "⭐⭐⭐"); await closeResult();
  assert.ok(await g("KNCourse.huntOpen(KN.K.kid(), 2)"));
});

test("self care: hand washing step by step, 3 stars the first time", { skip, timeout: 30000 }, async () => {
  await g("KN.go('careHome'); 1"); await click("#careList [data-care='hands']");
  await snap("k22-care");
  for (let i = 0; i < 5; i++) { await click("#careNext"); await sleep(100); }
  await resultOn(); assert.equal(await stars(), "⭐⭐⭐"); await closeResult();
  assert.equal(await g("KN.K.kid().care.hands.times"), 1);
});

test("drawing: tracing a circle scores 3 stars, a free drawing goes to the gallery", { skip, timeout: 30000 }, async () => {
  await g("KN.go('artHome'); 1"); await click("#shapeList [data-shape='circle']");
  await g(`(() => { const c = document.getElementById("artCanvas"), r = c.getBoundingClientRect(), m = Math.min(c.width, c.height), ox = (c.width - m) / 2, oy = (c.height - m) / 2;
    const pts = KNContent3.along(KNContent3.shape("circle").path, 0.01).map(([x, y]) => [r.left + (ox + x * m) * r.width / c.width, r.top + (oy + y * m) * r.height / c.height]);
    const ev = (t, [x, y]) => c.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, bubbles: true, pointerId: 1 }));
    ev("pointerdown", pts[0]); for (const p of pts) ev("pointermove", p); ev("pointerup", pts[pts.length - 1]); return 1; })()`);
  await resultOn(); assert.equal(await stars(), "⭐⭐⭐"); await closeResult();
  await g("KN.go('art', 0); 1"); await click("#palette [data-color='yellow']");
  await g(`(() => { const c = document.getElementById("artCanvas"), r = c.getBoundingClientRect(); const ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { clientX: r.left + x, clientY: r.top + y, bubbles: true, pointerId: 1 }));
    ev("pointerdown", 200, 150); for (let a = 0; a < 6.3; a += 0.2) ev("pointermove", 200 + 80 * Math.cos(a), 150 + 80 * Math.sin(a)); ev("pointerup", 200, 150); return 1; })()`);
  await snap("k23-art");
  await click("#artSave"); await resultOn(); await closeResult();
  await g("KN.go('artHome'); 1");
  assert.equal(await g("document.querySelectorAll('#gallery img').length"), 1);
});

test("feelings: today's check-in, then the quiz", { skip, timeout: 60000 }, async () => {
  await g("KN.go('feelHome'); 1"); await click("#feelFaces [data-feel='happy']");
  assert.equal(await g("Object.values(KN.K.kid().feel.diary)[0]"), "happy");
  await snap("k24-feel");
  await click("#toFeelQuiz");
  while (true) {
    const st = await g("KN.dbg.feel ? KN.dbg.feel.answer : (document.getElementById('result').classList.contains('on') ? 'done' : '')");
    if (st === "done") break; if (!st) { await sleep(150); continue; }
    await click(`#feelChoices [data-feel='${st}']`); await until(G("!document.getElementById('feelNext').hidden")); await click("#feelNext"); await sleep(200);
  }
  assert.equal(await stars(), "⭐⭐⭐"); await closeResult();
});

test("science: float or sink, guess then what happened", { skip, timeout: 60000 }, async () => {
  await g("KN.go('sci', 'float'); 1");
  await until(G("!document.getElementById('sciNext').hidden")); await click("#sciNext");
  for (let i = 0; i < 12; i++) { await until(G("document.querySelectorAll('#sciChoices .choice').length === 2")); await click("#sciChoices [data-v='float']"); await sleep(120); }
  await resultOn(); await snap("k25-sci"); assert.equal(await stars(), "⭐⭐⭐"); await closeResult();
  assert.equal(Object.keys(await g("KN.K.kid().sci.float.data.real")).length, 6);
});

test("music: echo a tune five times; clap to the beat with the camera", { skip, timeout: 120000 }, async () => {
  await g("KN.go('echo', 1); 1");
  for (let i = 0; i < 5; i++) {
    await until(G("!!KN.dbg.echo"));
    await sleep(2600);
    const want = JSON.parse(await g("JSON.stringify(KN.dbg.echo.want)"));
    for (const n of want) await press(`#echoXylo [data-note='${n}']`);
    if (i === 0) await snap("k26-echo");
    await until(G("!KN.dbg.echo || document.getElementById('result').classList.contains('on')"));
  }
  await resultOn(); assert.equal(await stars(), "⭐⭐⭐"); await closeResult();
  await g("KN.go('clap'); 1");
  await until(G("!!KN.dbg.clap"));
  await resultOn();
  const hit = await g("document.getElementById('resText').textContent");
  assert.match(hit, /(1[2-6])\/16/, hit);
  await closeResult();
});

test("balloon pop: the hand pops balloons, a record, level 2 opens; costumes on the home screen", { skip, timeout: 90000 }, async () => {
  await g("KN.go('home'); 1");
  assert.equal(await g("document.querySelectorAll('#closetRow .dress').length"), 7);
  assert.equal(await g("document.querySelectorAll('#closetRow .dress.lock').length"), await g("FX.COSTUMES.filter(c => c.need > KN.K.kid().stars).length"));
  await click("#closetRow [data-costume=none]");
  assert.equal(await g("KN.K.kid().costume"), "none");
  await click("#closetRow [data-costume=crown]");
  await g("KN.go('popHome'); 1");
  assert.equal(await g("document.querySelectorAll('#popLevels .lv').length"), 3);
  await g("KNPop.LEVELS[0].secs = 12; KNPop.LEVELS[0].every = 0.5; window.REACH = true; 1");
  await click("#popLevels [data-level='1']");
  await until(G("KN.dbg.pop && KN.dbg.pop.score >= 2"), 30000);
  await snap("k28-bong-bong");
  await resultOn();
  await g("window.REACH = false; 1");
  const top = await g("KN.K.kid().pop[1].top");
  assert.ok(top >= 6, "score " + top);
  assert.equal(await g("KN.K.kid().pop[1].best >= 2 && KNCourse.popOpen(KN.K.kid(), 2)"), true);
  await snap("k29-bong-bong-ket-qua");
  await closeResult();
  await g("KN.go('home'); 1");
  assert.match(await g("document.getElementById('statPop').textContent"), /Qua cấp 1/);
});

test("camera test: Cú tells the child where to stand", { skip, timeout: 30000 }, async () => {
  await g("KN.go('camtest'); 1"); await click("#testStart");
  await until(G("(document.querySelector('#testVideo').parentElement.querySelector('.camhint') || {}).className === 'camhint ok'"));
  await g("window.SHIFT = -0.32; 1");
  await until(G("/sang phải/.test(document.querySelector('.camhint').textContent)"));
  await snap("k27-cam-huong-dan");
  await g("window.SHIFT = 0; 1");
  await until(G("JSON.parse(document.getElementById('testReport').value).hint === 'ok'"));
  await g("KN.go('home'); 1");
  assert.equal(await g("document.querySelectorAll('.camhint').length"), 0);
});
test("no page errors", { skip }, async () => { await g("KN.go('home'); 1"); assert.deepEqual(errors, []); });
