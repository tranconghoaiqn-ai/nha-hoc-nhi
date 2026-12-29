// Signing in on a new device without a password: the first screen asks whether the family already uses the app,
// a code sent by email signs in and brings the family, a wrong code says what to do, the password way has
// "forgot password", the link in a reset mail asks for the new password, and the parent corner has its own Account tab.
// Supabase is stood in for (same calls as the real client); screenshots go to tests/e2e/out/.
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
async function until(expr, ms = 10000) {
  const t = Date.now();
  while (Date.now() - t < ms) { try { if (await page.eval(expr)) return true; } catch (e) {} await sleep(100); }
  throw new Error("timed out waiting for: " + expr);
}
async function snap(name) { await sleep(450); mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }
async function pin(digits) { for (const d of digits) await page.eval(`Pin.press("${d}")`); await sleep(200); }
const type = (id, v) => page.eval(`(() => { const e = $("${id}"); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event("input")); return 1; })()`);

/* signed out at first; the cloud holds the family made on the phone */
const FAKE_AUTH = `(async () => {
  window.__auth = { user: null, sent: [], resets: [], pw: null };
  window.__cloud = { row: null };
  const cp = o => JSON.parse(JSON.stringify(o));
  const client = {
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: __cloud.row && cp(__cloud.row), error: null }) }) }),
    rpc: async (fn, a) => { __cloud.row = { data: cp(a.p_data), rev: __cloud.row.rev + 1 }; return { data: __cloud.row.rev, error: null }; } };
  Account.client = () => client;
  Object.defineProperty(Account, "user", { get: () => __auth.user, configurable: true });
  const hooks = [];
  const realOn = Account.onChange; Account.onChange = f => { hooks.push(f); realOn(f); };
  window.__signIn = () => { __auth.user = { id: "u-family", email: "giadinh@example.com" }; hooks.forEach(f => f(__auth.user)); };
  Account.sendCode = async e => { if (!/@/.test(e)) throw new Error("Email chưa đúng."); __auth.sent.push(e.trim()); };
  Account.verifyCode = async (e, c) => { if (c.replace(/\\D/g, "") !== "246810") throw new Error("Mã không đúng hoặc đã hết hạn. Bấm Gửi lại thư để nhận thư mới."); };
  Account.resetPassword = async e => { __auth.resets.push(e.trim()); };
  Account.setPassword = async p => { if (p.length < 8) throw new Error("Mật khẩu cần ít nhất 8 ký tự."); __auth.pw = p; };
  const f = Family.newFamily(); await Family.setPin(f, "2468"); Family.agree(f);
  Family.addChild(f, { name: "Bin", games: ["sudoku"], age: 6 });
  __cloud.row = { data: Family.forCloud(f), rev: 5 };
  return 1; })()`;

before(async () => {
  if (skip) return;
  srv = await serve(0, { "/kana-nhi/": FAKE, "/vuong-quoc-co-nhi/": FAKE });
  br = await launch(); page = br.page;
  page.on(m => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); });
  await page.size(1280, 800);
  await Promise.race([page.goto("http://localhost:" + srv.address().port + "/nha-hoc-nhi/"), sleep(5000)]);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  await page.eval(FAKE_AUTH);
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("the first screen asks first; 'already used elsewhere' opens the sign-in by email code", { skip }, async () => {
  assert.equal(await page.eval("!$('welcomeChoose').hidden && $('welcomePin').hidden && $('welcomeJoin').hidden"), true);
  await page.eval("$('wcNew').click(); 1");
  assert.equal(await page.eval("!$('welcomePin').hidden && $('welcomeChoose').hidden"), true);
  await page.eval("$('pinBack').click(); $('wcJoin').click(); 1");
  await until("!$('welcomeJoin').hidden && !$('joinAuth').hidden && !!$('joinEmail')");
  assert.equal(await page.eval("$('joinCodeBox').hidden || $('joinStep2').hidden === false"), false, "the code way is first, the code box comes after sending");
  await snap("a1-join-code");
});

test("a link by email (a code too, when the mail has one): send, a wrong code says what to do, the right code brings the family", { skip }, async () => {
  await type("joinEmail", "giadinh@example.com");
  await page.eval("$('joinSend').click(); 1");
  await until("!$('joinStep2').hidden");
  assert.deepEqual(await page.eval("__auth.sent"), ["giadinh@example.com"]);
  assert.match(await page.eval("$('joinInfo').textContent"), /Đã gửi thư .*giadinh@example.com.*ngay trên máy này/);
  assert.equal(await page.eval("$('joinAgain').disabled"), true, "send again waits a minute");
  await snap("a2-join-code-sent");
  await type("joinCode", "111111");
  await until("!$('joinErr').hidden");
  assert.match(await page.eval("$('joinErr').textContent"), /Gửi lại thư/);
  /* the right code: the stand-in signs in, then the family comes from the cloud */
  await page.eval("const v = Account.verifyCode; Account.verifyCode = async (e, c) => { await v(e, c); __signIn(); }; 1");
  await type("joinCode", "246 810");
  await page.eval("$('joinVerify').click(); 1");
  await until("on('who')");
  assert.deepEqual(await page.eval("FAM.children.map(c => c.name)"), ["Bin"]);
  assert.equal(await page.eval("Family.checkPin(FAM, '2468')"), true);
  assert.equal(await page.eval("Sync.enabled()"), true);
  assert.equal(await page.eval("localStorage.getItem('nhaHocNhi.lastEmail')"), "giadinh@example.com");
});

test("the Account tab: signed in, change the password; signed out, the same form with 'forgot password'", { skip }, async () => {
  await page.eval("Parent.open(); 1"); await pin("2468");
  await until("on('parent')"); await page.eval("Parent.setTab('account'); 1");
  assert.equal(await page.eval("!$('acctOut').hidden && $('acctAuth').hidden && $('syncOn').checked"), true);
  await snap("a3-account-tab");
  await page.eval("$('acctPassBtn').click(); 1");
  await until("$('newPass').classList.contains('on')");
  await page.eval("$('newPass1').value = 'ngan'; $('newPass2').value = 'ngan'; $('newPassForm').requestSubmit(); 1");
  await until("!$('newPassErr').hidden");
  assert.match(await page.eval("$('newPassErr').textContent"), /8 ký tự/);
  await page.eval("$('newPass1').value = 'matkhaumoi1'; $('newPass2').value = 'matkhaumoi1'; $('newPassForm').requestSubmit(); 1");
  await until("!$('newPass').classList.contains('on')");
  assert.equal(await page.eval("__auth.pw"), "matkhaumoi1");
  /* signed out: the form shows here, the email is remembered, and 'forgot password' sends the mail */
  await page.eval("__auth.user = null; Parent.setTab('account'); 1");
  await until("!$('acctAuth').hidden && !!$('acctEmail')");
  assert.equal(await page.eval("$('acctEmail').value"), "giadinh@example.com");
  await page.eval("$('acctTabPass').click(); 1");
  assert.equal(await page.eval("!$('acctPassBox').hidden && $('acctCodeBox').hidden"), true);
  await page.eval("$('acctForgot').click(); 1");
  await until("!$('acctInfo').hidden");
  assert.deepEqual(await page.eval("__auth.resets"), ["giadinh@example.com"]);
  assert.match(await page.eval("$('acctInfo').textContent"), /đặt lại mật khẩu/);
  await snap("a4-account-forgot");
});

test("the Account tab before the privacy policy is agreed to: its tick box is right there, and signing in goes on after it", { skip }, async () => {
  await page.eval("__auth.sent = []; FAM.terms = null; $('acctTabCode').click(); Parent.setTab('account'); 1");
  assert.equal(await page.eval("$('acctTermsBox').getClientRects().length > 0 && !$('acctTerms').checked"), true);
  await page.eval("$('acctSend').click(); 1"); await until("!$('acctErr').hidden");
  assert.match(await page.eval("$('acctErr').textContent"), /ngay phía trên/);
  assert.deepEqual(await page.eval("__auth.sent"), []);
  await snap("a5-account-terms");
  await page.eval("$('acctTerms').click(); 1");
  assert.equal(await page.eval("Family.agreed(FAM) && $('acctTermsBox').hidden && $('acctErr').hidden"), true);
  await page.eval("$('acctSend').click(); 1"); await until("!$('acctStep2').hidden");
  assert.deepEqual(await page.eval("__auth.sent"), ["giadinh@example.com"]);
});

test("forgotten PIN: the family account proves it is a parent, another account does not, the new PIN goes to the cloud", { skip }, async () => {
  await page.eval("__signIn(); Sync.setEnabled(true); 1"); await until("Sync.owner() === 'u-family'");
  await page.eval("Screens.openWho(); Account.signIn = async () => { __auth.user = { id: __auth.next, email: 'x@example.com' }; }; Account.signOut = async () => { __auth.user = null; }; __auth.next = 'u-other'; Pin.ask(); 1").catch(() => {});
  await until("$('pinPad').classList.contains('on')");
  assert.equal(await page.eval("$('padForgot').hidden"), false);
  await page.eval("$('padForgot').click(); 1"); await until("$('pinReset').classList.contains('on')");
  assert.equal(await page.eval("$('prForm').hidden && !$('prAuth').hidden"), true, "being signed in from before is not enough");
  await snap("a9-pin-reset");
  await page.eval("__auth.user = { id: 'u-other' }; PinReset.proved().then(() => { window.__r = 'in'; }, e => { window.__r = e.message; }); 1");
  await until("!!window.__r"); assert.match(await page.eval("__r"), /không phải tài khoản/); assert.equal(await page.eval("$('prForm').hidden"), true);
  await page.eval("__signIn(); PinReset.proved(); 1"); await until("!$('prForm').hidden");
  await type("prPin1", "8642"); await type("prPin2", "8640"); await page.eval("$('prForm').requestSubmit(); 1"); await until("!$('prPinErr').hidden");
  await type("prPin2", "8642"); await page.eval("$('prForm').requestSubmit(); 1"); await until("!$('pinReset').classList.contains('on')");
  assert.equal(await page.eval("Family.checkPin(FAM, '8642')"), true);
  await page.eval("Sync.now()"); assert.equal(await page.eval("JSON.stringify(__cloud.row.data.pin) === JSON.stringify(FAM.pin)"), true);
});

test("a device with a PIN and no child still brings the family from the account", { skip }, async () => {
  await page.eval("Sync.setEnabled(false); localStorage.removeItem('nhaHocNhi.v1.base'); localStorage.removeItem('nhaHocNhi.sync'); FAM = Family.newFamily(); __auth.user = null; 1");
  await page.eval("Family.setPin(FAM, '1111').then(() => { saveLocal(); Screens.openWelcome('choose'); }); 1"); await until("!!FAM.pin && !$('welcomeChoose').hidden");
  await page.eval("__signIn(); $('wcJoin').click(); 1"); await until("!$('welcomeJoin').hidden && !$('joinSigned').hidden");
  await page.eval("$('joinFetch').click(); 1"); await until("on('who') && FAM.children.length === 1");
  assert.equal(await page.eval("Family.checkPin(FAM, '8642')"), true, "the family's PIN, not the one left on this device");
});

test("a second device with the code from the first: signed in, told what is missing while the account is empty, then the children come by themselves", { skip }, async () => {
  await page.eval(`window.__kept = __cloud.row; __cloud.row = null; __auth.user = null; localStorage.removeItem('nhaHocNhi.v1.base'); FAM = Family.newFamily(); FAM.pin = null; save(); Screens.openWelcome("join"); 1`);
  await until("!$('joinAuth').hidden");
  await page.eval("$('joinTabPair').click(); 1");
  assert.equal(await page.eval("!$('joinPairBox').hidden && $('joinCodeBox').hidden && $('joinPassBox').hidden"), true);
  await page.eval("window.__vc = Account.verifyCode; Account.verifyCode = async (e, c) => { if (c.replace(/\\D/g, '') !== '246810') throw new Error('Mã không đúng hoặc đã hết hạn. Bấm Gửi lại thư.'); __signIn(); }; 1");
  await type("joinEmail", "giadinh@example.com"); await type("joinPairCode", "111111"); await page.eval("$('joinPairGo').click(); 1");
  await until("!$('joinErr').hidden");
  assert.match(await page.eval("$('joinErr').textContent"), /Nối thêm máy/);
  await snap("a10-join-pair");
  await type("joinPairCode", "246810"); await page.eval("$('joinPairGo').click(); 1");
  await until("!$('joinEmpty').hidden"); await snap("a11-join-empty");
  assert.match(await page.eval("$('joinEmpty').textContent"), /giadinh@example.com.*máy cũ chưa gửi/s);
  await page.eval("Sync.setEnabled(true)");
  assert.equal(await page.eval("__cloud.row"), null, "an empty family is not put in the cloud");
  await page.eval("__cloud.row = __kept; 1"); await until("on('who') && FAM.children.length > 0", 15000);
  await page.eval("Account.verifyCode = __vc; 1");
});

test("the first device: a reminder while its children are not in the account, and a code for another device once they are", { skip }, async () => {
  await page.eval("__auth.user = null; localStorage.removeItem('nhaHocNhi.sync'); Parent.open(true); Parent.setTab('overview'); 1");
  assert.equal(await page.eval("Sync.gap() === 'signed-out' && $('ovGap').getClientRects().length > 0"), true); await snap("a12-gap");
  await page.eval("__auth.user = { id: 'u-family', email: 'giadinh@example.com' }; FAM.terms = null; Parent.setTab('overview'); 1");
  assert.match(await page.eval("$('ovGapText').textContent"), /chính sách/);
  await page.eval("$('ovGapGo').click(); 1");
  assert.equal(await page.eval("$('syncTermsBox').getClientRects().length > 0 && $('syncBox').hidden"), true, "agreeing is right there, also after the sign-in form was used");
  await page.eval("$('syncTerms').click(); 1"); await until("!$('syncBox').hidden && Sync.gap() === ''");
  await page.eval("__auth.pairErr = true; Account.pairCode = async () => { if (__auth.pairErr) throw new Error('Máy chủ chưa bật nối máy bằng mã.'); return { code: '135790', email: 'giadinh@example.com' }; }; $('pairBtn').click(); 1");
  await until("!$('pairErr').hidden"); assert.equal(await page.eval("$('pairBox').hidden"), true);
  await page.eval("__auth.pairErr = false; $('pairBtn').click(); 1"); await until("!$('pairBox').hidden");
  assert.equal(await page.eval("$('pairCode').textContent + $('pairMail').textContent"), "135790giadinh@example.com");
  await snap("a13-pair-code");
  await page.size(390, 844); await snap("a14-pair-phone"); await page.size(1280, 800);
  await page.eval("$('pairClose').click(); 1"); assert.equal(await page.eval("$('pairBox').hidden && $('pairCode').textContent === ''"), true);
});

test("no page errors", { skip }, () => { assert.deepEqual(errors, []); });
