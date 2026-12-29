// The role review in the real hub: what a curious child, a parent and a child in the middle of a game run into.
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
  await page.eval(`(async () => { localStorage.setItem("nhaHocNhi.v1", JSON.stringify({ v: 1, children: [{ id: "cBin", name: "Bin", av: "🦊", age: 7, games: ["sudoku", "co-tuong", "co-vay", "ky-nang"], optIn: ["co-tuong", "co-vay", "ky-nang"], limit: 60 }, { id: "cMi", name: "Mi", av: "🐼", age: 5, games: ["sudoku"], limit: 60 }], pin: null, knownGames: ["conhi", "kana-nhi", "sudoku"] }));
    await Family.setPin(FAM, "1357"); location.reload(); return 1; })()`).catch(() => {});
  await sleep(1500);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete' && FAM.children.length === 2"); await page.eval("(async () => { await Family.setPin(FAM, '1357'); save(); return 1; })()");
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

const pin = async code => { await until("$('pinPad').classList.contains('on')"); for (const d of code) await page.eval(`Pin.press("${d}")`); await sleep(250); };
const openGame = async g => { await page.eval("FAM.cur = 'cBin'; Screens.openKid(); 1"); await page.eval(`document.querySelector('#kidGames [data-game=${g}]').click(); 1`); };
const click = sel => page.eval(G(`document.querySelector(${JSON.stringify(sel)}).click(); 1`));

test("the PIN pad stays locked after a reload, and a child's own code does not clear it", { skip, timeout: 60000 }, async () => {
  await page.eval("window.ans = null; Pin.ask('x').then(v => { window.ans = v; }); 1");
  await pin("0000"); await pin("1111"); await pin("2222");
  assert.match(await page.eval("$('padErr').textContent"), /Đợi/);
  /* a child's own code, typed right on their own pad, leaves the parents' lock alone */
  await page.eval("(async () => { await Family.setKidPin(FAM, 'cMi', '2468'); save(); $('padCancel') && $('padCancel').click(); FaceUI.tap(FAM.children[1]); return 1; })()"); await pin("2468"); await until("FAM.cur === 'cMi'");
  await page.eval("location.reload(); 1").catch(() => {}); await sleep(1200); await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  await page.eval("Pin.ask('x'); 1"); await pin("1357");
  assert.equal(await page.eval("$('pinPad').classList.contains('on') && /Đợi/.test($('padErr').textContent)"), true, "the right PIN has to wait too");
  /* the device's clock set back a day: the lock does not last a day */
  await page.eval("{ const l = JSON.parse(localStorage.getItem('nhaHocNhi.padLock')); l.parent.until += 864e5; localStorage.setItem('nhaHocNhi.padLock', JSON.stringify(l)); } 1");
  await pin("1357"); await until("!$('pinPad').classList.contains('on')");
  await page.eval("Pin.unlock(); 1");
});
test("the parent corner: a child's code cannot become the PIN; it locks itself; the note opens under its child", { skip, timeout: 60000 }, async () => {
  await page.eval("location.reload(); 1").catch(() => {}); await sleep(1200); await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  await page.eval("(async () => { await Family.setKidPin(FAM, 'cMi', '2468'); save(); Parent.open(true); return 1; })()"); await sleep(300);
  const before = await page.eval("FAM.pin.hash");
  await page.eval("Parent.setTab('settings'); { const f = $('pinChange'), i = f.querySelectorAll('input'); i[0].value = i[1].value = '2468'; f.requestSubmit(); } 1"); await sleep(400);
  assert.equal(await page.eval("FAM.pin.hash"), before);
  await page.eval("Parent.setTab('overview'); 1"); await sleep(300);
  assert.equal(await page.eval("(() => { const b = [...document.querySelectorAll('#ovKids button')].filter(x => /Nhận xét/.test(x.textContent))[0]; b.click(); return $('ovKids').contains($('ovNote')); })()"), true);
  await page.eval("Parent.setTab('overview'); 1"); await sleep(200); assert.equal(await page.eval("!!$('ovNote')"), true);
  await page.eval("Parent.touched = Date.now() - 4 * 60000; Parent.lockIfIdle(); 1"); assert.equal(await page.eval("on('parent')"), true);
  await page.eval("Parent.touched = Date.now() - 6 * 60000; Parent.lockIfIdle(); 1"); assert.equal(await page.eval("on('parent')"), false);
});
test("a new child of 3 still gets games", { skip }, async () => {
  await page.eval("{ const b = document.createElement('div'); b.id = 'tmpForm'; document.body.append(b); Screens.childForm(b, null, () => {}, () => {}); const a = $('kfAge'); a.value = '3'; a.dispatchEvent(new Event('change', { bubbles: true })); } 1");
  assert.ok(await page.eval("document.querySelectorAll('#tmpForm input[type=checkbox]:checked').length") >= 2); await page.eval("$('tmpForm').remove(); 1");
});
test("a backup asks before it replaces the children", { skip }, async () => {
  await page.eval("Parent.open(true); Parent.setTab('settings'); 1");
  await page.eval(`(() => { const d = JSON.parse(JSON.stringify(FAM)); d.children = d.children.slice(0, 1); const t = new DataTransfer(); t.items.add(new File([JSON.stringify(d)], "a.json")); $("importFile").files = t.files; $("importFile").dispatchEvent(new Event("change")); return 1; })()`);
  await until("!$('importAsk').hidden"); assert.match(await page.eval("$('importSay').textContent"), /sẽ mất: Mi/); await snap("ro1-import");
  await page.eval("$('importNo').click(); 1"); assert.equal(await page.eval("$('importAsk').hidden && FAM.children.length"), 2);
});
test("another copy of the app saved the family: this one takes it over, and does not write the old one back", { skip }, async () => {
  await page.eval(`(() => { FAM.cur = "cBin"; Screens.openKid(); const d = JSON.parse(localStorage.getItem("nhaHocNhi.v1")); d.children[0].name = "Bin Bin"; const v = JSON.stringify(d); localStorage.setItem("nhaHocNhi.v1", v); dispatchEvent(new StorageEvent("storage", { key: "nhaHocNhi.v1", newValue: v })); save(); return 1; })()`);
  assert.equal(await page.eval("JSON.parse(localStorage.getItem('nhaHocNhi.v1')).children[0].name"), "Bin Bin");
  assert.equal(await page.eval("FAM.cur === 'cBin' && $('kidName').textContent"), "Bin Bin");
});
test("tap to enter still asks for a child's own code", { skip }, async () => {
  await page.eval("FAM.login = 'tap'; FAM.cur = null; save(); Screens.openWho(); 1"); await sleep(200);
  await page.eval("[...document.querySelectorAll('#whoList .who-card')].find(x => /Mi/.test(x.textContent)).click(); 1");
  await pin("2468"); await until("on('kid') && FAM.cur === 'cMi'");
});
test("a phone held upright: the child's name stays on one line", { skip }, async () => {
  await page.size(360, 740); await page.eval("FAM.children[0].name = 'Nguyễn Minh Khôi'; FAM.cur = 'cBin'; Screens.openKid(); 1"); await snap("ro2-kid-phone");
  assert.ok(await page.eval("$('kidName').getBoundingClientRect().height < 90")); await page.size(1280, 800);
});
test("Sân Kỹ Năng: time up and more time: a drawing is still there, a round starts again", { skip, timeout: 60000 }, async () => {
  await openGame("ky-nang"); await until(G("typeof KN !== 'undefined' && KN.K.childId === 'cBin'"));
  await page.eval(G("KN.K.DB.opts = Object.assign(KN.K.DB.opts || {}, { noCam: true }); KN.go('art', -1); { const c = document.getElementById('artCanvas'), r = c.getBoundingClientRect(); for (const [t, x] of [['pointerdown', 40], ['pointermove', 200], ['pointerup', 200]]) c.dispatchEvent(new PointerEvent(t, { clientX: r.left + x, clientY: r.top + 60, pointerId: 1, bubbles: true })); } 1"));
  const ink = G("document.getElementById('artCanvas').toDataURL().length"), a = await page.eval(ink);
  await page.eval("Play.timeUp(); 1"); await until(G("KN.K.paused"));
  await page.eval("$('timeMore').click(); 1"); await pin("1357"); await until(G("!KN.K.paused"));
  assert.equal(await page.eval(ink), a); assert.equal(await page.eval(G("KN.screen")), "art");
  await page.eval(G("KN.go('safety', 'polite'); 1")); await until(G("document.querySelectorAll('#safeChoices .say').length >= 2")); await snap("ro3-polite");
  await page.eval(G("KN.go('simon'); 1")); await sleep(500); await page.eval("Play.timeUp(); 1"); await until(G("KN.K.paused"));
  await page.eval("$('timeMore').click(); 1"); await pin("1357"); await until(G("!KN.K.paused && KN.screen === 'simon'"));
  await page.eval("Play.leave(); 1"); await until("on('kid')");
});
test("a new game or giving up asks first; the board shows its coordinates", { skip, timeout: 60000 }, async () => {
  await openGame("co-tuong"); await until(G("typeof K !== 'undefined' && K.childId === 'cBin' && document.getElementById('home').classList.contains('on')"));
  await page.eval(G("startGame(1); gameMove(XQ.legal(pos)[0]); 1")); await until(G("moves.length === 2 && !busy"));
  await page.eval(G("gameMove(XQ.legal(pos)[0]); 1")); await until(G("moves.length === 4 && !busy")); await snap("ro4-xq");
  await click("#resignBtn"); await until(G("!!document.getElementById('chooseBox')")); await snap("ro5-choose"); await click("#chooseBox .btn.primary");
  assert.equal(await page.eval(G("over")), false);
  await page.eval(G("openHome(); newGame(1); 1")); await click("#chooseBox .btn.primary"); assert.equal(await page.eval(G("moves.length")), 4);
  await openGame("co-vay"); await until(G("typeof bd !== 'undefined' && K.childId === 'cBin' && document.getElementById('home').classList.contains('on')"));
  await page.eval(G("L = C.lessons.find(l => l.ex.some(e => e.type === 'match')); K.DB.opts.allOpen = true; startLesson(L.id); setEx(L.ex.findIndex(e => e.type === 'match')); 1"));
  await page.eval(G("finish('white', 'capture'); 1")); await sleep(1600);
  assert.equal(await page.eval(G("over && !document.getElementById('bubbleOther') && !!document.getElementById('bubbleNext')")), true, "the lost board stays"); await click("#bubbleNext");
  await page.eval(G("finish('white', 'capture'); 1")); await snap("ro6-go-match"); await click("#bubbleOther");
  assert.equal(await page.eval(G("solved && C.exStars(K.kid(), L.id, exI)")), 1);
  await page.eval("Play.leave(); 1"); await until("on('kid')");
});
test("Sudoku: a wrong cell is marked, the rule can be heard; two minutes before the end Cú says so", { skip, timeout: 60000 }, async () => {
  await openGame("sudoku"); await until(G("typeof P !== 'undefined' && childId === 'cBin' && document.getElementById('home').classList.contains('on')")); await snap("ro7-sudoku-home");
  await page.eval(G("start('4a'); sel = P.puzzle.indexOf(0); put(P.solution[sel] % 4 + 1); 1"));
  assert.equal(await page.eval(G("getComputedStyle(document.querySelector('#board .bad')).backgroundColor")), "rgb(255, 217, 220)");
  await sleep(800); await page.eval(G("sel = P.puzzle.indexOf(0); put(P.solution[sel]); openHome(); startAsk('4a'); 1")); assert.equal(await page.eval(G("!!document.getElementById('chooseBox')")), true); await click("#chooseBox .btn.primary");
  await page.eval("Family.addUsage(FAM, 'cBin', Family.remaining(FAM, 'cBin') - 100); $('toast').textContent = ''; 1");
  await until("/2 phút/.test($('toast').textContent)", 12000);
  await page.eval("Play.leave(); 1"); await until("on('kid')"); assert.deepEqual(errors, []);
});
