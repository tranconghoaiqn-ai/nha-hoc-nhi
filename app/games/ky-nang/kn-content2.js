"use strict";
/* Sân Kỹ Năng, đợt 2: content of Yoga thú, Thử thách vận động, Siêu nhân việc nhà, An toàn và lễ phép, Bé đi chợ and
   Kể chuyện cùng Cú. Adds its English words to KNContent.WORDS. No DOM: loads in the page and in Node tests.
   Written for children of 4 to 7. The safety scenarios are shown to a parent first (they open only after a parent
   has read them). */
const KNContent2 = (() => {
  const C = typeof KNContent !== "undefined" ? KNContent : require("./kn-content.js");
  const W = (en, vi, emoji, topic) => ({ en, vi, emoji, topic });
  Object.assign(C.WORDS, {
    tree: W("tree", "cái cây", "🌳", "thing"), flamingo: W("flamingo", "chim hồng hạc", "🦩", "animal"), frog: W("frog", "con ếch", "🐸", "animal"),
    giraffe: W("giraffe", "hươu cao cổ", "🦒", "animal"), elephant: W("elephant", "con voi", "🐘", "animal"), butterfly: W("butterfly", "con bướm", "🦋", "animal"),
    eagle: W("eagle", "đại bàng", "🦅", "animal"), cat: W("cat", "con mèo", "🐱", "animal"), dog: W("dog", "con chó", "🐶", "animal"),
    bunny: W("bunny", "chú thỏ", "🐰", "animal"), dragon: W("dragon", "con rồng", "🐉", "animal"), fish: W("fish", "con cá", "🐟", "food"),
    breathe: W("breathe", "hít thở", "🌬️", "move"), hold: W("hold", "giữ yên", "✋", "move"), slowly: W("slowly", "chậm rãi", "🐢", "move"),
    balance: W("balance", "giữ thăng bằng", "🤸", "move"), fast: W("fast", "nhanh", "⚡", "move"), squat: W("squat", "ngồi xổm", "🏋️", "move"),
    four: W("four", "bốn", "4️⃣", "number"), five: W("five", "năm", "5️⃣", "number"), six: W("six", "sáu", "6️⃣", "number"), seven: W("seven", "bảy", "7️⃣", "number"),
    eight: W("eight", "tám", "8️⃣", "number"), nine: W("nine", "chín", "9️⃣", "number"), ten: W("ten", "mười", "🔟", "number"), twenty: W("twenty", "hai mươi", "2️⃣0️⃣", "number"),
    hundred: W("hundred", "trăm", "💯", "number"), thousand: W("thousand", "nghìn", "💵", "number"),
    /* home */
    tidy: W("tidy up", "dọn gọn", "🧹", "home"), fold: W("fold", "gấp", "🧺", "home"), toys: W("toys", "đồ chơi", "🧸", "home"), shoes: W("shoes", "đôi giày", "👟", "home"),
    socks: W("socks", "đôi tất", "🧦", "home"), towel: W("towel", "khăn tắm", "🧣", "home"), plant: W("plant", "cây trồng", "🪴", "home"), table: W("table", "cái bàn", "🪑", "home"),
    bed: W("bed", "cái giường", "🛏️", "home"), pillow: W("pillow", "cái gối", "🛌", "home"), basket: W("basket", "cái giỏ", "🧺", "home"), box: W("box", "cái hộp", "📦", "home"),
    clothes: W("clothes", "quần áo", "👕", "home"), wipe: W("wipe", "lau", "🧽", "home"), book: W("book", "quyển sách", "📚", "home"), pair: W("pair", "một đôi", "👯", "home"),
    red: W("red", "màu đỏ", "🔴", "color"), blue: W("blue", "màu xanh dương", "🔵", "color"), yellow: W("yellow", "màu vàng", "🟡", "color"), green: W("green", "màu xanh lá", "🟢", "color"),
    /* manners and safety */
    hello: W("hello", "xin chào", "👋", "manners"), thanks: W("thank you", "cảm ơn", "🙏", "manners"), sorry: W("sorry", "xin lỗi", "🙇", "manners"),
    please: W("please", "làm ơn", "🥺", "manners"), goodbye: W("goodbye", "tạm biệt", "👋", "manners"), excuse: W("excuse me", "xin phép", "🙋", "manners"),
    help: W("help", "giúp đỡ", "🆘", "safety"), no: W("no", "không", "🙅", "safety"), fire: W("fire", "đám cháy", "🔥", "safety"), look: W("look", "nhìn", "👀", "safety"),
    listen: W("listen", "lắng nghe", "👂", "safety"), wait: W("wait", "chờ", "⏳", "safety"), friend: W("friend", "người bạn", "🧒", "manners"), share: W("share", "chia sẻ", "🤝", "manners"),
    /* shop */
    money: W("money", "tiền", "💰", "shop"), buy: W("buy", "mua", "🛒", "shop"), shop: W("shop", "cửa hàng", "🏪", "shop"), cheap: W("cheap", "rẻ", "👍", "shop"),
    expensive: W("expensive", "đắt", "💎", "shop"), milk: W("milk", "sữa", "🥛", "food"), candy: W("candy", "kẹo", "🍬", "food"), carrot: W("carrot", "cà rốt", "🥕", "food"),
    orange: W("orange", "quả cam", "🍊", "food"), watermelon: W("watermelon", "dưa hấu", "🍉", "food"), cake: W("cake", "bánh ngọt", "🍰", "food"), corn: W("corn", "bắp ngô", "🌽", "food"),
    /* story */
    forest: W("forest", "khu rừng", "🌲", "place"), sea: W("sea", "biển", "🌊", "place"), space: W("space", "vũ trụ", "🚀", "place"), park: W("park", "công viên", "🏞️", "place"),
    school: W("school", "trường học", "🏫", "place"), castle: W("castle", "lâu đài", "🏰", "place"), hat: W("hat", "cái mũ", "🎩", "thing"), ball: W("ball", "quả bóng", "⚽", "thing"),
    umbrella: W("umbrella", "cái ô", "☂️", "thing"), key: W("key", "chìa khoá", "🔑", "thing"), happy: W("happy", "vui", "😊", "feel"), sad: W("sad", "buồn", "😢", "feel"),
    brave: W("brave", "dũng cảm", "🦁", "feel"), kind: W("kind", "tốt bụng", "💗", "feel"), astronaut: W("astronaut", "phi hành gia", "🧑‍🚀", "animal")
  });

  /* ---------- Yoga thú ---------- */
  const YPOSE = {
    tree: { aL: 150, fL: -150, aR: 150, fR: -150, tL: 55, sL: -50, tR: 4, sR: 4 },
    star: { aL: 135, fL: 140, aR: 135, fR: 140, tL: 25, sL: 25, tR: 25, sR: 25 },
    flamingo: { aL: 90, fL: 90, aR: 90, fR: 90, tL: 85, sL: 0, tR: 4, sR: 4 },
    eagle: { aL: 100, fL: 110, aR: 100, fR: 110, tL: 4, sL: 4, tR: 4, sR: 4 },
    frog: { aL: 15, fL: -20, aR: 15, fR: -20, tL: 65, sL: -15, tR: 65, sR: -15 },
    giraffe: { aL: 170, fL: 175, aR: 170, fR: 175, tL: 4, sL: 4, tR: 4, sR: 4 },
    elephant: { aL: -15, fL: -10, aR: -15, fR: -10, tL: 12, sL: 12, tR: 12, sR: 12 },
    butterfly: { aL: 70, fL: -150, aR: 70, fR: -150, tL: 4, sL: 4, tR: 4, sR: 4 }
  };
  const Y = (id, en, vi, emoji, words, tip) => ({ id, en, vi, emoji, words, tip, pose: YPOSE[id] });
  const YOGA = [
    Y("giraffe", "Be a tall giraffe!", "Làm hươu cao cổ: vươn hai tay thật cao.", "🦒", ["giraffe", "up"], "Kiễng chân và vươn tay lên trời."),
    Y("star", "Be a big star!", "Làm ngôi sao: dang tay, dang chân.", "⭐", ["star", "big"], "Tay chân dang rộng như năm cánh sao."),
    Y("eagle", "Be an eagle! Open your wings.", "Làm đại bàng: dang cánh ngang vai.", "🦅", ["eagle", "fly"], "Hai tay ngang vai, nhìn thẳng."),
    Y("elephant", "Be an elephant! Swing your trunk.", "Làm voi: chắp tay buông trước bụng như vòi voi.", "🐘", ["elephant"], "Hai tay chụm lại, đung đưa thật chậm."),
    Y("frog", "Be a frog! Squat down.", "Làm ếch: ngồi xổm, dạng gối.", "🐸", ["frog", "squat"], "Ngồi thấp, hai tay chạm đất giữa hai chân."),
    Y("butterfly", "Be a butterfly!", "Làm bướm: tay chạm vai, khuỷu tay mở như cánh.", "🦋", ["butterfly"], "Khuỷu tay mở rộng ra hai bên."),
    Y("tree", "Be a tree! Hold it.", "Làm cây: chắp tay trên đầu, co một chân.", "🌳", ["tree", "hold", "balance"], "Nhìn một điểm phía trước để không ngã."),
    Y("flamingo", "Be a flamingo! Stand on one leg.", "Làm hồng hạc: dang tay, đứng một chân.", "🦩", ["flamingo", "one", "leg"], "Co chân lên chậm rãi, giữ yên.")
  ];
  const YLEVELS = [
    { lv: 1, title: "Thú dễ thương", about: "5 tư thế đứng vững, giữ 4 giây.", poses: ["giraffe", "star", "eagle", "elephant", "butterfly"], hold: 4, max: 20 },
    { lv: 2, title: "Thăng bằng", about: "Thêm ếch, cây, hồng hạc. Giữ 5 giây.", poses: ["star", "frog", "tree", "eagle", "flamingo", "giraffe"], hold: 5, max: 25 },
    { lv: 3, title: "Thử thách yoga", about: "Cả 8 tư thế, giữ 7 giây.", poses: ["giraffe", "frog", "tree", "butterfly", "flamingo", "elephant", "star", "eagle"], hold: 7, max: 30 }
  ];
  const yoga = id => YOGA.find(y => y.id === id) || null;

  /* ---------- Thử thách vận động ---------- */
  /* kind: "count" (how many in `secs`) or "hold" (longest time held, up to `secs`) */
  const CHALLENGES = [
    { id: "jumps", det: "jump", kind: "count", secs: 30, en: "How many jumps?", vi: "Nhảy tại chỗ thật nhiều lần trong 30 giây!", emoji: "🦘", words: ["jump", "fast"], goal: [10, 20, 30] },
    { id: "squats", det: "squat", kind: "count", secs: 30, en: "Squat and stand up!", vi: "Ngồi xổm rồi đứng lên, càng nhiều càng giỏi.", emoji: "🏋️", words: ["squat", "stand"], goal: [5, 10, 15] },
    { id: "reach", det: "handsUp", kind: "count", secs: 30, en: "Reach up high!", vi: "Giơ hai tay lên trời rồi hạ xuống, nhanh nào!", emoji: "🙌", words: ["reach", "up", "down"], goal: [8, 15, 22] },
    { id: "balance", det: "oneLeg", kind: "hold", secs: 30, en: "Balance on one leg!", vi: "Đứng một chân, giữ được bao lâu?", emoji: "🦩", words: ["balance", "one", "leg"], goal: [5, 12, 20] },
    { id: "airplane", det: "armsOut", kind: "hold", secs: 30, en: "Fly like an airplane!", vi: "Dang tay làm máy bay, giữ thật lâu.", emoji: "✈️", words: ["airplane", "arms", "hold"], goal: [10, 20, 30] }
  ];
  const challenge = id => CHALLENGES.find(c => c.id === id) || null;

  /* ---------- Siêu nhân việc nhà ---------- */
  const CH = (id, en, vi, emoji, minutes, age, words) => ({ id, en, vi, emoji, minutes, age, words });
  const CHORES = [
    CH("toys", "Tidy up your toys. Put them in the box.", "Dọn đồ chơi vào hộp.", "🧸", 5, 4, ["tidy", "toys", "box", "put"]),
    CH("colors", "Sort the toys by color: red, blue, yellow!", "Xếp đồ chơi theo màu: đỏ, xanh, vàng.", "🎨", 5, 4, ["red", "blue", "yellow", "toys"]),
    CH("shoes", "Put your shoes in pairs.", "Xếp giày dép thành từng đôi ngay ngắn.", "👟", 3, 4, ["shoes", "pair"]),
    CH("clothes", "Put your clothes in the basket.", "Bỏ quần áo bẩn vào giỏ.", "👕", 3, 4, ["clothes", "basket", "put"]),
    CH("books", "Put the books on the shelf.", "Cất sách lên kệ.", "📚", 4, 4, ["book", "put"]),
    CH("plants", "Water the plants.", "Tưới cây (một cốc nước nhỏ thôi).", "🪴", 3, 4, ["water", "plant"]),
    CH("table", "Set the table: one spoon for everyone.", "Dọn bàn ăn: mỗi người một cái thìa.", "🥄", 4, 5, ["table", "spoon", "one"]),
    CH("socks", "Find the pairs of socks.", "Tìm và ghép các đôi tất.", "🧦", 5, 5, ["socks", "pair"]),
    CH("towels", "Fold the small towels.", "Gấp khăn nhỏ làm đôi rồi làm tư.", "🧺", 5, 5, ["fold", "towel"]),
    CH("bed", "Make your bed. Put the pillow on top.", "Kéo chăn phẳng, đặt gối lên đầu giường.", "🛏️", 4, 5, ["bed", "pillow"]),
    CH("wipe", "Wipe the table.", "Lau bàn bằng khăn ẩm.", "🧽", 4, 6, ["wipe", "table"])
  ];
  const chore = id => CHORES.find(c => c.id === id) || null;
  /* today's three missions: depends on the date (the same all day), never ones above the child's age */
  function choresFor(day, age = 5) {
    const ok = CHORES.filter(c => c.age <= Math.max(4, age || 5));
    let h = 0; for (const ch of String(day)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const out = [];
    for (let i = 0; out.length < Math.min(3, ok.length); i++) { const c = ok[(h + i * 7) % ok.length]; if (!out.includes(c)) out.push(c); else h++; }
    return out.map(c => c.id);
  }

  /* ---------- An toàn và lễ phép ---------- */
  /* safety: for a parent to read first. choices: [text, right] */
  const S = (id, emoji, vi, q, choices, why, en, words) => ({ id, emoji, vi, q, choices, why, en, words });
  const SAFETY = [
    S("stranger", "🍬", "Một người lạ ở công viên cho con kẹo và rủ con đi xem chó con.", "Con làm gì?",
      [["Nói \"Không, cảm ơn\" rồi chạy về chỗ ba mẹ", 1], ["Đi theo xem chó con một chút", 0], ["Nhận kẹo rồi đứng nói chuyện", 0]],
      "Không đi với người lạ, không nhận quà của người lạ. Về ngay với ba mẹ và kể lại.", "No, thank you!", ["no", "thanks"]),
    S("lost", "🛒", "Con bị lạc ba mẹ trong siêu thị.", "Con làm gì?",
      [["Đứng yên một chỗ, nhờ cô chú nhân viên mặc đồng phục hoặc mẹ có em bé giúp", 1], ["Chạy ra ngoài đường tìm ba mẹ", 0], ["Đi theo bất kỳ ai nói biết ba mẹ con", 0]],
      "Đứng yên để ba mẹ tìm. Nhờ nhân viên cửa hàng hoặc một người mẹ đang dắt con. Nói tên con và số điện thoại ba mẹ.", "Help! I am lost.", ["help"]),
    S("road", "🚦", "Con muốn sang bên kia đường.", "Con làm gì?",
      [["Nắm tay người lớn, dừng lại, nhìn trái, nhìn phải, lắng nghe rồi mới đi", 1], ["Chạy thật nhanh qua đường", 0], ["Đi qua giữa hai xe đang đỗ", 0]],
      "Luôn nắm tay người lớn. Dừng, nhìn, nghe: Stop, look, listen!", "Stop, look, listen!", ["stop", "look", "listen"]),
    S("fire", "🔥", "Con ngửi thấy mùi khói, thấy lửa trong nhà.", "Con làm gì?",
      [["Hét to \"Cháy!\", ra khỏi nhà ngay, không quay lại lấy đồ chơi", 1], ["Trốn vào gầm giường", 0], ["Lấy nước tự dập lửa", 0]],
      "Ra ngoài ngay, cúi thấp nếu có khói, gọi người lớn. Số cứu hoả là 114.", "Fire! Get out!", ["fire", "help"]),
    S("socket", "🔌", "Con thấy ổ điện và một cái kẹp tóc.", "Con làm gì?",
      [["Không chạm vào ổ điện, gọi ba mẹ", 1], ["Thử cắm kẹp tóc vào xem", 0], ["Lấy tay ướt rút phích cắm", 0]],
      "Ổ điện rất nguy hiểm. Không bao giờ cho đồ vật hay ngón tay vào.", "No touching!", ["no", "touch"]),
    S("medicine", "💊", "Con thấy mấy viên thuốc màu đẹp như kẹo trên bàn.", "Con làm gì?",
      [["Không ăn, mang báo cho ba mẹ", 1], ["Ăn thử một viên", 0], ["Chia cho em cùng ăn", 0]],
      "Thuốc không phải kẹo. Chỉ uống thuốc khi ba mẹ đưa.", "That is not candy!", ["no", "candy"]),
    S("body", "🙅", "Có ai đó muốn chạm vào chỗ đồ bơi che kín trên người con, hoặc bảo con giữ bí mật.", "Con làm gì?",
      [["Nói to \"Không!\", tránh ra và kể ngay với ba mẹ", 1], ["Giữ bí mật vì người đó dặn", 0], ["Để yên cho người đó làm", 0]],
      "Cơ thể con là của con. Không ai được chạm vào chỗ đồ bơi che kín. Không có bí mật nào phải giấu ba mẹ.", "No! Stop!", ["no", "stop"]),
    S("call", "📞", "Ba mẹ bị ngã, không trả lời con.", "Con làm gì?",
      [["Gọi người lớn gần nhất, hoặc gọi 115 nói địa chỉ nhà", 1], ["Ngồi chờ ba mẹ tự dậy", 0], ["Đi chơi tiếp", 0]],
      "115 là cấp cứu, 114 cứu hoả, 113 công an. Con tập nhớ địa chỉ nhà và số điện thoại ba mẹ cùng ba mẹ nhé.", "Help, please!", ["help", "please"])
  ];
  const P = (id, emoji, vi, en, wrong, words) => ({ id, emoji, vi, en, wrong, words });
  const POLITE = [
    P("hello", "👋", "Con gặp cô giáo buổi sáng.", "Hello! Good morning!", ["Goodbye!", "Sorry!"], ["hello"]),
    P("thanks", "🎁", "Bạn tặng con một món quà.", "Thank you!", ["Excuse me!", "Hello!"], ["thanks"]),
    P("sorry", "💥", "Con lỡ va vào bạn làm bạn ngã.", "I'm sorry! Are you OK?", ["Thank you!", "Goodbye!"], ["sorry"]),
    P("play", "🧸", "Con muốn chơi cùng các bạn.", "Can I play with you?", ["I'm sorry!", "No, thank you!"], ["play", "friend"].filter(Boolean)),
    P("help", "📦", "Hộp quá nặng, con cần người giúp.", "Can you help me, please?", ["Goodbye!", "Hello!"], ["help", "please"]),
    P("excuse", "🚶", "Con cần đi qua chỗ hai người lớn đang nói chuyện.", "Excuse me, please.", ["Thank you!", "Good night!"], ["excuse", "please"]),
    P("share", "🍪", "Con có bánh, bạn ngồi cạnh không có.", "Do you want some? Let's share!", ["Go away!", "Goodbye!"], ["share"]),
    P("bye", "🏫", "Hết giờ học, con chào cô về.", "Goodbye! See you tomorrow!", ["Hello!", "I'm sorry!"], ["goodbye"]),
    P("name", "🧒", "Một bạn mới hỏi tên con.", "My name is …. What's your name?", ["Thank you!", "Excuse me!"], ["hello", "friend"])
  ].map(p => Object.assign(p, { words: p.words.filter(w => C.WORDS[w]) }));

  /* ---------- Bé đi chợ ---------- */
  const NOTES = [1, 2, 5, 10, 20, 50];   /* nghìn đồng */
  const NOTE_COLOR = { 1: "#c9a86b", 2: "#a88a6e", 5: "#6b7ec9", 10: "#c9a03b", 20: "#3b78c9", 50: "#c9467b" };
  const GOODS = [
    { w: "candy", price: 1 }, { w: "egg", price: 3 }, { w: "banana", price: 2 }, { w: "carrot", price: 4 }, { w: "apple", price: 5 },
    { w: "orange", price: 6 }, { w: "milk", price: 8 }, { w: "corn", price: 7 }, { w: "bread", price: 10 }, { w: "cake", price: 15 },
    { w: "fish", price: 20 }, { w: "watermelon", price: 25 }
  ];
  const SHOP = [
    { lv: 1, title: "Trả đúng tiền", about: "Mua một món, đưa đúng số tiền.", kind: "pay", maxSum: 10, items: [1, 1] },
    { lv: 2, title: "Mua theo danh sách", about: "Mua 2 đến 3 món, cộng tiền rồi trả.", kind: "pay", maxSum: 20, items: [2, 3] },
    { lv: 3, title: "Tiền thối", about: "Đưa tờ tiền lớn, nhận lại tiền thối đúng chưa?", kind: "change", maxSum: 20, items: [1, 2] },
    { lv: 4, title: "Cái nào rẻ hơn?", about: "So giá, chọn món rẻ hơn hoặc đắt hơn.", kind: "compare", maxSum: 50, items: [2, 2] }
  ];
  const sayPrice = k => (k < C.NUM.length ? C.NUM[k] : String(k)) + " thousand dong";
  /* one task. rnd = 0..1 */
  function shopTask(lv, rnd = Math.random) {
    const L = SHOP.find(x => x.lv === lv) || SHOP[0];
    const pick = n => { const pool = GOODS.filter(g => g.price <= L.maxSum); const out = []; let guard = 0; while (out.length < n && guard++ < 200) { const g = pool[Math.floor(rnd() * pool.length)]; if (!out.includes(g) && out.reduce((a, x) => a + x.price, 0) + g.price <= L.maxSum) out.push(g); } return out; };
    const n = L.items[0] + Math.floor(rnd() * (L.items[1] - L.items[0] + 1));
    if (L.kind === "compare") {
      const pool = GOODS.filter(g => g.price <= L.maxSum); let a, b;
      do { a = pool[Math.floor(rnd() * pool.length)]; b = pool[Math.floor(rnd() * pool.length)]; } while (a.price === b.price);
      const cheap = rnd() < 0.5;
      return { kind: "compare", items: [a, b], cheap, answer: (cheap ? (a.price < b.price ? a : b) : (a.price > b.price ? a : b)).w,
        en: cheap ? "Which one is cheaper?" : "Which one is more expensive?", vi: cheap ? "Món nào rẻ hơn?" : "Món nào đắt hơn?" };
    }
    const items = pick(n), total = items.reduce((a, x) => a + x.price, 0);
    const en = "I want " + items.map(g => "one " + C.WORDS[g.w].en).join(" and ") + ", please.";
    if (L.kind === "change") {
      const paid = NOTES.find(x => x > total) || 50;
      return { kind: "change", items, total, paid, answer: paid - total, en, vi: "Con đưa tờ " + paid + " nghìn. Cô bán hàng thối lại bao nhiêu?" };
    }
    return { kind: "pay", items, total, answer: total, en, vi: items.length === 1 ? "Đưa đúng " + total + " nghìn đồng nhé." : "Cộng giá các món rồi đưa đúng số tiền nhé." };
  }
  /* fewest notes that make `k` (to show the answer) */
  function notesFor(k) { const out = []; for (const n of NOTES.slice().reverse()) while (k >= n) { out.push(n); k -= n; } return out; }

  /* ---------- Kể chuyện cùng Cú ---------- */
  const HEROES = ["bunny", "cat", "dragon", "robot", "elephant", "astronaut"];
  const PLACES = ["forest", "sea", "space", "park", "school", "castle"];
  const THINGS = ["hat", "ball", "umbrella", "key", "star", "apple"];
  const ADJ = { bunny: "nhỏ xíu", cat: "tinh nghịch", dragon: "hiền lành", robot: "vui tính", elephant: "to lớn", astronaut: "dũng cảm" };
  const PLACE_VI = { forest: "trong khu rừng xanh", sea: "bên bờ biển", space: "ngoài vũ trụ", park: "ở công viên", school: "ở trường học", castle: "trong toà lâu đài" };
  const FRIEND = { forest: "frog", sea: "fish", space: "star", park: "dog", school: "friend", castle: "dragon" };
  const MAGIC = { hat: "lấy ra được một chiếc cầu vồng", ball: "nảy cao tới tận mây", umbrella: "bay lên như chiếc khinh khí cầu", key: "mở được cánh cửa bí mật", star: "toả sáng soi đường", apple: "to bằng cả ngôi nhà" };
  /* a story of 5 pages from three choices and one decision on page 3 (a = help the friend, b = ask for help) */
  function story(hero, place, thing, choice = "a") {
    const H = C.WORDS[hero], Pl = C.WORDS[place], T = C.WORDS[thing], F = C.WORDS[FRIEND[place]] || C.WORDS.friend;
    const name = H.vi[0].toUpperCase() + H.vi.slice(1);
    const pages = [
      { pic: H.emoji + Pl.emoji, vi: "Ngày xửa ngày xưa, có một " + H.vi + " " + ADJ[hero] + " sống " + PLACE_VI[place] + ".", en: "This is a " + H.en + ". The " + H.en + " lives in the " + Pl.en + ".", words: [hero, place] },
      { pic: T.emoji + "✨", vi: "Một hôm, " + H.vi + " tìm thấy một " + T.vi + " thần kỳ. " + T.vi[0].toUpperCase() + T.vi.slice(1) + " có thể " + MAGIC[thing] + "!", en: "Look! A magic " + T.en + "!", words: [thing, "look"] },
      { pic: F.emoji + "😢", vi: "Bỗng " + H.vi + " nghe tiếng khóc. Một " + F.vi + " bị lạc đường, rất buồn.", en: "Oh no! The " + F.en + " is sad.", words: [FRIEND[place] in C.WORDS ? FRIEND[place] : "friend", "sad"], choose: true },
      choice === "a"
        ? { pic: T.emoji + F.emoji + "💗", vi: name + " dùng " + T.vi + " thần kỳ để giúp " + F.vi + " tìm đường về nhà.", en: "The " + H.en + " helps the " + F.en + ". So kind!", words: ["help", "kind"] }
        : { pic: "🦉" + H.emoji + F.emoji, vi: name + " chạy đi nhờ bác Cú thông thái. Cả ba cùng nhau đưa " + F.vi + " về nhà.", en: "\"Can you help me, please?\" Cú says: \"Yes!\"", words: ["help", "please"] },
      { pic: H.emoji + F.emoji + "😊", vi: F.vi[0].toUpperCase() + F.vi.slice(1) + " cảm ơn " + H.vi + ". Từ đó hai bạn là bạn thân. Hết!", en: "\"Thank you!\" Now they are friends. The end!", words: ["thanks", "friend", "happy"] }
    ];
    return { title: name + " và " + T.vi + " thần kỳ", en: "The " + H.en + " and the magic " + T.en, hero, place, thing, choice, pages };
  }

  const api = { YOGA, YLEVELS, yoga, CHALLENGES, challenge, CHORES, chore, choresFor, SAFETY, POLITE, NOTES, NOTE_COLOR, GOODS, SHOP, shopTask, notesFor, sayPrice,
    HEROES, PLACES, THINGS, story };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
