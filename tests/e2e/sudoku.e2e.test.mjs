// Sudoku Nhí inside the real hub: opens for the child, a puzzle is solved by tapping cells and keys, a mistake is
// caught, the summary reaches the hub, time-up pauses the game, and the quiet refresh returns every child's summary.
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
const G = expr => `(() => { try { return $("gameFrame").contentWindow.eval(${JSON.stringify(expr)}); } catch (e) { return null; } })()`;
async function snap(name) { mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }

before(async () => {
  if (skip) return;
  srv = await serve(0, { "/kana-nhi/": FAKE, "/vuong-quoc-co-nhi/": FAKE });
  br = await launch(); page = br.page;
  page.on(m => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); });
  await page.size(1280, 800);
  await Promise.race([page.goto("http://localhost:" + srv.address().port + "/nha-hoc-nhi/"), sleep(5000)]);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  /* a family from 0.2.0 (no Sudoku yet): the new game is switched on for the child once */
  await page.eval(`(async () => { localStorage.setItem("nhaHocNhi.v1", JSON.stringify({ v: 1, children: [{ id: "cBin", name: "Bin", av: "🦊", games: ["conhi"], limit: 30 }], pin: null }));
    await Family.setPin(FAM, "1357"); location.reload(); return 1; })()`).catch(() => {});
  await sleep(1500);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete' && FAM.children.length === 1");
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("an older family gets Sudoku Nhí switched on once; its tile is on the child's page", { skip }, async () => {
  assert.deepEqual(await page.eval("FAM.children[0].games"), ["conhi", "sudoku"]);
  assert.ok(await page.eval("FAM.knownGames.includes('sudoku')"));
  await page.eval("FAM.cur = 'cBin'; Screens.openKid(); 1");
  assert.equal(await page.eval("!!document.querySelector('#kidGames [data-game=sudoku]')"), true);
});

test("playing: level 1 for this child, a wrong value shakes and counts, the right ones solve it, stars and summary", { skip, timeout: 60000 }, async () => {
  await page.eval("document.querySelector('#kidGames [data-game=sudoku]').click(); 1");
  await until(G("typeof P !== 'undefined' && childId === 'cBin' && document.getElementById('home').classList.contains('on')"));
  assert.equal(await page.eval(G("kid().name")), "Bin");
  assert.equal(await page.eval(G("document.documentElement.classList.contains('in-hub')")), true);
  await page.eval(G("document.getElementById('goOn').click(); 1"));
  await until(G("document.getElementById('play').classList.contains('on') && P.size === 4"));
  await snap("s1-sudoku-4x4");
  /* one wrong value */
  await page.eval(G(`(() => { const i = P.puzzle.indexOf(0); document.querySelector('#board [data-i="' + i + '"]').click();
    const wrong = [1,2,3,4].find(v => v !== P.solution[i]); document.querySelector('#pad [data-v="' + wrong + '"]').click(); return 1; })()`));
  assert.equal(await page.eval(G("mistakes")), 1);
  assert.equal(await page.eval(G("!!document.querySelector('#board .bad')")), true);
  await sleep(800);
  /* then every empty cell right, by tapping */
  await page.eval(G(`(() => { P.puzzle.forEach((v, i) => { if (!v && grid[i] !== P.solution[i]) { document.querySelector('#board [data-i="' + i + '"]').click(); document.querySelector('#pad [data-v="' + P.solution[i] + '"]').click(); } }); return 1; })()`));
  await until(G("document.getElementById('done').classList.contains('on')"));
  assert.equal(await page.eval(G("document.getElementById('doneStars').textContent")), "⭐⭐☆");
  await snap("s2-sudoku-done");
  await until(`!!Family.summary(FAM, "sudoku", "cBin")`);
  assert.match(await page.eval(`Family.summary(FAM, "sudoku", "cBin").label`), /Qua 0\/10 cấp · 1 câu đố/);
  assert.match(await page.eval(`Family.summary(FAM, "sudoku", "cBin").next`), /4×4 Làm quen \(1\/3\)/);
});

test("9×9 renders with box lines, and time-up pauses the board", { skip }, async () => {
  await page.eval(G("start('9a'); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#board .cell').length")), 81);
  assert.equal(await page.eval(G("document.querySelectorAll('#board .cell.br').length")), 18);
  await snap("s3-sudoku-9x9");
  await page.eval("Play.timeUp(); 1");
  await until(G("paused && document.getElementById('paused').classList.contains('on')"));
  const before = await page.eval(G("grid.join()"));
  await page.eval(G("(() => { const i = P.puzzle.indexOf(0); sel = i; put(P.solution[i]); return 1; })()"));
  assert.equal(await page.eval(G("grid.join()")), before, "no moves while paused");
  await page.eval("Play.leave(); 1"); await until("on('kid')");
});

test("quiet refresh asks Sudoku Nhí for every child's summary too", { skip }, async () => {
  const res = await page.eval("Link.refreshOne(CATALOG.get('sudoku'))");
  assert.equal(res, 1);
  assert.deepEqual(errors, []);
});
