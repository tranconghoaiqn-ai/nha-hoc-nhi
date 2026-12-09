"use strict";
/* Sân Kỹ Năng, đợt 3: content of Săn đồ, Tự chăm sóc, Họa sĩ nhí, Cảm xúc, Nhà khoa học nhí and Nhạc cùng Cú.
   Adds its English words to KNContent.WORDS. No DOM: loads in the page and in Node tests. For children of 4 to 7.
   Every experiment and every hunt happens at home with a grown-up near. */
const KNContent3 = (() => {
  const C = typeof KNContent !== "undefined" ? KNContent : require("./kn-content.js");
  if (typeof KNContent2 === "undefined" && typeof require !== "undefined") require("./kn-content2.js");
  const W = (en, vi, emoji, topic) => ({ en, vi, emoji, topic });
  Object.assign(C.WORDS, {
    purple: W("purple", "màu tím", "🟣", "color"), pink: W("pink", "màu hồng", "🩷", "color"), white: W("white", "màu trắng", "⚪", "color"), black: W("black", "màu đen", "⚫", "color"),
    brown: W("brown", "màu nâu", "🟤", "color"), orangeC: W("orange", "màu cam", "🟠", "color"),
    circle: W("circle", "hình tròn", "⭕", "shape"), square: W("square", "hình vuông", "🟥", "shape"), triangle: W("triangle", "hình tam giác", "🔺", "shape"),
    heart: W("heart", "hình trái tim", "❤️", "shape"), line: W("line", "đường thẳng", "➖", "shape"), sun: W("sun", "mặt trời", "☀️", "thing"),
    soft: W("soft", "mềm", "🧸", "size"), hard: W("hard", "cứng", "🪨", "size"), long: W("long", "dài", "📏", "size"), round: W("round", "tròn", "⚪", "shape"),
    spoonW: W("spoon", "cái thìa", "🥄", "home"), cupW: W("cup", "cái cốc", "🥤", "home"), door: W("door", "cái cửa", "🚪", "home"), window: W("window", "cửa sổ", "🪟", "home"),
    chair: W("chair", "cái ghế", "🪑", "home"), pencil: W("pencil", "bút chì", "✏️", "home"), leaf: W("leaf", "chiếc lá", "🍃", "thing"), stone: W("stone", "hòn đá", "🪨", "thing"),
    /* self care */
    soap: W("soap", "xà phòng", "🧼", "care"), rinse: W("rinse", "xả nước", "🚿", "care"), dry: W("dry", "lau khô", "🧻", "care"), teeth: W("teeth", "răng", "🦷", "care"),
    brush: W("brush", "chải", "🪥", "care"), toothpaste: W("toothpaste", "kem đánh răng", "🪥", "care"), spit: W("spit", "nhổ ra", "💦", "care"), shirt: W("shirt", "áo", "👕", "care"),
    pants: W("pants", "quần", "👖", "care"), comb: W("comb", "chải tóc", "💇", "care"), face: W("face", "khuôn mặt", "🙂", "care"), clean: W("clean", "sạch sẽ", "✨", "care"),
    morning: W("morning", "buổi sáng", "🌅", "care"), night: W("night", "buổi tối", "🌙", "care"), sleep: W("sleep", "ngủ", "😴", "care"),
    /* feelings */
    angry: W("angry", "tức giận", "😠", "feel"), scared: W("scared", "sợ hãi", "😨", "feel"), surprised: W("surprised", "ngạc nhiên", "😲", "feel"),
    tired: W("tired", "mệt", "🥱", "feel"), calm: W("calm", "bình tĩnh", "😌", "feel"), love: W("love", "yêu thương", "🥰", "feel"), hug: W("hug", "ôm", "🤗", "feel"),
    /* science */
    float: W("float", "nổi", "🛟", "science"), sink: W("sink", "chìm", "⚓", "science"), melt: W("melt", "tan chảy", "💧", "science"), hot: W("hot", "nóng", "🔥", "science"),
    cold: W("cold", "lạnh", "🧊", "science"), grow: W("grow", "lớn lên", "🌱", "science"), seed: W("seed", "hạt giống", "🫘", "science"), shadow: W("shadow", "cái bóng", "👤", "science"),
    light: W("light", "ánh sáng", "💡", "science"), magnet: W("magnet", "nam châm", "🧲", "science"), mix: W("mix", "trộn", "🥄", "kitchen"), color: W("color", "màu sắc", "🎨", "color"),
    /* music */
    loud: W("loud", "to", "📢", "music"), quiet: W("quiet", "nhỏ, khẽ", "🤫", "music"), high: W("high", "cao", "⬆️", "music"), low: W("low", "thấp", "⬇️", "music"),
    slow: W("slow", "chậm", "🐢", "music"), sing: W("sing", "hát", "🎤", "music"), music: W("music", "âm nhạc", "🎵", "music"), drum: W("drum", "cái trống", "🥁", "music"),
    again: W("again", "lần nữa", "🔁", "music")
  });

  /* ---------- Săn đồ: Cú asks for a thing at home; a grown-up checks with a long press, or the child shows it ---------- */
  const HUNT = [
    { lv: 1, title: "Săn màu", about: "Tìm đồ có màu Cú nói.", items: ["red", "blue", "yellow", "green", "white", "black", "pink", "purple", "orangeC", "brown"], say: w => "Find something " + w + "!", vi: v => "Tìm một đồ vật " + v + "!" },
    { lv: 2, title: "Săn hình", about: "Tìm đồ có hình tròn, vuông, tam giác…", items: ["circle", "square", "triangle", "round", "long", "soft", "hard"], say: (w, k) => k === "soft" || k === "hard" || k === "long" || k === "round" ? "Find something " + w + "!" : "Find a " + w + "!", vi: v => "Tìm một đồ vật " + v.replace(/^hình /, "có hình ") + "!" },
    { lv: 3, title: "Săn đồ trong nhà", about: "Tìm đúng đồ vật Cú gọi tên tiếng Anh.", items: ["spoonW", "cupW", "book", "pillow", "shoes", "socks", "pencil", "ball", "towel", "toys", "chair", "box"], say: w => "Find a " + w + "!", vi: v => "Tìm " + v + "!", noVi: true }
  ];
  const huntRound = (lv, rnd = Math.random) => { const L = HUNT.find(x => x.lv === lv) || HUNT[0]; const a = L.items.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 5).map(k => ({ w: k, en: L.say(C.WORDS[k].en, k), vi: L.vi(C.WORDS[k].vi) })); };

  /* ---------- Tự chăm sóc: routines with a timer and English steps ---------- */
  const R = (icon, en, vi, words, secs) => ({ icon, en, vi, words, secs: secs || 0 });
  const CARE = [
    { id: "hands", title: "Rửa tay", en: "Wash your hands", emoji: "🧼", minutes: 1, steps: [
      R("🚰", "Wet your hands.", "Làm ướt tay.", ["water", "hands"]), R("🧼", "Use soap.", "Lấy xà phòng.", ["soap"]),
      R("👐", "Rub, rub, rub! Count to twenty.", "Xoa lòng bàn tay, mu bàn tay, kẽ ngón, ngón cái, đầu ngón: đếm đến 20.", ["wash", "hands"], 20),
      R("🚿", "Rinse.", "Xả sạch xà phòng.", ["rinse", "water"]), R("🧻", "Dry your hands.", "Lau khô tay.", ["dry", "clean"]) ] },
    { id: "teeth", title: "Đánh răng", en: "Brush your teeth", emoji: "🦷", minutes: 3, steps: [
      R("🪥", "A little toothpaste, like a pea.", "Lấy kem bằng hạt đậu (ba mẹ giúp).", ["toothpaste"]),
      R("⬆️", "Brush the top teeth.", "Chải hàm trên: mặt ngoài, mặt trong, mặt nhai.", ["brush", "teeth", "up"], 30),
      R("⬇️", "Brush the bottom teeth.", "Chải hàm dưới: mặt ngoài, mặt trong, mặt nhai.", ["brush", "teeth", "down"], 30),
      R("👅", "Brush your tongue, gently.", "Chải nhẹ lưỡi.", ["brush"], 10), R("💦", "Spit. Don't swallow!", "Nhổ bọt ra, không nuốt.", ["spit"]),
      R("😁", "Smile! Clean teeth!", "Cười thật tươi nào!", ["clean", "teeth", "happy"]) ] },
    { id: "dress", title: "Tự mặc đồ", en: "Get dressed", emoji: "👕", minutes: 5, steps: [
      R("👖", "Put on your pants.", "Mặc quần.", ["pants", "put"]), R("👕", "Put on your shirt.", "Mặc áo: chui đầu trước, rồi đến tay.", ["shirt", "put"]),
      R("🧦", "Put on your socks.", "Đi tất.", ["socks", "pair"]), R("👟", "Put on your shoes.", "Đi giày: chân trái, chân phải.", ["shoes", "left", "right"]),
      R("💇", "Comb your hair.", "Chải tóc gọn gàng.", ["comb"]) ] },
    { id: "night", title: "Đi ngủ", en: "Bedtime", emoji: "🌙", minutes: 5, steps: [
      R("🧸", "Tidy up your toys.", "Cất đồ chơi.", ["tidy", "toys"]), R("🛁", "Wash your face.", "Rửa mặt.", ["wash", "face"]),
      R("🦷", "Brush your teeth.", "Đánh răng.", ["brush", "teeth"]), R("📚", "Choose a book.", "Chọn một cuốn truyện.", ["book"]),
      R("🤗", "Hug and say good night!", "Ôm ba mẹ, chúc ngủ ngon.", ["hug", "night", "sleep"]) ] }
  ];
  const care = id => CARE.find(c => c.id === id) || null;

  /* ---------- Họa sĩ nhí ---------- */
  const PALETTE = [["red", "#e53935"], ["orangeC", "#fb8c00"], ["yellow", "#fdd835"], ["green", "#43a047"], ["blue", "#1e88e5"], ["purple", "#8e24aa"], ["pink", "#f06292"], ["brown", "#795548"], ["black", "#222222"], ["white", "#ffffff"]];
  /* shapes to trace: points on a 0..1 square (a closed path) */
  const poly = pts => pts.concat([pts[0]]);
  const ring = (n, r = 0.38, cx = 0.5, cy = 0.5, rot = -Math.PI / 2) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(rot + i * 2 * Math.PI / n), cy + r * Math.sin(rot + i * 2 * Math.PI / n)]);
  const SHAPES = [
    { id: "line", word: "line", path: [[0.15, 0.5], [0.85, 0.5]] },
    { id: "circle", word: "circle", path: poly(ring(40)) },
    { id: "square", word: "square", path: poly([[0.2, 0.2], [0.8, 0.2], [0.8, 0.8], [0.2, 0.8]]) },
    { id: "triangle", word: "triangle", path: poly(ring(3, 0.4, 0.5, 0.56)) },
    { id: "star", word: "star", path: poly(ring(10).map((p, i) => i % 2 ? [0.5 + (p[0] - 0.5) * 0.45, 0.5 + (p[1] - 0.5) * 0.45] : p)) },
    { id: "heart", word: "heart", path: poly(Array.from({ length: 40 }, (_, i) => { const t = i / 40 * 2 * Math.PI; return [0.5 + 0.024 * 16 * Math.pow(Math.sin(t), 3), 0.47 - 0.024 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; })) }
  ];
  const shape = id => SHAPES.find(s => s.id === id) || null;
  /* points along a path every `step` (0..1 units) */
  function along(path, step = 0.02) {
    const out = [];
    for (let i = 0; i < path.length - 1; i++) { const [a, b] = [path[i], path[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / step)); for (let j = 0; j < n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }
    out.push(path[path.length - 1]); return out;
  }
  /* how well a traced stroke covers the shape: share of guide points with a drawn point near (cover), and share of drawn
     points near the guide (neat); both 0..1. drawn: [[x,y]] in 0..1. */
  function traceScore(id, drawn, tol = 0.06) {
    const s = shape(id); if (!s || !drawn.length) return { cover: 0, neat: 0, score: 0 };
    const g = along(s.path), near = (p, list) => list.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol);
    const cover = g.filter(p => near(p, drawn)).length / g.length, neat = drawn.filter(p => near(p, g)).length / drawn.length;
    return { cover, neat, score: cover * 0.7 + neat * 0.3 };
  }
  const DRAW = [
    { en: "Draw a big yellow sun.", vi: "Vẽ ông mặt trời to màu vàng.", words: ["big", "yellow", "sun"] },
    { en: "Draw a red apple.", vi: "Vẽ một quả táo đỏ.", words: ["red", "apple"] },
    { en: "Draw a blue sea with a fish.", vi: "Vẽ biển xanh có một con cá.", words: ["blue", "sea", "fish"] },
    { en: "Draw a green tree.", vi: "Vẽ một cái cây xanh.", words: ["green", "tree"] },
    { en: "Draw your family. Who do you love?", vi: "Vẽ gia đình con. Con yêu ai nào?", words: ["love", "happy"] },
    { en: "Draw a rainbow.", vi: "Vẽ cầu vồng nhiều màu.", words: ["rainbow", "color"] },
    { en: "Draw a house with a door and a window.", vi: "Vẽ ngôi nhà có cửa ra vào và cửa sổ.", words: ["door", "window"] },
    { en: "Draw a pink cat.", vi: "Vẽ một con mèo màu hồng.", words: ["pink", "cat"] },
    { en: "Draw a small star and a big star.", vi: "Vẽ một ngôi sao nhỏ và một ngôi sao to.", words: ["small", "big", "star"] }
  ];

  /* ---------- Cảm xúc ---------- */
  const FEELS = ["happy", "sad", "angry", "scared", "surprised", "tired", "calm"];
  const F = (id, emoji, vi, answer, en, tip, words) => ({ id, emoji, vi, answer, en, tip, words });
  const FEEL_SCENES = [
    F("broke", "🧸💔", "Đồ chơi con thích nhất bị gãy.", "sad", "I feel sad.", "Buồn là bình thường. Con có thể ôm ba mẹ và nói: \"I feel sad.\"", ["sad", "hug"]),
    F("gift", "🎁", "Con được tặng quà sinh nhật.", "happy", "I feel happy!", "Vui thì mình cười và nói cảm ơn: \"Thank you!\"", ["happy", "thanks"]),
    F("took", "🚗✋", "Bạn giật đồ chơi của con.", "angry", "I feel angry.", "Giận thì dừng lại, hít thở sâu, rồi nói: \"Please give it back.\" Không đánh bạn.", ["angry", "please", "breathe"]),
    F("dark", "🌑", "Phòng tối om, có tiếng động lạ.", "scared", "I feel scared.", "Sợ thì gọi ba mẹ. Bật đèn lên nhé.", ["scared", "light", "help"]),
    F("jump", "🎉", "Cả nhà hét \"Bất ngờ!\" khi con vừa mở cửa.", "surprised", "Wow! I'm surprised!", "Ngạc nhiên thì mình nói: \"Wow!\"", ["surprised"]),
    F("late", "🌙", "Con chơi cả ngày, giờ mắt díp lại.", "tired", "I feel tired.", "Mệt thì nghỉ ngơi, uống nước, đi ngủ sớm.", ["tired", "sleep"]),
    F("lost", "🎈", "Quả bóng bay của con bay mất lên trời.", "sad", "I feel sad.", "Con có thể kể với ba mẹ. Mình vẽ một quả bóng mới nhé!", ["sad"]),
    F("win", "🏆", "Con xếp xong tháp gỗ cao nhất.", "happy", "I'm so happy!", "Giỏi quá! Con tự hào về mình nhé.", ["happy", "big"]),
    F("dog", "🐕", "Một con chó to sủa rất lớn gần con.", "scared", "I feel scared.", "Đứng yên, không chạy, nắm tay ba mẹ.", ["scared", "dog", "stop"]),
    F("music", "🛋️🎶", "Con nằm nghe nhạc nhẹ, ôm gấu bông.", "calm", "I feel calm.", "Bình tĩnh và dễ chịu. Thở chậm thật thích.", ["calm", "breathe"])
  ];
  /* calm-down corner: grown-up and child do it together */
  const CALM = [
    { id: "balloon", emoji: "🎈", en: "Balloon breathing", vi: "Thổi bóng: hít vào bụng phồng như quả bóng, thở ra xẹp xuống." },
    { id: "count", emoji: "🔢", en: "Count to five", vi: "Đếm chậm từ 1 đến 5 bằng tiếng Anh." },
    { id: "hug", emoji: "🤗", en: "Big hug", vi: "Tự ôm mình thật chặt, hoặc ôm ba mẹ." },
    { id: "squeeze", emoji: "✊", en: "Squeeze and let go", vi: "Nắm chặt tay đếm 3, rồi thả lỏng." }
  ];

  /* ---------- Nhà khoa học nhí: guess, try with a grown-up, write down what happened ---------- */
  const SCI = [
    { id: "float", title: "Nổi hay chìm?", en: "Float or sink?", emoji: "🛟", need: "Một chậu nước, vài đồ vật nhỏ trong nhà.", words: ["float", "sink", "water"],
      kind: "sort", options: ["float", "sink"],
      items: [["leaf", "float"], ["stone", "sink"], ["spoonW", "sink"], ["ball", "float"], ["apple", "float"], ["key", "sink"]],
      why: "Vật nhẹ so với kích thước (lá, bóng, táo) thì nổi; vật nặng và đặc (đá, thìa, chìa khoá) thì chìm." },
    { id: "ice", title: "Đá tan ở đâu nhanh?", en: "Where does ice melt fast?", emoji: "🧊", need: "3 viên đá, 3 cái đĩa: để trong phòng, ngoài nắng, trong tủ lạnh.", words: ["ice", "melt", "hot", "cold"],
      kind: "pick", q: "Viên đá nào tan nhanh nhất?", options: ["sun", "table", "cold"], answer: "sun", labels: { sun: "☀️ Ngoài nắng", table: "🪑 Trên bàn", cold: "🧊 Tủ lạnh" },
      why: "Chỗ nóng thì đá tan nhanh. Trong tủ lạnh lạnh nên đá không tan." },
    { id: "seed", title: "Hạt đậu nảy mầm", en: "Watch a seed grow", emoji: "🌱", need: "Vài hạt đậu xanh, bông gòn ẩm, một cái cốc. Tưới mỗi ngày.", words: ["seed", "grow", "water", "plant"],
      kind: "diary", days: 5, why: "Hạt cần nước và không khí để nảy mầm. Mỗi ngày mầm cao thêm một chút." },
    { id: "color", title: "Pha màu", en: "Mix colors", emoji: "🎨", need: "Màu nước đỏ, vàng, xanh dương, cốc nước, cọ.", words: ["mix", "red", "yellow", "blue", "color"],
      kind: "mix", pairs: [["red", "yellow", "orangeC"], ["blue", "yellow", "green"], ["red", "blue", "purple"], ["red", "white", "pink"]],
      why: "Hai màu trộn lại tạo ra màu mới: đỏ + vàng = cam, xanh + vàng = xanh lá, đỏ + xanh = tím." },
    { id: "shadow", title: "Chơi với cái bóng", en: "Shadow play", emoji: "👤", need: "Một chiếc đèn pin trong phòng tối.", words: ["shadow", "light", "big", "small"],
      kind: "pick", q: "Tay con đưa lại gần đèn thì cái bóng thế nào?", options: ["big", "small"], answer: "big", labels: { big: "🔼 To hơn", small: "🔽 Nhỏ hơn" },
      why: "Gần đèn thì bóng to, xa đèn thì bóng nhỏ. Thử làm bóng con chim, con chó bằng tay nhé!" }
  ];
  const sci = id => SCI.find(s => s.id === id) || null;

  /* ---------- Nhạc cùng Cú: 8 coloured bars (C major), Cú plays a tune, the child plays it back ---------- */
  const NOTES = [["red", 0], ["orangeC", 2], ["yellow", 4], ["green", 5], ["blue", 7], ["purple", 9], ["pink", 11], ["white", 12]];
  const NOTE_HEX = { red: "#e53935", orangeC: "#fb8c00", yellow: "#fdd835", green: "#43a047", blue: "#1e88e5", purple: "#8e24aa", pink: "#f06292", white: "#f5f5f5" };
  /* a tune of n notes for the echo game: small steps for little ones */
  function tune(n, rnd = Math.random, span = 5) { const out = [Math.floor(rnd() * span)]; while (out.length < n) { let x = out[out.length - 1] + Math.floor(rnd() * 5) - 2; x = Math.max(0, Math.min(span - 1, x)); if (x !== out[out.length - 1] || rnd() < 0.2) out.push(x); } return out; }
  const MLEVELS = [{ lv: 1, title: "3 nốt", n: 3, span: 4 }, { lv: 2, title: "4 nốt", n: 4, span: 5 }, { lv: 3, title: "5 nốt", n: 5, span: 8 }];
  /* clap on the beat (camera): beats per round and tempo; also loud/quiet, fast/slow listening */
  const CLAP = { bpm: 90, beats: 16 };
  const OPPOSITES = [["loud", "quiet"], ["fast", "slow"], ["high", "low"]];

  const api = { HUNT, huntRound, CARE, care, PALETTE, SHAPES, shape, along, traceScore, DRAW, FEELS, FEEL_SCENES, CALM, SCI, sci, NOTES, NOTE_HEX, tune, MLEVELS, CLAP, OPPOSITES };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
