"use strict";
/* Sân Kỹ Năng: what the children learn, written once here. No DOM: loads in the page and in Node tests.
   WORDS  = the English words of every program (key -> English, Vietnamese, emoji, topic).
   SIMON  = Cú bảo (Simon Says): moves Cú can ask for (detector in pose-core.js) and 5 levels.
   POSES + DANCES = Nhảy cùng Cú: poses as segment angles (see pose-core.js), 3 dances of 4 phrases of 8 beats.
   RECIPES = Bếp Nhí: no-fire, no-sharp-knife recipes for 4+, steps in Vietnamese and English. */
const KNContent = (() => {
  const W = (en, vi, emoji, topic) => ({ en, vi, emoji, topic });
  const WORDS = {
    /* body and moves */
    hands: W("hands", "bàn tay", "🙌", "body"), nose: W("nose", "cái mũi", "👃", "body"), head: W("head", "cái đầu", "🙆", "body"),
    ears: W("ears", "đôi tai", "👂", "body"), shoulders: W("shoulders", "đôi vai", "🤷", "body"), tummy: W("tummy", "cái bụng", "🫃", "body"),
    knees: W("knees", "đầu gối", "🦵", "body"), toes: W("toes", "ngón chân", "🦶", "body"), hips: W("hips", "hông", "🧍", "body"),
    leg: W("leg", "cái chân", "🦵", "body"), arms: W("arms", "cánh tay", "💪", "body"),
    up: W("up", "lên trên", "⬆️", "move"), down: W("down", "xuống dưới", "⬇️", "move"), clap: W("clap", "vỗ tay", "👏", "move"),
    jump: W("jump", "nhảy", "🦘", "move"), sit: W("sit down", "ngồi xuống", "🪑", "move"), turn: W("turn around", "xoay một vòng", "🔄", "move"),
    stand: W("stand", "đứng", "🧍", "move"), touch: W("touch", "chạm", "👆", "move"), airplane: W("airplane", "máy bay", "✈️", "move"),
    left: W("left", "bên trái", "👈", "move"), right: W("right", "bên phải", "👉", "move"), one: W("one", "một", "1️⃣", "number"),
    two: W("two", "hai", "2️⃣", "number"), three: W("three", "ba", "3️⃣", "number"), big: W("big", "to", "🐘", "size"), small: W("small", "nhỏ", "🐭", "size"),
    strong: W("strong", "khoẻ", "💪", "move"), point: W("point", "chỉ tay", "👉", "move"), stop: W("stop", "dừng lại", "✋", "move"),
    /* animals and dance */
    bird: W("bird", "con chim", "🐦", "animal"), fly: W("fly", "bay", "🕊️", "move"), penguin: W("penguin", "chim cánh cụt", "🐧", "animal"),
    monkey: W("monkey", "con khỉ", "🐒", "animal"), star: W("star", "ngôi sao", "⭐", "thing"), robot: W("robot", "người máy", "🤖", "thing"),
    rainbow: W("rainbow", "cầu vồng", "🌈", "thing"), shine: W("shine", "toả sáng", "✨", "move"), reach: W("reach", "với tay", "🙋", "move"),
    /* kitchen */
    wash: W("wash", "rửa", "🧼", "kitchen"), peel: W("peel", "bóc vỏ", "🍌", "kitchen"), cut: W("cut", "cắt", "🔪", "kitchen"), mix: W("mix", "trộn", "🥄", "kitchen"),
    pour: W("pour", "rót", "🫗", "kitchen"), spread: W("spread", "phết", "🧈", "kitchen"), squeeze: W("squeeze", "vắt, nắm chặt", "🍋", "kitchen"),
    put: W("put", "đặt, cho vào", "👇", "kitchen"), roll: W("roll", "lăn, cuộn", "🍙", "kitchen"), stir: W("stir", "khuấy", "🥄", "kitchen"),
    bowl: W("bowl", "cái tô", "🥣", "kitchen"), spoon: W("spoon", "cái thìa", "🥄", "kitchen"), cup: W("cup", "cái cốc", "🥤", "kitchen"), plate: W("plate", "cái đĩa", "🍽️", "kitchen"),
    banana: W("banana", "quả chuối", "🍌", "food"), apple: W("apple", "quả táo", "🍎", "food"), grapes: W("grapes", "quả nho", "🍇", "food"),
    strawberry: W("strawberry", "quả dâu tây", "🍓", "food"), yogurt: W("yogurt", "sữa chua", "🥛", "food"), honey: W("honey", "mật ong", "🍯", "food"),
    bread: W("bread", "bánh mì", "🍞", "food"), cheese: W("cheese", "phô mai", "🧀", "food"), cucumber: W("cucumber", "dưa leo", "🥒", "food"),
    egg: W("egg", "quả trứng", "🥚", "food"), rice: W("rice", "cơm", "🍚", "food"), salt: W("salt", "muối", "🧂", "food"), seaweed: W("seaweed", "rong biển", "🟩", "food"),
    lemon: W("lemon", "quả chanh", "🍋", "food"), water: W("water", "nước", "💧", "food"), ice: W("ice", "đá", "🧊", "food"), biscuit: W("biscuit", "bánh quy", "🍪", "food"),
    yummy: W("yummy", "ngon quá", "😋", "kitchen")
  };

  /* ---------- Cú bảo (Simon Says) ---------- */
  /* det = detector in pose-core.js; times = how many times (counted moves) */
  const M = (id, det, en, vi, emoji, words, extra) => Object.assign({ id, det, en, vi, emoji, words }, extra || {});
  const MOVES = [
    M("handsUp", "handsUp", "Hands up!", "Giơ hai tay lên!", "🙌", ["hands", "up"]),
    M("nose", "nose", "Touch your nose!", "Chạm vào mũi!", "👃", ["touch", "nose"]),
    M("head", "head", "Touch your head!", "Chạm vào đầu!", "🙆", ["touch", "head"]),
    M("clap", "clap", "Clap your hands!", "Vỗ tay!", "👏", ["clap", "hands"]),
    M("jump", "jump", "Jump!", "Nhảy lên!", "🦘", ["jump"]),
    M("tummy", "tummy", "Touch your tummy!", "Xoa bụng!", "🫃", ["touch", "tummy"]),
    M("knees", "knees", "Touch your knees!", "Chạm đầu gối!", "🦵", ["touch", "knees"]),
    M("shoulders", "shoulders", "Touch your shoulders!", "Chạm vai!", "🤷", ["touch", "shoulders"]),
    M("airplane", "armsOut", "Be an airplane!", "Dang tay làm máy bay!", "✈️", ["airplane", "arms"]),
    M("sit", "squat", "Sit down!", "Ngồi xổm xuống!", "🪑", ["sit"]),
    M("ears", "ears", "Touch your ears!", "Chạm hai tai!", "👂", ["touch", "ears"]),
    M("hips", "hips", "Hands on hips!", "Chống tay vào hông!", "🧍", ["hands", "hips"]),
    M("oneLeg", "oneLeg", "Stand on one leg!", "Đứng một chân!", "🦩", ["stand", "one", "leg"], { hold: 900 }),
    M("turn", "turn", "Turn around!", "Xoay một vòng!", "🔄", ["turn"]),
    M("toes", "toes", "Touch your toes!", "Chạm ngón chân!", "🦶", ["touch", "toes"]),
    M("leftUp", "leftUp", "Raise your left hand!", "Giơ tay trái!", "✋", ["left", "hands", "up"]),
    M("rightUp", "rightUp", "Raise your right hand!", "Giơ tay phải!", "🤚", ["right", "hands", "up"]),
    M("leftLeg", "leftLeg", "Lift your left leg!", "Co chân trái lên!", "🦵", ["left", "leg"], { hold: 600 }),
    M("rightLeg", "rightLeg", "Lift your right leg!", "Co chân phải lên!", "🦵", ["right", "leg"], { hold: 600 }),
    M("jump2", "jump", "Jump two times!", "Nhảy hai lần!", "🦘", ["jump", "two"], { times: 2 }),
    M("jump3", "jump", "Jump three times!", "Nhảy ba lần!", "🦘", ["jump", "three"], { times: 3 }),
    M("clap2", "clap", "Clap two times!", "Vỗ tay hai cái!", "👏", ["clap", "two"], { times: 2 }),
    M("clap3", "clap", "Clap three times!", "Vỗ tay ba cái!", "👏", ["clap", "three"], { times: 3 })
  ];
  const move = id => MOVES.find(m => m.id === id) || null;
  /* trick = share of commands without "Cú says" (then the child stays still); win = seconds to do the move */
  const SIMON = [
    { lv: 1, title: "Làm quen", about: "6 động tác, Cú nói cả tiếng Việt.", moves: ["handsUp", "nose", "head", "clap", "jump", "tummy"], n: 6, trick: 0, win: 6, vi: "say" },
    { lv: 2, title: "Cú bảo mới làm", about: "Cú không nói \"Cú says\" thì con đứng yên nhé.", moves: ["handsUp", "nose", "head", "clap", "jump", "tummy", "knees", "shoulders", "airplane", "sit"], n: 8, trick: 0.3, win: 5, vi: "show" },
    { lv: 3, title: "Thêm động tác", about: "Tai, hông, đứng một chân, xoay vòng. Chỉ nghe tiếng Anh.", moves: ["knees", "shoulders", "airplane", "sit", "ears", "hips", "oneLeg", "turn", "toes", "nose", "head"], n: 8, trick: 0.3, win: 4.5, vi: "tap" },
    { lv: 4, title: "Trái và phải", about: "Left và right: tay trái, tay phải, chân trái, chân phải.", moves: ["leftUp", "rightUp", "leftLeg", "rightLeg", "handsUp", "ears", "hips", "airplane"], n: 8, trick: 0.3, win: 4.5, vi: "tap" },
    { lv: 5, title: "Đếm số", about: "Nhảy hai lần, vỗ tay ba cái: nghe số bằng tiếng Anh.", moves: ["jump2", "jump3", "clap2", "clap3", "leftUp", "rightUp", "oneLeg", "toes", "turn"], n: 8, trick: 0.3, win: 5.5, vi: "tap" }
  ];
  /* one round: n commands, never the same move twice in a row, about `trick` of them without "Cú says"
     (never the first one). rnd = random 0..1 (tests pass their own). */
  function simonRound(lv, rnd = Math.random) {
    const L = SIMON.find(x => x.lv === lv) || SIMON[0];
    const out = []; let last = null;
    const tricks = Math.round(L.n * L.trick);
    const trickAt = new Set();
    while (trickAt.size < tricks) trickAt.add(1 + Math.floor(rnd() * (L.n - 1)));
    for (let i = 0; i < L.n; i++) {
      let id; do { id = L.moves[Math.floor(rnd() * L.moves.length)]; } while (id === last && L.moves.length > 1);
      last = id; out.push({ move: id, says: !trickAt.has(i) });
    }
    return out;
  }

  /* ---------- Nhảy cùng Cú ---------- */
  const POSES = {
    stand: { aL: 8, fL: 8, aR: 8, fR: 8 },
    up: { aL: 165, fL: 172, aR: 165, fR: 172 },
    out: { aL: 90, fL: 90, aR: 90, fR: 90 },
    v: { aL: 135, fL: 140, aR: 135, fR: 140 },
    wings: { aL: 45, fL: 45, aR: 45, fR: 45 },
    leftUp: { aL: 165, fL: 172, aR: 8, fR: 8 },
    rightUp: { aL: 8, fL: 8, aR: 165, fR: 172 },
    muscle: { aL: 90, fL: 175, aR: 90, fR: 175 },
    robotA: { aL: 90, fL: 175, aR: 90, fR: 5 },
    robotB: { aL: 90, fL: 5, aR: 90, fR: 175 },
    hips: { aL: 45, fL: -60, aR: 45, fR: -60 },
    clapUp: { aL: 150, fL: -150, aR: 150, fR: -150 },
    star: { aL: 135, fL: 140, aR: 135, fR: 140, tL: 25, sL: 25, tR: 25, sR: 25 },
    wide: { aL: 90, fL: 90, aR: 90, fR: 90, tL: 25, sL: 25, tR: 25, sR: 25 },
    discoL: { aL: 150, fL: 155, aR: 30, fR: -50 },
    discoR: { aL: 30, fL: -50, aR: 150, fR: 155 },
    monkeyL: { aL: 165, fL: 172, aR: 45, fR: -60 },
    monkeyR: { aL: 45, fL: -60, aR: 165, fR: 172 },
    penguin: { aL: 18, fL: 55, aR: 18, fR: 55 }
  };
  const S = (pose, call, words) => ({ pose, call, words, beats: 2 });
  const DANCES = [
    { id: "animals", title: "Bữa tiệc thú", en: "Animal Party", emoji: "🐧", bpm: 92, root: 0, phrases: [
      { title: "Chim bay", moves: [S("out", "Fly like a bird!", ["bird", "fly"]), S("wings", "Flap, flap!", ["bird"]), S("out", "Fly!", ["fly"]), S("wings", "Flap!", ["bird"])] },
      { title: "Chim cánh cụt", moves: [S("penguin", "Penguin!", ["penguin"]), S("stand", "Stop!", ["stop"]), S("penguin", "Waddle, waddle!", ["penguin"]), S("hips", "Hands on hips!", ["hands", "hips"])] },
      { title: "Khỉ con", moves: [S("monkeyL", "Monkey!", ["monkey"]), S("monkeyR", "Monkey!", ["monkey"]), S("up", "Reach up high!", ["reach", "up"]), S("stand", "Down!", ["down"])] },
      { title: "Ngôi sao", moves: [S("star", "Twinkle star!", ["star"]), S("stand", "Small!", ["small"]), S("star", "Big star!", ["big", "star"]), S("v", "Hooray!", [])] }
    ] },
    { id: "robot", title: "Điệu nhảy người máy", en: "Robot Dance", emoji: "🤖", bpm: 100, root: 5, phrases: [
      { title: "Người máy", moves: [S("robotA", "Robot!", ["robot"]), S("robotB", "Beep!", ["robot"]), S("robotA", "Robot!", ["robot"]), S("robotB", "Boop!", ["robot"])] },
      { title: "Khoẻ mạnh", moves: [S("out", "Arms out!", ["arms"]), S("muscle", "Strong!", ["strong"]), S("out", "Arms out!", ["arms"]), S("muscle", "So strong!", ["strong"])] },
      { title: "Lên lên", moves: [S("leftUp", "Up!", ["up"]), S("rightUp", "Up!", ["up"]), S("leftUp", "Up!", ["up"]), S("rightUp", "Up, up!", ["up"])] },
      { title: "Kết bài", moves: [S("up", "Arms up!", ["arms", "up"]), S("hips", "Hands on hips!", ["hips"]), S("clapUp", "Clap!", ["clap"]), S("v", "Yeah!", [])] }
    ] },
    { id: "rainbow", title: "Disco cầu vồng", en: "Rainbow Disco", emoji: "🌈", bpm: 108, root: 7, phrases: [
      { title: "Chỉ tay", moves: [S("discoL", "Point!", ["point"]), S("discoR", "Point!", ["point"]), S("discoL", "Point up!", ["point", "up"]), S("discoR", "Point!", ["point"])] },
      { title: "Cầu vồng", moves: [S("v", "Rainbow!", ["rainbow"]), S("wings", "Down!", ["down"]), S("v", "Rainbow!", ["rainbow"]), S("wings", "Down!", ["down"])] },
      { title: "To và nhỏ", moves: [S("wide", "Big!", ["big"]), S("stand", "Small!", ["small"]), S("wide", "Big!", ["big"]), S("stand", "Small!", ["small"])] },
      { title: "Toả sáng", moves: [S("clapUp", "Clap!", ["clap"]), S("out", "Shine!", ["shine"]), S("up", "Reach!", ["reach"]), S("v", "Hooray!", [])] }
    ] }
  ];
  const dance = id => DANCES.find(d => d.id === id) || null;

  /* ---------- Bếp Nhí ---------- */
  /* ing = ingredients (word key, how many / how much); steps: en + vi, words, timer seconds, grown = a grown-up does or
     helps with this step, count = Cú counts aloud in English while the timer runs */
  const I = (w, qty, qtyEn) => ({ w, qty, qtyEn });
  const st = (en, vi, icon, words, extra) => Object.assign({ en, vi, icon, words }, extra || {});
  const WASH = st("Wash your hands with soap.", "Rửa tay bằng xà phòng trong 20 giây.", "🧼", ["wash", "hands"], { timer: 20, count: true });
  const RECIPES = [
    { id: "fruit-salad", title: "Salad trái cây sữa chua", en: "Fruit salad", emoji: "🥗", ages: "4+", minutes: 15,
      ing: [I("banana", "1 quả", "one banana"), I("apple", "nửa quả, ba mẹ cắt sẵn", "half an apple"), I("grapes", "6 quả", "six grapes"), I("yogurt", "1 hộp", "one cup"), I("honey", "1 thìa", "one spoon")],
      tools: ["bowl", "spoon", "plate"],
      steps: [WASH,
        st("Wash the fruit.", "Rửa nho và táo dưới vòi nước.", "💧", ["wash", "grapes", "apple"]),
        st("Peel the banana.", "Bóc vỏ chuối.", "🍌", ["peel", "banana"]),
        st("Cut the banana with a butter knife.", "Cắt chuối bằng dao phết bơ (dao không sắc). Ba mẹ ngồi cạnh con.", "🔪", ["cut", "banana"], { grown: true }),
        st("Put the fruit in the bowl.", "Cho chuối, táo, nho vào tô. Đếm nho bằng tiếng Anh nhé: one, two, three...", "🥣", ["put", "bowl"], { countTo: 6 }),
        st("Pour the yogurt.", "Rót sữa chua lên trái cây.", "🥛", ["pour", "yogurt"]),
        st("Add one spoon of honey.", "Thêm một thìa mật ong.", "🍯", ["honey", "spoon", "one"]),
        st("Mix, mix, mix!", "Trộn đều trong 15 giây.", "🥄", ["mix"], { timer: 15, count: true }),
        st("Yummy! Let's eat.", "Xong rồi! Mời cả nhà cùng ăn nhé.", "😋", ["yummy"])] },
    { id: "sandwich", title: "Bánh mì kẹp phô mai dưa leo", en: "Cheese sandwich", emoji: "🥪", ages: "4+", minutes: 10,
      ing: [I("bread", "2 lát", "two slices"), I("cheese", "1 lát", "one slice"), I("cucumber", "4 lát, ba mẹ cắt sẵn", "four slices")],
      tools: ["plate"],
      steps: [WASH,
        st("Put the bread on the plate.", "Đặt hai lát bánh mì lên đĩa.", "🍞", ["put", "bread", "plate"]),
        st("Put the cheese on the bread.", "Đặt lát phô mai lên một lát bánh mì.", "🧀", ["put", "cheese", "bread"]),
        st("Put four cucumber slices on the cheese.", "Xếp 4 lát dưa leo lên phô mai. Đếm: one, two, three, four!", "🥒", ["put", "cucumber"], { countTo: 4 }),
        st("Put the other bread on top.", "Úp lát bánh mì còn lại lên trên, ấn nhẹ.", "🥪", ["put", "bread", "up"]),
        st("Cut it into two triangles.", "Cắt chéo thành hai hình tam giác bằng dao phết bơ. Ba mẹ ngồi cạnh con.", "🔪", ["cut", "two"], { grown: true }),
        st("Yummy! Share with your family.", "Xong rồi! Mời ba mẹ một miếng nhé.", "😋", ["yummy"])] },
    { id: "rice-ball", title: "Cơm nắm rong biển", en: "Rice balls", emoji: "🍙", ages: "4+", minutes: 15,
      ing: [I("rice", "1 bát, ba mẹ để nguội bớt", "one bowl"), I("salt", "1 nhúm", "a little"), I("seaweed", "2 miếng", "two pieces")],
      tools: ["bowl", "spoon"],
      steps: [WASH,
        st("Is the rice warm, not hot?", "Ba mẹ kiểm tra cơm chỉ còn ấm, không nóng.", "🍚", ["rice"], { grown: true }),
        st("Put a spoon of rice on the plastic wrap.", "Múc một thìa cơm đặt lên miếng màng bọc thực phẩm.", "🥄", ["put", "rice", "spoon"]),
        st("Add a little salt.", "Rắc một nhúm muối nhỏ.", "🧂", ["salt"]),
        st("Squeeze and roll the rice.", "Gói màng bọc lại, nắm chặt và lăn thành viên tròn. Nắm trong 10 giây.", "🍙", ["squeeze", "roll", "rice"], { timer: 10, count: true }),
        st("Wrap the seaweed around it.", "Bóc màng bọc, quấn miếng rong biển quanh nắm cơm.", "🟩", ["seaweed"]),
        st("Make two more!", "Làm thêm hai nắm nữa. One, two, three rice balls!", "🍙", ["two", "three"], { countTo: 3 }),
        st("Yummy! Let's eat.", "Xong rồi! Ăn cùng cả nhà nhé.", "😋", ["yummy"])] },
    { id: "lemonade", title: "Nước chanh mật ong", en: "Honey lemonade", emoji: "🍋", ages: "4+", minutes: 10,
      ing: [I("lemon", "1 quả, ba mẹ cắt đôi", "one lemon"), I("water", "1 cốc", "one cup"), I("honey", "2 thìa", "two spoons"), I("ice", "3 viên", "three cubes")],
      tools: ["cup", "spoon"],
      steps: [WASH,
        st("Cut the lemon in half.", "Ba mẹ cắt đôi quả chanh giúp con.", "🔪", ["cut", "lemon"], { grown: true }),
        st("Squeeze the lemon.", "Vắt chanh vào cốc. Cẩn thận đừng dụi mắt nhé!", "🍋", ["squeeze", "lemon"]),
        st("Pour the water.", "Rót nước vào cốc.", "🫗", ["pour", "water", "cup"]),
        st("Add two spoons of honey.", "Thêm hai thìa mật ong: one, two!", "🍯", ["honey", "two", "spoon"], { countTo: 2 }),
        st("Stir, stir, stir!", "Khuấy đều trong 15 giây.", "🥄", ["stir"], { timer: 15, count: true }),
        st("Put in three ice cubes.", "Thả 3 viên đá: one, two, three!", "🧊", ["put", "ice", "three"], { countTo: 3 }),
        st("Yummy! Cheers!", "Xong rồi! Cụng ly với ba mẹ nào!", "😋", ["yummy"])] },
    { id: "biscuit-face", title: "Bánh quy mặt cười", en: "Biscuit faces", emoji: "🍪", ages: "4+", minutes: 15,
      ing: [I("biscuit", "4 cái", "four biscuits"), I("yogurt", "2 thìa (hoặc phô mai kem)", "two spoons"), I("strawberry", "2 quả, ba mẹ cắt lát", "two strawberries"), I("banana", "nửa quả", "half a banana")],
      tools: ["plate", "spoon"],
      steps: [WASH,
        st("Put four biscuits on the plate.", "Xếp 4 cái bánh quy lên đĩa: one, two, three, four.", "🍪", ["put", "biscuit", "plate"], { countTo: 4 }),
        st("Spread the yogurt on the biscuits.", "Phết sữa chua lên mặt bánh bằng thìa.", "🥄", ["spread", "yogurt"]),
        st("Peel the banana.", "Bóc vỏ chuối. Ba mẹ cắt khoanh nhỏ giúp con.", "🍌", ["peel", "banana"], { grown: true }),
        st("Make eyes with banana.", "Đặt hai khoanh chuối làm mắt.", "👀", ["put", "banana", "two"]),
        st("Make a smile with strawberry.", "Đặt lát dâu làm miệng cười.", "🍓", ["put", "strawberry"]),
        st("Make a happy face, a big face, a small face!", "Làm thêm các mặt khác: mặt to, mặt nhỏ, mặt ngộ nghĩnh.", "😄", ["big", "small"]),
        st("Yummy! Take a picture in your mind!", "Xong rồi! Kể cho ba mẹ nghe con làm mặt gì nhé.", "😋", ["yummy"])] }
  ];
  const recipe = id => RECIPES.find(r => r.id === id) || null;
  /* the pretend kitchen before cooking: one instruction per ingredient, "Put the X in the bowl", plus two that are not
     in the recipe, so the child has to listen */
  function pretend(r, rnd = Math.random) {
    const want = r.ing.map(i => i.w);
    const others = Object.keys(WORDS).filter(k => WORDS[k].topic === "food" && !want.includes(k));
    const extra = [];
    while (extra.length < 2 && others.length) extra.push(others.splice(Math.floor(rnd() * others.length), 1)[0]);
    const tiles = want.concat(extra).map(w => ({ w, k: rnd() })).sort((a, b) => a.k - b.k).map(x => x.w);
    const into = r.tools.includes("bowl") ? "bowl" : r.tools.includes("cup") ? "cup" : "plate";
    return { tiles, into, asks: want.map(w => ({ w, en: "Put the " + WORDS[w].en + " in the " + WORDS[into].en + ".", vi: "Cho " + WORDS[w].vi + " vào " + WORDS[into].vi + "." })) };
  }
  const NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
  const api = { WORDS, MOVES, move, SIMON, simonRound, POSES, DANCES, dance, RECIPES, recipe, pretend, NUM };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
