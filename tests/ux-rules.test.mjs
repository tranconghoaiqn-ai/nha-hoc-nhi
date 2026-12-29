// Rules a machine can hold for us, read from the source (see BO-KIEM-TRA.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const APP = fileURLToPath(new URL("../app/", import.meta.url));
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return n === "vendor" ? [] : statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(APP).filter(p => /\.(js|html|css)$/.test(p)).map(p => ({ p: p.slice(APP.length).replaceAll("\\", "/"), s: readFileSync(p, "utf8") }));
const code = s => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
const lines = (re, list = files) => list.flatMap(f => code(f.s).split("\n").flatMap(l => re.test(l) ? [f.p + ": " + l.trim().slice(0, 120)] : []));
const hub = files.find(f => f.p === "index.html").s;

test("no browser alert/confirm/prompt boxes (they block the page and cannot be styled for children)", () => {
  assert.deepEqual(lines(/(^|[^.\w$])window\.(alert|confirm|prompt)\s*\(|(^|[^.\w$])(alert|prompt)\s*\(/), []);
});
test("no regex lookbehind: an older Safari refuses the whole file", () => { assert.deepEqual(lines(/\(\?<[=!]/, files.filter(f => f.p.endsWith(".js"))), []); });
test("no secret key in the app: everyone can read these files", () => { assert.deepEqual(lines(/sk-ant-[\w-]{10,}|sb_secret_|service_role|eyJ[\w-]{30,}\./), []); });
test("every overlay of the hub has a way out: a close button known to nav.js (Back and Esc press it)", () => {
  const nav = files.find(f => f.p === "js/game/nav.js").s, known = Object.fromEntries([...nav.match(/CLOSE = \{([^}]*)\}/)[1].matchAll(/(\w+): "(\w+)"/g)].map(m => [m[1], m[2]]));
  const overlays = [...hub.matchAll(/<div id="(\w+)" class="overlay"/g)].map(m => m[1]);
  assert.ok(overlays.length >= 8);
  assert.deepEqual(overlays.filter(o => !known[o]), []);
  for (const b of Object.values(known)) assert.ok(hub.includes(`id="${b}"`), "no such button: " + b);
});
test("a message that sends the parent to a tab names a tab that exists", () => {
  const tabs = [...hub.matchAll(/data-tab="\w+"[^>]*>([^<]+)</g)].map(m => m[1]);
  assert.ok(tabs.includes("Tài khoản"));
  const bad = files.filter(f => !f.p.startsWith("games/")).flatMap(f => [...f.s.matchAll(/thẻ (Tổng quan|Theo trò chơi|[A-ZĐ][\p{L}]+(?: [\p{Ll}]+)?)/gu)].filter(m => !tabs.some(t => m[1].startsWith(t) || t.startsWith(m[1]))).map(m => f.p + ": " + m[0]));
  assert.deepEqual(bad, []);
  /* signing in, the AI switch and the privacy tick are on "Tài khoản", not under "Cài đặt" */
  assert.deepEqual(lines(/Cài đặt →? ?(Tài khoản|đăng nhập|và bật Cú|Quyền riêng tư)|Nhà Học Nhí → Cài đặt/), []);
});
