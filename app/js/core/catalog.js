"use strict";
/* The games Nhà Học Nhí can open. Each one lives in its own folder on the same site (GitHub Pages), so a game URL is
   relative to this app: ../<folder>/. Adding a game = one entry here + the shared bridge inside that game.
   optIn = not switched on by itself for children (a parent ticks it in Góc phụ huynh → Các bé). Guitar AI Tutor is
   grown-ups only for now (Ba mẹ chơi); its child mode (8 stages, ?child=) is built but not listed here yet.
   art = its logo, art/logo-<art>.svg (icon = the same as one emoji, for lines of text).
   source = the name the game signs its postMessage with ({ source, type, data }); it is also its target name. */
const CATALOG = (() => {
  const GAMES = [
    { id: "conhi", source: "conhi", name: "Vương Quốc Cờ Nhí", short: "Cờ Nhí", art: "conhi", path: "../vuong-quoc-co-nhi/", icon: "♞", color: "#2f9e62",
      about: "Học cờ vua song ngữ qua các vùng đất và màn chơi.", ages: "4-10 tuổi" },
    { id: "kana-nhi", source: "kana-nhi", name: "Kana Nhí", short: "Kana Nhí", art: "kana-nhi", path: "../kana-nhi/", icon: "あ", color: "#2f48aa",
      about: "Tập viết hiragana và katakana từng nét bằng bút.", ages: "5-12 tuổi" },
    { id: "sudoku", source: "sudoku", name: "Sudoku Nhí", short: "Sudoku", art: "sudoku", path: "./games/sudoku/", icon: "🧩", color: "#e08a00",
      about: "Câu đố logic từ 4×4 bằng hình hoa quả đến 9×9.", ages: "4-12 tuổi" },
    { id: "co-tuong", source: "co-tuong", name: "Cờ tướng Nhí", short: "Cờ tướng", art: "co-tuong", path: "./games/co-tuong/", icon: "♟️", color: "#c8323c",
      about: "Học cờ tướng từng quân, chiếu hết, đòn chiến thuật, rồi đấu máy 8 cấp.", ages: "5-14 tuổi" },
    { id: "co-vay", source: "co-vay", name: "Cờ vây Nhí", short: "Cờ vây", art: "co-vay", path: "./games/co-vay/", icon: "⚫", color: "#3b3f4c",
      about: "Học cờ vây từ khí, ăn quân đến sống chết, rồi đấu máy trên bàn 9×9.", ages: "5-14 tuổi" },
    { id: "ky-nang", source: "ky-nang", name: "Sân Kỹ Năng", short: "Kỹ năng", art: "ky-nang", path: "./games/ky-nang/", icon: "🤸", color: "#7a4fc4",
      about: "15 chương trình: vận động, nấu ăn, việc nhà, tự chăm sóc, an toàn, đi chợ, cảm xúc, vẽ, nhạc, khoa học, kể chuyện. Học tiếng Anh qua từng hoạt động.", ages: "4-10 tuổi" }
  ];
  /* "Ba mẹ chơi": grown-up apps inside this hub, behind the parent PIN, no clock, nothing counted on a child */
  const GROWN = [
    { id: "sudoku-pro", name: "Sudoku", icon: "🧩", art: "sudoku", path: "games/sudoku/pro.html", about: "9×9 năm mức, đề hôm nay, ghi chú, gợi ý." },
    { id: "guitar", name: "Guitar AI Tutor", icon: "🎸", art: "guitar", path: "games/guitar/", about: "Cú lập lộ trình: 7 điệu đệm, kỹ thuật, tab, âm giai, hoà âm; chấm qua micro hoặc dây pickup." },
    { id: "co-tuong-pro", name: "Cờ tướng", icon: "♟️", art: "co-tuong", path: "games/co-tuong/?grown=1", about: "Đấu máy 8 cấp (cấp 8 nghĩ hơn 2 giây), xem lại ván." },
    { id: "co-vay-pro", name: "Cờ vây", icon: "⚫", art: "co-vay", path: "games/co-vay/?grown=1", about: "Bàn 7×7, 9×9, 13×13, máy 8 cấp, đếm điểm tự động." },
    { id: "ky-nang-pro", name: "Sân Kỹ Năng", icon: "🤸", art: "ky-nang", path: "games/ky-nang/?grown=1", about: "Ba mẹ thử trước: mọi cấp mở sẵn, có trang thử camera và giọng nói." }
  ];
  const get = id => GAMES.find(g => g.id === id) || null;
  const bySource = s => GAMES.find(g => g.source === s) || null;
  /* full address of a game for one child; quiet = load only to answer questions (no sound, no screen change) */
  function url(g, base, { child, quiet } = {}) {
    const u = new URL(g.path, base);
    u.searchParams.set("embed", "1"); u.searchParams.set("hub", "1");
    if (child) u.searchParams.set("child", child);
    if (quiet) u.searchParams.set("quiet", "1");
    return u.href;
  }
  const api = { GAMES, GROWN, get, bySource, url };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
