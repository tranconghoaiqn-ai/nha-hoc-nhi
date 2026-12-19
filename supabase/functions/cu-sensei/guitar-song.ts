// Guitar AI Tutor's song helper (action "guitar-song"): Cú reads a song's title, its links and the chords the learner
// already has, and answers with a practice card as JSON: style, tempo, strum and picking patterns in the app's notation,
// chords of each section, an intro, steps. With web: true Cú first looks the song up (web search + web fetch on the
// Anthropic side) to read chord pages and video descriptions. Copyright: Cú returns chord names and structure only,
// never lyrics or a full tab; the learner keeps lyrics on their own device by pasting the page they open from the
// source link. Task "tag": many titles at once -> style, tempo, difficulty for each (no web).
// The pure part (clean, prompt, parse) has no Deno APIs, so Node tests can load it.

export const STYLES = ["Ballad", "Slow rock", "Bolero", "Valse", "Bossa nova", "Rumba", "Fox", "Disco", "Cha cha cha", "Tango", "Blues"] as const;
const METER: Record<string, [number, number]> = { "Ballad": [4, 2], "Slow rock": [4, 3], "Bolero": [4, 2], "Valse": [3, 2], "Bossa nova": [4, 2], "Rumba": [4, 2], "Fox": [4, 1], "Disco": [4, 2], "Cha cha cha": [4, 2], "Tango": [4, 2], "Blues": [4, 3] };

export interface SongInput { task: "song"; title: string; artist: string; links: string[]; chords: string[]; key: string; style: string; bpm: number | null; dir: string; passed: string[]; web: boolean; note: string }
export interface TagInput { task: "tag"; titles: string[] }

const str = (v: unknown, n: number): string => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "";
const CHORD = /^[A-G](#|b)?(m|maj|min|dim|aug|sus|add)?[0-9]{0,2}(sus[24]?|add[0-9]{1,2}|b5|#5)?(\/[A-G](#|b)?)?$/;

export function cleanSong(body: Record<string, unknown>): SongInput | TagInput {
  if (body.task === "tag") {
    const titles = (Array.isArray(body.titles) ? body.titles : []).slice(0, 20).map(t => str(t, 80)).filter(Boolean);
    if (!titles.length) throw new Error("bad-input");
    return { task: "tag", titles };
  }
  const title = str(body.title, 100);
  if (!title) throw new Error("bad-input");
  const links = (Array.isArray(body.links) ? body.links : []).map(u => str(u, 200)).filter(u => /^https?:\/\/[^\s]+$/i.test(u)).slice(0, 4);
  const chords = (Array.isArray(body.chords) ? body.chords : []).map(c => str(c, 10)).filter(c => CHORD.test(c)).slice(0, 30);
  const bpm = Number(body.bpm);
  return { task: "song", title, artist: str(body.artist, 60), links, chords, key: str(body.key, 8), style: STYLES.includes(body.style as never) ? String(body.style) : "",
    bpm: Number.isFinite(bpm) && bpm >= 40 && bpm <= 220 ? Math.round(bpm) : null, dir: ["dem", "finger", "solo"].includes(body.dir as string) ? String(body.dir) : "dem",
    passed: (Array.isArray(body.passed) ? body.passed : []).map(p => str(p, 20)).slice(0, 12), web: body.web === true, note: str(body.note, 200) };
}

const NOTATION = `Ký hiệu mẫu tiết tấu của app (mỗi ô cách nhau 1 dấu cách): B = bass (dây trầm của hợp âm), 1 đến 6 = gảy dây đó (rải), X = quạt xuống, L = quạt lên, Đ = chặn tiếng (chát), P = palm mute, S = slap, - = nghỉ. Một ô nhịp có đúng (số phách × số ô mỗi phách) ô: Ballad 4×2 = 8 ô, Slow rock 4×3 = 12 ô, Bolero 4×2 = 8, Valse 3×2 = 6, Bossa nova 4×2 = 8, Rumba 4×2 = 8, Fox 4×1 = 4, Disco 4×2 = 8, Cha cha cha 4×2 = 8, Tango 4×2 = 8, Blues 4×3 = 12 (shuffle).
Mẫu gốc của app: Ballad rải "B 3 2 3 1 3 2 3", quạt "X - X L - L X L"; Slow rock rải "B 4 3 2 3 4 B 4 3 2 3 4", quạt "X X L X X L X X L X X L"; Bolero rải "B 3 2 1 B 1 2 3", quạt "B - X L Đ - X L"; Valse rải "B - 3 2 3 2", quạt "B - X L X L"; Bossa nova rải "B 3 2 B - 3 B 3", quạt "B X - X B - X -"; Rumba rải "B 3 2 B 3 2 B 3", quạt "X - - X - - X -"; Fox rải "B 3 B 3", quạt "B X B X"; Disco rải "B 3 2 3 B 3 2 3", quạt "X L X L X L X L"; Cha cha cha rải "B 3 2 3 B 3 2 1", quạt "X - X - X L X -"; Tango rải "B - 3 2 B - 3 2", quạt "X - X - X - X L"; Blues rải "B - 3 2 - 3 B - 3 2 - 3", quạt "X - L X - L X - L X - L".`;

export const SONG_SYSTEM = `Bạn là Cú Sensei, thầy guitar đệm hát trong ứng dụng gia đình "Nhà Học Nhí", soạn cách tập một bài hát cho một người lớn tự học (trình độ trung bình, đàn guitar mộc).
${NOTATION}
Việc của bạn: từ tên bài, link và hợp âm người học gửi, chọn điệu đệm hợp nhất trong ${STYLES.length} điệu trên (${STYLES.join(", ")}), tempo (BPM) nên đệm, mẫu rải và mẫu quạt cụ thể cho bài (có thể là mẫu gốc hoặc biến tấu đúng số ô), hợp âm từng đoạn, intro, và các bước tập.
Quy tắc:
- Bản quyền: tuyệt đối không chép lời bài hát, không chép tab hay bản ký âm đầy đủ. Chỉ ghi tên hợp âm, tên đoạn, và nhận xét của bạn. Không trích câu hát nào.
- Hợp âm viết kiểu quốc tế (Am, F#m, Bb, E7, Dm/F). Nếu không chắc hợp âm của bài thì để sections rỗng và nói rõ trong why, đừng bịa.
- Link người học đã lưu là trang của đúng bài: khi có công cụ đọc trang, ĐỌC CÁC LINK ĐÓ TRƯỚC (web_fetch), lấy điệu trang ghi (ví dụ "Điệu: Disco"), tone, hợp âm từng đoạn. Điệu trang ghi được ưu tiên hơn điệu người học đang chọn; nếu khác thì nói rõ trong why. Điệu không có trong danh sách thì chọn điệu gần nhất và nói tên điệu gốc trong why.
- Khi có công cụ tìm kiếm: tìm trang hợp âm của đúng bài (ví dụ hopamchuan.com, hopamviet.vn) và video, đọc tối đa vài trang, lấy tone, điệu trang ghi, vòng hợp âm từng đoạn. Ghi các link đã dùng vào sources.
- Trung thực về điệu: điệu là chuyện nhịp (số phách, phách chia đôi hay chia ba, tempo), hợp âm gần như không nói lên điệu. Chỉ đặt style khi trang hợp âm ghi điệu, khi bạn nghe hoặc đọc được cách bài được đệm, hoặc khi bạn biết chắc bài này. Không chắc thì để "style":"" và "sure" dưới 0.4, nói trong why người học nên nghe bản mẫu rồi tự chọn; tuyệt đối không mặc định Ballad.
- Mẫu rải, quạt: chỉ ghi pick, strum khi bạn có căn cứ về cách đệm của chính bài này (trang ghi, video, bản đệm phổ biến bạn biết chắc). Không có căn cứ thì để "pick":"" và "strum":"" (app tự dùng mẫu chuẩn của điệu), đừng chép lại mẫu gốc ở trên cho có. feel chỉ ghi điều bạn biết về bài, không ghi câu chung chung.
- Tiếng Việt, ngắn, cụ thể, làm được ngay. Không markdown.
Trả lời DUY NHẤT một đối tượng JSON (không có chữ nào khác, không code fence), dạng:
{"style":"Bolero","why":"vì sao chọn điệu và tempo, 1-2 câu","bpm":66,"key":"Am","capo":0,"level":3,"sure":0.7,
"pick":"B 3 2 1 B 1 2 3","strum":"B - X L Đ - X L","feel":"phiên khúc rải, điệp khúc quạt...",
"sections":[{"name":"Phiên khúc","chords":["Am","Dm","E7","Am"]},{"name":"Điệp khúc","chords":["Dm","G","C","Am"]}],
"intro":{"chords":["Dm","E7","Am"],"how":"rải chậm 2 ô nhịp mỗi hợp âm, nhấn bass"},
"steps":["bước 1 ...","bước 2 ..."],"sources":["https://..."]}
level: độ khó 1 (dễ) đến 5 (khó) với người tự học. sure: bạn chắc bao nhiêu (0 đến 1). sections tối đa 5 đoạn, mỗi đoạn tối đa 16 hợp âm theo thứ tự chơi (mỗi hợp âm khoảng 1 ô nhịp). steps 3 đến 6 bước, mỗi bước dưới 30 từ.`;

export const TAG_SYSTEM = `Bạn là Cú Sensei, thầy guitar đệm hát. Với mỗi tên bài hát (đa số nhạc Việt), đoán điệu đệm phổ biến nhất trong ${STYLES.length} điệu: ${STYLES.join(", ")}; tempo đệm (BPM); độ khó cho người tự học trình độ trung bình (1 dễ đến 5 khó); và độ chắc (0 đến 1). Không biết bài thì đoán theo tên và để sure thấp.
Trả lời DUY NHẤT một mảng JSON, mỗi phần tử [số thứ tự, "điệu", bpm, độ khó, sure], ví dụ [[0,"Bolero",66,2,0.8],[1,"Ballad",72,3,0.5]]. Không chữ nào khác.`;

export function songUser(i: SongInput): string {
  const lines = ["Bài: " + i.title + (i.artist ? " (" + i.artist + ")" : "")];
  if (i.links.length) lines.push("Link người học đã lưu: " + i.links.join(" , "));
  if (i.chords.length) lines.push("Hợp âm trong bản người học có (theo thứ tự xuất hiện, đã bỏ trùng): " + i.chords.join(" "));
  if (i.key) lines.push("Tone app đoán: " + i.key);
  if (i.style) lines.push("Điệu người học đang chọn: " + i.style);
  if (i.bpm) lines.push("Tempo người học đặt: " + i.bpm);
  lines.push("Hướng tập: " + ({ dem: "đệm hát", finger: "fingerstyle, rải", solo: "solo" } as Record<string, string>)[i.dir]);
  if (i.passed.length) lines.push("Cấp đã qua trong app: " + i.passed.join(", "));
  if (i.note) lines.push("Người học muốn: " + i.note);
  lines.push(i.web ? (i.links.length ? "Hãy đọc các link đã lưu ở trên trước (web_fetch); link không đọc được thì tìm trên mạng trang hợp âm của đúng bài; rồi soạn." : "Hãy tìm trên mạng trang hợp âm và video của đúng bài này trước, rồi soạn.") : "Không tìm trên mạng; dựa vào hiểu biết của bạn và dữ liệu trên.");
  return lines.join("\n");
}
export function tagUser(i: TagInput): string { return i.titles.map((t, k) => k + ". " + t).join("\n"); }

/* the JSON inside the model's text (it may add a word around it) */
export function pickJson(text: string, open = "{", close = "}"): unknown {
  const a = text.indexOf(open), b = text.lastIndexOf(close);
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(text.slice(a, b + 1)); } catch (_) { return null; }
}
const slots = (t: unknown, style: string): string => {
  const s = str(t, 120).replace(/[xX]/g, "X").replace(/[lL]/g, "L").replace(/[dD]/g, "Đ"), m = METER[style];
  const toks = s.split(" ").filter(Boolean);
  if (!m || !toks.length || toks.length % (m[0] * m[1]) || toks.length > m[0] * m[1] * 4) return "";
  return toks.every(k => /^(-|[BXLĐPS]|[1-6]{1,3}|[BXLĐPS][1-6]{1,2})$/.test(k)) && toks.some(k => k !== "-") ? toks.join(" ") : "";
};
const chordList = (v: unknown, n: number): string[] => (Array.isArray(v) ? v : []).map(c => str(c, 10)).filter(c => CHORD.test(c)).slice(0, n);
/* keeps only what the app can use; long text (which could be lyrics) is cut */
export function parseSong(text: string, seen: string[] = []) {
  const j = pickJson(text) as Record<string, any> | null;
  if (!j || typeof j !== "object") return null;
  const style = STYLES.includes(j.style) ? j.style as string : "";
  const bpm = Number(j.bpm), level = Number(j.level), sure = Number(j.sure), capo = Number(j.capo);
  const sections = (Array.isArray(j.sections) ? j.sections : []).slice(0, 5).map((s: any) => ({ name: str(s && s.name, 20) || "Đoạn", chords: chordList(s && s.chords, 16) })).filter((s: any) => s.chords.length);
  const ok = (u: string) => /^https?:\/\//i.test(u) && !/\s/.test(u);
  const sources = [...new Set((Array.isArray(j.sources) ? j.sources : []).map((u: unknown) => str(u, 300)).filter(ok).concat(seen.filter(ok)))].slice(0, 5);
  return {
    style, why: str(j.why, 240), bpm: Number.isFinite(bpm) && bpm >= 40 && bpm <= 220 ? Math.round(bpm) : null,
    key: CHORD.test(str(j.key, 8)) ? str(j.key, 8) : "", capo: Number.isFinite(capo) && capo >= 0 && capo <= 9 ? Math.round(capo) : 0,
    level: Number.isFinite(level) ? Math.max(1, Math.min(5, Math.round(level))) : null, sure: Number.isFinite(sure) ? Math.max(0, Math.min(1, sure)) : null,
    pick: slots(j.pick, style), strum: slots(j.strum, style), feel: str(j.feel, 200), sections,
    intro: j.intro && typeof j.intro === "object" ? { chords: chordList(j.intro.chords, 8), how: str(j.intro.how, 160) } : null,
    steps: (Array.isArray(j.steps) ? j.steps : []).map((s: unknown) => str(s, 200)).filter(Boolean).slice(0, 6), sources,
  };
}
export function parseTag(text: string, n: number): { i: number; style: string; bpm: number | null; level: number | null; sure: number }[] {
  const j = pickJson(text, "[", "]");
  if (!Array.isArray(j)) return [];
  return j.filter(r => Array.isArray(r) && Number.isInteger(r[0]) && r[0] >= 0 && r[0] < n).map(r => ({
    i: r[0], style: STYLES.includes(r[1]) ? r[1] : "", bpm: Number(r[2]) >= 40 && Number(r[2]) <= 220 ? Math.round(Number(r[2])) : null,
    level: Number(r[3]) >= 1 && Number(r[3]) <= 5 ? Math.round(Number(r[3])) : null, sure: Number(r[4]) >= 0 && Number(r[4]) <= 1 ? Number(r[4]) : 0.5,
  }));
}

/* the URLs Cú actually opened or found, from the server tools' result blocks */
export function seenUrls(content: { type: string; content?: any }[]): string[] {
  const out: string[] = [];
  for (const b of content) {
    if (b.type === "web_fetch_tool_result" && b.content && b.content.url) out.unshift(String(b.content.url));
    if (b.type === "web_search_tool_result" && Array.isArray(b.content)) for (const r of b.content.slice(0, 2)) if (r && r.url) out.push(String(r.url));
  }
  return out;
}
/* the answer: text blocks after the last tool result (earlier text is "let me search...") */
export function finalText(content: { type: string; text?: string }[]): string {
  let k = -1; content.forEach((b, i) => { if (/_tool_result$|^server_tool_use$/.test(b.type)) k = i; });
  return content.slice(k + 1).filter(b => b.type === "text").map(b => b.text || "").join("");
}
