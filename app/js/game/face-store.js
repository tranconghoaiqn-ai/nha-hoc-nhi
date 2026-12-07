"use strict";
/* Where the face numbers live: IndexedDB on this device only, encrypted with an AES-GCM key that the browser
   created as non-extractable, so the key itself can never be read out, copied, backed up or synced.
   Not in localStorage, not in the backup file, never sent anywhere. Removing a child or "Xoá mọi khuôn mặt" deletes them. */
const FaceStore = (() => {
  const DB = "nhaHocNhi-face", VER = 1;
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains("key")) d.createObjectStore("key"); if (!d.objectStoreNames.contains("faces")) d.createObjectStore("faces"); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    const d = await db();
    return new Promise((res, rej) => { const t = d.transaction(store, mode), s = t.objectStore(store); const out = fn(s); t.oncomplete = () => res(out && "result" in out ? out.result : out); t.onerror = () => rej(t.error); });
  }
  let keyp = null;
  function key() {
    if (keyp) return keyp;
    keyp = (async () => {
      let k = await tx("key", "readonly", s => s.get("k"));
      if (!k) { k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); await tx("key", "readwrite", s => s.put(k, "k")); }
      return k;
    })();
    return keyp;
  }
  async function put(childId, samples) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = new TextEncoder().encode(JSON.stringify(samples));
    const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), plain);
    await tx("faces", "readwrite", s => s.put({ iv, data, at: Date.now() }, childId));
  }
  async function get(childId) {
    const row = await tx("faces", "readonly", s => s.get(childId));
    if (!row) return null;
    try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: row.iv }, await key(), row.data))); } catch (e) { return null; }
  }
  /* every enrolled child that still exists: { childId: [descriptor, ...] } */
  async function all(ids) {
    const keys = await tx("faces", "readonly", s => s.getAllKeys());
    const out = {};
    for (const id of keys) { if (ids && !ids.includes(id)) continue; const v = await get(id); if (v && v.length) out[id] = v; }
    return out;
  }
  async function remove(childId) { await tx("faces", "readwrite", s => s.delete(childId)); }
  /* forget every face and the key (a new key is made next time) */
  async function wipe() { await tx("faces", "readwrite", s => s.clear()); await tx("key", "readwrite", s => s.clear()); keyp = null; }
  async function ids() { return tx("faces", "readonly", s => s.getAllKeys()); }
  return { put, get, all, remove, wipe, ids };
})();
