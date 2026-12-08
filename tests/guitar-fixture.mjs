// A small Excel workbook built in code (a zip of XML), shaped like a learner's song file, for the Guitar AI Tutor tests.
import { deflateRawSync } from "node:zlib";
/* a minimal zip writer (deflate for most files, store for one, like real files mix them) */
function zip(files) {
  const crc = b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let r = 0xffffffff; for (const x of b) r = t[(r ^ x) & 0xff] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
  const local = [], central = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), store = name.endsWith(".rels"), data = store ? raw : deflateRawSync(raw), nm = Buffer.from(name);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt32LE(crc(raw), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(store ? 0 : 8, 10); c.writeUInt32LE(crc(raw), 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(off, 42);
    local.push(h, nm, data); central.push(c, nm); off += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(central.length / 2, 8); e.writeUInt16LE(central.length / 2, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...local, cd, e]));
}
const S = list => `<sst>${list.map(s => `<si><t xml:space="preserve">${s}</t></si>`).join("")}</sst>`;
const sheet = (rows, links = "") => `<worksheet><sheetData>${rows}</sheetData>${links}</worksheet>`;
export function sampleBook() {
  const str = ["Học đổi Bass trong Slow rock", "https://www.youtube.com/watch?v=NxynUKjQQN8", "Lạ Lùng", "Tạm ổn", "Có thể học", "Chân Tình", "Khúc nhạc buồn",
    "https://hopamchuan.com/song/1/x/", "Quạt", "B xlx chách B chách", "Diễm Xưa", "https://www.facebook.com/share/v/abc/", "Lạ lùng", "Riêng 1 góc trời &amp; <b>", "Mở video"];
  return zip({
    "[Content_Types].xml": "<Types/>",
    "xl/workbook.xml": `<workbook xmlns:r="r"><sheets><sheet name="chung" sheetId="1" r:id="rId1"/><sheet name="Ok 1000" sheetId="2" r:id="rId2"/><sheet name="Bolero" sheetId="3" r:id="rId3"/><sheet name="Slowrock" sheetId="4" r:id="rId4"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Target="/xl/worksheets/sheet3.xml"/><Relationship Id="rId4" Target="worksheets/sheet4.xml"/></Relationships>`,
    "xl/sharedStrings.xml": S(str),
    "xl/worksheets/sheet1.xml": sheet(`<row r="1"><c r="H1"><v>1</v></c><c r="I1" t="inlineStr"><is><t>M</t></is></c></row><row r="2"><c r="B2" t="s"><v>0</v></c><c r="C2" t="s"><v>1</v></c></row><row r="3"><c r="B3" t="s"><v>12</v></c><c r="C3" t="s"><v>14</v></c></row>`,
      `<hyperlinks><hyperlink ref="C3" r:id="rId9"/></hyperlinks>`),
    "xl/worksheets/_rels/sheet1.xml.rels": `<Relationships><Relationship Id="rId9" Target="https://www.youtube.com/watch?v=cI_xZ-_ygCc" TargetMode="External"/></Relationships>`,
    "xl/worksheets/sheet2.xml": sheet(`<row r="1"><c r="B1" t="s"><v>3</v></c><c r="G1" t="s"><v>4</v></c></row><row r="2"><c r="A2"><v>1</v></c><c r="B2" t="s"><v>2</v></c><c r="G2" t="s"><v>6</v></c><c r="H2" t="s"><v>7</v></c></row><row r="3"><c r="A3"><v>2</v></c><c r="B3" t="s"><v>5</v></c></row>`),
    "xl/worksheets/sheet3.xml": sheet(`<row r="1"><c r="A1" t="s"><v>8</v></c><c r="B1" t="s"><v>9</v></c></row><row r="2"><c r="A2" t="s"><v>13</v></c><c r="B2" t="s"><v>11</v></c></row>`),
    "xl/worksheets/sheet4.xml": sheet(`<row r="1"><c r="B1" t="s"><v>8</v></c><c r="C1" t="str"><v>X xl xl</v></c></row><row r="2"><c r="B2" t="s"><v>10</v></c><c r="C2" t="s"><v>11</v></c></row>`)
  });
}

