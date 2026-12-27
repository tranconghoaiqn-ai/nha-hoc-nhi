"use strict";
/* The song and lesson book: turning a learner's own spreadsheet of songs and lesson links into items, merging,
   searching, and reading links (YouTube ids, which site a link goes to). No DOM. */
const GSongbook = (() => {
  const STATUS = [
    { id: "want", name: "Muốn học" }, { id: "can", name: "Có thể học" }, { id: "ok", name: "Tạm ổn" }, { id: "known", name: "Thuộc" }
  ];
  const RANK = { want: 0, can: 1, ok: 2, known: 3 };
  const STYLE_NAMES = ["Ballad", "Slow rock", "Bolero", "Valse", "Bossa nova", "Rumba", "Fox", "Disco", "Cha cha cha", "Tango", "Blues", "Solo", "Vòng hợp âm"];
  /* sheet name -> style, by its letters only (Slowrock, slow rock, BOSSANOVA ...) */
  const squash = s => String(s || "").normalize("NFC").toLowerCase().replace(/[^a-zà-ỹđ0-9]/g, "");
  const BY_SQUASH = Object.fromEntries(STYLE_NAMES.map(n => [squash(n), n]));
  const styleOfSheet = n => BY_SQUASH[squash(n)] || null;
  const norm = s => String(s || "").normalize("NFC").replace(/\s+/g, " ").trim();
  const key = s => norm(s).toLowerCase().replace(/[.,;:!?"“”'’()\-–]+$/g, "").trim();
  const LESSON = /^(học|cách|mẹo|intro|outro|âm giai|xác định|dạng hình|pentatonic|tập|dò tone|palm|hợp âm|gõ|rải|quạt|nhịp|đi bass|lý thuyết|nâng cao|vòng|hình thể|note|phách|solo|chân tình solo)/i;
  const isUrl = v => typeof v === "string" && /^https?:\/\//i.test(v.trim());

  function youtubeId(url) {
    const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
    return m ? m[1] : null;
  }
  function site(url) {
    let h = ""; try { h = new URL(url).hostname.replace(/^www\.|^m\./, ""); } catch (e) { return "Link"; }
    if (youtubeId(url)) return "YouTube";
    if (/youtube\.com|youtu\.be/.test(h)) return "YouTube";
    if (/facebook\.com|fb\.watch/.test(h)) return "Facebook";
    if (/hopamchuan/.test(h)) return "Hợp âm chuẩn";
    if (/hopamviet/.test(h)) return "Hợp âm Việt";
    if (/tuner\.vn/.test(h)) return "tuner.vn";
    if (/docs\.google/.test(h)) return "Google Docs";
    return h;
  }
  const STYLE_WORDS = [[/slow ?rock/i, "Slow rock"], [/bolero/i, "Bolero"], [/ballad/i, "Ballad"], [/valse|van-?xơ/i, "Valse"], [/rumba/i, "Rumba"], [/bossa/i, "Bossa nova"], [/\bfox\b/i, "Fox"], [/\bsolo\b/i, "Solo"]];

  let seq = 0;
  const newId = () => "i" + Date.now().toString(36) + (seq++).toString(36);
  function item(o) {
    return Object.assign({ id: newId(), kind: "song", title: "", styles: [], status: "want", links: [], notes: "", sheet: "", shift: 0, capo: 0, from: "me", added: Date.now() }, o);
  }

  /* one spreadsheet row -> { title, links, notes } (cells: strings, numbers, or { text, link }) */
  function readRow(cells) {
    const links = [], words = [];
    for (const c of cells) {
      if (c == null) continue;
      if (typeof c === "object") { if (c.link) links.push(c.link); if (c.text != null && !isUrl(String(c.text))) words.push(norm(c.text)); continue; }
      if (typeof c !== "string") continue;
      if (isUrl(c)) links.push(c.trim()); else if (norm(c)) words.push(norm(c));
    }
    const ti = words.findIndex(w => /[a-zà-ỹđ]{2}/i.test(w));
    if (ti < 0) return null;
    const title = words[ti];
    return { title, links, notes: words.filter((w, i) => i !== ti).join(" · ") };
  }

  /* the learner's workbook -> items. Style sheets give their style; "Ok ..." sheets with "Tạm ổn" / "Có thể học"
     columns give the status; a chord-loop sheet becomes one note. */
  function fromWorkbook(book) {
    const out = [];
    for (const sh of book.sheets) {
      const st = styleOfSheet(sh.name), rows = sh.rows;
      if (st === "Vòng hợp âm") {
        const lines = rows.map(r => r.filter(c => typeof c === "string").map(c => norm(c)).filter(Boolean).join("  ")).filter(l => l.length > 1);
        if (lines.length) out.push(item({ kind: "lesson", title: "Vòng hợp âm (ghi chú)", styles: [st], notes: lines.join("\n"), from: "xlsx" }));
        continue;
      }
      /* status columns: a header cell "Tạm ổn" / "Có thể học" starts a block that runs to the next header */
      let blocks = null;
      for (const r of rows.slice(0, 3)) {
        const hs = r.map((c, i) => typeof c === "string" && /^(tạm ổn|có thể học|thuộc|muốn học)$/i.test(norm(c)) ? i : -1).filter(i => i >= 0);
        if (hs.length) { blocks = hs.map((s, k) => ({ from: s, to: k + 1 < hs.length ? hs[k + 1] : Infinity, status: /tạm/i.test(r[s]) ? "ok" : /có thể/i.test(r[s]) ? "can" : /thuộc/i.test(r[s]) ? "known" : "want" })); blocks[0].from = 0; break; }
      }
      for (const r of rows) {
        const parts = blocks ? blocks.map(b => ({ cells: r.slice(b.from, b.to === Infinity ? undefined : b.to), status: b.status })) : [{ cells: r, status: "want" }];
        for (const p of parts) {
          const x = readRow(p.cells); if (!x) continue;
          if (blocks && /^(tạm ổn|có thể học|thuộc|muốn học)$/i.test(x.title)) continue;
          if (!x.links.length && ((x.title.length <= 3 && !x.notes) || [x.title].concat(x.notes.split(" · ")).every(w => /^cách \d+$/i.test(w)))) continue;
          const styles = st ? [st] : STYLE_WORDS.filter(([re]) => re.test(x.title)).map(([, n]) => n);
          const kind = st === "Solo" || LESSON.test(x.title) || / (solo|solo tab|intro)$/i.test(x.title) ? "lesson" : "song";
          /* "Quạt", "Nhịp", "Intro Am" on a style sheet are that style's: say so, and keep them apart from other sheets' */
          const title = kind === "lesson" && st && st !== "Solo" && !squash(x.title).includes(squash(st)) ? st + ": " + x.title : x.title;
          out.push(item({ kind, title, styles, status: p.status, links: x.links, notes: x.notes, from: "xlsx" }));
        }
      }
    }
    return merge([], out).items;
  }

  /* add `incoming` to `items`: same title (and kind) = one item; links, styles and notes are joined, the higher
     status wins, the learner's own sheet and settings are never replaced. Returns { items, added, updated }. */
  function merge(items, incoming) {
    const list = items.map(i => Object.assign({}, i, { links: i.links.slice(), styles: i.styles.slice() }));
    const idx = new Map(list.map(i => [i.kind + "|" + key(i.title), i]));
    let added = 0, updated = 0;
    for (const n of incoming) {
      const k = n.kind + "|" + key(n.title), cur = idx.get(k);
      if (!cur) { const c = Object.assign({}, n, { links: [...new Set(n.links)], styles: [...new Set(n.styles)] }); list.push(c); idx.set(k, c); added++; continue; }
      const before = JSON.stringify([cur.links, cur.styles, cur.status, cur.notes]);
      cur.links = [...new Set(cur.links.concat(n.links))];
      cur.styles = [...new Set(cur.styles.concat(n.styles))];
      if (RANK[n.status] > RANK[cur.status]) cur.status = n.status;
      if (n.notes && !cur.notes.includes(n.notes)) cur.notes = cur.notes ? cur.notes + "\n" + n.notes : n.notes;
      if (JSON.stringify([cur.links, cur.styles, cur.status, cur.notes]) !== before) updated++;
    }
    return { items: list, added, updated };
  }

  /* search + filters; songs before lessons, then by status (learning ones first), then title */
  const fold = s => norm(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
  function filter(items, { q = "", kind = "", style = "", status = "" } = {}) {
    const words = fold(q).split(" ").filter(Boolean);
    const order = { can: 0, want: 1, ok: 2, known: 3 };
    return items.filter(i => (!kind || i.kind === kind) && (!style || i.styles.includes(style)) && (!status || i.status === status) &&
      words.every(w => fold(i.title + " " + i.notes + " " + i.styles.join(" ")).includes(w)))
      .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "song" ? -1 : 1) || order[a.status] - order[b.status] || a.title.localeCompare(b.title, "vi"));
  }
  const counts = items => ({ songs: items.filter(i => i.kind === "song").length, lessons: items.filter(i => i.kind === "lesson").length, links: items.reduce((n, i) => n + i.links.length, 0) });
  /* 0.25: one song as a file (.json) kept on the learner's own device: to move a song between a phone and a laptop,
     or to open a song someone prepared (chords, tab, tempo, links). Only these fields go in and come out. */
  const FILE_KEYS = { title: "s", kind: "s", status: "s", notes: "s", sheet: "s", tab: "s", chordLen: "s", styles: "a", links: "a", bpm: "n", capo: "n", shift: "n", tabSub: "n", tabBpm: "n" };
  function toFile(i) {
    const song = {};
    for (const k in FILE_KEYS) if (i[k] != null && i[k] !== "" && !(Array.isArray(i[k]) && !i[k].length)) song[k] = i[k];
    if (i.accomp && i.accomp.verse && i.accomp.chorus) song.accomp = i.accomp;
    return { app: "guitar-ai-tutor", kind: "song-file", v: 1, song };
  }
  function fromFile(o) {
    const x = o && o.kind === "song-file" && o.song; if (!x || typeof x.title !== "string" || !norm(x.title)) return null;
    const out = {};
    for (const [k, t] of Object.entries(FILE_KEYS)) {
      const v = x[k]; if (v == null) continue;
      if (t === "s" && typeof v === "string") out[k] = v.slice(0, 200000);
      if (t === "n" && Number.isFinite(+v)) out[k] = +v;
      if (t === "a" && Array.isArray(v)) out[k] = v.filter(y => typeof y === "string").slice(0, 50);
    }
    out.title = norm(out.title);
    if (out.kind !== "lesson") out.kind = "song";
    if (!RANK.hasOwnProperty(out.status)) delete out.status;
    if (out.links) out.links = out.links.filter(isUrl).map(u => u.trim());
    if (out.styles) out.styles = out.styles.filter(n => STYLE_NAMES.includes(n));
    if (out.bpm != null && !(out.bpm >= 40 && out.bpm <= 220)) delete out.bpm;
    for (const k of ["capo", "shift"]) if (out[k] != null) out[k] = Math.max(k === "capo" ? 0 : -11, Math.min(k === "capo" ? 9 : 11, Math.round(out[k])));
    if (out.tabSub != null && ![1, 2, 3, 4].includes(out.tabSub)) delete out.tabSub;
    if (out.tabBpm != null) out.tabBpm = Math.max(30, Math.min(200, Math.round(out.tabBpm)));
    const a = x.accomp;
    if (a && a.verse && a.chorus && typeof a.verse.text === "string" && typeof a.chorus.text === "string")
      out.accomp = { style: String(a.style || ""), verse: { name: String(a.verse.name || "Rải"), text: a.verse.text, lvl: +a.verse.lvl || 1 }, chorus: { name: String(a.chorus.name || "Quạt"), text: a.chorus.text, lvl: +a.chorus.lvl || 1 }, why: String(a.why || "") };
    return out;
  }
  const api = { STATUS, RANK, STYLE_NAMES, styleOfSheet, youtubeId, site, item, readRow, fromWorkbook, merge, filter, counts, key, fold, toFile, fromFile };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
