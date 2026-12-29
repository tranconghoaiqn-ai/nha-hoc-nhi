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
/* another copy of the app on this device (a browser tab next to the installed app) saved the family: take it over, else
   our older copy would write over it at the next save. The objects of the children stay the same ones, screens hold them. */
const onOther = [];
addEventListener("storage", e => {
  if (e.key !== KEY || !e.newValue) return;
  let f; try { f = Family.repair(JSON.parse(e.newValue)); } catch (x) { return; }
  const face = () => JSON.stringify([FAM.children, FAM.parents, FAM.pin, FAM.login, FAM.terms, FAM.ai]), before = face(), cur = FAM.cur;
  const keep = (now, old) => now.map(n => { const o = old.find(x => x.id === n.id); if (!o) return n; for (const k of Object.keys(o)) if (!(k in n)) delete o[k]; return Object.assign(o, n); });
  f.children = keep(f.children, FAM.children); f.parents = keep(f.parents, FAM.parents);
  f.cur = f.children.some(c => c.id === cur) ? cur : null;
  FAM = f; if (face() !== before) onOther.forEach(g => g());
});
/* reads a backup file without changing anything: throws when it is not one */
async function readBackup(file) { const d = JSON.parse(await file.text()); Family.fromBackup(d, null); return d; }
/* takes the file's children in place of this device's; this device's PIN stays, an old PIN in the file may be forgotten */
function useBackup(d) {
  const play = d.play; delete d.play;
  FAM = Family.fromBackup(d, FAM.pin); PlayData.restore(gameStore, FAM.children.map(c => c.id), play); save();
}
