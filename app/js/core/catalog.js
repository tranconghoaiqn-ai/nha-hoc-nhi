"use strict";
/* The games Nhà Học Nhí can open. Each one lives in its own folder on the same site (GitHub Pages), so a game URL is
   relative to this app: ../<folder>/. Adding a game = one entry here + the shared bridge inside that game.
   source = the name the game signs its postMessage with ({ source, type, data }); it is also its target name. */
const CATALOG = (() => {
  const GAMES = [
    { id: "conhi", source: "conhi", name: "Vương Quốc Cờ Nhí", short: "Cờ Nhí", path: "../vuong-quoc-co-nhi/", icon: "♞", color: "#2f9e62",
      about: "Học cờ vua song ngữ qua các vùng đất và màn chơi.", ages: "4-10 tuổi" },
    { id: "kana-nhi", source: "kana-nhi", name: "Kana Nhí", short: "Kana Nhí", path: "../kana-nhi/", icon: "あ", color: "#2f48aa",
      about: "Tập viết hiragana và katakana từng nét bằng bút.", ages: "5-12 tuổi" },
    { id: "sudoku", source: "sudoku", name: "Sudoku Nhí", short: "Sudoku", path: "./games/sudoku/", icon: "🧩", color: "#e08a00",
      about: "Câu đố logic từ 4×4 bằng hình hoa quả đến 9×9.", ages: "4-12 tuổi" }
  ];
  /* "Ba mẹ chơi": grown-up apps inside this hub, behind the parent PIN, no clock, nothing counted on a child */
  const GROWN = [
    { id: "sudoku-pro", name: "Sudoku", icon: "🧩", path: "games/sudoku/pro.html", about: "9×9 năm mức, đề hôm nay, ghi chú, gợi ý." },
    { id: "guitar", name: "Guitar AI Tutor", icon: "🎸", path: "games/guitar/", about: "Lên dây, metronome, chấm nhịp, sổ bài và hợp âm." }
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
