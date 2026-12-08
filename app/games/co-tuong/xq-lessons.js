"use strict";
/* Giáo trình Cờ tướng Nhí: 4 chặng, 15 bài. Each lesson: Cú Sensei explains (say), then exercises on the board.
   Positions are written as "Ke0 Ra0 kd9" (capital = Red, small = Black; files a-i from Red's left, ranks 0-9 from
   Red's back rank). Exercise types:
     reach    move Red's pieces onto every star (Black stands still)          stars, max
     capture  take every marked Black piece (Black stands still)              targets, max
     check    give check in one move
     mate     checkmate in n of Red's moves (Black defends with the engine)   n, accept (first move when n > 1)
     best     the one good move (precomputed with the engine, see tests)      accept
   max = moves allowed (the shortest way + a little room). Every exercise is checked by tests/co-tuong.test.mjs. */
const XQLessons = (() => {
  const STAGES = [
    { id: "s1", title: "Làm quen quân cờ", icon: "🐣", lessons: [
      { id: "ban-co", title: "Bàn cờ và Tướng", icon: "帥",
        say: ["Bàn cờ tướng có 10 hàng ngang và 9 hàng dọc. Quân cờ đứng ở chỗ các đường cắt nhau, không đứng trong ô.",
              "Giữa bàn là con sông. Mỗi bên có một cung nhỏ 9 điểm, có hai đường chéo hình chữ X.",
              "Tướng là quân quan trọng nhất. Tướng chỉ đi trong cung, mỗi lần một bước ngang hoặc dọc. Mất Tướng là thua!"],
        ex: [
          { type: "reach", pos: "Ke0 kf9", stars: ["e1", "d2"], max: 4, goal: "Đưa Tướng đỏ đi qua hai ngôi sao.", hint: "Tướng đi từng bước, lên trước rồi sang trái." },
          { type: "reach", pos: "Kd0 kf9", stars: ["d2", "e2", "e0"], max: 6, goal: "Đi một vòng trong cung, chạm cả ba ngôi sao.", hint: "Lên d2, sang e2, rồi về e0." }
        ] },
      { id: "si", title: "Sĩ", icon: "仕",
        say: ["Sĩ là người bảo vệ Tướng. Sĩ đi chéo một bước và cũng không được ra khỏi cung.",
              "Trong cung, Sĩ chỉ đứng được 5 điểm: bốn góc và điểm giữa."],
        ex: [
          { type: "reach", pos: "Ke0 Ad0 kf9", stars: ["e1", "f2"], max: 3, goal: "Cho Sĩ đi chéo qua hai ngôi sao.", hint: "Sĩ đi chéo lên giữa cung trước." },
          { type: "capture", pos: "Ke0 Ad0 kd9 pf2", targets: ["f2"], max: 3, goal: "Một con Tốt đen lẻn vào cung. Dùng Sĩ ăn nó!", hint: "Đi chéo hai lần: d0 lên e1, rồi e1 lên f2." }
        ] },
      { id: "tuong-voi", title: "Tượng", icon: "相",
        say: ["Tượng đi chéo hai bước, giống đường chéo của chữ điền 田.",
              "Tượng không được qua sông, chỉ giữ nhà.",
              "Nếu điểm ở giữa đường chéo có quân (gọi là mắt Tượng bị chặn), Tượng không đi được hướng đó."],
        ex: [
          { type: "reach", pos: "Ke0 Bc0 kf9", stars: ["e2", "g4"], max: 3, goal: "Tượng đi chéo hai bước tới các ngôi sao.", hint: "Từ c0 chéo lên e2, rồi chéo lên g4." },
          { type: "capture", pos: "Ke0 Bc0 kf9 pd1 ne2", targets: ["e2"], max: 4, goal: "Ăn con Mã đen ở e2. Mắt Tượng ở d1 đang bị Tốt chặn, con tìm đường vòng nhé.", hint: "Đi qua a2 rồi c4, từ c4 chéo xuống e2.", focus: "a2" }
        ] },
      { id: "xe", title: "Xe", icon: "俥",
        say: ["Xe là quân mạnh nhất. Xe đi thẳng ngang hoặc dọc, bao xa cũng được, miễn là không có quân chắn đường.",
              "Gặp quân của bạn trên đường đi thì Xe ăn được quân đó."],
        ex: [
          { type: "reach", pos: "Ke0 Ra0 kf9", stars: ["a7", "i7"], max: 3, goal: "Xe chạy thật xa tới hai ngôi sao.", hint: "Lên thẳng a7, rồi chạy ngang tới i7." },
          { type: "capture", pos: "Ke0 Ra0 kd9 pc6 pg6 ni4", targets: ["c6", "g6", "i4"], max: 7, goal: "Ăn hết ba quân đen bằng Xe.", hint: "Thử lên a6 trước, từ đó ăn ngang." }
        ] },
      { id: "ma", title: "Mã", icon: "傌",
        say: ["Mã đi hình chữ nhật: một bước thẳng rồi một bước chéo, giống chữ L.",
              "Nếu ngay cạnh Mã theo hướng nó định đi có quân đứng, Mã bị cản chân, không đi hướng đó được."],
        ex: [
          { type: "reach", pos: "Ke0 Nb0 kf9", stars: ["c2", "d4"], max: 3, goal: "Mã nhảy qua hai ngôi sao.", hint: "b0 lên c2, rồi c2 lên d4." },
          { type: "capture", pos: "Ke0 Nh0 Ph3 kd9 pg3", targets: ["g3"], max: 3, goal: "Ăn Tốt đen ở g3.", hint: "Mã nhảy sang f1 trước, từ f1 nhảy lên g3.", focus: "f1" },
          { type: "capture", pos: "Ke0 Nc2 kf9 pe6 pd8", targets: ["e6", "d8"], max: 4, goal: "Mã ăn liền hai Tốt.", hint: "Nhảy lên d4 trước." }
        ] },
      { id: "phao", title: "Pháo", icon: "炮",
        say: ["Pháo đi giống Xe: thẳng ngang hoặc dọc.",
              "Nhưng muốn ăn quân, Pháo phải nhảy qua đúng một quân ở giữa (gọi là ngòi), rồi rơi vào quân bị ăn.",
              "Ngòi có thể là quân mình hay quân bạn đều được."],
        ex: [
          { type: "capture", pos: "Ke0 Cb2 Pb4 kf9 rb7", targets: ["b7"], max: 1, goal: "Pháo nhảy qua Tốt đỏ để ăn Xe đen.", hint: "Pháo ở b2, ngòi là Tốt ở b4, Xe đen ở b7: Pháo đi thẳng lên." },
          { type: "capture", pos: "Ke0 Ch2 kd9 ph6 nh9", targets: ["h9"], max: 1, goal: "Ăn con Mã ở góc. Con Tốt đen làm ngòi.", hint: "Pháo không ăn được Tốt vì không có ngòi, nhưng nhảy qua Tốt thì tới Mã." },
          { type: "capture", pos: "Ke0 Cb2 Pe3 kf9 pe6 nf6 pg6", targets: ["e6", "g6"], max: 4, goal: "Ăn cả hai Tốt đen e6 và g6.", hint: "Pháo sang e2 trước: ngòi là Tốt đỏ e3. Sau đó Mã f6 làm ngòi." }
        ] },
      { id: "tot", title: "Tốt", icon: "兵",
        say: ["Tốt đi thẳng lên một bước, không bao giờ lùi.",
              "Khi đã qua sông, Tốt được đi thêm sang ngang một bước. Tốt qua sông mạnh hơn nhiều!"],
        ex: [
          { type: "reach", pos: "Ke0 Pe3 kd9", stars: ["e5", "d6"], max: 5, goal: "Đưa Tốt qua sông tới các ngôi sao.", hint: "Lên hai bước tới e5 (đã qua sông), rồi sang d5 và lên d6." },
          { type: "capture", pos: "Ke0 Pc4 kf9 pa5 nb6", targets: ["a5", "b6"], max: 6, goal: "Tốt qua sông ăn hai quân đen.", hint: "Lên c5, sang b5, sang a5 ăn Tốt; rồi lên a6, sang b6." }
        ] }
    ] },
    { id: "s2", title: "Luật chiếu tướng", icon: "⚔️", lessons: [
      { id: "chieu", title: "Chiếu tướng", icon: "⚠️",
        say: ["Khi một quân dọa ăn Tướng của bạn ở nước tiếp theo, ta gọi là chiếu tướng.",
              "Bị chiếu thì phải cứu Tướng ngay: chạy Tướng, chặn đường, hoặc ăn quân đang chiếu."],
        ex: [
          { type: "check", pos: "Ke0 Rh2 Nc5 kd9", goal: "Chiếu Tướng đen một nước.", hint: "Xe chạy lên hàng 9 hoặc sang cột d đều chiếu được." },
          { type: "check", pos: "Ke0 Cb2 Pd4 kd9", goal: "Dùng Pháo chiếu Tướng đen.", hint: "Pháo sang cột d, ngòi là Tốt d4." },
          { type: "capture", pos: "Ke0 Ra6 kd9 re6", targets: ["e6"], max: 1, goal: "Tướng đỏ đang bị Xe đen chiếu! Ăn quân đang chiếu.", hint: "Xe đỏ ở a6 chạy ngang ăn Xe e6." }
        ] },
      { id: "doi-mat", title: "Tướng không đối mặt", icon: "👀",
        say: ["Luật đặc biệt: hai Tướng không được nhìn thẳng nhau trên một cột mà không có quân nào ở giữa.",
              "Vì vậy Tướng của con cũng giữ được cả cột của nó, giống như một chiếc Xe đứng canh!"],
        ex: [
          { type: "mate", n: 1, pos: "Ke0 ke9 Rh5 ae8", goal: "Chiếu hết trong một nước. Nhớ: Tướng đỏ đang canh cột e.", hint: "Xe lên tận hàng cuối h9." },
          { type: "mate", n: 1, pos: "Ke0 kf8 Ng2 Ra2 af9", goal: "Chiếu hết trong một nước.", hint: "Xe sang cột f. Mã g2 giữ ô trên." }
        ] },
      { id: "het-1", title: "Chiếu hết 1 nước", icon: "🏁",
        say: ["Chiếu hết là chiếu mà bạn không cứu được Tướng nữa: thắng ván cờ!",
              "Trong cờ tướng, bên nào hết nước đi cũng thua, kể cả khi không bị chiếu."],
        ex: [
          { type: "mate", n: 1, pos: "Kd0 ke9 Cf7 Ca3 ae8 ad9", goal: "Chiếu hết bằng Pháo.", hint: "Pháo a3 lên hàng 9, Sĩ d9 làm ngòi." },
          { type: "mate", n: 1, pos: "Kd0 ke9 Ng6 Cb5 ae8 ad9 bg5", goal: "Mã và Pháo cùng nhau chiếu hết.", hint: "Pháo lên b9. Mã g6 canh không cho Tướng chạy." },
          { type: "mate", n: 1, pos: "Kd0 ke9 Nd6 Rg8 af7", goal: "Chiếu hết bằng Xe.", hint: "Xe lên g9." },
          { type: "mate", n: 1, pos: "Ke0 kf8 Rb6 Ch1 ae8 af7", goal: "Chiếu hết.", hint: "Pháo sang cột f, Sĩ f7 làm ngòi." }
        ] },
      { id: "het-2", title: "Chiếu hết 2 nước", icon: "🧠",
        say: ["Có khi phải chiếu một nước để ép Tướng bạn chạy, rồi nước sau mới chiếu hết.",
              "Hãy nghĩ: sau nước của mình, bạn đi được những nước nào?"],
        ex: [
          { type: "mate", n: 2, pos: "Ke0 kd8 Rc4 Rc2 ae8 af9", accept: ["c4c9"], goal: "Hai Xe chiếu hết trong hai nước.", hint: "Xe trước lên c9 chiếu, rồi Xe sau theo." },
          { type: "mate", n: 2, pos: "Kf0 kf8 Rb2 Ni6 ae8 af7", accept: ["b2b8"], goal: "Xe và Mã chiếu hết trong hai nước.", hint: "Xe lên hàng 8 chiếu trước." },
          { type: "mate", n: 2, pos: "Ke0 kf9 Ra6 Cd3 ae8 af7 bc5", accept: ["d3f3"], goal: "Xe và Pháo chiếu hết trong hai nước.", hint: "Pháo sang cột f trước." }
        ] }
    ] },
    { id: "s3", title: "Đòn chiến thuật", icon: "🎯", lessons: [
      { id: "an-quan", title: "Ăn quân không mất quân", icon: "🍒",
        say: ["Trước khi ăn quân, hỏi: ăn xong quân mình có bị ăn lại không?",
              "Quân bạn không ai bảo vệ thì ăn ngay. Quân có người bảo vệ thì phải tính kỹ."],
        ex: [
          { type: "best", pos: "Ke0 kd9 Rc3 Ce6 nc2 rh3 pb8", accept: ["c3h3"], goal: "Tìm nước ăn quân lời nhất.", hint: "Xe đen ở h3 không ai bảo vệ." },
          { type: "best", pos: "Kf0 ke9 Rb4 Cc4 nd2 rb5 pf8", accept: ["b4b5"], goal: "Tìm nước ăn quân lời nhất.", hint: "Xe đen đứng ngay trước mặt Xe đỏ." },
          { type: "best", pos: "Kd0 kd9 Rh2 Ch7 nd2 rb4 pe6", accept: ["h2d2"], goal: "Tìm nước ăn quân lời nhất.", hint: "Con Mã đen ở d2 không ai giữ." }
        ] },
      { id: "bat-doi", title: "Mã bắt đôi", icon: "🐴",
        say: ["Bắt đôi là một quân dọa ăn hai quân cùng lúc. Bạn chỉ cứu được một!",
              "Mã rất giỏi bắt đôi, nhất là vừa chiếu Tướng vừa dọa Xe."],
        ex: [
          { type: "best", pos: "Ke0 ke8 Nb7 Ra3 rb6 ce4 bg9", accept: ["b7c9"], goal: "Tìm nước Mã bắt đôi.", hint: "Mã nhảy tới chỗ vừa chiếu Tướng, vừa dọa quân khác." },
          { type: "best", pos: "Kf0 ke9 Nd6 Rb2 ra7 cc2 be7", accept: ["d6c8", "b2b9"], goal: "Tìm nước thắng quân.", hint: "Mã nhảy lên c8: chiếu Tướng và dọa Xe a7." }
        ] },
      { id: "chieu-an", title: "Chiếu để ăn quân", icon: "💥",
        say: ["Một nước chiếu buộc bạn phải cứu Tướng. Lúc đó quân khác của bạn bị bỏ lại!",
              "Tìm nước vừa chiếu vừa mở đường ăn quân."],
        ex: [
          { type: "best", pos: "Kd0 ke9 Ca7 Rc2 Nf6 rb3 nc4 cc7", accept: ["f6d7"], goal: "Tìm nước thắng quân.", hint: "Mã nhảy vào d7 chiếu Tướng." },
          { type: "best", pos: "Ke0 ke9 Cd3 Rh5 Ne2 rf2 ne3 ci5", accept: ["h5e5"], goal: "Tìm nước thắng quân.", hint: "Xe sang cột e chiếu Tướng." }
        ] }
    ] },
    { id: "s4", title: "Ra quân và đấu máy", icon: "🏆", lessons: [
      { id: "khai-cuoc", title: "Ra quân khai cuộc", icon: "🚀",
        say: ["Đầu ván, hãy đưa Pháo, Mã, Xe ra trận thật nhanh. Đừng đi một quân nhiều lần.",
              "Nước hay gặp nhất: Pháo đầu (Pháo vào cột giữa). Bạn đáp lại bằng Mã che Tốt đầu.",
              "Xe ở góc phải được ra sớm, Xe nằm góc là Xe ngủ."],
        ex: [
          { type: "best", fen: "rnbakabnr/9/1c2c4/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w", accept: ["b0c2", "h0g2"], goal: "Bên đen vừa đi Pháo đầu, dọa ăn Tốt giữa e3 của con. Hãy giữ Tốt bằng Mã.", hint: "Mã b0 lên c2, hoặc Mã h0 lên g2, đều giữ được Tốt e3." },
          { type: "best", fen: "r1bakabnr/9/1cn1c4/p1p1p1p1p/9/9/P1P1P1P1P/1CN1C4/9/R1BAKABNR w", accept: ["a0b0", "a0a1"], goal: "Mã đã ra. Bây giờ cho Xe ra khỏi góc.", hint: "Xe a0 sang b0 hoặc lên a1." }
        ] }
    ] }
  ];
  const LESSONS = STAGES.flatMap(s => s.lessons.map(l => Object.assign(l, { stage: s.id })));
  const api = { STAGES, LESSONS };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
