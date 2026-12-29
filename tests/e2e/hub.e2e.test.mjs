// Uses the real hub in headless Chrome or Edge, with a stand-in game (fake-game/) served in both game folders:
// first visit (PIN + first child), a child's page, opening a game, the shared bridge, play time and the time-up pause,
// the PIN pad, the parent corner, quiet refresh, and messages from strangers. Screenshots go to tests/e2e/out/.
// Skipped when no browser is found (set CHROME_PATH to point at one).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { launch, findBrowser } from "./cdp.mjs";
import { serve } from "../../tools/serve.mjs";

const OUT = fileURLToPath(new URL("./out/", import.meta.url));
const FAKE = fileURLToPath(new URL("./fake-game/", import.meta.url));
const skip = !findBrowser() && "no Chrome/Edge found";
let srv, br, page, url;
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(expr, ms = 8000) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await page.eval(expr)) return true; await sleep(80); }
  throw new Error("timed out waiting for: " + expr);
}
async function snap(name) { await sleep(500); /* let enter animations settle */ mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }
const game = expr => page.eval(`$("gameFrame").contentWindow.eval(${JSON.stringify(expr)})`);
async function center(id) { return page.eval(`(() => { const r = $("${id}").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); }
async function press(id, ms) {
  const [x, y] = await center(id);
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
  await sleep(ms);
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
}
async function pin(digits) { for (const d of digits) await page.eval(`Pin.press("${d}")`); await sleep(150); }

before(async () => {
  if (skip) return;
  srv = await serve(0, { "/kana-nhi/": FAKE, "/vuong-quoc-co-nhi/": FAKE });
  url = "http://localhost:" + srv.address().port + "/nha-hoc-nhi/";
  br = await launch(); page = br.page;
  page.on(m => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map(a => a.value || a.description).join(" "));
  });
  await page.size(1280, 800);
  await page.goto(url);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("first visit: the parent sets a 4-digit PIN (typed twice), then adds the first child", { skip }, async () => {
  assert.equal(await page.eval("on('welcome')"), true);
  await snap("1-welcome");
  await page.eval(`$("pin1").value = "1357"; $("pin2").value = "1358"; $("pinForm").requestSubmit(); 1`);
  await until("!$('pinErr').hidden");
  assert.match(await page.eval("$('pinErr').textContent"), /chưa giống/);
  /* the parent agrees to the privacy policy along with the first PIN */
  await page.eval(`$("pin1").value = "1357"; $("pin2").value = "1357"; $("pinForm").requestSubmit(); 1`);
  await until("/chính sách/.test($('pinErr').textContent)");
  assert.equal(await page.eval("!!FAM.pin"), false);
  await page.eval(`$("termsOk").checked = true; $("pin1").value = "1357"; $("pin2").value = "1357"; $("pinForm").requestSubmit(); 1`);
  await until("!$('welcomeKid').hidden");
  assert.equal(await page.eval("Family.agreed(FAM) && FAM.terms.v === Family.TERMS_V"), true);
  assert.ok(await page.eval("FAM.pin && FAM.pin.hash.length === 64 && !localStorage.getItem('nhaHocNhi.v1').includes('1357')"));
  /* not stuck here: back to the choices, also after opening the app again with a PIN and no child */
  await page.eval("$('kidStepBack').click(); 1");
  assert.equal(await page.eval("$('welcomeKid').hidden && !$('welcomeChoose').hidden && !$('wcJoin').hidden && !$('wcGrown').hidden"), true);
  await page.eval("location.reload(); 1").catch(() => {}); await sleep(1200);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete' && on('welcome')");
  assert.equal(await page.eval("!!FAM.pin && $('welcomeKid').hidden && !$('welcomeChoose').hidden"), true);
  await snap("1b-pin-no-child");
  /* the parent corner opens with the PIN, and leaving it comes back here */
  await page.eval("$('wcGrown').click(); 1"); await until("$('pinPad').classList.contains('on')");
  for (const d of "1357") await page.eval(`Pin.press("${d}")`);
  await until("$('unlock').classList.contains('on')"); await snap("1c-parent-menu-no-child");
  await page.eval("$('unlockParent').click(); 1"); await until("on('parent')"); await page.eval("$('parentClose').click(); 1"); await until("on('welcome') && !$('welcomeChoose').hidden");
  await page.eval("$('wcJoin').click(); 1"); assert.equal(await page.eval("!$('welcomeJoin').hidden"), true); await page.eval("$('joinBack').click(); 1");
  await page.eval("$('wcNew').click(); 1"); await until("!$('welcomeKid').hidden");
  await page.eval(`$("kfName").value = "Bin"; document.querySelector("#welcomeForm form").requestSubmit(); 1`);
  /* the parent is here: the child's page opens at once */
  await until("on('kid') && FAM.cur === FAM.children[0].id"); await page.eval("$('kidBack').click(); 1"); await until("on('who')");
  /* a new family signs children in by face: nothing for a child to tap, the owl says faces are not taught yet */
  assert.equal(await page.eval("FAM.login"), "face");
  assert.equal(await page.eval("$('whoList').hidden && document.querySelectorAll('#whoList .who-card').length === 0"), true);
  assert.equal(await page.eval("!$('kidHelp').hidden && !$('faceSetup').hidden && /chưa quen mặt/.test($('faceSetup').textContent)"), true);
  assert.equal(await page.eval("FaceCam.running()"), false);
  assert.deepEqual(await page.eval("FAM.children[0].games"), ["conhi", "kana-nhi", "sudoku", "co-tuong", "co-vay", "ky-nang"]);
  await snap("2-who");
  assert.deepEqual(errors, []);
});

test("a child's page shows each allowed game; opening one sends the child to the game and keeps its summary", { skip }, async () => {
  /* "Nhờ ba mẹ mở": the PIN, then the parent picks the child */
  await page.eval(`$("kidHelp").click(); 1`); await until("$('pinPad').classList.contains('on')");
  await pin("1357"); await until("$('unlock').classList.contains('on')");
  await snap("2b-unlock");
  await page.eval(`document.querySelector("#unlockKids .who-card").click(); 1`);
  await until("on('kid')");
  assert.equal(await page.eval("FAM.log[FAM.log.length - 1].how"), "parent");
  assert.equal(await page.eval("document.querySelectorAll('#kidGames .game-tile').length"), 6);
  assert.match(await page.eval("$('kidHello').textContent"), /Chào Bin/);
  await snap("3-kid");
  await page.eval(`document.querySelector('#kidGames [data-game="kana-nhi"]').click(); 1`);
  await until("on('play')");
  await until(`(() => { try { return $("gameFrame").contentWindow.document.getElementById("who").textContent.includes("Bin"); } catch (e) { return false; } })()`);
  assert.equal(await game("new URLSearchParams(location.search).get('child')"), await page.eval("FAM.cur"));
  await until("!!Family.summary(FAM, 'kana-nhi', FAM.cur)");
  await game("win(); win(); 1");
  await until("Family.summary(FAM, 'kana-nhi', FAM.cur).done === 2");
  assert.equal(await page.eval("Family.summary(FAM, 'kana-nhi', FAM.cur).label"), "Qua 2/10 màn");
  await snap("4-play");
});

test("a short tap on the house does not leave; holding it returns to the child's page with the new progress", { skip }, async () => {
  await press("homeBtn", 120);
  await sleep(200);
  assert.equal(await page.eval("on('play')"), true);
  await press("homeBtn", 1000);
  await until("on('kid')");
  const tile = await page.eval(`document.querySelector('#kidGames [data-game="kana-nhi"]').textContent`);
  assert.match(tile, /Qua 2\/10 màn/); assert.match(tile, /20%/); assert.match(tile, /Màn 3/);
  await until(`$("gameFrame").getAttribute("src") === "about:blank"`, 3000);
});

test("play time is counted while a game is open; at the limit the game is paused until a parent gives more time", { skip }, async () => {
  const id = await page.eval("FAM.cur");
  await page.eval(`Family.addUsage(FAM, FAM.cur, 30 * 60 - 6); save(); 1`);
  await page.eval(`document.querySelector('#kidGames [data-game="conhi"]').click(); 1`);
  await until("on('play')");
  await until(`$("timeUp").classList.contains("on")`, 12000);
  await until(`(() => { try { return $("gameFrame").contentWindow.paused === true; } catch (e) { return false; } })()`, 4000);
  assert.ok(await page.eval(`Family.usedSec(FAM, "${id}") >= 1800`));
  await snap("5-time-up");
  await page.eval(`$("timeMore").click(); 1`);
  await until(`$("pinPad").classList.contains("on")`);
  await pin("0000");
  assert.match(await page.eval("$('padErr').textContent"), /Chưa đúng/);
  await pin("1357");
  await until(`!$("timeUp").classList.contains("on") && !$("pinPad").classList.contains("on")`);
  assert.ok(await page.eval(`Family.remaining(FAM, "${id}") > 14 * 60`));
  assert.equal(await game("paused"), false, "the game got hello again and plays on");
  await press("homeBtn", 1000);
  await until("on('kid')");
});

test("messages that do not come from the game's own frame are ignored", { skip }, async () => {
  const before = await page.eval("JSON.stringify(FAM.summaries)");
  await page.eval(`window.postMessage({ source: "kana-nhi", type: "summary", data: { childId: FAM.cur, done: 9, total: 10 } }, location.origin); 1`);
  await sleep(300);
  assert.equal(await page.eval("JSON.stringify(FAM.summaries)"), before);
});

test("parent corner: behind the PIN, overview of children × games, quiet refresh, add and remove a child, view by game", { skip }, async () => {
  await page.eval(`$("kidBack").click(); 1`);
  await until("on('who')");
  await page.eval(`$("parentBtn").click(); 1`);
  await until(`$("pinPad").classList.contains("on")`);
  await pin("1357");
  /* one "Ba mẹ" button: the menu offers the child, the parent corner and Ba mẹ chơi */
  await until("$('unlock').classList.contains('on')");
  assert.equal(await page.eval("$('grownBtn').hidden"), true);
  await snap("6a-parent-menu");
  await page.eval("$('unlockParent').click(); 1");
  await until("on('parent')");
  assert.equal(await page.eval("document.querySelectorAll('#ovKids [data-child]').length"), 1);
  assert.match(await page.eval("$('ovKids').textContent"), /Qua 2\/10 màn/);
  await snap("6-parent-overview");
  /* a second child, then a quiet refresh: both games load hidden and report every linked child */
  await page.eval(`document.querySelector('#ptabs [data-tab="kids"]').click(); $("addKidBtn").click(); 1`);
  await page.eval(`$("kfName").value = "Na"; $("kfLimit").value = "0"; document.querySelector("#kidFormBox input[value='kana-nhi']").checked = false; document.querySelector("#kidFormBox form").requestSubmit(); 1`);
  await until("FAM.children.length === 2");
  const na = await page.eval("FAM.children[1]");
  assert.deepEqual(na.games, ["conhi", "sudoku", "co-tuong", "co-vay", "ky-nang"]); assert.equal(na.limit, 0);
  await page.eval(`document.querySelector('#ptabs [data-tab="overview"]').click(); $("refreshBtn").click(); 1`);
  await until(`$("refreshNote").textContent === "Đã cập nhật."`, 15000);
  assert.equal(await page.eval("document.querySelectorAll('iframe.ghost').length"), 0, "hidden frames are removed");
  assert.equal(await page.eval("document.querySelectorAll('#ovKids [data-child]').length"), 2);
  assert.match(await page.eval(`document.querySelector('#ovKids [data-child="${na.id}"]').textContent`), /Không chơi/);
  await page.eval(`document.querySelector('#ptabs [data-tab="games"]').click(); 1`);
  await until("document.querySelectorAll('#gameRows .krow').length === 2");
  assert.match(await page.eval("$('gameRows').textContent"), /Còn yếu: màn khó/);
  await snap("7-parent-by-game");
  await page.eval(`document.querySelector('#ptabs [data-tab="kids"]').click(); 1`);
  const del = `document.querySelector('#kidRows [data-child="${na.id}"] .danger')`;
  await page.eval(`${del}.click(); 1`);
  assert.equal(await page.eval("FAM.children.length"), 2, "first click only asks");
  await page.eval(`${del}.click(); 1`);
  assert.equal(await page.eval("FAM.children.length"), 1);
  await page.eval(`$("parentClose").click(); 1`);
  await until("on('who')");
});

test("phone layout and the offline cache", { skip }, async () => {
  await page.size(390, 844, true);
  await page.eval(`FAM.login = "tap"; save(); Screens.openWho(); document.querySelector("#whoList .who-card").click(); 1`);
  await until("on('kid')");
  assert.ok(await page.eval("document.documentElement.scrollWidth <= innerWidth + 1"));
  await snap("8-phone-kid");
  await page.size(1280, 800);
  await until("navigator.serviceWorker.controller !== null || navigator.serviceWorker.getRegistration().then(r => !!(r && r.active))", 10000);
  const cached = await page.eval("caches.keys().then(ks => Promise.all(ks.map(k => caches.open(k).then(c => c.keys())))).then(a => a.flat().length)");
  assert.ok(cached >= 20, "cached " + cached);
  assert.deepEqual(errors, []);
});

test("privacy policy and license pages open, offline too, and name the real data flows", { skip }, async () => {
  const back = await page.eval("location.href");
  for (const [file, must] of [["chinh-sach.html", ["Anthropic", "không kèm tên", "Supabase", "128 con số"]], ["giay-phep.html", ["KanjiVG", "CC BY-SA 3.0", "face-api", "Baloo 2"]]]) {
    await page.goto(new URL(file, back).href);
    await until("document.readyState === 'complete' && !!document.querySelector('h1')");
    const text = await page.eval("document.body.innerText");
    for (const m of must) assert.ok(text.includes(m), file + " lacks " + m);
    if (file === "chinh-sach.html") assert.match(text, /người đã chia sẻ ứng dụng/);
    assert.ok(await page.eval("caches.keys().then(ks => Promise.all(ks.map(k => caches.open(k).then(c => c.match('" + file + "'))))).then(r => r.some(Boolean))"), file + " not cached");
    await snap("p-" + file.replace(".html", ""));
  }
  await page.goto(back);
  await until("typeof FAM !== 'undefined' && document.readyState === 'complete'");
});
