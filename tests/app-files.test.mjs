// The installable app: manifest, icons, every script the page loads, and the offline file list in sw.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { APP } from "./helpers.mjs";
import { appFiles, buildId, precacheList } from "../tools/stamp.mjs";

const html = readFileSync(APP + "index.html", "utf8");
test("every file the page links to exists", () => {
  const refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1]);
  assert.ok(refs.length > 12);
  for (const r of refs) assert.ok(existsSync(APP + r), "missing " + r);
});
test("the page loads no code or fonts from other sites, so it works offline", () => {
  assert.doesNotMatch(html, /src="https?:|<link[^>]+href="https?:/);
});
test("manifest is installable: name, start url, standalone, 192 and 512 icons, maskable", () => {
  const m = JSON.parse(readFileSync(APP + "manifest.webmanifest", "utf8"));
  assert.ok(m.name && m.short_name && m.start_url);
  assert.ok(["fullscreen", "standalone"].includes(m.display));
  assert.ok(m.icons.some(i => i.purpose === "maskable"));
  for (const i of m.icons) {
    const png = readFileSync(APP + i.src);
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), i.sizes, i.src);
  }
});
test("sw.js lists every app file and the build id is current (run: node tools/stamp.mjs)", () => {
  const sw = readFileSync(APP + "sw.js", "utf8");
  assert.deepEqual(JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1]), precacheList());
  const build = sw.match(/const BUILD = "([^"]*)";/)[1];
  assert.equal(build, buildId(), "files changed since the last stamp");
  assert.match(readFileSync(APP + "js/config.js", "utf8"), new RegExp('build: "' + build + '"'));
});
test("the hub's service worker leaves the games' folders alone", () => {
  assert.match(readFileSync(APP + "sw.js", "utf8"), /registration\.scope/);
});
test("scripts load in order and every script is loaded", () => {
  const order = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  const pos = f => order.indexOf(f);
  assert.ok(pos("js/core/family.js") < pos("js/game/storage.js") && pos("js/game/link.js") < pos("js/game/play.js") && pos("js/game/pinpad.js") < pos("js/game/play.js"));
  assert.equal(order[order.length - 1], "js/game/start.js");
  for (const f of appFiles().filter(f => f.startsWith("js/") && f.endsWith(".js"))) assert.ok(order.includes(f), f + " is not loaded by index.html");
});
test("no secret key is shipped", () => {
  for (const f of appFiles().filter(f => f.endsWith(".js") && !f.includes("vendor/"))) assert.doesNotMatch(readFileSync(APP + f, "utf8"), /sk-ant-|service_role|sb_secret_/i, f);
});
