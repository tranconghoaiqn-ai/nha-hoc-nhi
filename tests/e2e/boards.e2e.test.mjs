// Cờ tướng Nhí and Cờ vây Nhí inside the real hub: opened for the child, Cú's first lesson solved by tapping the board,
// a wrong move is counted, "Hỏi Cú" goes through the hub (no name sent), a game against the computer gets a reply
// from the Web Worker, the summary reaches the hub, the quiet refresh works, and "Ba mẹ chơi" opens everything.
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
async function until(expr, ms = 15000) {
  const t = Date.now();
  while (Date.now() - t < ms) { try { if (await page.eval(expr)) return true; } catch (e) {} await sleep(100); }
  throw new Error("timed out waiting for: " + expr);
}
const G = expr => `(() => { try { return $("gameFrame").contentWindow.eval(${JSON.stringify(expr)}); } catch (e) { return null; } })()`;
async function snap(name) { await sleep(450); /* let enter animations settle */ mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }

before(async () => {
  if (skip) return;
  srv = await serve(0, { "/kana-nhi/": FAKE, "/vuong-quoc-co-nhi/": FAKE });
  br = await launch(); page = br.page;
  page.on(m => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); });
  await page.size(1280, 800);
  await Promise.race([page.goto("http://localhost:" + srv.address().port + "/nha-hoc-nhi/"), sleep(5000)]);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  await page.eval(`(async () => { localStorage.setItem("nhaHocNhi.v1", JSON.stringify({ v: 1, children: [{ id: "cBin", name: "Bin", av: "🦊", age: 7, games: ["conhi", "sudoku"], limit: 60 }], pin: null, knownGames: ["conhi", "kana-nhi", "sudoku"] }));
    await Family.setPin(FAM, "1357"); location.reload(); return 1; })()`).catch(() => {});
  await sleep(1500);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete' && FAM.children.length === 1");
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("both new games are switched on once for an older family and show on the child's page", { skip }, async () => {
  assert.deepEqual(await page.eval("FAM.children[0].games"), ["conhi", "sudoku", "co-tuong", "co-vay", "ky-nang"]);
  await page.eval("FAM.cur = 'cBin'; Screens.openKid(); 1");
  assert.ok(await page.eval("!!document.querySelector('#kidGames [data-game=co-tuong]') && !!document.querySelector('#kidGames [data-game=co-vay]')"));
});

test("Cờ tướng: Cú's lesson, a wrong try, the right moves, Hỏi Cú through the hub, a game with the computer, summary", { skip, timeout: 90000 }, async () => {
  await page.eval("document.querySelector('#kidGames [data-game=co-tuong]').click(); 1");
  await until(G("typeof K !== 'undefined' && K.childId === 'cBin' && document.getElementById('home').classList.contains('on')"));
  assert.equal(await page.eval(G("document.documentElement.classList.contains('in-hub')")), true);
  assert.match(await page.eval(G("document.getElementById('coachGo').textContent")), /Học bài Bàn cờ và Tướng/);
  /* the path is short: the open lesson and the next two, the rest behind one button */
  assert.equal(await page.eval(G("document.querySelectorAll('#path .lesson').length")), 3);
  assert.match(await page.eval(G("document.getElementById('pathMore').textContent")), /Còn 12 bài nữa/);
  assert.equal(await page.eval(G("document.querySelectorAll('#levels .lv.lock').length")), 8, "the computer opens after stage 1");
  await snap("x1-co-tuong-home");
  await page.eval(G("document.getElementById('pathMore').click(); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#path .lesson').length")), 15);
  await page.eval(G("document.getElementById('pathMore').click(); 1"));
  await page.eval(G("document.getElementById('coachGo').click(); 1"));
  await until(G("document.getElementById('play').classList.contains('on') && !!document.getElementById('bubbleNext')"));
  /* Cú explains (3 sentences), then the first exercise */
  for (let i = 0; i < 3; i++) await page.eval(G("document.getElementById('bubbleNext').click(); 1"));
  await until(G("ex && ex.type === 'reach' && document.querySelectorAll('#board .star').length === 2"));
  await snap("x2-co-tuong-lesson");
  /* a move that is not allowed (out of the palace is not offered), then the shortest way */
  const sq = n => `XQ.parse("${n}")`;
  await page.eval(G(`tap(${sq("e0")}); tap(${sq("e1")}); tap(${sq("e1")}); tap(${sq("d1")}); tap(${sq("d1")}); tap(${sq("d2")}); 1`));
  await until(G("solved"));
  assert.match(await page.eval(G("document.getElementById('bubble').textContent")), /⭐⭐⭐/);
  await page.eval(G("document.getElementById('bubbleNext').click(); 1"));
  await until(G("exI === 1 && !solved"));
  /* a wrong route: 6 moves without the stars counts a mistake and resets */
  await page.eval(G(`(async () => { for (const [a, b] of [["d0","d1"],["d1","d0"],["d0","d1"],["d1","d0"],["d0","d1"],["d1","d0"]]) { tap(XQ.parse(a)); tap(XQ.parse(b)); } return 1; })()`));
  await until(G("mistakes === 1"));
  await sleep(1500);
  /* Hỏi Cú: the hub answers (mocked AI), the child's name is not sent */
  await page.eval(`window.__asked = []; Account.ask = async b => { __asked.push(JSON.parse(JSON.stringify(b))); return { reply: "Cú nói: đi lên d2 trước nhé!" }; }; 1`);
  await page.eval(G("document.getElementById('askBtn').click(); 1"));
  await until(G("document.getElementById('bubble').textContent.includes('Cú nói: đi lên d2')"));
  const sent = await page.eval("__asked.at(-1)");
  assert.equal(sent.mode, "kid"); assert.match(sent.context.detail, /co-tuong/); assert.match(sent.context.detail, /Tướng d0/); assert.doesNotMatch(JSON.stringify(sent), /Bin/);
  await page.eval(G(`tap(XQ.parse("d0")); tap(XQ.parse("d1")); tap(XQ.parse("d1")); tap(XQ.parse("d2")); tap(XQ.parse("d2")); tap(XQ.parse("e2")); tap(XQ.parse("e2")); tap(XQ.parse("e1")); tap(XQ.parse("e1")); tap(XQ.parse("e0")); 1`));
  await until(G("solved"));
  await page.eval(G("document.getElementById('bubbleNext').click(); 1"));
  await until(G("document.getElementById('done').classList.contains('on')"));
  assert.equal(await page.eval(G("C.done(K.kid(), 'ban-co') && C.lessonStars(K.kid(), 'ban-co')")), 2);
  await until(`!!Family.summary(FAM, "co-tuong", "cBin")`);
  assert.match(await page.eval(`Family.summary(FAM, "co-tuong", "cBin").label`), /Học 1\/15 bài/);
  assert.match(await page.eval(`Family.summary(FAM, "co-tuong", "cBin").next`), /Bài Sĩ/);
  /* the computer (opened for the test): Red moves, the worker answers */
  await page.eval(G("document.getElementById('done').classList.remove('on'); K.DB.opts.allOpen = true; startGame(3); 1"));
  await until(G("mode === 'cpu' && pos.turn === 0"));
  await page.eval(G(`tap(XQ.parse("h2")); tap(XQ.parse("e2")); 1`));
  await until(G("moves.length === 2 && pos.turn === 0 && !busy"), 20000);
  assert.match(await page.eval(G("document.getElementById('moveList').textContent")), /1\. P2-5/);
  await snap("x3-co-tuong-cpu");
  await page.eval(G("finish('black', 'resign'); 1"));
  await until(G("document.getElementById('review').textContent.length > 10"), 30000);
  assert.equal(await page.eval(G("K.kid().cpu[3].l")), 1);
  await snap("x4-co-tuong-review");
  await page.eval("Play.leave(); 1"); await until("on('kid')");
});

test("Cờ vây: liberties by tapping, a capture lesson with White's reply, a small game with the computer, summary", { skip, timeout: 90000 }, async () => {
  await page.eval("document.querySelector('#kidGames [data-game=co-vay]').click(); 1");
  await until(G("typeof K !== 'undefined' && K.childId === 'cBin' && document.getElementById('home').classList.contains('on') && typeof GOLessons !== 'undefined'"));
  assert.equal(await page.eval(G("document.querySelectorAll('#path .lesson').length")), 3);
  assert.match(await page.eval(G("document.getElementById('pathMore').textContent")), /Còn 8 bài nữa/);
  await snap("v1-co-vay-home");
  await page.eval(G("startLesson('khi'); for (let i = 0; i < 3; i++) document.getElementById('bubbleNext').click(); 1"));
  await until(G("ex && ex.type === 'libs'"));
  /* one wrong tap, then all four liberties */
  await page.eval(G(`tap(bd.parse("a1")); ["c4", "b3", "d3"].forEach(n => tap(bd.parse(n))); 1`));
  assert.equal(await page.eval(G("found.size")), 3);
  await snap("v2-co-vay-libs");
  await page.eval(G(`tap(bd.parse("c2")); 1`));
  await until(G("solved"));
  assert.match(await page.eval(G("document.getElementById('bubble').textContent")), /4 khí/);
  /* the ladder: White runs, then is caught */
  await page.eval(G("K.DB.opts.allOpen = true; startLesson('thang'); for (let i = 0; i < 2; i++) document.getElementById('bubbleNext').click(); 1"));
  await until(G("ex && ex.type === 'capture' && !busy"));
  for (const m of ["c4", "e5", "d3", "f4", "e2", "g3", "f1", "g2"]) {
    await page.eval(G(`tap(bd.parse("${m}")); 1`));
    await until(G("!busy"));
    if (await page.eval(G("solved"))) break;
  }
  assert.equal(await page.eval(G("solved")), true);
  await snap("v3-co-vay-ladder");
  /* a 7×7 game against level 1: Black plays, the worker answers */
  await page.eval(G(`document.getElementById('optSize').value = "7"; startGame(1); 1`));
  await until(G("mode === 'cpu' && bd.n === 7"));
  await page.eval(G(`tap(bd.parse("d4")); 1`));
  await until(G("bd.moves === 2 && !busy"), 20000);
  await page.eval(G(`(() => { bd.passes = 1; bd.turn = 1; play(-1); return 1; })()`));
  await until(G("over"), 30000);
  await until(G("document.getElementById('done').classList.contains('on')"), 30000);
  await snap("v4-co-vay-count");
  await until(`!!Family.summary(FAM, "co-vay", "cBin")`);
  assert.match(await page.eval(`Family.summary(FAM, "co-vay", "cBin").label`), /Học 1\/11 bài/);
  await page.eval("Play.leave(); 1"); await until("on('kid')");
});

test("every lesson and every exercise of both games opens and draws; the capture race lesson can be played", { skip, timeout: 90000 }, async () => {
  for (const g of ["co-tuong", "co-vay"]) {
    await page.eval(`FAM.cur = 'cBin'; Screens.openKid(); document.querySelector('#kidGames [data-game=${g}]').click(); 1`);
    await until(G("typeof K !== 'undefined' && K.childId === 'cBin' && typeof C !== 'undefined' && location.pathname.includes('" + g + "')"));
    const n = await page.eval(G("(() => { K.DB.opts.allOpen = true; let n = 0; for (const l of C.lessons) { startLesson(l.id); l.ex.forEach((_, i) => { setEx(i); n++; }); } return n; })()"));
    assert.ok(n > 20, g + " exercises " + n);
    await page.eval("Play.leave(); 1"); await until("on('kid')"); await until(`$("gameFrame").getAttribute("src") === "about:blank"`, 3000);
  }
  /* Cờ vây: "Thi ăn quân" (a small capture game against Cú) starts, takes a move and gets the computer's answer */
  await page.eval("document.querySelector('#kidGames [data-game=co-vay]').click(); 1");
  await until(G("typeof K !== 'undefined' && K.childId === 'cBin' && typeof GOLessons !== 'undefined'"));
  await page.eval(G("startLesson('an-quan-dau'); for (let i = 0; i < 2; i++) document.getElementById('bubbleNext').click(); 1"));
  await until(G("inMatch && ex.captures === 1 && bd.n === 5 && !busy"));
  assert.equal(await page.eval(G("document.querySelectorAll('#board .target').length")), 0);
  await page.eval(G("tap(bd.parse('c3')); 1"));
  await until(G("bd.moves === 2 && !busy"), 20000);
  assert.match(await page.eval(G("document.getElementById('caps').textContent")), /ai ăn 1 trước thì thắng/);
  await page.eval("Play.leave(); 1"); await until("on('kid')");
  assert.deepEqual(errors, []);
});

test("quiet refresh: both games answer for every child", { skip }, async () => {
  assert.equal(await page.eval("Link.refreshOne(CATALOG.get('co-tuong'))"), 1);
  assert.equal(await page.eval("Link.refreshOne(CATALOG.get('co-vay'))"), 1);
});

test("a game left in the middle is still there: the same moves on the board, and it goes on", { skip, timeout: 60000 }, async () => {
  const open = async g => { await page.eval("Screens.openKid(); 1"); await page.eval(`document.querySelector('#kidGames [data-game=${g}]').click(); 1`); await until(G("typeof K !== 'undefined' && K.childId === 'cBin' && document.getElementById('home').classList.contains('on')")); };
  await open("co-tuong");
  await page.eval(G("startGame(1); gameMove(XQ.legal(pos)[0]); 1"));
  await until(G("moves.length === 2 && !busy"));
  const fen = await page.eval(G("XQ.toFen(pos)"));
  await open("co-tuong");
  assert.match(await page.eval(G("document.getElementById('resume').textContent")), /chơi dở/);
  await snap("x9-resume");
  await page.eval(G("document.getElementById('resumeGo').click(); 1"));
  assert.equal(await page.eval(G("XQ.toFen(pos)")), fen);
  await page.eval(G("finish('loss'); 1")); 
  assert.equal(await page.eval(G("kept(K.kid()) === null")), true, "a finished game is not offered again");
  await open("co-vay");
  await page.eval(G("document.getElementById('optKind').value = 'area'; startGame(1); play(bd.points()[10]); 1"));
  await until(G("seq.length === 2 && !busy"));
  const stones = await page.eval(G("JSON.stringify(pack(bd))"));
  await open("co-vay"); await page.eval(G("document.getElementById('resumeGo').click(); 1"));
  assert.equal(await page.eval(G("JSON.stringify(pack(bd))")), stones);
});

test("Ba mẹ chơi opens Cờ tướng with every level open and nothing counted on a child", { skip, timeout: 30000 }, async () => {
  await page.eval("Play.openParent('games/co-tuong/?grown=1'); 1");
  await until(G("typeof K !== 'undefined' && K.grown && document.getElementById('home').classList.contains('on')"));
  assert.equal(await page.eval(G("document.querySelectorAll('#levels .lv.lock').length + document.querySelectorAll('#path .lesson.lock').length")), 0);
  assert.equal(await page.eval(G("getComputedStyle(document.getElementById('coachAsk')).display")), "none");
  await page.eval("Play.leave(); 1");
  assert.deepEqual(errors, []);
});
