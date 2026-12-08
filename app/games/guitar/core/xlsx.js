"use strict";
/* Reads an Excel .xlsx in the browser (or Node) without a library: an .xlsx is a zip of XML files.
   GXlsx.read(bytes) -> { sheets: [{ name, rows: [[cell text or number, ...], ...] }] }. Cells keep their column:
   rows[r][c] is column c (A = 0). A cell with a hyperlink gets the link too (rows hold the link when the text is not one). */
const GXlsx = (() => {
  const u16 = (b, o) => b[o] | (b[o + 1] << 8);
  const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  async function inflate(data) {
    const ds = new DecompressionStream("deflate-raw");
    const out = new Response(new Blob([data]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }
  /* the zip's table of contents, then each wanted file */
  async function unzip(bytes, want) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let eocd = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("not a zip");
    const n = u16(b, eocd + 10); let p = u32(b, eocd + 16);
    const files = {}, dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (u32(b, p) !== 0x02014b50) throw new Error("bad zip");
      const method = u16(b, p + 10), size = u32(b, p + 20), nl = u16(b, p + 28), xl = u16(b, p + 30), cl = u16(b, p + 32), off = u32(b, p + 42);
      const name = dec.decode(b.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (!want(name)) continue;
      const start = off + 30 + u16(b, off + 26) + u16(b, off + 28), raw = b.subarray(start, start + size);
      files[name] = dec.decode(method === 0 ? raw : method === 8 ? await inflate(raw) : new Uint8Array(0));
    }
    return files;
  }
  const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  const unescape = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] != null ? ENT[e] : m));
  const attr = (s, n) => { const m = s.match(new RegExp("(?:^|\\s)" + n + '="([^"]*)"')); return m ? unescape(m[1]) : null; };
  const texts = s => [...s.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(m => unescape(m[1])).join("");
  function col(ref) { const m = /^([A-Z]+)/.exec(ref); let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; }
  function rels(xml) { const r = {}; if (xml) for (const m of xml.matchAll(/<Relationship\s([^>]*)\/?>/g)) r[attr(m[1], "Id")] = attr(m[1], "Target"); return r; }

  async function read(bytes) {
    const f = await unzip(bytes, n => /^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/(_rels\/)?sheet\d+\.xml(\.rels)?)$/.test(n));
    if (!f["xl/workbook.xml"]) throw new Error("not an xlsx");
    const shared = f["xl/sharedStrings.xml"] ? [...f["xl/sharedStrings.xml"].matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => texts(m[1])) : [];
    const wr = rels(f["xl/_rels/workbook.xml.rels"]), sheets = [];
    for (const m of f["xl/workbook.xml"].matchAll(/<sheet\s([^>]*)\/?>/g)) {
      const name = attr(m[1], "name"), rid = attr(m[1], "r:id");
      const path = "xl/" + String(wr[rid] || "").replace(/^\/?xl\//, "");
      const xml = f[path]; if (!xml) continue;
      const links = {}, sr = rels(f[path.replace(/worksheets\/(sheet\d+\.xml)$/, "worksheets/_rels/$1.rels")]);
      for (const h of xml.matchAll(/<hyperlink\s([^>]*)\/?>/g)) { const t = sr[attr(h[1], "r:id")]; if (t) links[attr(h[1], "ref")] = t; }
      const rows = [];
      for (const r of xml.matchAll(/<row\s([^>]*)>([\s\S]*?)<\/row>/g)) {
        const ri = +attr(r[1], "r") - 1, row = [];
        for (const c of r[2].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
          const ref = attr(c[1], "r"), t = attr(c[1], "t"), body = c[2] || "";
          const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
          let val = null;
          if (t === "s") val = shared[+v] != null ? shared[+v] : null;
          else if (t === "inlineStr") val = texts(body);
          else if (t === "str" || t === "e") val = v != null ? unescape(v) : null;
          else if (t === "b") val = v === "1";
          else if (v != null) val = +v;
          const link = links[ref];
          if (link && !(typeof val === "string" && /^https?:/i.test(val.trim()))) val = val != null && val !== "" ? { text: val, link } : link;
          if (val != null && val !== "") row[col(ref)] = val;
        }
        rows[ri] = row;
      }
      sheets.push({ name, rows: Array.from(rows, r => r || []) });
    }
    return { sheets };
  }
  const api = { read, unzip };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
