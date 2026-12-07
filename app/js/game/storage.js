"use strict";
/* The family record lives in this browser (localStorage). Cloud sync comes in a later version. */
const KEY = "nhaHocNhi.v1";
let FAM = Family.newFamily();
function load() { try { FAM = Family.repair(JSON.parse(localStorage.getItem(KEY))); } catch (e) { FAM = Family.newFamily(); } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(FAM)); } catch (e) { toast("Không lưu được trên máy này."); } }
const kid = () => Family.child(FAM, FAM.cur);
function exportBackup() {
  const blob = new Blob([JSON.stringify(FAM, null, 1)], { type: "application/json" });
  const a = el("a"); a.href = URL.createObjectURL(blob); a.download = "nha-hoc-nhi-" + Family.dayKey() + ".json"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function importBackup(file) {
  const d = JSON.parse(await file.text());
  if (!d || !Array.isArray(d.children)) throw new Error("not a backup");
  const pin = FAM.pin; FAM = Family.repair(d); if (!FAM.pin) FAM.pin = pin; save();
}
