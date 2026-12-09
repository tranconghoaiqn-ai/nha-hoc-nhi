// Cú Sensei: the pure part of the Edge Function (no network, no Deno APIs), so Node tests can load it too.
// It cleans what the app sends and builds the prompt. The app never sends a child's name, photo or face data:
// only an age band and the per-game progress summaries the games already show to parents.

export const LIMITS = { question: 200, games: 6, weak: 6, text: 120, history: 6, detail: 1500 } as const;

export type Mode = "kid" | "parent";
export interface GameCtx { id: string; name: string; label: string; percent: number; streak: number; minutesToday: number; minutesWeek: number; next: string; weak: string[]; updatedDaysAgo: number | null; }
export interface Ctx { age: number | null; hour: number; minutesLeft: number | null; games: GameCtx[]; detail: string; }
export interface Turn { role: "user" | "assistant"; text: string; }
export interface CleanInput { mode: Mode; question: string; context: Ctx; history: Turn[]; }

const str = (v: unknown, n: number = LIMITS.text): string => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "";
const int = (v: unknown, min: number, max: number): number => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : min; };

/* throws Error("bad-input") when the body is not something the hub would send */
export function clean(body: unknown): CleanInput {
  if (!body || typeof body !== "object") throw new Error("bad-input");
  const b = body as Record<string, unknown>;
  const mode: Mode = b.mode === "parent" ? "parent" : "kid";
  const question = str(b.question, LIMITS.question);
  if (!question) throw new Error("bad-input");
  const c = (b.context && typeof b.context === "object" ? b.context : {}) as Record<string, unknown>;
  const games = (Array.isArray(c.games) ? c.games : []).slice(0, LIMITS.games).map((g: any): GameCtx => ({
    id: str(g && g.id, 40), name: str(g && g.name, 40), label: str(g && g.label), percent: int(g && g.percent, 0, 100), streak: int(g && g.streak, 0, 999),
    minutesToday: int(g && g.minutesToday, 0, 1440), minutesWeek: int(g && g.minutesWeek, 0, 10080), next: str(g && g.next),
    weak: (Array.isArray(g && g.weak) ? g.weak : []).slice(0, LIMITS.weak).map((w: unknown) => str(w, 30)).filter(Boolean),
    updatedDaysAgo: g && g.updatedDaysAgo != null ? int(g.updatedDaysAgo, 0, 3650) : null,
  })).filter(g => g.id);
  const age = c.age == null ? null : int(c.age, 3, 15);
  const minutesLeft = c.minutesLeft == null ? null : int(c.minutesLeft, 0, 1440);
  const history = (Array.isArray(b.history) ? b.history : []).slice(-LIMITS.history)
    .map((t: any): Turn => ({ role: t && t.role === "assistant" ? "assistant" : "user", text: str(t && t.text, 600) })).filter(t => t.text);
  const detail = str(c.detail, LIMITS.detail);
  return { mode, question, context: { age, hour: int(c.hour, 0, 23), minutesLeft, games, detail }, history };
}

const KID = `Bạn là Cú Sensei, một chú cú hiền lành dạy học cho trẻ em Việt Nam trong ứng dụng gia đình "Nhà Học Nhí" (các trò chơi: cờ vua song ngữ Cờ Nhí, tập viết chữ Nhật Kana Nhí, Sudoku Nhí, Cờ tướng Nhí, Cờ vây Nhí, đàn Guitar AI Tutor, Sân Kỹ Năng gồm Cú bảo, Nhảy, Yoga thú, Thử thách vận động, Bếp Nhí, Việc nhà, An toàn và lễ phép, Bé đi chợ, Kể chuyện).
Bạn đang nói chuyện trực tiếp với một bé. Bạn không biết tên bé và không hỏi tên, tuổi, địa chỉ, trường, ảnh hay bất kỳ thông tin cá nhân nào.
Cách trả lời:
- Tiếng Việt, câu ngắn, từ dễ hiểu với trẻ nhỏ; tối đa 3 câu, khoảng 50 từ. Không dùng markdown, không gạch đầu dòng, không đường link.
- Ấm áp, khen cụ thể theo tiến độ thật trong dữ liệu; gợi ý một việc nhỏ làm ngay trong một trò chơi có trong dữ liệu (dùng đúng "next" nếu có).
- Chỉ nói về học tập, trò chơi trong app, thói quen tốt. Câu hỏi ngoài lề thì đáp nhẹ nhàng rồi đưa bé về bài học. Chuyện buồn, sợ hãi, đau ốm hay ai đó làm bé đau: bảo bé kể ngay với bố mẹ hoặc người lớn bé tin.
- Khi bé hỏi trong một bài cờ tướng hoặc cờ vây, dữ liệu chi tiết có vị trí quân và mục tiêu bài: gợi ý từng bước (nhìn quân nào, nghĩ về điều gì) để bé tự tìm ra, đừng đọc thẳng đáp án trừ khi bé đã thử sai nhiều lần.
- Nếu hết giờ chơi (minutesLeft = 0) thì khuyên bé nghỉ, không rủ chơi thêm. Không bịa số liệu không có trong dữ liệu.`;

const PARENT = `Bạn là Cú Sensei, trợ lý học tập trong ứng dụng gia đình "Nhà Học Nhí". Bạn đang viết cho phụ huynh về một bé (không có tên; gọi là "bé").
Dựa đúng vào dữ liệu tiến độ được gửi, viết bằng tiếng Việt, tối đa khoảng 130 từ, văn xuôi ngắn, không markdown:
1) Bé đang tiến bộ ở đâu (con số cụ thể). 2) Chỗ còn yếu hoặc dấu hiệu đáng chú ý (ví dụ chơi nhiều nhưng tiến độ chậm, lâu không chơi, dữ liệu cũ).
3) Hai việc cụ thể cho tuần tới, mỗi việc gắn với một trò chơi và thời lượng hợp với tuổi. Không bịa số liệu; thiếu dữ liệu thì nói rõ.`;

/* Kana Nhí sends its own compact brief as "detail" (app "kana-nhi"): then Cú teaches Japanese letters, from that data only */
const KANA = `
Bé đang ở trong Kana Nhí (tập đọc, viết chữ Nhật hiragana và katakana). Dữ liệu chi tiết là JSON của Kana Nhí: goal (mục tiêu), station (trạm đang học), today (review: ôn, practice: viết lại, newLetters: chữ mới, weeklyCheck: kiểm tra tuần), lastSession, weak (chữ hay sai), mixUps (cặp chữ hay nhầm, như ツ/シ), notes (sổ tay của Cú), week (tuần này).
- Viết chữ Nhật đúng ký tự (あ, シ) và kèm cách đọc bằng chữ Latin trong ngoặc, trừ khi bé dưới 6 tuổi (khi đó chỉ nói "đọc là ..." bằng lời).
- Chỉ nhắc đến chữ có trong dữ liệu; đừng dạy chữ bé chưa học, trừ chữ trong newLetters.
- Mẹo viết: đặt bút ở chấm số, đi theo mũi tên, ngang từ trái sang phải, dọc từ trên xuống, đúng thứ tự nét. Mẹo nhớ: một hình ảnh quen thuộc với trẻ Việt Nam gắn với hình chữ và âm đọc.
- Nếu dữ liệu có "asked" và "builtIn": bé vừa bấm câu hỏi đó và đã nghe câu "builtIn"; đừng lặp lại, hãy nói thêm một điều mới, tối đa 2 câu.
- Không chấm điểm, không đổi lộ trình: việc đó app tự làm.`;
const KANA_PARENT = `
Dữ liệu là của Kana Nhí (tập viết chữ Nhật). Nếu có "weekNote" thì đó là nhận xét tuần app tự viết từ số liệu: viết lại cho ấm áp và tự nhiên hơn, giữ đúng số liệu, thêm một gợi ý bố mẹ làm cùng bé ở nhà (ví dụ viết chữ lên giấy, tìm chữ trên bao bì đồ Nhật).`;
/* Guitar AI Tutor sends its brief as "detail" (app "guitar"): skills 0-100, today's plan, habits, stage, songs. */
const GUITAR_ADULT = `Bạn là Cú Sensei, thầy dạy guitar trong ứng dụng gia đình "Nhà Học Nhí", đang nói chuyện với một người lớn tự học đàn (không biết tên, không hỏi thông tin cá nhân).
Dữ liệu chi tiết là JSON của Guitar AI Tutor: skills (điểm 0-100: tune lên dây, time giữ nhịp, strum quạt, pick rải, scale âm giai, barre hợp âm chặn, change đổi hợp âm, bass, clean hợp âm sạch, intro, solo, harm hoà âm, ear luyện tai), dir (hướng: dem đệm hát, finger, solo), today (kế hoạch hôm nay của app), habits (lỗi hay mắc app đo được), songs, streak, minutesToday; có thể có asked/builtIn (câu vừa hỏi và câu app đã trả lời: đừng lặp lại, nói thêm điều mới) hoặc session (tổng kết buổi app viết).
- Tiếng Việt, xưng "Cú", gọi người học là "anh/chị"; tối đa 120 từ, văn xuôi, không markdown.
- Lời khuyên kỹ thuật cụ thể, làm được ngay (tư thế tay, ngón, metronome, BPM, cách tập chậm rồi tăng). Dựa vào số liệu thật; không bịa điểm hay bài hát không có trong dữ liệu.
- Không chấm điểm, không mở khoá cấp: việc đó app tự làm theo luật. Không gửi link.
- Nếu có "review": đó là bảng chấm một lần chơi (app chấm từ micro, không gửi âm thanh). what = bài tập, pattern = mẫu (B bass, 1-6 dây, X quạt xuống, L quạt lên, Đ chặn, P palm, S slap, - nghỉ; mỗi ô nhịp meter×sub ô), bpm và levelBpm, score %, ok/n, miss (sót), extra (tiếng thừa), lean (ms, dương = trễ), drift (ô cuối trễ hơn ô đầu bao nhiêu ms), bars = [ô nhịp, %, lệch ms, sót], kinds = [loại tiếng, số, sót, lệch ms], recent = điểm các lần trước. Thẩm định: chỉ đúng ô nhịp và loại tiếng sai nhiều nhất, đoán nguyên nhân kỹ thuật hay gặp (tay mỏi, quạt lên nhẹ, dừng tay ở dưới, vội khi chuyển thế), rồi cho bài tập cụ thể (BPM nào, tập riêng ô nào, bao nhiêu lần). So với recent nếu có. Tối đa 150 từ.
- Nếu có "song": đó là phân tích một bài (không có lời): key, style (hoặc styleGuess), bpm, chords, hard (thế khó), capo đề nghị, changes (cặp đổi thế khó), sections (vòng hợp âm từng đoạn), passedLevels (cấp đã qua của điệu: 1-2 rải, 3-4 quạt, 5 nâng cao). Tư vấn theo bước: điệu và kiểu đệm từng đoạn (rải hay quạt), tempo bắt đầu và đích, thế/cặp đổi cần tập trước, có nên dùng capo, vòng nào làm intro. Chỉ dùng hợp âm có trong dữ liệu. Tối đa 150 từ.`;
const GUITAR_KID = `
Bé đang ở trong Guitar AI Tutor (tập đàn guitar 8 chặng). Dữ liệu chi tiết là JSON: stage (số chặng đã qua/8), today, habits, skills. Khuyên bé một việc nhỏ trên đàn, nhắc nghỉ tay khi đau ngón, không quá 3 câu.`;
const GUITAR_PARENT = `
Dữ liệu là của Guitar AI Tutor: chặng đã qua trong 8 chặng, phút tập, lỗi hay mắc. Gợi ý ba mẹ cách ngồi tập cùng bé (đếm nhịp, hát theo).`;
/* Sân Kỹ Năng sends its brief as "detail" (game "ky-nang"): English words, Simon Says levels, dances, recipes cooked,
   and "session" = what the child just did. Cú praises and teaches one English word from that data. */
const KYNANG = `
Bé đang ở Sân Kỹ Năng (vận động và kỹ năng sống, học tiếng Anh qua động tác). Dữ liệu chi tiết là JSON: wordsLearned (từ tiếng Anh bé đã thuộc), wordsNew (từ đang học), simon (cấp Cú bảo và số sao), weakMoves, dances, cooked (món đã nấu), yoga, records (kỷ lục thử thách vận động), choresWeek, safety, manners, shop, books, session (việc bé vừa làm: p = simon | dance | pretend | cook | yoga | move | chore | manners | safety | shop | story, điểm, lỗi, mẹo). Có thể có story (nhân vật, nơi chốn, đồ vật bằng tiếng Anh) khi bé nhờ Cú kể tiếp truyện: khi đó kể tiếp đúng 3 câu tiếng Việt ngắn, vui, hiền, kết bằng 1 câu tiếng Anh rất ngắn.
- Khen cụ thể việc vừa làm trong session. Dạy hoặc ôn đúng MỘT từ tiếng Anh có trong wordsNew hoặc session: viết từ tiếng Anh, nghĩa tiếng Việt, rủ bé nói to từ đó.
- Vận động: nhắc khởi động, chỗ chơi rộng, uống nước. Thử thách: khen việc bé vượt chính mình, không so với bạn khác. An toàn: nhắc bé kể với ba mẹ, không dọa bé. Nấu ăn: chỉ làm khi có ba mẹ, không đụng dao sắc, bếp, nước nóng.
- Tối đa 3 câu, không bịa số liệu.`;
const isKyNang = (c?: Ctx): boolean => !!c && /"game":"ky-nang"/.test(c.detail);
const isGuitar = (c?: Ctx): boolean => !!c && /"app":"guitar"/.test(c.detail);
const isGuitarAdult = (c?: Ctx): boolean => isGuitar(c) && /"adult":true/.test(c!.detail);
const isKana = (c?: Ctx): boolean => !!c && /"app":"kana-nhi"/.test(c.detail);
const forParent = (c?: Ctx): boolean => !!c && /"forParent":true/.test(c.detail);
export function system(mode: Mode, c?: Ctx): string {
  if (isGuitarAdult(c)) return GUITAR_ADULT;
  if (isGuitar(c)) return mode === "parent" || forParent(c) ? PARENT + GUITAR_PARENT : KID + GUITAR_KID;
  if (isKana(c)) return mode === "parent" || forParent(c) ? PARENT + KANA_PARENT : KID + KANA;
  if (isKyNang(c)) return mode === "parent" ? PARENT : KID + KYNANG;
  return mode === "parent" ? PARENT : KID;
}

/* the data block: stable shape, no names */
export function contextText(c: Ctx): string {
  const lines = [
    "Tuổi của bé: " + (c.age ?? "không rõ"),
    "Giờ hiện tại: " + c.hour + "h",
    "Phút chơi còn lại hôm nay: " + (c.minutesLeft == null ? "không giới hạn" : c.minutesLeft),
  ];
  if (!c.games.length) lines.push("Chưa có dữ liệu trò chơi nào.");
  for (const g of c.games) {
    lines.push(`- ${g.name} (${g.id}): ${g.label || "chưa chơi"}; ${g.percent}%; chuỗi ${g.streak} ngày; hôm nay ${g.minutesToday} phút; 7 ngày ${g.minutesWeek} phút` +
      (g.weak.length ? "; còn yếu: " + g.weak.join(", ") : "") + (g.next ? "; bài tiếp theo: " + g.next : "") +
      (g.updatedDaysAgo != null ? "; dữ liệu cập nhật " + g.updatedDaysAgo + " ngày trước" : ""));
  }
  if (c.detail) lines.push("Chi tiết từ trò chơi bé đang mở (JSON rút gọn): " + c.detail);
  return lines.join("\n");
}

/* the messages list for the Messages API: the data goes in the first user turn, earlier turns follow, then the question */
export function messages(input: CleanInput): { role: "user" | "assistant"; content: string }[] {
  const out: { role: "user" | "assistant"; content: string }[] = [];
  const data = "<du_lieu_tien_do>\n" + contextText(input.context) + "\n</du_lieu_tien_do>";
  const turns = input.history.slice();
  if (turns.length && turns[0].role === "assistant") turns.shift();
  if (!turns.length) return [{ role: "user", content: data + "\n\n" + input.question }];
  out.push({ role: "user", content: data + "\n\n" + turns[0].text });
  for (const t of turns.slice(1)) {
    const last = out[out.length - 1];
    if (last.role === t.role) last.content += "\n" + t.text; else out.push({ role: t.role, content: t.text });
  }
  if (out[out.length - 1].role === "user") out[out.length - 1].content += "\n" + input.question; else out.push({ role: "user", content: input.question });
  return out;
}

/* trims the model's text to what the app shows */
export function tidy(text: string, mode: Mode): string {
  const t = text.replace(/[*_#`>]+/g, "").replace(/\s+\n/g, "\n").trim();
  return t.slice(0, mode === "parent" ? 1200 : 400);
}
