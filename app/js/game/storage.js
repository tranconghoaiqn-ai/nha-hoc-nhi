"use strict";
/* The family record lives in this browser (localStorage); with sync on (sync.js) it also goes to the family account. */
const KEY = "nhaHocNhi.v1";
let FAM = Family.newFamily();
function load() { try { FAM = Family.repair(JSON.parse(localStorage.getItem(KEY))); } catch (e) { FAM = Family.newFamily(); } }
function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(FAM)); } catch (e) { toast("Không lưu được trên máy này."); } }
function save() { saveLocal(); if (typeof Sync !== "undefined") Sync.soon(); }
const kid = () => Family.child(FAM, FAM.cur);
function exportBackup() {
  const blob = new Blob([JSON.stringify(FAM, null, 1)], { type: "application/json" });
  const a = el("a"); a.href = URL.createObjectURL(blob); a.download = "nha-hoc-nhi-" + Family.dayKey() + ".json"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function importBackup(file) {
  FAM = Family.fromBackup(JSON.parse(await file.text()), FAM.pin); save();
}
