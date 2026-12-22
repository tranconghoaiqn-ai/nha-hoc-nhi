// Face sign-in and Cú Sensei in the real hub, headless Chrome with a fake camera that shows face A (tests/e2e/faces/a.mjpeg;
// photos from the face-api package demo, MIT). Runs the real face model (vendor/face-api) on the CPU, so it is slow (~1 min).
// Covers: parent consent before the camera, enrolment, storage encrypted on the device only, duplicate-face warning,
// recognition on the who screen, a parent's face before the PIN, a face it does not know (no new profile), strict mode with the child's own code,
// Cú Sensei rules and the AI path (what is sent: no name), the parent note, and a game asking Cú Sensei over the bridge.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { launch, findBrowser } from "./cdp.mjs";
import { serve } from "../../tools/serve.mjs";

const OUT = fileURLToPath(new URL("./out/", import.meta.url));
const FAKE = fileURLToPath(new URL("./fake-game/", import.meta.url));
const FACES = fileURLToPath(new URL("./faces/", import.meta.url));
const skip = !findBrowser() && "no Chrome/Edge found";
let srv, br, page, url;
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(expr, ms = 10000) {
  const t = Date.now(); if (process.env.E2E_LOG) console.error("[wait]", expr.slice(0, 80));
  while (Date.now() - t < ms) { if (await page.eval(expr)) return true; await sleep(100); }
  throw new Error("timed out waiting for: " + expr);
}
async function snap(name) { mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }
async function pin(digits) { for (const d of digits) await page.eval(`Pin.press("${d}")`); await sleep(200); }

before(async () => {
  if (skip) return;
  srv = await serve(0, { "/kana-nhi/": FAKE, "/vuong-quoc-co-nhi/": FAKE, "/faces/": FACES });
  url = "http://localhost:" + srv.address().port + "/nha-hoc-nhi/";
  br = await launch(["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-video-capture=" + FACES + "a.mjpeg"]);
  page = br.page;
  page.on(m => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
  });
  await page.size(1280, 800);
  /* with a fake camera Chrome sometimes never reports the load event: do not wait for it, wait for the app */
  await Promise.race([page.goto(url), sleep(4000)]);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  /* a family with two children; Na has her own code 2468 */
  await page.eval(`(async () => {
    await Family.setPin(FAM, "1357");
    const a = Family.addChild(FAM, { name: "Bin", games: ["conhi", "kana-nhi"], age: 6 });
    const b = Family.addChild(FAM, { name: "Na", games: ["kana-nhi"], age: 8 });
    await Family.setKidPin(FAM, b.id, "2468");
    Family.putSummary(FAM, "kana-nhi", { childId: a.id, name: "Bin", minutesToday: 2, minutesWeek: 20, streak: 2, done: 12, total: 142, label: "Thuộc 12/142 chữ", next: "Tập chữ か き く", weak: ["ぬ"] });
    save(); Screens.openWho(); return 1; })()`);
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });
const id = name => page.eval(`FAM.children.find(c => c.name === "${name}").id`);

test("teaching the owl a face: parent consent first, then 5 shots from the camera, stored encrypted on this device only", { skip, timeout: 180000 }, async () => {
  /* face sign-in is the default; before any face is taught there is no camera, no picture to tap, only "Nhờ ba mẹ mở" */
  assert.equal(await page.eval("FAM.login"), "face");
  assert.equal(await page.eval("FaceCam.running()"), false, "no camera before any face is enrolled");
  assert.equal(await page.eval("$('whoList').hidden && !$('kidHelp').hidden && !$('kidCode').hidden"), true);
  await page.eval("Parent.open(); 1"); await pin("1357");
  await until("on('parent')"); await page.eval("Parent.setTab('kids'); 1");
  const bin = await id("Bin");
  await page.eval(`document.querySelector('[data-child="${bin}"] .face-btn').click(); 1`);
  await until("$('faceEnroll').classList.contains('on')");
  assert.equal(await page.eval("$('enrollConsent').hidden"), false); assert.equal(await page.eval("$('enrollCam').hidden"), true);
  await snap("f1-consent");
  await page.eval("$('consentGo').click(); 1");
  assert.equal(await page.eval("$('consentErr').hidden"), false, "consent box must be ticked");
  await page.eval("$('consentOk').checked = true; $('consentGo').click(); 1");
  assert.ok(await page.eval("FAM.faceConsent && FAM.faceConsent.at > 0"));
  await until("!$('enrollStart').disabled", 90000);
  await page.eval("$('enrollStart').click(); 1");
  await until(`FAM.children.find(c => c.name === "Bin").faceAt > 0`, 120000);
  await snap("f2-enrolled");
  await until("!$('faceEnroll').classList.contains('on')");
  const stored = await page.eval(`(async () => {
    const db = await new Promise(r => { const q = indexedDB.open("nhaHocNhi-face"); q.onsuccess = () => r(q.result); });
    const row = await new Promise(r => { const q = db.transaction("faces").objectStore("faces").get("${bin}"); q.onsuccess = () => r(q.result); });
    const key = await new Promise(r => { const q = db.transaction("key").objectStore("key").get("k"); q.onsuccess = () => r(q.result); });
    let plain = true; try { JSON.parse(new TextDecoder().decode(row.data)); } catch (e) { plain = false; }
    let exported = true; try { await crypto.subtle.exportKey("raw", key); } catch (e) { exported = false; }
    const samples = await FaceStore.get("${bin}");
    return { isBuffer: row.data instanceof ArrayBuffer, plain, exported, extractable: key.extractable, n: samples.length, len: samples[0].length,
      inLocal: /0\\.\\d{4}/.test(localStorage.getItem("nhaHocNhi.v1")) };
  })()`);
  assert.deepEqual(stored, { isBuffer: true, plain: false, exported: false, extractable: false, n: 5, len: 128, inLocal: false });
});

test("the same face on a second child's profile is caught (one child, one profile)", { skip, timeout: 180000 }, async () => {
  const na = await id("Na");
  await page.eval(`document.querySelector('[data-child="${na}"] .face-btn').click(); 1`);
  await until("$('faceEnroll').classList.contains('on') && !$('enrollCam').hidden");
  await until("!$('enrollStart').disabled", 60000);
  await page.eval("$('enrollStart').click(); 1");
  await until("!$('enrollDup').hidden", 120000);
  assert.match(await page.eval("$('enrollDupText').textContent"), /giống hồ sơ .*Bin/);
  await snap("f3-duplicate");
  await page.eval("$('enrollCancel2').click(); 1");
  assert.equal(await page.eval(`FAM.children.find(c => c.name === "Na").faceAt`), 0);
  /* give Na a face of her own (photo B), straight from an image */
  const ok = await page.eval(`(async () => {
    const img = new Image(); img.src = "/faces/b.jpg"; await img.decode();
    const cv = document.createElement("canvas"); cv.width = 320; cv.height = 240; const g = cv.getContext("2d");
    const k = Math.min(320 / img.width, 240 / img.height) * 0.95; g.drawImage(img, (320 - img.width * k) / 2, (240 - img.height * k) / 2, img.width * k, img.height * k);
    const r = await FaceCam.read(cv);
    if (!r.desc) return r;
    await FaceStore.put("${na}", [r.desc]); FAM.children.find(c => c.name === "Na").faceAt = Date.now(); save(); return true; })()`);
  assert.equal(ok, true);
  const dist = await page.eval(`(async () => { const all = await FaceStore.all(); const ids = Object.keys(all); return Faces.distance(all[ids[0]][0], all[ids[1]][0]); })()`);
  /* two different adults: about 0.54 here, above the 0.48 the owl needs to say a name (children sit closer still: hence the margin rule) */
  assert.ok(dist > await page.eval("Faces.THRESHOLD"), "two different people are far apart: " + dist);
});

test("who is learning: the camera opens by itself, recognises Bin, opens Bin's page and logs it", { skip, timeout: 120000 }, async () => {
  await page.eval("Parent.setTab('settings'); 1");
  assert.equal(await page.eval("document.querySelector('input[name=login][value=face]').checked"), true);
  await snap("f4-settings");
  await page.eval("$('parentClose').click(); 1");
  await until("on('who') && !$('faceBox').hidden");
  assert.equal(await page.eval("$('whoList').hidden"), true, "no pictures for a child to tap");
  await until("FaceCam.running()", 60000);
  await snap("f4b-who-scanning");
  await until("on('kid')", 90000);
  assert.equal(await page.eval("kid().name"), "Bin");
  assert.deepEqual(await page.eval("FAM.log.slice(-1).map(e => [Family.child(FAM, e.child).name, e.how])[0]"), ["Bin", "face"]);
  assert.equal(await page.eval("FaceCam.running()"), false, "camera off once in");
  await snap("f5-kid");
});

test("Cú Sensei on the child's page: rules offline, AI when signed in (sent without the name), 'Vào học' opens the game", { skip }, async () => {
  await page.eval("document.querySelector('#senseiQs [data-q=today]').click(); 1");
  await until("!$('senseiReply').classList.contains('thinking') && $('senseiReply').textContent.length > 10");
  assert.match(await page.eval("$('senseiReply').textContent"), /Kana Nhí.*か き く/);
  assert.equal(await page.eval("$('senseiGo').hidden"), false);
  await page.eval(`window.__asked = []; Account.ask = async b => { __asked.push(JSON.parse(JSON.stringify(b))); return { reply: "Con giỏi lắm! Tập か き く nhé." }; }; 1`);
  await page.eval("document.querySelector('#senseiQs [data-q=weak]').click(); 1");
  await until("$('senseiReply').textContent.startsWith('Con giỏi lắm')");
  const sent = await page.eval("__asked[0]");
  assert.equal(sent.mode, "kid"); assert.equal(sent.context.age, 6); assert.ok(sent.context.games.some(g => g.next === "Tập chữ か き く"));
  assert.doesNotMatch(JSON.stringify(sent), /Bin/);
  await snap("f6-sensei");
  await page.eval("$('senseiGo').click(); 1");
  await until("on('play') && Play.game && Play.game.id === 'kana-nhi'");
  /* the game asks Cú Sensei over the bridge (as Kana Nhí's "Hỏi Cú Sensei" does inside the hub) */
  await until(`$("gameFrame").contentWindow.got && $("gameFrame").contentWindow.got.includes("hello")`);
  const answer = await page.eval(`new Promise(res => {
    const w = $("gameFrame").contentWindow;
    w.addEventListener("message", e => { if (e.data && e.data.cmd === "answer") res(e.data); });
    w.eval('parent.postMessage({ source: "kana-nhi", type: "ask", id: "k1", data: { question: "Con nên luyện gì?", context: { learner: { name: "Bin" }, weak: ["ぬ"] } } }, location.origin)');
  })`);
  assert.equal(answer.re, "k1"); assert.match(answer.reply, /Con giỏi lắm/);
  const last = await page.eval("__asked[__asked.length - 1]");
  assert.match(last.context.detail, /ぬ/); assert.doesNotMatch(JSON.stringify(last), /Bin/);
  await page.eval("Play.leave(); 1"); await until("on('kid')");
});

test("parent note: written by the AI path when available, rules otherwise", { skip }, async () => {
  await page.eval("Parent.open(); 1"); await pin("1357"); await until("on('parent')");
  await page.eval("Parent.setTab('overview'); document.querySelector('#ovTable .owl-btn').click(); 1");
  await until("$('ovNote').textContent.includes('Cú Sensei nhận xét')");
  assert.equal(await page.eval("__asked[__asked.length - 1].mode"), "parent");
  await page.eval(`Account.ask = async () => { throw new Error("offline"); }; document.querySelector('#ovTable .owl-btn').click(); 1`);
  await until("$('ovNote').textContent.includes('quy tắc có sẵn')");
  assert.match(await page.eval("$('ovNote').textContent"), /Kana Nhí: Qua \d+\/10 màn/, "the rules use the summary the game just sent");
});

test("a parent's face opens the parent menu without the PIN, then the owl waits for the children", { skip, timeout: 150000 }, async () => {
  /* the camera shows face A: make it a parent's face (Mẹ) instead of Bin's */
  await page.eval(`(async () => { const bin = FAM.children.find(c => c.name === "Bin"); const s = await FaceStore.get(bin.id);
    const p = Family.addParent(FAM, "Mẹ"); await FaceStore.put(p.id, s); p.faceAt = Date.now(); await FaceUI.forget(bin); save(); return 1; })()`);
  await page.eval("$('parentClose').click(); 1");
  await until("$('unlock').classList.contains('on')", 90000);
  assert.equal(await page.eval("$('unlockTitle').textContent"), "Chào Mẹ 👋");
  assert.equal(await page.eval("document.querySelectorAll('#unlockKids .who-card').length"), 2);
  assert.equal(await page.eval("FaceCam.running()"), false, "camera off while the menu is open");
  await snap("f7-parent-menu");
  await page.eval("$('unlockParent').click(); 1");
  await until("on('parent')");
  assert.equal(await page.eval("$('pinPad').classList.contains('on')"), false, "no PIN after a parent's face");
  await page.eval("Parent.setTab('settings'); 1");
  assert.match(await page.eval("$('parentFaces').textContent"), /Mẹ · đã có khuôn mặt/);
  /* back on the who screen the same face does not reopen the menu at once */
  await page.eval("$('parentClose').click(); 1");
  await until("/Cú đang chờ các bé/.test($('faceSay').textContent)", 90000);
  assert.equal(await page.eval("$('unlock').classList.contains('on')"), false);
  /* the Phụ huynh button: the camera looks for a parent's face first, no PIN */
  await page.eval("$('parentBtn').click(); 1");
  await until("$('parentScan').classList.contains('on')");
  await snap("f7b-parent-scan");
  await until("$('unlock').classList.contains('on')", 60000);
  await page.eval("$('unlockParent').click(); 1");
  await until("on('parent')");
  assert.equal(await page.eval("$('pinPad').classList.contains('on') || $('parentScan').classList.contains('on')"), false, "no PIN after a parent's face");
  assert.equal(await page.eval("FaceCam.running()"), false);
  /* "Nhập PIN" goes to the PIN pad instead */
  await page.eval("$('parentClose').click(); 1"); await until("on('who')");
  await page.eval("$('parentBtn').click(); 1"); await until("$('parentScan').classList.contains('on')");
  await page.eval("$('psPin').click(); 1"); await until("$('pinPad').classList.contains('on')");
  assert.equal(await page.eval("$('padTitle').textContent"), "Nhập mã PIN của bố mẹ");
  await pin("1357"); await until("$('unlock').classList.contains('on')");
  await page.eval("$('unlockParent').click(); 1"); await until("on('parent')");
});

test("a face the owl does not know gets no profile; then a parent opens it or the child types their own code", { skip, timeout: 150000 }, async () => {
  await page.eval(`(async () => { const p = FAM.parents[0]; await FaceUI.forget(p); Family.removeParent(FAM, p.id); save(); Screens.openWho(); return 1; })()`);
  const kids = await page.eval("FAM.children.length");
  await until("/chưa biết bạn này/.test($('faceSay').textContent)", 90000);
  assert.equal(await page.eval("$('whoList').hidden"), true);
  /* the parent corner button closes the camera first */
  await page.eval("$('parentBtn').click(); 1");
  assert.equal(await page.eval("FaceCam.running()"), false);
  await until("$('pinPad').classList.contains('on')"); await page.eval("$('padCancel').click(); 1");
  assert.equal(await page.eval("FAM.children.length"), kids, "no new child");
  assert.equal(await page.eval("on('who')"), true);
  await snap("f8-stranger");
  /* the child's own code says who it is */
  await page.eval("$('kidCode').click(); 1"); await until("$('pinPad').classList.contains('on')");
  assert.match(await page.eval("$('padTitle').textContent"), /mã riêng của con/);
  await pin("1111"); assert.equal(await page.eval("on('who')"), true);
  await pin("2468"); await until("on('kid')");
  assert.equal(await page.eval("kid().name"), "Na");
  assert.equal(await page.eval("FAM.log[FAM.log.length - 1].how"), "code");
  /* Bin has no code: a parent opens it with the PIN and picks Bin */
  await page.eval("$('kidBack').click(); 1"); await until("on('who')");
  await page.eval("$('kidHelp').click(); 1"); await until("$('pinPad').classList.contains('on')");
  assert.match(await page.eval("$('padTitle').textContent"), /mở cho bé/);
  await pin("1357"); await until("$('unlock').classList.contains('on')");
  assert.equal(await page.eval("$('unlockTitle').textContent"), "Ba mẹ mở cho bé");
  const bin = await id("Bin");
  await page.eval(`document.querySelector('#unlockKids [data-child="${bin}"]').click(); 1`);
  await until("on('kid')");
  assert.equal(await page.eval("kid().name"), "Bin");
  assert.equal(await page.eval("FAM.log[FAM.log.length - 1].how"), "parent");
});

test("wiping all faces removes them and the key, and turns the camera sign-in off", { skip }, async () => {
  await page.eval("FaceUI.forgetAll()");
  assert.deepEqual(await page.eval("FaceStore.ids()"), []);
  assert.equal(await page.eval("FAM.login"), "face", "children still cannot pick a profile"); assert.equal(await page.eval("FAM.faceConsent"), null);
  assert.deepEqual(errors, []);
});
