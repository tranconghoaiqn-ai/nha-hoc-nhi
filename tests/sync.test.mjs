// Sync between devices: the three-way merge of two copies of the family record (Family.merge) and what goes to the cloud.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Family } from "./helpers.mjs";

const T = new Date(2026, 11, 10, 9, 0).getTime();
const day = Family.dayKey(T);
const copy = o => JSON.parse(JSON.stringify(o));
/* a family on the tablet, already synced once: base = what the cloud holds */
async function synced() {
  const f = Family.newFamily(); await Family.setPin(f, "1357"); Family.agree(f, T);
  const bin = Family.addChild(f, { name: "Bin", games: ["sudoku"], age: 6 }, T);
  const na = Family.addChild(f, { name: "Na", games: ["sudoku"] }, T + 1);
  bin.faceAt = T; f.faceConsent = { at: T }; f.cur = bin.id;
  Family.addUsage(f, bin.id, 600, T);
  const base = Family.forCloud(f);
  return { f, base, bin: bin.id, na: na.id };
}

test("what goes to the cloud: no faces, no face consent, no child on screen", async () => {
  const { f, base } = await synced();
  assert.equal(base.cur, undefined); assert.equal(base.faceConsent, undefined);
  assert.ok(base.children.every(c => !("faceAt" in c)));
  assert.ok(f.children[0].faceAt, "the local record is untouched");
  assert.ok(base.pin && base.pin.hash, "the PIN travels, hashed");
});

test("changes on two devices both survive; faces and the child on screen stay local", async () => {
  const { f, base, bin, na } = await synced();
  const phone = copy(base);
  /* tablet: Bin plays 5 more minutes, Sudoku sends a summary */
  Family.addUsage(f, bin, 300, T + 1000);
  Family.putSummary(f, "sudoku", { childId: bin, label: "Cấp 3", done: 3, total: 10 }, T + 2000);
  /* phone: the parent changes Na's limit and adds a third child */
  Family.updateChild(phone, na, { limit: 60 });
  const kem = Family.addChild(phone, { name: "Kem" }, T + 3000);
  const { fam, remap } = Family.merge(f, phone, base);
  assert.deepEqual(remap, {});
  assert.deepEqual(fam.children.map(c => c.name), ["Bin", "Na", "Kem"]);
  assert.equal(Family.child(fam, na).limit, 60);
  assert.equal(Family.child(fam, bin).faceAt, T, "Bin's face stays known on the tablet");
  assert.equal(Family.child(fam, kem.id).faceAt, 0);
  assert.equal(fam.usage[bin][day], 900);
  assert.equal(Family.summary(fam, "sudoku", bin).label, "Cấp 3");
  assert.equal(fam.cur, bin); assert.ok(fam.faceConsent);
});

test("play time on two devices the same day adds up", async () => {
  const { f, base, bin } = await synced();
  const phone = copy(base);
  Family.addUsage(f, bin, 120, T + 1000);      // tablet 600 → 720
  Family.addUsage(phone, bin, 300, T + 1000);  // phone  600 → 900
  assert.equal(Family.merge(f, phone, base).fam.usage[bin][day], 600 + 120 + 300);
  /* and merging again with the result as base changes nothing */
  const m = Family.merge(f, phone, base).fam, again = Family.merge(m, Family.forCloud(m), Family.forCloud(m)).fam;
  assert.equal(again.usage[bin][day], 1020);
});

test("a child deleted on one device is gone, unless the other device changed that child since", async () => {
  const { f, base, bin, na } = await synced();
  const phone = copy(base);
  Family.removeChild(phone, na);
  let m = Family.merge(f, phone, base).fam;
  assert.deepEqual(m.children.map(c => c.id), [bin]);
  assert.equal(Family.summary(m, "sudoku", na), null);
  Family.updateChild(f, na, { age: 7 });
  m = Family.merge(f, phone, base).fam;
  assert.ok(Family.child(m, na), "changed here since: kept");
});

test("when both devices change the same thing, this device wins; a PIN changed elsewhere arrives", async () => {
  const { f, base, bin } = await synced();
  const phone = copy(base);
  Family.updateChild(f, bin, { limit: 45 }); Family.updateChild(phone, bin, { limit: 15 });
  await Family.setPin(phone, "2468"); phone.login = "tap";
  const m = Family.merge(f, phone, base).fam;
  assert.equal(Family.child(m, bin).limit, 45);
  assert.equal(await Family.checkPin(m, "2468"), true); assert.equal(m.login, "tap");
});

test("a new device joining: the cloud's family wins, and a same-named child made here becomes that child", async () => {
  const { base, bin } = await synced();
  const fresh = Family.newFamily(); await Family.setPin(fresh, "0000");
  const b2 = Family.addChild(fresh, { name: "bin" }, T + 5000); b2.faceAt = T + 5000;
  Family.addUsage(fresh, b2.id, 60, T + 5000);
  const { fam, remap } = Family.merge(fresh, base, null);
  assert.deepEqual(remap, { [b2.id]: bin });
  assert.equal(fam.children.length, 2);
  assert.equal(Family.child(fam, bin).age, 6, "the cloud's record of Bin");
  assert.equal(Family.child(fam, bin).faceAt, T + 5000, "the face learnt here follows to Bin's id");
  assert.equal(fam.usage[bin][day], 660);
  assert.equal(await Family.checkPin(fam, "1357"), true, "the family's PIN, not the one typed on the new device");
  assert.ok(Family.agreed(fam));
});

test("logs merge once each, newest 100; parents' names travel but their faces do not", async () => {
  const { f, base, bin } = await synced();
  const phone = copy(base);
  Family.logIn(f, bin, "face", T + 10); Family.logIn(phone, bin, "parent", T + 20);
  const p = Family.addParent(phone, "Mẹ"); p.faceAt = T;
  const m = Family.merge(f, phone, base).fam;
  assert.deepEqual(m.log.map(e => e.how), ["face", "parent"]);
  assert.deepEqual(m.parents, [{ id: "parent:1", name: "Mẹ", faceAt: 0 }], "Mẹ's face was taught on the phone, not here");
  assert.equal(Family.merge(f, null, base).fam.children.length, 2, "no cloud copy: keep this device's");
});

test("the first sync against an empty record in the cloud keeps this device's PIN and settings", async () => {
  const { f } = await synced(); f.login = "tap";
  const other = Family.newFamily(); await Family.setPin(other, "9999");
  const m = Family.merge(f, Family.forCloud(other), null).fam;
  assert.equal(await Family.checkPin(m, "1357"), true); assert.equal(m.login, "tap"); assert.equal(m.children.length, 2);
});
