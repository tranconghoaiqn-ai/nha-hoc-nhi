"use strict";
/* The family record lives in this browser (localStorage); with sync on (sync.js) it also goes to the family account. */
const KEY = "nhaHocNhi.v1";
let FAM = Family.newFamily();
function load() { try { FAM = Family.repair(JSON.parse(localStorage.getItem(KEY))); } catch (e) { FAM = Family.newFamily(); } }
function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(FAM)); } catch (e) { toast("Không lưu được trên máy này."); } }
function save() { saveLocal(); if (typeof Sync !== "undefined") Sync.soon(); }
/* the clock of a running game: kept here at once, sent to the other devices about once a minute */
function saveTick() { saveLocal(); if (typeof Sync !== "undefined") Sync.soon(60000); }
const kid = () => Family.child(FAM, FAM.cur);
/* the games' own storage (same site), read and written by core/play-data.js */
const gameStore = { get: k => localStorage.getItem(k), set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } } };
function exportBackup() {
  const blob = new Blob([JSON.stringify(Object.assign({}, FAM, { play: PlayData.backup(gameStore, FAM.children.map(c => c.id)) }), null, 1)], { type: "application/json" });
  const a = el("a"); a.href = URL.createObjectURL(blob); a.download = "nha-hoc-nhi-" + Family.dayKey() + ".json"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function importBackup(file) {
  const d = JSON.parse(await file.text()), play = d && d.play; if (d) delete d.play;
  FAM = Family.fromBackup(d, FAM.pin); PlayData.restore(gameStore, FAM.children.map(c => c.id), play); save();
}
