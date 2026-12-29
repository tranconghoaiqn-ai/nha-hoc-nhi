// Every screen of the hub, for every kind of user (first visit, PIN only, one child, six children with awkward names, a
// family from before the privacy tick), on five screen sizes, held to the rules in ux-audit.mjs; then the ways out (Back,
// Esc, links in mails that no longer work). See BO-KIEM-TRA.md. Skipped when no browser is found.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, findBrowser } from "./cdp.mjs";
import { serve } from "../../tools/serve.mjs";
import { fileURLToPath } from "node:url";
import { AUDIT, FMT } from "./ux-audit.mjs";
const FAKE = fileURLToPath(new URL("./fake-game/", import.meta.url));
const skip = !findBrowser() && "no Chrome/Edge found";
const SIZES = { "may tinh": [1366, 768], "tablet ngang": [1480, 924], "tablet doc": [924, 1480], "dien thoai": [360, 740], "dien thoai ngang": [740, 360] };
let srv, br, page, url; const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(expr, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (await page.eval(expr)) return; } catch (e) {} await sleep(60); } throw new Error("timed out waiting for: " + expr); }
async function open(hash = "") { await page.goto("about:blank"); await page.goto(url + hash); await until("typeof Nav !== 'undefined' && document.readyState === 'complete' && !!document.querySelector('.screen.on')"); }
const NAMES = ["Nguyễn Phúc Bảo Khang", "Bo", "Trần Nguyễn Quỳnh Anh", "Nguyenphucbaokhang12", "🦊 Cáo", "Đặng Thị Ngọc Hân"];
/* the family of one kind of user, saved as the app saves it */
async function family({ pin = true, agreed = true, kids = 0, login = "face" }) {
  await open(); await page.eval("localStorage.clear(); 1"); await open();
  await page.eval(`(async () => { if (${pin}) await Family.setPin(FAM, "1357"); if (${agreed}) Family.agree(FAM); FAM.login = "${login}";
    for (const n of ${JSON.stringify(NAMES.slice(0, kids))}) Family.addChild(FAM, { name: n, av: Family.AVATARS[0], games: CATALOG.GAMES.map(g => g.id), limit: 30, age: 6 }); save(); return 1; })()`);
  await open();
}
const calm = "document.querySelectorAll('.overlay.on').forEach(o => { if (Nav.CLOSE[o.id]) $(Nav.CLOSE[o.id]).click(); });";
async function hold(user, screens) {
  const bad = [];
  for (const [name, act] of Object.entries(screens)) {
    await page.eval(`(() => { ${calm} ${act}; return 1; })()`);
    for (const [size, [w, h]] of Object.entries(SIZES)) {
      await page.size(w, h, w < 1000); await sleep(380);   /* let the enter animation end */
      const l = await page.eval(AUDIT); if (l.length) bad.push(`${user} / ${name} / ${size}\n${FMT(l)}`);
    }
  }
  assert.equal(bad.join("\n\n"), "");
}
const first = "FAM.cur = FAM.children[0].id;", tab = t => `Parent.open(true); Parent.setTab('${t}')`;

before(async () => {
  if (skip) return;
  srv = await serve(0, { "/kana-nhi/": FAKE, "/vuong-quoc-co-nhi/": FAKE });
  url = "http://localhost:" + srv.address().port + "/nha-hoc-nhi/";
  br = await launch(); page = br.page;
  page.on(m => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); });
  await page.size(1366, 768);
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("first visit, and a device with a PIN but no child", { skip }, async () => {
  await family({ pin: false, agreed: false });
  await hold("moi", { chon: "Screens.openWelcome('choose')", pin: "Screens.openWelcome('pin')", join: "Screens.openWelcome('join')" });
  await family({});
  await hold("co PIN", { chon: "Screens.openWelcome('choose')", be: "Screens.openWelcome('kid')", menu: "Screens.openUnlock(null)", quenPin: "PinReset.open()", tongQuan: tab("overview") });
});
test("one child; a family from before the privacy tick", { skip }, async () => {
  await family({ kids: 1 });
  await hold("mot be", { ai: "Screens.openWho()", menu: "Screens.openUnlock(null)", be: first + "Screens.openKid()", pin: "void Pin.ask()", quenPin: "PinReset.open()", baMeChoi: "Parent.grownPick()",
    khuonMat: "FaceUI.openEnroll(FAM.children[0])", hetGio: "Play.open(CATALOG.GAMES[1], FAM.children[0]); Play.timeUp()" });
  await family({ kids: 1, agreed: false });
  await hold("cu", { taiKhoan: tab("account"), caiDat: tab("settings") });
});
test("six children with long, short and unbroken names", { skip }, async () => {
  await family({ kids: 6, login: "tap" });
  await hold("sau be", { ai: "Screens.openWho()", menu: "Screens.openUnlock(null)", be: first + "Screens.openKid()", tongQuan: tab("overview"), troChoi: tab("games"), cacBe: tab("kids"),
    themBe: tab("kids") + "; $('addKidBtn').click()", taiKhoan: tab("account"), caiDat: tab("settings") + "; document.querySelectorAll('details').forEach(d => d.open = true)", matKhau: "AuthUI.askNewPassword()" });
});
test("the parent menu with six children: its buttons are on the screen without scrolling, also on a phone", { skip }, async () => {
  await page.size(360, 740, true); await page.eval(`(() => { ${calm} Screens.openWho(); Screens.openUnlock(null); return 1; })()`); await sleep(400);
  assert.equal(await page.eval("['unlockParent','unlockGrown','unlockClose'].every(b => { const r = $(b).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })"), true);
  await page.eval("$('unlockClose').click(); 1"); await page.size(1366, 768);
});

const touch = async () => { for (const type of ["mousePressed", "mouseReleased"]) await page.send("Input.dispatchMouseEvent", { type, x: 3, y: 3, button: "left", clickCount: 1 }); await sleep(60); };
const goBack = async () => { await page.eval("history.back(); 1"); await sleep(250); };
test("Back goes one step back in the app: dialog, tab, child's page, welcome step; it never closes the app from inside", { skip }, async () => {
  await family({ kids: 1 }); await touch();
  await page.eval("Parent.open(true); 1"); await goBack(); assert.equal(await page.eval("on('who')"), true, "parent corner");
  await page.eval("Screens.openUnlock(null); 1"); await goBack(); assert.equal(await page.eval("on('who') && !on('unlock')"), true, "parent menu");
  await page.eval(first + "Screens.openKid(); 1"); await goBack(); assert.equal(await page.eval("on('who') && !FAM.cur"), true, "child's page");
});
test("Back in a game: the first says how, the second leaves to the child's page; games opened before add no steps", { skip }, async () => {
  await family({ kids: 1 }); await touch();
  for (let i = 0; i < 2; i++) {
    const n = await page.eval("history.length");
    await page.eval(first + "Play.open(CATALOG.GAMES[" + i + "], FAM.children[0]); 1"); await sleep(700);
    assert.equal(await page.eval("history.length"), n);
    await goBack(); assert.equal(await page.eval("on('play') && !$('toast').hidden && /lần nữa/.test($('toast').textContent)"), true);
    await goBack(); assert.equal(await page.eval("on('kid') && !on('play')"), true);
    await sleep(500);
  }
});
test("Esc closes the dialog on top", { skip }, async () => {
  await page.eval("Screens.openWho(); Screens.openUnlock(null); void Pin.ask(); 1");
  const esc = async () => { await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" }); await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape" }); };
  await esc(); assert.deepEqual(await page.eval("[on('pinPad'), on('unlock')]"), [false, true]);
  await esc(); assert.equal(await page.eval("on('unlock')"), false);
});
test("a mail link that no longer works says so, and shows where to send a new one", { skip }, async () => {
  const bad = "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired";
  await family({ pin: false, agreed: false }); await open(bad);
  assert.equal(await page.eval("on('welcome') && !$('welcomeJoin').hidden && !$('joinFail').hidden && /hết hạn/.test($('joinFail').textContent) && !!$('joinSend') && !/error/.test(location.href)"), true);
  await touch(); await goBack(); assert.equal(await page.eval("$('joinFail').hidden"), true); assert.equal(await page.eval("!$('welcomeChoose').hidden"), true);
  await family({ kids: 1 }); await open(bad);
  assert.equal(await page.eval("on('who') && !$('toast').hidden && /hết hạn/.test($('toast').textContent)"), true);
});
test("signed in without having agreed to the policy: the tick is on the Account tab, and sync appears after it", { skip }, async () => {
  await family({ kids: 1, agreed: false });
  await page.eval("Object.defineProperty(Account, 'user', { get: () => ({ id: 'u1', email: 'ba@example.com' }) }); Parent.open(true); Parent.setTab('account'); 1");
  assert.equal(await page.eval("!$('syncTermsBox').hidden && $('syncBox').hidden"), true);
  await page.eval("$('syncTerms').click(); 1");
  assert.equal(await page.eval("Family.agreed(FAM) && $('syncTermsBox').hidden && !$('syncBox').hidden"), true);
  /* already syncing on this device before a new policy: the switch and "delete from the server" are not taken away */
  await page.eval("FAM.terms = null; localStorage.setItem('nhaHocNhi.sync', '1'); Parent.setTab('account'); 1");
  assert.equal(await page.eval("!$('syncTermsBox').hidden && !$('syncBox').hidden && !$('syncWipe').hidden"), true);
});
test("a 9×9 Sudoku with an empty row keeps nine rows of the same height; Guitar's Nhịp fits a phone", { skip }, async () => {
  await page.goto(url + "games/sudoku/pro.html"); await sleep(400);
  const h = await page.eval(`(() => { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("on", s.id === "play")); const b = document.getElementById("board"); b.style.setProperty("--n", 9); b.textContent = "";
    for (let i = 0; i < 81; i++) { const c = document.createElement("button"); c.className = "cell"; c.textContent = i < 72 ? "5" : ""; b.append(c); }
    return [0, 76].map(i => Math.round(b.children[i].getBoundingClientRect().height)); })()`);
  assert.ok(Math.abs(h[0] - h[1]) <= 1 && h[1] > 20, "row heights " + h);
  await page.size(360, 740, true); await page.goto(url + "games/guitar/"); await sleep(700);
  await page.eval("document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 'metro')); 1"); await sleep(300);
  assert.equal(FMT(await page.eval(AUDIT)), "");
});
test("no page errors", { skip }, () => { assert.deepEqual(errors, []); });
