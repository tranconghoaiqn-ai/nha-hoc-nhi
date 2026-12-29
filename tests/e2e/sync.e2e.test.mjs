// Sync of the family record between devices, in the real hub with a stand-in for the Supabase table hub_family
// (same calls: select data,rev / rpc hub_family_save with rev check / delete). The "other device" writes the cloud row directly.
// Covers: a new device joining from the first screen, changes going up, another device's changes coming down and merging,
// a save that loses the race, faces never in the cloud, the settings switch and status, and deleting the cloud copy.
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
const cloud = expr => page.eval(`(() => { const r = window.__cloud.row; return ${expr}; })()`);

/* the stand-in cloud and a signed-in parent; the cloud already holds the family made on the tablet */
const FAKE_CLOUD = `(async () => {
  window.__cloud = { row: null, lose: 0, err: null, saves: 0 };
  const cp = o => JSON.parse(JSON.stringify(o));
  const client = {
    from: () => ({
      select: () => ({ maybeSingle: async () => __cloud.err ? { data: null, error: { message: __cloud.err } } : { data: __cloud.row && cp(__cloud.row), error: null } }),
      delete: () => ({ eq: async () => { __cloud.row = null; return { error: null }; } }) }),
    rpc: async (fn, a) => {
      if (__cloud.lose) { __cloud.lose--; __cloud.row.rev++; return { data: -1, error: null }; }
      const r = __cloud.row;
      if (a.p_rev ? !r || r.rev !== a.p_rev : r) return { data: -1, error: null };
      __cloud.saves++; __cloud.row = { data: cp(a.p_data), rev: (r ? r.rev : 0) + 1 }; return { data: __cloud.row.rev, error: null };
    } };
  Account.client = () => client;
  Object.defineProperty(Account, "user", { get: () => ({ id: "u-family", email: "giadinh@example.com" }), configurable: true });
  const f = Family.newFamily(); await Family.setPin(f, "1357"); Family.agree(f);
  const bin = Family.addChild(f, { name: "Bin", games: ["sudoku"], age: 6 }); Family.addChild(f, { name: "Na", games: ["sudoku"], age: 8 });
  Family.putSummary(f, "sudoku", { childId: bin.id, label: "Cấp 2", done: 2, total: 10 });
  __cloud.row = { data: Family.forCloud(f), rev: 3 };
  return 1; })()`;

before(async () => {
  if (skip) return;
  srv = await serve(0, { "/kana-nhi/": FAKE, "/vuong-quoc-co-nhi/": FAKE });
  br = await launch(); page = br.page;
  page.on(m => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); });
  await page.size(1280, 800);
  await Promise.race([page.goto("http://localhost:" + srv.address().port + "/nha-hoc-nhi/"), sleep(5000)]);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  await page.eval(FAKE_CLOUD);
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("a new device: sign in on the first screen and the children, PIN and settings come from the cloud", { skip }, async () => {
  /* the first screen asks first; this browser is already signed in (as by Cờ Nhí): one button brings the family */
  assert.equal(await page.eval("on('welcome') && !$('welcomeChoose').hidden && $('welcomeJoin').hidden && $('welcomePin').hidden"), true);
  await snap("s0-welcome-choose");
  await page.eval("$('wcJoin').click(); 1");
  await until("!$('welcomeJoin').hidden && !$('joinSigned').hidden");
  assert.match(await page.eval("$('joinWho').textContent"), /giadinh@example.com/);
  await snap("s1-welcome-join");
  await page.eval("$('joinFetch').click(); 1");
  await until("on('who')");
  assert.deepEqual(await page.eval("FAM.children.map(c => c.name)"), ["Bin", "Na"]);
  assert.equal(await page.eval("Family.checkPin(FAM, '1357')"), true);
  assert.equal(await page.eval("Family.agreed(FAM) && Sync.enabled()"), true);
  assert.equal(await page.eval("FAM.children.every(c => c.faceAt === 0)"), true, "no faces came with the record");
  assert.equal(await cloud("r.data.children.length"), 2);
});

test("changes here go up (without faces); another device's changes come down and merge with them", { skip }, async () => {
  const bin = await page.eval("FAM.children[0].id"), na = await page.eval("FAM.children[1].id");
  /* this device: Bin plays 10 minutes and has a face here; Sudoku reports level 3 */
  await page.eval(`(() => { Family.addUsage(FAM, "${bin}", 600); FAM.children[0].faceAt = Date.now(); FAM.faceConsent = { at: Date.now() };
    Family.putSummary(FAM, "sudoku", { childId: "${bin}", label: "Cấp 3", done: 3, total: 10 }); save(); return 1; })()`);
  await until(`window.__cloud.row.data.summaries.sudoku["${bin}"].label === "Cấp 3"`, 10000);
  assert.equal(await cloud(`r.data.usage["${bin}"]["${await page.eval("Family.dayKey()")}"]`), 600);
  assert.equal(await cloud("JSON.stringify(r.data).includes('faceAt') || JSON.stringify(r.data).includes('faceConsent')"), false, "faces stay on the device");
  /* the phone: Na's limit becomes 60 minutes and a child Kem is added */
  await page.eval(`(() => { const d = __cloud.row.data; d.children.find(c => c.id === "${na}").limit = 60;
    d.children.push({ id: "cKem", name: "Kem", av: "🐼", games: [], limit: 30, age: 4, kidPin: null, created: Date.now() }); __cloud.row.rev++; return 1; })()`);
  /* meanwhile this device changes Bin's age, not yet saved up */
  await page.eval(`(() => { Family.updateChild(FAM, "${bin}", { age: 7 }); saveLocal(); return 1; })()`);
  assert.equal(await page.eval("Sync.now()"), true);
  assert.deepEqual(await page.eval("FAM.children.map(c => c.name)"), ["Bin", "Na", "Kem"]);
  assert.equal(await page.eval(`Family.child(FAM, "${na}").limit`), 60);
  assert.equal(await page.eval(`Family.child(FAM, "${bin}").age`), 7);
  assert.ok(await page.eval(`Family.child(FAM, "${bin}").faceAt > 0`), "Bin's face is still known here");
  assert.equal(await cloud(`r.data.children.find(c => c.id === "${bin}").age`), 7);
  assert.equal(await cloud("r.data.children.length"), 3);
});

test("a save that loses the race reads again and merges; a missing table says what to do", { skip }, async () => {
  const bin = await page.eval("FAM.children[0].id");
  await page.eval(`(() => { __cloud.lose = 1; Family.logIn(FAM, "${bin}", "parent"); saveLocal(); return 1; })()`);
  assert.equal(await page.eval("Sync.now()"), true);
  assert.equal(await cloud(`r.data.log.some(e => e.child === "${bin}" && e.how === "parent")`), true);
  await page.eval("__cloud.err = 'relation \"public.hub_family\" does not exist'; 1");
  assert.equal(await page.eval("Sync.now()"), false);
  assert.match(await page.eval("Sync.status()"), /SQL/);
  await page.eval("__cloud.err = null; 1");
  assert.equal(await page.eval("Sync.now()"), true);
});

test("what a child learnt in a game travels: the other device's stars come into Sudoku here, ours go up", { skip }, async () => {
  const bin = await page.eval("FAM.children[0].id");
  await page.eval(`(() => { localStorage.setItem("sudokuNhi.v1", JSON.stringify({ v: 1, kids: { "${bin}": { name: "Bin", stars: 4, levels: {}, best: {}, days: {} } } }));
    __cloud.row.data.play = { "co-vay": { "${bin}": { stars: 7, lessons: { a: { stars: 3 } } } } }; __cloud.row.rev++; return 1; })()`);
  assert.equal(await page.eval("Sync.now()"), true);
  assert.equal(await cloud(`r.data.play.sudoku["${bin}"].stars`), 4);
  assert.equal(await cloud(`r.data.play["co-vay"]["${bin}"].stars`), 7);
  assert.equal(await page.eval(`JSON.parse(localStorage.getItem("coVayNhi.v1")).kids["${bin}"].stars`), 7);
  assert.equal(await page.eval("FAM.play === undefined"), true, "the hub's own record stays small");
  const saves = await page.eval("__cloud.saves");
  await page.eval("Sync.now()"); assert.equal(await page.eval("__cloud.saves"), saves, "nothing new: nothing is written");
  /* the backup file carries it too */
  assert.equal(await page.eval(`(async () => { const t = JSON.stringify(Object.assign({}, FAM, { play: PlayData.backup(gameStore, ["${bin}"]) })); localStorage.removeItem("coVayNhi.v1");
    useBackup(await readBackup({ text: async () => t })); return JSON.parse(localStorage.getItem("coVayNhi.v1")).kids["${bin}"].stars === 7 && FAM.play === undefined; })()`), true);
});

test("settings: the switch, the status, and deleting the cloud copy keeps the children here", { skip }, async () => {
  await page.eval("Parent.open(); 1"); await pin("1357");
  await until("on('parent')"); await page.eval("Parent.setTab('account'); 1");
  assert.equal(await page.eval("!$('syncBox').hidden && $('syncOn').checked"), true);
  assert.match(await page.eval("$('syncNote').textContent"), /Đã đồng bộ lúc/);
  await page.eval("$('syncBox').scrollIntoView({ block: 'center' }); 1");
  await snap("s2-settings-sync");
  /* the phone renames Kem: the open settings tab redraws, the overview shows it */
  await page.eval(`(() => { __cloud.row.data.children.find(c => c.id === "cKem").name = "Kem Kem"; __cloud.row.rev++; return 1; })()`);
  await page.eval("$('syncNow').click(); 1");
  await until("FAM.children.some(c => c.name === 'Kem Kem')");
  await page.eval("Parent.setTab('overview'); 1");
  assert.match(await page.eval("$('ovKids').textContent"), /Kem Kem/);
  await page.eval("Parent.setTab('account'); $('syncWipe').click(); $('syncWipe').click(); 1");
  await until("window.__cloud.row === null && !Sync.enabled()");
  assert.equal(await page.eval("FAM.children.length"), 3);
  assert.equal(await page.eval("$('syncOn').checked"), false);
  /* off: changes stay here */
  await page.eval("FAM.ai = false; save(); 1"); await sleep(4500);
  assert.equal(await page.eval("window.__cloud.row"), null);
});

test("no page errors", { skip }, () => { assert.deepEqual(errors, []); });
