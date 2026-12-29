"use strict";
/* 🎓 How to play a scale or an arpeggio, not only which notes: the way guitar teachers and the well-known courses
   build it (one finger per fret, the shape and its root first, strict alternate picking for scales, economy picking
   for arpeggios, slow first then a speed ladder, chord tones on the strong beats, then use it in music).
   For an exercise of notes ["string:fret"]:
   - fingers(): the left-hand finger of each note (0 = open string), from the chord shape the hand holds for an
     arpeggio, else one finger per fret in a position that moves only when it must (a shift is marked)
   - picks(): the pick stroke of each note, "d" down or "u" up (alternate, or economy: a string change in the same
     direction keeps the stroke, like a slow strum split into notes)
   - lesson(): goal, left hand, right hand, common mistakes, steps and the stage of the program it belongs to
   - after(): after a graded take, where the misses gather (string changes, finger 4, up strokes, wrong pitches)
   No DOM. Written for this app; the content is general teaching, not taken from any course. */
const GTeach = (() => {
  const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
  /* frets (string 6 → 1) and the fingers that hold them, for the chord shapes the arpeggios use */
  const HOLD = {
    Am: ["x02210", "x02310"], A: ["x02220", "x01230"], C: ["x32010", "x32010"], G: ["320003", "210003"], E: ["022100", "023100"],
    E7: ["020100", "020100"], Em: ["022000", "023000"], Dm: ["xx0231", "xx0231"], D: ["xx0232", "xx0132"], F: ["xx3211", "xx3211"],
    A7: ["x02020", "x02030"], D7: ["xx0212", "xx0213"], B7: ["x21202", "x21304"], Bb: ["x13331", "x12341"], Bm: ["x24432", "x13421"]
  };
  const sf = t => t.split(":").map(Number);
  const midi = t => { const [s, f] = sf(t); return OPEN[s] + f; };
  const pc = m => ((m % 12) + 12) % 12;
  const ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const rootOf = name => { const m = /^([A-G])([#b]?)/.exec(name || ""); return m ? (ROOT[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + 12) % 12 : null; };

  /* the chord a note is played over: one chord per bar of `per` notes */
  const chordAt = (ex, i) => ex.chords && ex.chords.length ? ex.chords[Math.floor(i / perBar(ex)) % ex.chords.length] : null;
  const perBar = ex => 4 * (ex.sub || 1);

  function fingers(ex) {
    const notes = ex.notes || [], out = [], shift = [];
    const fretted = notes.map(t => sf(t)[1]).filter(f => f > 0);
    if (!fretted.length) return { fingers: notes.map(() => 0), shift: notes.map(() => false) };
    const lo = Math.min(...fretted), hi = Math.max(...fretted);
    /* a box (up to 5 frets) is held without moving the hand, one finger per fret: the hand sits where the fewest
       places need a finger to reach out, and two places on one string never share a finger. Open position: the fret
       is the finger. Wider runs move the hand (marked). */
    const boxFinger = new Map();
    if (hi - lo <= 4) {
      const places = [...new Set(notes.filter(t => sf(t)[1] > 0))].map(sf);
      const cost = p => places.filter(([, f]) => f - p + 1 < 1 || f - p + 1 > 4).length;
      const pos = hi <= 4 ? 1 : hi - lo === 4 && cost(lo + 1) <= cost(lo) ? lo + 1 : lo;
      for (let st = 1; st <= 6; st++) {
        const fr = [...new Set(places.filter(([s]) => s === st).map(([, f]) => f))].sort((x, y) => x - y);
        const fi = fr.map(f => Math.max(1, Math.min(4, f - pos + 1)));
        for (let k = 1; k < fi.length; k++) if (fi[k] <= fi[k - 1]) fi[k] = fi[k - 1] + 1;
        for (let k = fi.length - 1; k >= 0; k--) { if (fi[k] > 4) fi[k] = 4; if (k > 0 && fi[k - 1] >= fi[k]) fi[k - 1] = fi[k] - 1; }
        fr.forEach((f, k) => boxFinger.set(st + ":" + f, Math.max(1, fi[k])));
      }
    }
    let pos = lo;
    notes.forEach((t, i) => {
      const [s, f] = sf(t); let moved = false;
      const ch = ex.arp !== false && chordAt(ex, i), hold = ch && HOLD[ch];
      if (f === 0) { out.push(0); shift.push(false); return; }
      if (hold) {
        const k = 6 - s, fr = hold[0][k], fi = hold[1][k];
        if (fr !== "x" && +fr === f && +fi > 0) { out.push(+fi); shift.push(false); return; }
      }
      if (boxFinger.has(t)) { out.push(boxFinger.get(t)); shift.push(false); return; }
      if (f < pos) { pos = f; moved = i > 0; } else if (f > pos + 3) { pos = f - 3; moved = i > 0; }
      out.push(f - pos + 1); shift.push(moved);
    });
    return { fingers: out, shift };
  }

  /* economy for arpeggios and chord loops, strict alternate for everything else */
  const pickMode = ex => /^(arp-|loop-|song)/.test(ex.id || "") ? "eco" : "alt";
  function picks(ex) {
    const notes = ex.notes || [], mode = pickMode(ex), out = [];
    notes.forEach((t, i) => {
      if (!i) { out.push("d"); return; }
      const s = sf(t)[0], p = sf(notes[i - 1])[0], prev = out[i - 1];
      if (mode === "eco" && s !== p) out.push(s < p ? "d" : "u");
      else out.push(prev === "d" ? "u" : "d");
    });
    return out;
  }
  /* the scale's root (pitch class), for marking it on the shape */
  function root(ex) {
    const id = ex.id || "";
    if (/^(c-major|caged)/.test(id)) return 0;
    if (/^(penta|a-minor|harm|grp)/.test(id)) return 9;
    if (ex.chords && ex.chords.length) return rootOf(ex.chords[0]);
    return null;
  }
  /* the shape on the neck: frets shown, each place once with its finger and whether it is the root */
  function shape(ex) {
    const f = fingers(ex).fingers, r = root(ex), seen = new Map();
    (ex.notes || []).forEach((t, i) => { if (!seen.has(t)) { const [s, fr] = sf(t); seen.set(t, { s, f: fr, finger: f[i], root: r != null && pc(midi(t)) === r }); } });
    const dots = [...seen.values()], frs = dots.map(d => d.f).filter(x => x > 0);
    const lo = frs.length ? Math.min(...frs) : 1, hi = frs.length ? Math.max(...frs) : 4;
    return { dots, from: Math.max(1, lo), to: Math.max(hi, lo + 3) };
  }

  /* ---------- the program: stages, in the order the courses teach them ---------- */
  const STAGES = [
    { id: "hand", name: "Tay quen phím", what: "mỗi ngón một phím, gảy luân phiên" },
    { id: "box1", name: "Thế pentatonic đầu tiên", what: "hình, nốt gốc, hai nốt mỗi dây" },
    { id: "arp", name: "Arpeggio hợp âm", what: "giữ thế hợp âm, gảy tiết kiệm" },
    { id: "loop", name: "Arpeggio theo vòng", what: "nốt hợp âm rơi vào phách 1" },
    { id: "scale7", name: "Âm giai 7 nốt", what: "thế tay trưởng, thứ, hòa âm" },
    { id: "boxes", name: "Nối các thế", what: "5 thế phủ cả cần đàn" },
    { id: "seq", name: "Chùm nốt và tốc độ", what: "chùm 3, chùm 4, thang tốc độ" },
    { id: "use", name: "Dùng trong bài", what: "solo mẫu, vòng của bài đang tập" }
  ];
  function stageOf(ex) {
    const id = ex.id || "";
    if (id === "chromatic") return "hand";
    if (id === "penta-am" || id === "penta-1") return "box1";
    if (/^arp-/.test(id)) return "arp";
    if (/^loop-/.test(id)) return "loop";
    if (/^(c-major|a-minor|harm)/.test(id)) return "scale7";
    if (/^(caged|penta-[2-5])/.test(id)) return "boxes";
    if (/^(grp|penta-am-fast)/.test(id)) return "seq";
    if (id === "song") return "use";
    return "hand";
  }

  const STEPS = [
    { id: "look", name: "Xem hình", how: "Bấm thử từng nốt theo số ngón, chưa cần nhịp. Tìm các nốt gốc (chấm đậm)." },
    { id: "hear", name: "Nghe mẫu", how: "Nghe một lần, mắt dõi theo mũi tên ↓↑ dưới mỗi nốt." },
    { id: "r60", name: "60%", ratio: 0.6, how: "Chơi chậm đến khi đạt 85%. Chậm mà sạch tiếng hơn nhanh mà sót." },
    { id: "r80", name: "80%", ratio: 0.8, how: "Lên 80% khi 60% đã đạt." },
    { id: "r100", name: "Đúng tốc độ", ratio: 1, how: "Đạt 85% ở đúng tốc độ là qua cấp." },
    { id: "up", name: "Vượt tốc độ", ratio: 1.15, how: "Sau khi qua: mỗi ngày +5 BPM, hôm sau bắt đầu thấp hơn hôm trước một nấc." }
  ];

  const L = {
    hand: {
      goal: "Tách bốn ngón tay trái để mỗi ngón giữ một phím, và tập tay phải gảy luân phiên xuống lên. Mọi bài âm giai, arpeggio sau này đều dựa trên hai thói quen này.",
      left: "Ngón 1 ở ngăn 1, ngón 2 ngăn 2, ngón 3 ngăn 3, ngón 4 ngăn 4. Ngón cái đặt sau cần đàn, ngang ngón 2. Đầu ngón dựng đứng, bấm sát thanh phím phía trên. Bấm xong cứ để ngón nằm trên dây cho đến khi sang dây khác.",
      right: "Luân phiên chặt chẽ: xuống, lên, xuống, lên, kể cả lúc đổi dây. Cử động từ cổ tay, phím chỉ thò ra 2 đến 3 mm.",
      mistakes: ["Ngón 4 nhấc cao hoặc gập lại: để các ngón lơ lửng sát dây.", "Gảy toàn chiều xuống: chậm lại cho tới khi xuống lên thành phản xạ.", "Bấm giữa ô phím nên rè: dời đầu ngón sát thanh phím.", "Đổi dây bị khựng: tay phải gảy đúng mũi tên, không gảy lại cùng chiều."]
    },
    box1: {
      goal: "Thế 1 của pentatonic La thứ là chỗ đứng của phần lớn câu solo nhạc trẻ, blues và rock. Mục tiêu là thuộc hình và biết nốt gốc La nằm ở đâu.",
      left: "Mỗi dây hai nốt. Cách 2 ngăn thì dùng ngón 1 và 3, cách 3 ngăn thì ngón 1 và 4. Ngón 1 luôn giữ ngăn 5, cả bàn tay đứng yên ở thế.",
      right: "Hai nốt mỗi dây nên luân phiên rất đều: nốt đầu mỗi dây gảy xuống, nốt sau gảy lên.",
      mistakes: ["Dùng ngón 3 cho khoảng 3 ngăn làm tay căng: dùng ngón 4.", "Đi lên đúng mà đi xuống lỗi: tập riêng chiều đi xuống.", "Chạy máy móc: mỗi lần gặp nốt gốc thì đọc thầm 'La'.", "Nốt cũ còn ngân khi sang dây: nới ngón vừa bấm (vẫn chạm dây) để tắt tiếng."]
    },
    arp: {
      goal: "Arpeggio là hợp âm đánh từng nốt. Biết nốt của hợp âm thì nốt đặt vào phách mạnh luôn nghe đúng, đó là gốc của solo theo hợp âm.",
      left: "Bấm nguyên thế hợp âm trước khi gảy, giữ cả thế suốt bài. Số ngón dưới mỗi nốt là ngón đang giữ trong thế; chỉ thêm ngón khi nốt nằm ngoài thế.",
      right: "Gảy tiết kiệm: khi sang dây kế bên theo cùng chiều thì gảy tiếp cùng chiều (đi về dây mỏng là ↓↓, đi về dây trầm là ↑↑), giống một cú quạt chậm chia ra từng nốt. Tới đỉnh thì đổi chiều.",
      mistakes: ["Các nốt ngân chồng lên nhau thành tiếng hợp âm: nới ngón trái hoặc dùng mép bàn tay phải chặn dây vừa gảy.", "Quét nhanh hơn nhịp, nuốt nốt: mỗi nốt phải đúng một click.", "Thả thế ra khi gảy: giữ thế giúp đổi hợp âm nhanh ở bài sau."]
    },
    loop: {
      goal: "Đổi arpeggio đúng lúc đổi hợp âm. Nốt đầu mỗi ô nhịp luôn là nốt của hợp âm mới, nên câu chạy nghe theo vòng chứ không lạc giọng.",
      left: "Ô nhịp nào bấm thế hợp âm đó. Chuẩn bị thế mới ngay ở nốt cuối của ô trước, ngón nào dùng chung thì giữ lại.",
      right: "Gảy tiết kiệm như bài arpeggio. Ở chỗ đổi ô, đi theo mũi tên dù chiều gảy khác thói quen.",
      mistakes: ["Đổi thế trễ làm nốt đầu ô sau lệch nhịp: nhìn trước hợp âm kế.", "Nốt phách 1 sai: nó phải là nốt của hợp âm mới, bật nền đệm để nghe.", "Hai ô giống nhau chạy cùng một hình: bài này cố tình bắt đầu mỗi ô gần nốt vừa dừng, đừng quay về nốt trầm."]
    },
    scale7: {
      goal: "Âm giai 7 nốt trong một thế tay là nền của giai điệu: biết nó thì dò được nốt bài hát và hiểu vì sao hợp âm đi với nhau.",
      left: "Mỗi ngón một phím trong thế. Dây có 3 nốt dùng ngón 1-2-4 hoặc 1-3-4. Thế trải 5 ngăn thì ngón 1 hoặc ngón 4 với ra, đừng dời cả bàn tay.",
      right: "Luân phiên chặt chẽ. Dây 3 nốt làm chiều gảy đầu mỗi dây đổi luân phiên (dây này bắt đầu ↓, dây sau bắt đầu ↑): đây là chỗ phải tập chậm.",
      mistakes: ["Gảy hai lần cùng chiều ở chỗ đổi dây: theo đúng mũi tên.", "Ngón 1 và ngón 4 kéo cả bàn tay dời thế: chỉ duỗi ngón.", "Không biết đang ở nốt nào: đọc tên nốt gốc mỗi khi gặp."]
    },
    boxes: {
      goal: "Mỗi thế phủ 4 đến 5 ngăn; nối 5 thế thì chạy được khắp cần đàn trong cùng một giọng. Nốt cao của thế trước là nốt thấp của thế sau.",
      left: "Đặt ngón 1 ở ngăn thấp nhất của thế, mỗi ngón một phím. Trước khi chạy, tìm nốt gốc của thế (chấm đậm) và hình hợp âm nằm quanh nó.",
      right: "Luân phiên chặt chẽ như các bài trước. Dây có 3 nốt làm chiều gảy đầu dây sau bị đổi, cứ theo mũi tên dưới mỗi nốt, đừng tự quay về gảy xuống.",
      mistakes: ["Lẫn thế này với thế trước: chơi thế trước một lần rồi chơi thế này ngay sau.", "Thuộc hình mà quên nốt gốc: đọc to nốt gốc lúc gảy."]
    },
    seq: {
      goal: "Chùm nốt (1-2-3, 2-3-4, ...) phá lối chạy thẳng lên xuống, làm hai tay khớp nhau và tăng tốc độ an toàn.",
      left: "Giữ nguyên thế đã thuộc; ngón chỉ di chuyển trong thế.",
      right: "Luân phiên chặt chẽ. Ở chùm 3, chùm sau bắt đầu bằng ↑, đó là chỗ khó nhất. Nhấn nhẹ nốt đầu mỗi chùm để tai nghe được nhóm.",
      mistakes: ["Quay về gảy xuống ở đầu mỗi chùm: theo mũi tên.", "Tăng tốc khi chưa sạch: thang tốc độ chỉ lên khi đã đạt 85%."]
    },
    use: {
      goal: "Đem arpeggio vào chính bài đang tập: chạy theo vòng hợp âm của bài, để khi solo hay làm intro, tay đã quen đường.",
      left: "Mỗi ô nhịp giữ thế hợp âm của ô đó, như bài theo vòng.",
      right: "Gảy tiết kiệm. Sau khi đạt, mở Sổ bài và thử đánh các câu solo mẫu trên nền đệm.",
      mistakes: ["Bài chưa có hợp âm thì app dùng vòng Am – G – F – E: mở bài có lời và hợp âm trong Sổ bài trước.", "Đổi thế trễ: nhìn trước hợp âm kế."]
    }
  };
  const EXTRA = {
    "penta-am-fast": "Bài nhanh của thế 1: chỉ lên tốc độ khi bài chậm đã sạch tiếng.",
    harm: "Sol# (ngăn 9 dây 3) là nốt dẫn về La: dùng khi hợp âm là E hay E7. Nghe nó kéo về La ở cuối mỗi lượt.",
    grp4: "Chùm 4 khớp với phách nên mỗi chùm bắt đầu ↓.",
    grp3: "Chùm 3 nốt mỗi click: đếm 1-2-3 trong mỗi phách."
  };
  function lesson(ex) {
    const st = stageOf(ex), k = STAGES.findIndex(s => s.id === st), b = L[st];
    const extra = EXTRA[ex.id] || (/^penta-[2-5]$/.test(ex.id || "") ? "Nối với thế trước: chơi thế trước một lần rồi vào thế này, nốt cao của thế trước là nốt thấp của thế này." : /^caged/.test(ex.id || "") ? "Thế này nằm quanh hình hợp âm C dạng " + (ex.name || "").replace(/^.*thế /, "") + ": bấm thử hợp âm đó trước, rồi chạy âm giai quanh nó." : "");
    const f = fingers(ex);
    return { stage: STAGES[k], stageNo: k + 1, stages: STAGES.length, goal: b.goal, left: b.left, right: b.right, mistakes: b.mistakes, extra,
      pick: pickMode(ex), shifts: f.shift.filter(Boolean).length, steps: STEPS };
  }

  /* ---------- after a take: where do the misses gather? ---------- */
  function after(ex, res) {
    if (!res || !res.rows || !res.rows.length) return "";
    const f = fingers(ex).fingers, p = picks(ex), notes = ex.notes || [];
    const bad = res.rows.filter(r => !r.ok), n = res.rows.length;
    if (bad.length < 3) return "";
    const share = (rows, test) => rows.filter(r => test(r.i)).length;
    const change = i => i > 0 && sf(notes[i])[0] !== sf(notes[i - 1])[0], f4 = i => f[i] === 4, up = i => p[i] === "u";
    const wrong = res.rows.filter(r => r.hit && r.note === false).length;
    const out = [];
    const cand = [
      { k: "change", test: change, say: c => "Lỗi dồn ở chỗ đổi dây (" + c + "/" + bad.length + " lỗi). Tập riêng hai nốt quanh chỗ đổi dây, tay phải theo đúng mũi tên." },
      { k: "f4", test: f4, say: c => "Ngón 4 hay trễ hoặc sai (" + c + "/" + bad.length + " lỗi). Để ngón 4 lơ lửng sát dây, đừng gập lại; tập riêng ngón 1 rồi ngón 4 trên một dây." },
      { k: "up", test: up, say: c => "Nốt gảy lên (↑) hay lỡ (" + c + "/" + bad.length + " lỗi). Cú lên phải chạm dây như cú xuống, đừng nhấc phím quá xa dây." }
    ];
    let best = null;
    for (const c of cand) {
      const all = share(res.rows, c.test), inBad = share(bad, c.test);
      if (!all) continue;
      /* the misses gather here when this kind is much more common among the misses than among all the notes */
      const lift = (inBad / bad.length) / (all / n);
      if (inBad >= 3 && inBad / bad.length >= 0.5 && lift >= 1.25 && (!best || lift > best.lift)) best = { c, inBad, lift };
    }
    if (best) out.push(best.c.say(best.inBad));
    if (wrong >= 3) out.push(wrong + " nốt nghe sai cao độ: xem ô đỏ, bấm sát thanh phím và đúng ngón theo số.");
    return out.join(" ");
  }
  const arrow = d => d === "d" ? "↓" : "↑";
  const api = { fingers, picks, pickMode, root, shape, lesson, after, stageOf, STAGES, STEPS, HOLD, arrow };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
