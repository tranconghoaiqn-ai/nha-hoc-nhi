# Nhà Học Nhí

Một chỗ cho mọi trò chơi học tập của bé. Phụ huynh đặt mã PIN, thêm hồ sơ cho từng bé, chọn trò chơi và giờ chơi mỗi ngày.
Bé chạm vào ảnh của mình, thấy các trò chơi kèm tiến độ, rồi chơi ngay trong app. Góc phụ huynh xem tiến độ theo bé hoặc theo trò chơi.

Trò chơi hiện có: **Vương Quốc Cờ Nhí**, **Kana Nhí**, và có sẵn trong app này: **Sudoku Nhí**, **Cờ tướng Nhí**, **Cờ vây Nhí**. Mỗi game vẫn là một web app riêng, nằm cạnh nhau trên cùng trang GitHub Pages:

```
https://<tài-khoản>.github.io/nha-hoc-nhi/          Nhà Học Nhí (app này)
https://<tài-khoản>.github.io/vuong-quoc-co-nhi/    Cờ Nhí (từ 1.4.2)
https://<tài-khoản>.github.io/kana-nhi/             Kana Nhí (từ 0.2.1)
```

## Bản 0.52.0: Guitar AI Tutor 0.31.0, câu 4 ô có kế hoạch và kiểu Fingerstyle có giai điệu

- Mỗi câu 4 ô được soạn theo kế hoạch như người đàn: ô mẫu, ô mẫu có biến, ô phát triển bằng mẫu khác (hoặc đổi thứ tự dây khi điệu chỉ có một mẫu), ô kết nửa mẫu rồi bass dẫn. Câu sau bắt đầu từ mẫu khác.
- Đo lại (6 vòng × 5 điệu): ô khác nhau theo tay phải 60% lên 67%, chuỗi ô giống nhau liền nhau dài nhất 5 xuống 2, câu 1 khác câu 2 trong cùng phiên khúc 44% lên 89%, nốt trầm đúng gốc vẫn 100%.
- Kiểu mới "Fingerstyle có giai điệu": ngón cái giữ bass đầu mỗi ô, các ngón đánh giai điệu Cú tự đặt trên dây 1 đến 3 (mô típ của intro đưa vào thân bài), giữ ở thế bấm đầu cần (không quá phím 3 dây 1). Câu cuối mỗi đoạn về chủ âm, các câu khác để mở. Ghi rõ trong tab đây là giai điệu Cú tự đặt, không phải giai điệu bài hát. Đo 72 bài thử: 93% ô khác nhau, 0 thế giãn quá 4 phím.
- Chưa làm: P và S giữa hai nốt cùng dây (mục 7 đợt soát), đưa thước đo vào npm test (mục 8). Chưa nghe trên đàn thật.

## Bản 0.51.0: Guitar AI Tutor 0.30.0, Cú soạn bớt lặp biến tấu

Đo bằng thước đo của đợt soát theo vai (6 vòng hợp âm × 5 điệu, 1080 ô nhịp), trước và sau:

| Chỉ số | 0.50.0 | 0.51.0 |
|---|---|---|
| Ô khác nhau theo tay phải | 45% | 60% |
| Ô khác nhau tính cả cao độ | 66% | 85% |
| Phiên khúc 2 khác phiên khúc 1 | 60% (khi trùng hợp âm thì bị bỏ) | 94% |
| Soạn lại với 20 hạt giống | 1 bản | 20 bản |
| Mức 1, 2, 3 của thân bài | giống hệt | khác nhau |
| Luyến dưới barre, thế giãn 5 phím | 9 và 5 chỗ | 0 |

- Lượt hát lại (phiên khúc 2, điệp khúc 2 trùng hợp âm) không còn bị bỏ: được soạn bằng mẫu khác dày hơn trong thư viện của điệu, câu thứ hai phát triển bằng một mẫu nữa. Trang chỉ ghi vài hợp âm đầu cho lượt 2 thì lấy đủ hợp âm của lượt 1. Tên đoạn lặp là "Phiên khúc lần 2".
- Mẫu 2 ô của điệu không còn bị cắt còn một ô. Mức 1 giữ mẫu gọn, mức 3 (và kiểu Nâng cao) đổi mẫu ở câu phát triển.
- Nút "🎲 Bản khác" cạnh "Cú soạn bài tập": hạt giống mới đổi cả mẫu, phép biến tấu và thứ tự của chúng; cùng hạt giống thì ra lại đúng bản cũ.
- Nhãn câu không còn lệch một ô khi đoạn có số ô lẻ (câu bắt đầu giữa dòng thì xuống dòng). Slap (S) thành tiếng chặn, không còn là nốt bass. Không luyến từ dây buông dưới barre, nốt cao không bắt tay giãn quá 4 phím.
- Câu đơn dẫn: đoạn kết trên hợp âm át (E7 ở La thứ) mà đoạn sau bắt đầu lại thì ô cuối thành câu nốt đơn trên âm giai thứ hòa âm (có G#) dẫn về Am. Điệu bolero chạy trên dây trầm như người đàn bolero hay làm, điệu khác chạy dây giữa. Hạt giống chọn câu. Đoạn sau có chữ lấy đà trước hợp âm đầu (như "1. la la la [Am]") thì câu dẫn dừng sớm, chừa cuối ô cho các chữ đó.
- Chưa làm: kế hoạch câu 4 ô và kiểu fingerstyle có giai điệu cho thân bài (mục 5, 6 của đợt soát). Chưa nghe trên đàn thật.

## Bản 0.50.0: soát theo vai ba mẹ và bé

Quyền của ba mẹ:
- Đổi mã PIN không nhận mã đang là mã riêng của bé. Sai PIN 3 lần thì khoá 30 giây, rồi 1, 2, 5 phút; tải lại trang không gỡ được khoá.
- Góc phụ huynh tự khoá sau 5 phút không dùng (20 phút khi đang chờ thư hoặc mã nối máy).
- Vào bằng chạm ảnh: bé có mã riêng thì phải nhập mã đó.
- Khôi phục từ tệp nói rõ bé nào có, bé nào sẽ mất, tải bản sao lưu trước khi thay và giữ mã PIN của máy. Xoá bé thì xoá luôn tiến độ trong các trò (trừ Cờ Nhí).
- Mở app hai nơi trên cùng máy không còn ghi đè nhau. Số phút "hôm nay" không còn lấy của ngày cũ.
- Thêm bé đầu tiên xong là bé chơi được ngay. Màn dạy nhận mặt có nút "Để sau, cho bé chạm ảnh".

Các trò chơi:
- Sân Kỹ Năng: hết giờ rồi được thêm giờ thì chơi tiếp được, trước đây đứng im. Tắt màn hình không mất tranh, truyện, bước nấu ăn. Lễ phép có nút nghe từng câu.
- Cờ tướng, Cờ vây, Sudoku: ván mới không xoá ván dở mà hỏi trước; xin thua hỏi lại một lần; có tiếng đúng, sai.
- Bàn cờ có chữ và số ở mép. Gợi ý lần ba chỉ mũi tên. Đi sai luật thì Cú nói quân đó đi thế nào.
- Bé khá không phải chờ: Sudoku giải sạch một câu là qua cấp; từ 7 tuổi đấu máy cấp 1 được ngay. Thua 2 ván trong bài cờ vây thì vẫn học tiếp được.
- Cú gợi ý trò hợp tuổi trước, báo khi còn 2 phút. Chạm vào Cú để nghe đọc lại.

Chưa thử: giọng đọc tiếng Việt, camera và nút Back trên Tab S9 Ultra thật. Hai skill mới cho người làm app: `.claude/skills/lam-game-cho-be`, `.claude/skills/soan-bai-guitar`.

## Bản 0.49.0: Guitar AI Tutor 0.29.0, âm giai và arpeggio có dạy cách chơi

Trước đây các bài âm giai và chạy ngón chỉ liệt kê nốt rồi chấm điểm. Giờ mỗi cấp dạy cách chơi theo lối các giáo trình guitar hay dùng (mỗi ngón một phím, thuộc hình và nốt gốc trước, gảy luân phiên cho âm giai, gảy tiết kiệm cho arpeggio, chậm trước rồi lên tốc độ, nốt hợp âm rơi vào phách mạnh, rồi đem vào bài):

- Lộ trình 8 giai đoạn, cấp nào cũng ghi đang ở giai đoạn mấy: tay quen phím, thế pentatonic đầu, arpeggio hợp âm, arpeggio theo vòng, âm giai 7 nốt, nối các thế, chùm nốt và tốc độ, dùng trong bài.
- Hình thế tay trên cần đàn, số ngón trong từng chấm, nốt gốc tô đậm. Arpeggio lấy ngón theo thế hợp âm (Am giữ 2-3-1), thế 5 ngăn đặt tay chỗ ít phải với nhất, hai nốt cùng dây không chung ngón.
- Dưới mỗi nốt có số ngón và chiều gảy ↓↑ (âm giai luân phiên chặt chẽ, arpeggio gảy tiết kiệm).
- Mục "Cách tập bài này": tập để làm gì, tay trái, tay phải, lỗi hay gặp. Tự thu gọn khi đã qua cấp.
- Thang tốc độ: xem hình, nghe mẫu, 60%, 80%, đúng tốc độ, vượt tốc độ. Bước nào đạt 85% thì có dấu ✓.
- Sau mỗi lần chơi, Cú chỉ chỗ lỗi dồn: đổi dây, ngón 4, cú gảy lên hay sai cao độ.
- Âm giai và arpeggio gom thành nhóm "Solo: âm giai, arpeggio" trong danh sách kỹ năng.
- Chưa thử trên đàn thật: cách app nghe từng nốt vẫn như cũ.

## Bản 0.48.4: nối máy thứ hai không cần mở thư

- Thẻ Tài khoản có nút "Nối thêm máy": hiện mã dùng một lần; máy mới gõ email và mã đó ở "Mã từ máy khác". Cần deploy hàm `supabase/functions/noi-may` một lần (xem HUONG-DAN-DONG-BO.md).
- Tổng quan nhắc khi hồ sơ các bé chưa được gửi lên tài khoản (chưa đăng nhập, chưa đồng ý chính sách, hoặc lỗi).
- Máy mới đăng nhập mà tài khoản chưa có hồ sơ: chỉ rõ việc cần làm trên máy cũ, và tự lấy về ngay khi máy cũ gửi lên.
- Máy chưa có bé nào không còn gửi hồ sơ rỗng lên máy chủ; mã PIN và cài đặt của máy đang có các bé được giữ.

## Bản 0.48.3: rà soát toàn app theo bộ quy tắc mới (BO-KIEM-TRA.md)

- Menu ba mẹ và mọi hộp thoại cuộn được tới nút cuối. Trước đây nhà có từ 5 bé, hoặc điện thoại để ngang, thì nút Góc phụ huynh, Ba mẹ chơi, Đóng nằm ngoài màn hình.
- Sudoku 9×9: hàng chưa có số nào không còn bị bóp dẹt.
- Nút Back của trình duyệt, Android và phím Esc lùi từng bước trong app, không đóng luôn app. Trong trò chơi phải bấm Back hai lần.
- Link trong thư đã hết hạn: app nói rõ và đưa tới chỗ gửi lại thư. Đăng nhập bằng link xong thì có báo.
- Đã đăng nhập mà chưa đồng ý chính sách: ô đồng ý nằm ngay ở thẻ Tài khoản.
- Guitar: trang Nhịp vừa màn hình điện thoại; các câu nhắc chỉ đúng thẻ Tài khoản. Cho phép phóng to trang bằng hai ngón.
- Kiểm thử mới: `tests/ux-rules.test.mjs`, `tests/e2e/ux.e2e.test.mjs`.

## Bản 0.48.2: đồng ý chính sách ngay tại chỗ đăng nhập

- Thẻ Tài khoản: chưa đồng ý chính sách quyền riêng tư thì ô đồng ý hiện ngay trên nút gửi link, không phải sang thẻ Cài đặt tìm.

## Bản 0.48.1: máy có mã PIN mà chưa có bé không còn bị kẹt

- Mở app trên máy đã đặt PIN nhưng chưa thêm bé: có ba lối (lấy hồ sơ từ máy khác, thêm bé, ba mẹ vào), không vào thẳng ô nhập tên bé nữa.
- Màn "Thêm bé đầu tiên" có nút Quay lại.

## Bản 0.48.0: Guitar AI Tutor 0.28.0, kỹ thuật solo và câu solo mẫu

- Sổ bài có sẵn hai bài của app, học từng câu với Cú dạy (nghe mẫu, từng nốt, 60-80-100%):
  - "Kỹ thuật solo: luyến, vuốt, nhấn": 4 câu luyến lên (h), luyến xuống (p), vuốt (/ \), nhấn dây (b) và rung (~) trên pentatonic La thứ thế 1.
  - "Câu solo mẫu La thứ (Am – Dm – E7 – Am)": 4 câu hỏi đáp, nốt phách 1 luôn là nốt của hợp âm, Sol# trên E7. Bật ban nhạc đệm để đánh trên nền.
- Nốt nhấn dây được chấm theo nhịp; ở chế độ chờ từng nốt, app nhận cả tiếng ngăn bấm lẫn tiếng sau khi nhấn.
- "Nạp lại sổ mẫu" cũng thêm lại hai bài này nếu đã xóa.

## Bản 0.47.0: Guitar AI Tutor 0.27.0, mục Chạy ngón để tập solo

- Luyện có mục mới "Chạy ngón", 18 cấp, chấm cả nhịp lẫn nốt: arpeggio Am, C, G, E7, Dm, F trong thế bấm quen (mở sẵn), rồi chạy theo vòng hợp âm (Am – Dm – E7 – Am, C – Am – F – G, Am – G – F – E), mỗi ô bắt đầu ở nốt gần nốt vừa dừng.
- Tiếp theo là 5 thế pentatonic La thứ móc đơn, La thứ hòa âm (Sol#), chùm 3 nốt, chùm 4 nốt.
- Cấp cuối "Vòng của bài đang tập" lấy 4 hợp âm đầu của bài vừa mở trong Sổ bài.
- Bài tập nốt giờ chạy được 2 hoặc 3 nốt mỗi click. Người chọn hướng Solo sẽ thấy Chạy ngón trong kế hoạch hôm nay khi đã qua 2 bài âm giai đầu.

## Bản 0.46.0: Guitar AI Tutor 0.26.0, bài Cú soạn không còn lặp một kiểu

- Cú soạn bài tập: trong mỗi câu 4 ô, gần như ô nào cũng đổi một chút mà tay vẫn giữ điệu: ô 2 đổi bass sang nốt 5, ô 3 có nốt luyến (h), ô cuối câu đi bass dẫn sang hợp âm sau. Phần quạt có bass rồi quạt, chặn, mở phách chặn, ngắt cho ngân. Đoạn lặp lại có thêm nốt cao trên bass. Ô đầu của mỗi đoạn vẫn đánh đúng điệu gốc để dễ bắt nhịp.
- Ghi chú của từng đoạn nói rõ ô nào đổi gì.
- Mở công cụ Hợp âm sau khi mở một bài trong Sổ bài: app tự chọn giọng của bài (thế bấm sau khi đổi tông và capo) và viền cam các hợp âm có trong bài. Tự chọn giọng khác vẫn được; nút "Về giọng của bài" đưa về lại.

## Bản 0.45.0: học tiếp trên máy nào cũng được

- Tiến độ trong từng trò (bài, sao, từ, chữ, kỷ lục) đi theo bé sang máy khác cùng đồng bộ hồ sơ; có trong tệp sao lưu.
- Ván Sudoku, Cờ tướng, Cờ vây chơi dở được giữ lại: hết giờ hay tắt máy rồi mở ra chơi tiếp.
- "Quên PIN?": ba mẹ xác nhận bằng tài khoản gia đình rồi đặt mã mới.
- Màn hình nhỏ: Sudoku xoay ngang, đàn gõ đủ 8 phím, bảng PIN không phải cuộn. Đồng bộ thưa hơn khi bé đang chơi.

## Bản 0.44.3: Guitar AI Tutor 0.25.2, khung hợp âm đúng thế tab đang bấm

- Khung hợp âm của trình phát tab vẽ đúng thế tab dùng: F nhỏ, Bm không chặn, Bb thấp, thay vì luôn vẽ thế chặn trong sách.
- Tên nốt dùng Mi♭ và Si♭ thay cho Rê# và La#.

## Bản 0.44.2: Guitar AI Tutor 0.25.1, hai bài trong kế hoạch hôm nay

- Kế hoạch hôm nay có bước tiếp theo của tối đa hai bài đang tập, không chỉ một.
- Bài mở từ tệp (🎵 Mở tệp bài) được tính là bài đang tập, nên vào kế hoạch ngay.

## Bản 0.44.1: Guitar AI Tutor 0.25.0, tập theo bài dễ hơn

Rút ra từ việc soạn trọn một bài ballad giọng Rê thứ bằng tay rồi đưa vào app.

- Dán trang hợp âm: đọc được kiểu ghi "1.", "2." (phiên khúc), "ĐK1:", "ĐK 2:" và giữ số đoạn. Trước đây cả bài thành một đoạn "Bài", nên Cú chỉ soạn 16 hợp âm đầu và không có điệp khúc. Sau một điệp khúc dài, khổ mở bằng hợp âm đầu của phiên khúc được hiểu là phiên khúc.
- Độ dài hợp âm theo cả câu hát: câu ngắn 2 ô nhịp, câu dài 4 ô, chia đều cho các hợp âm trong câu. Hết cảnh 1 ô, 2 ô, 1 ô, 2 ô xen kẽ.
- Cú soạn bài tập có kiểu mới **Rải + quạt** (mặc định): phiên khúc rải, điệp khúc quạt, điệp khúc lần sau quạt có chặn. Chỗ đổi tay có ô nối: vào điệp khúc thì nửa ô rải, nửa ô quạt, bass dẫn vào hợp âm sau; về phiên khúc thì quạt một cái cho ngân, chặn, bass dẫn về. Dùng đúng mẫu rải, quạt ở bước "Cách đệm của bài".
- Kết bài: nhắc lại 3 ô đầu của intro, rồi VI – V7 – i (giọng thứ) hoặc IV – V7 – I (giọng trưởng) thưa dần, chủ âm ngân hết. Trước đây chỉ có một ô.
- Bài lặp lại cùng tên nhưng khác hợp âm (điệp khúc 2 khác điệp khúc 1) không còn bị bỏ.
- Bb, Bbm, F#m, C#m, G#m bấm ở thế thấp (Bb trước là thế chặn ngăn 6).
- Hàng chip từng nốt dưới tab chỉ hiện với tab ngắn (đến 64 nốt). Cả bài là hàng trăm nốt, dải tab đã hiện rồi.
- Lưu một bài ra tệp .json và mở lại ở máy khác: "⬇ Lưu bài ra tệp" trong phần điệu và trạng thái của bài, "🎵 Mở tệp bài" trong Sổ bài. Mở tệp trùng tên bài đã có thì cập nhật tab, tempo, link; lời và tiến độ giữ nguyên, tab cũ lấy lại được. Tệp chỉ giữ trên máy, không đưa lên repo.

## Bản 0.44.0: hình vẽ riêng, logo mới, Sân Kỹ Năng vui hơn

- Bộ hình tự vẽ của nhà mình (app/art, sinh bằng `node tools/make-art.mjs`): Cú Sensei, Rồng Nhỏ, logo từng game cùng một kiểu, nền trời và đồng cỏ. Icon cài đặt sinh từ logo bằng `node tools/make-icons.mjs`.
- css/kid-art.css là lớp hình chung, chỉ chạy trong `<body class="art">`; Kana Nhí và Cờ Nhí giữ bản giống hệt, sửa thì sửa cả ba.
- Sân Kỹ Năng (0.6.0): bỏ khung xương và khung hình đen. Camera bật thì trên tay bé có ngôi sao sáng; nút "🎭 Hoạt hình" đổi bé thành bạn cú làm theo mọi động tác trên sân chơi (buddy.js). Cú mẫu ở phần nhảy và yoga là nhân vật đầy đủ. Lỗi chưa đúng dùng mầm cây 🌱 thay chấm đỏ.
- Sửa lỗi số đếm ở Thử thách vận động và Săn đồ đè lên chữ và nút.

## Bản 0.43.0: vào game nhanh hơn, lộ trình gọn hơn

- Trang của bé có nút lớn "▶ Chơi tiếp …" vào thẳng trò Cú gợi ý (cùng trò Cú nhắc trong lời chào).
- Cờ tướng Nhí và Cờ vây Nhí: lộ trình chỉ hiện các bài đã mở và hai bài kế tiếp; phần còn lại gom vào nút "🔒 Còn N bài nữa · Xem cả lộ trình".
- Sân Kỹ Năng: trang phục gập sau một nút, thẻ trò chơi gọn hơn để thấy nhiều trò hơn trên một màn.

## Bản 0.42.1: Guitar AI Tutor 0.24.2, hướng dẫn nối pickup

- Cài đặt của Guitar có mục gập "🔌 Cách nối pickup của đàn với máy": chọn sound card hoặc dây theo máy (USB-C, lỗ 3.5 mm loại TRRS, laptop), chỉnh volume, tắt bộ lên dây gắn trên đàn, pin, chọn đường vào, Kiểm tra thu âm, đo độ trễ kiểu "Gảy theo", và cách xử lý khi không có tiếng hoặc bị rè.

## Bản 0.42.0: Cài đặt gập theo mục

- Thẻ Cài đặt trong Góc phụ huynh chia thành các mục gập lại: Cách bé vào app (mở sẵn), Khuôn mặt ba mẹ, Ai vào gần đây, Đổi mã PIN, Sao lưu và khôi phục, Quyền riêng tư. Bấm tên mục để mở.
- Khi ba mẹ chưa đồng ý chính sách, mục Quyền riêng tư tự mở sẵn.

## Bản 0.41.0: Tổng quan thành thẻ từng bé

- Thẻ Tổng quan trong Góc phụ huynh không còn là bảng rộng phải kéo ngang. Mỗi bé một thẻ: phút chơi hôm nay và 7 ngày, nút 🦉 Nhận xét, rồi các game bé đã chơi (mức đang học, thanh tiến độ).
- Game chưa chơi và game không cho chơi gom thành một dòng ngắn ở cuối thẻ. Bấm tên game để xem theo trò chơi.

## Bản 0.40.0: một nút "👪 Ba mẹ" thay cho hai nút

- Màn hình chào chỉ còn một nút "👪 Ba mẹ". Ba mẹ nhìn camera (hoặc nhập PIN), rồi chọn trong một bảng: mở cho bé nào, vào Góc phụ huynh, hay Ba mẹ chơi.
- Nhà chưa có bé nào thì nút này vào thẳng Góc phụ huynh để thêm bé.

## Bản 0.39.0: màn hình chào gọn hơn cho bé

- Máy chưa quen mặt bé: thay dòng chữ đỏ bằng thẻ "📷 Ba mẹ dạy Cú nhận mặt", bấm vào là mở thẳng phần Hồ sơ các bé (sau mã PIN).
- Màn hình của bé: các câu hỏi gợi ý cho Cú Sensei gập lại sau nút "💬 Hỏi Cú Sensei", bé bấm mới hiện.
- Nút quay lại đổi thành "← Không phải con" cho dễ hiểu.

## Bản 0.38.1: Guitar AI Tutor 0.24.1, ngăn Tab gọn hơn

- Ngăn Tab của trang bài: nút Nghe và Chơi và chấm cùng trình phát tab lên đầu. Ô dán tab chữ, tempo, Soạn tab, Mở file Guitar Pro gom vào mục gập "✏️ Sửa tab" (tự mở khi bài chưa có tab).

## Bản 0.38.0: đăng nhập trên máy mới không cần mật khẩu

- Màn đầu tiên hỏi trước: "Nhà mình mới dùng lần đầu" (đặt PIN, thêm bé) hay "Nhà mình đã dùng ở máy khác" (đăng nhập, lấy hồ sơ).
- Đăng nhập mặc định bằng link gửi qua email: mở thư ngay trên máy cần vào và bấm link, Nhà Học Nhí tự mở và lấy hồ sơ các bé. Ô nhập mã chỉ dùng khi thư có mã (cần SMTP riêng). Không bao giờ tạo tài khoản mới từ đây.
- Vẫn có cách dùng mật khẩu, kèm "Quên mật khẩu?" ngay trong Nhà Học Nhí. Mở link đặt lại thì hub hỏi mật khẩu mới luôn.
- Đã đăng nhập sẵn (ví dụ qua Cờ Nhí trên cùng trình duyệt): một nút "Lấy hồ sơ các bé về máy này".
- Đồng bộ tự bật khi ba mẹ đã đăng nhập và đã đồng ý chính sách trên máy đó (trừ khi đã tắt tay ở máy đó). Tài khoản chưa có hồ sơ thì màn hình nói rõ cần mở máy cũ một lần.
- Góc phụ huynh có thẻ riêng "Tài khoản": đăng nhập, đổi mật khẩu, đồng bộ, Cú Sensei, khoá AI.
- Mẹo "dạy Cú khuôn mặt ba mẹ" chỉ nhắc tối đa một lần mỗi tuần.
- Việc chủ dự án làm một lần trong Supabase: Authentication → URL Configuration → Redirect URLs, thêm `https://tranconghoaiqn-ai.github.io/nha-hoc-nhi/`. Thư mặc định của Supabase chỉ có link (sửa mẫu thư cần SMTP riêng) và gửi được vài thư mỗi giờ.

## Bản 0.37.0: Guitar AI Tutor 0.24.0, giao diện 5 mục, mỗi màn một việc

- Thanh điều hướng còn 5 mục: Hôm nay, Luyện, Sổ bài, Công cụ (Lên dây, Nhịp, Hợp âm, Luyện tai), Cài đặt. Trên điện thoại nằm ở đáy màn hình, chừa chỗ cho nút 🏠 của Nhà Học Nhí. Nút 🎚 Lên dây luôn ở góc trên. Mã màn hình (`Tabs.show("tuner")`...) giữ nguyên.
- Hôm nay: một việc tiếp theo với một nút lớn; danh sách, lộ trình 8 mảng, kỹ năng gập lại.
- Buổi tập 15 phút có thanh đi theo mọi màn hình; bấm "Xong, bước tiếp" là mở thẳng bước sau.
- Luyện: ba ngăn Theo cấp, Biến tấu, Đổi hợp âm; chọn điệu trong ô gập; nhớ bài tập gần nhất. Sau mỗi lần chơi có nút gợi ý bước tiếp (chậm lại, tăng tốc, lên cấp, chơi lại). Ô "Tự chơi lại đến khi đạt" và phím cách để khỏi rời tay khỏi đàn.
- Trang bài: bốn ngăn Học bài, Lời, Tab, Thêm. Sổ bài đưa bài đang học lên đầu, mở 40 bài một lần, phần lọc và nhập bài gập lại.
- Kiểm tra thu âm và Hiệu chỉnh độ trễ chuyển từ Nhịp sang Cài đặt.
- Code: `segments()` và `reveal(id)` trong `main.js`. Muốn cuộn tới một ô thì gọi `reveal`, vì ô đó có thể đang nằm trong ngăn khác hoặc phần gập.

## Bản 0.36.0: Guitar AI Tutor 0.23.0, tab giữ dấu lặng, kiểm thế bấm bằng micro

- Sửa lỗi: tab do Cú soạn, chép từ file Guitar Pro hay sao chép dạng chữ bị mất dấu lặng, nên quạt và rải bị dồn nhịp khi nghe và khi chấm. Tab có dấu lặng nay kèm một dòng đếm `1 & 2 & 3 & 4 &` phía trên khuông (`core/tabscore.js`). Tab không có dòng đếm vẫn đọc như cũ. Bài tập Cú soạn trước đây được viết lại đúng nhịp khi mở bài, trừ tab người học đã sửa.
- Bài tập trọn bài: mỗi hợp âm dài theo lời (ước lượng), hoặc chọn 1 hay 2 ô nhịp. Lựa chọn lưu theo bài và dùng chung với "Đệm theo bảng".
- "🎙 Kiểm thế bấm" ở phần Tập bài: quạt từng thế của bài (tính cả capo và cách lên dây), app báo nốt chưa kêu hoặc nốt lạ (`shape-ui.js`, `GPoly.check`).
- Chép intro: tự dò tempo từ các nốt nghe được (`GTranscribe.tempo`). Gõ tempo khác thì tab tự viết lại, không cần thu lại.
- Lần đầu chấm bằng một micro chưa đo: tự đo độ trễ bằng 8 tiếng click, chỉ giữ kết quả khi đều.
- Các bản hợp âm khác của bài hiện tên trang thay cho "Bản khác 1, 2, 3".

## Bản 0.35.0: Guitar AI Tutor 0.22.0, chép intro gốc từ bản thu, tiếng đàn của chính mình

- Sổ bài → trang bài → "🦉 Cú làm tab": mục mới "🎙 Chép intro gốc từ bản thu". Bật video của bài ở đoạn intro (app không tải gì từ YouTube, micro nghe loa như khi đo tempo) hoặc chọn một tệp ghi âm, Cú nghe các nốt ngay trên máy bằng Basic Pitch (Spotify, Apache 2.0, tải lần đầu khoảng 2 MB rồi giữ để dùng không mạng) và chép thành tab theo tempo của bài, mỗi phách chia 4 (đủ cho nốt móc kép): tối đa 3 nốt cùng lúc (giai điệu trên, bass dưới), mỗi nốt đặt ở chỗ gần tay nhất trên cần đàn. Tab chép được nghe, chơi và chấm như tab thường, sửa nốt sai ở ✏️ Soạn tab; "↶ Lấy lại tab cũ" để bỏ. Ghi rõ là máy chép theo tai, có thể sai vài nốt.
- Cài đặt → "🎸 Tiếng đàn của tôi": gảy từng dây buông một lần trên chính cây đàn của mình, app kiểm tra đúng dây (lệch quá một cung thì báo lên dây lại) rồi dùng tiếng đó khi nghe tab, đoạn dạo và nhạc đệm. Mỗi nốt lấy từ dây thu gần nhất bên dưới, nâng cao độ tối đa một quãng tám; cao hơn thì vẫn dùng tiếng giả lập. Tiếng chỉ lưu trên máy (IndexedDB), không gửi đi đâu.

## Bản 0.34.0: Guitar AI Tutor 0.21.0, nghe chiều quạt, một lộ trình cho mỗi bài, hợp âm dài theo lời

- Luyện: app nghe được quạt xuống hay quạt lên. Lần đầu bấm "🧭 Dạy app nghe chiều quạt" và quạt 4 ô nhịp xuống, lên theo tiếng click trên chính cây đàn của mình (khoảng 16 giây). App chỉ bật chấm chiều quạt khi tự kiểm tra thấy phân biệt được (đúng từ 85% trở lên), nếu không thì báo dạy thêm. Sau mỗi lần chơi, ô quạt sai chiều có viền tím và kết quả ghi bao nhiêu cú nghe như quạt ngược. Điểm qua cấp vẫn tính theo nhịp.
- Trang bài: ba lộ trình (🚀 A đến Z, Lộ trình của Cú, các bước của Cú AI) gộp thành một thẻ 🚀: phần 1 "Chuẩn bị bài" (Cú làm giúp được), phần 2 "Tập bài" (luyện điệu, đổi hợp âm, đệm theo bảng, đoạn dạo, đệm trọn bài). Bước điệu có nút "Chọn điệu", "🎧 Nghe điệu, tempo từ video" và gợi ý yếu từ hợp âm. Các bước của Cú AI chỉ còn là lời khuyên gập lại.
- Đệm theo bảng hợp âm: mỗi hợp âm dài bao nhiêu ô nhịp được ước lượng theo số chữ hát trên nó (chữ cuối câu được ngân dài), ghi rõ là ước lượng; có thể chọn lại 1 hoặc 2 ô mỗi hợp âm.

## Bản 0.33.0: Guitar AI Tutor 0.20.0, Luyện dễ nhìn hơn, tư vấn điệu trung thực, intro rõ ràng

- Luyện: mẫu rải, quạt vẽ thành hình thay cho chữ cái: quạt là mũi tên ↓ ↑ (✕ là chặn), rải là chấm trên 6 dây có ngón tay p i m a, hàng trên cùng là cách đếm (1 & 2 &). "Nghe mẫu" đàn trên vòng hợp âm của điệu (ví dụ C – G – Am – F) chứ không chỉ một hợp âm Am; bảng biến tấu ghi hợp âm trên từng ô nhịp.
- Luyện gọn hơn: ô sửa mẫu bằng chữ, công cụ tự soạn, tự biến tấu, xoay vòng và lưu mẫu được gập lại, chỉ mở khi cần.
- Tự biến tấu giữ nhịp tay con lắc: quạt xuống ở phách, quạt lên ở nửa phách; đẩy sớm ở mức "nhiều" thành cú quạt lên.
- Tư vấn điệu: không còn đoán điệu từ hợp âm (trước đây bài giọng thứ nào cũng thành Slow rock, còn lại thành Ballad). Chỉ còn gợi ý yếu, ghi rõ là gợi ý, không kèm tempo; khuyên nghe bản mẫu hoặc để Cú nghe video. Cú AI không chắc thì để trống điệu, không chép lại mẫu chuẩn (cần deploy lại hàm cu-sensei). "Cách đệm của bài" ghi rõ là gợi ý tập theo điệu, không phải cách đệm của bản gốc, và vẽ bằng hình.
- Intro: đổi tên thành "Cú soạn đoạn dạo theo hợp âm" và ghi rõ không phải intro gốc. Cùng bài thì bấm lại ra cùng đoạn dạo; muốn khác thì bấm "🔀 Phương án khác". Kiểu "Giai điệu + bass": nốt đầu mỗi ô nhịp vang cùng bass (ngón cái và ngón đàn cùng lúc).
- Trang bài trong Sổ bài: Lời và hợp âm đưa lên trên, rồi Link, rồi Tab; Cú phân tích, lộ trình chi tiết và ghi chú gập vào một mục; phần Cú soạn tab chỉ mở sẵn khi bài chưa có tab.

## Bản 0.32.1: Guitar AI Tutor 0.19.1, sửa lỗi nghe không được hoặc bị rè

- Tiếng dây của trình chơi tab sinh ra giá trị lỗi (NaN) từ mẫu thứ hai của mỗi nốt. Nốt đầu tiên làm hỏng bộ lọc thân đàn, sau đó mọi tiếng trong Sổ bài (nghe tab, intro, Cú soạn bài tập, soạn tab, nhạc đệm) bị rè rồi câm cho tới khi tải lại trang. Đã sửa, có test kiểm tra từng dây (`core/synth.js`).
- Tiếng chặn (Đ) trong tab đi qua cùng bộ giới hạn âm lượng với tiếng đàn.

## Bản 0.32.0: Guitar AI Tutor 0.19.0, học bài từ A đến Z chỉ với tên bài

- Sổ bài có ô "🚀 Học một bài mới": gõ tên bài hoặc dán link hopamchuan.com / hopamviet.vn. Máy chủ Cú đọc trang hợp âm (không cần AI): lời + hợp âm, điệu và tone của trang. Điệu trang ghi thắng điệu đoán. "Bản khác" để đổi sang kết quả khác.
- Thêm link trang hợp âm vào bài thì tự đọc ngay, không phải chép tay.
- Thẻ "🚀 Học bài này từ A đến Z" trong mỗi bài: lấy lời và hợp âm, điệu, thế hợp âm (gợi ý capo), cách đệm riêng của bài (rải phiên khúc, quạt điệp khúc theo điệu và trình độ, đổi được), bài tập trọn bài, Cú dạy từng câu. Tiến độ "A→Z n/6" hiện trong sổ bài.
- Cú AI đoán không chắc thì không tự đặt điệu Ballad nữa.
- Intro Cú soạn thành giai điệu fingerstyle có câu hỏi, câu đáp; âm thanh có bộ chống rè (limiter), nhỏ tiếng hơn để không vỡ.
- Cần deploy lại hàm cu-sensei (thêm chord-page.ts, sửa index.ts) để đọc trang hợp âm.

## Bản 0.31.0: Guitar AI Tutor 0.18.0, nhạc đệm và tiếng đàn

- Trình chơi tab: "🥁 Nhạc đệm" (trống, bass theo hợp âm, quạt nhẹ, theo nhịp 2/4, 3/4, 4/4, 6/4), chấm nháy theo phách (phách 1 to hơn), "⛶ Toàn màn hình" (xoay ngang trên máy tính bảng).
- Tiếng đàn tổng hợp đi qua "thân đàn" (cộng hưởng 105 và 220 Hz, dịu tiếng rít).
- Trình soạn tab: "+1 phím" / "−1 phím" dịch cả tab, hợp âm đổi theo.
- core/backing.js (GBacking), GAudio.backing/body, GTabEdit.shiftFrets; tests/guitar-backing.test.mjs + e2e "0.18".

## Bản 0.30.0: Guitar AI Tutor 0.17.0, nghe nhiều dây một lúc

- Lên dây "🎸 Cả 6 dây một lần": quạt 6 dây buông, mỗi dây có kim và lời nhắc riêng (căng, chùng, chưa nghe).
- Thẻ "🎧 Nghe hợp âm và chiều quạt" ở trang Lên dây: mỗi lần quạt, app đoán hợp âm đang vang (trưởng, thứ, 7, m7, maj7, sus4, dim, có bass) và quạt xuống (↓) hay lên (↑).
- core/poly.js (GPoly: Goertzel có cửa sổ Hann, strings/chroma/chord/strum), GAudio.samplesLong (16384 mẫu); tests/guitar-poly.test.mjs (âm tổng hợp) + e2e "0.17". Độ chính xác với tiếng đàn thật chưa đo.

## Bản 0.29.0: Guitar AI Tutor 0.16.0, Cú dạy từng câu

- Trình chơi tab có nút "⏸ Chờ tôi đàn": dải tab dừng ở từng nốt cho tới khi nghe đúng cao độ (qua micro), nốt sai hiện đỏ ngay và ghi "vừa nghe ..., chưa đúng"; xong thì báo % nốt đúng ngay lần đầu.
- Thẻ "🦉 Cú dạy từng câu" dưới tab: lộ trình mỗi câu nghe mẫu 70%, đàn từng nốt (app chờ), rồi theo nhịp 60%, 80%, 100%; chỉ lên khi đạt từ 85%, dưới 50% ở 80/100% thì lùi một tốc độ; sau mỗi hai câu có bước nối, cuối cùng cả bài. Chạm một câu trên lộ trình để học câu đó; lưu theo bài (item.tabLesson).
- core/lesson.js (GLesson), lesson-ui.js; TabPlayer.wait/feed/setSpeed; TabUi.take; tests/guitar-lesson.test.mjs + e2e "0.16: Cú dạy từng câu".

## Bản 0.28.0: Guitar AI Tutor 0.15.0, trình soạn tab

- Thẻ Tab của bài có nút "✏️ Soạn tab": lưới tab theo ô nhịp, chạm ô rồi chọn phím (bàn phím 0-15 hoặc cần đàn ảo), hoặc "🎙 Đàn để nhập" (nốt nghe được đặt lên dây gần tay nhất).
- Kỹ thuật luyến, láy, vuốt, nhấn, rung, chặn tiếng (kiểm tra hợp lệ, có lý do khi sai); thêm, xoá, chép, dán ô nhịp; đặt câu (tên + ghi chú) và hợp âm; hoàn tác/làm lại; phím tắt trên máy tính.
- "✓ Kiểm tra" chỉ chỗ khó tay (bấm quá xa, nhảy thế bấm, phím vượt cần đàn); nghe từ đầu hoặc từ ô chọn, có tô cột đang phát.
- Lưu vào bài (giữ cả dấu lặng qua item.tabDoc), "🎯 Lưu và chơi thử" có chấm, "🔒 Chốt bản" giữ 10 bản; bản nháp tự giữ.
- Xuất Guitar Pro (.gp), MIDI, và bản khuông + tab để in hoặc lưu PDF (nút "🖨 In / PDF" trong Bản nhạc).
- core/tabedit.js (GTabEdit), edit-ui.js; GTabScore.fromCols; tests/guitar-edit.test.mjs + e2e "0.15: Soạn tab".

## Bản 0.27.1: Guitar AI Tutor 0.14.1, thêm điệu Disco, Cha cha cha, Tango, Blues; Cú đọc link bài; nghe ra điệu

- 4 điệu mới (mỗi điệu có rải, quạt, nâng cao và 6–7 biến tấu, có trong Luyện, Sổ bài, Cú soạn bài tập): Disco, Cha cha cha, Tango, Blues (shuffle, chia ba).
- Bài có link trang hợp âm (hopamviet, hopamchuan...): nút 🦉 Cú gợi ý luôn để Cú đọc link đó trước, lấy điệu trang ghi. Điệu trang ghi thay điệu đang chọn tay (báo rõ "đổi điệu ... theo trang bài"). Khi Cú không lên mạng được, thẻ ghi rõ "chưa đọc được link".
- 🎧 Nghe điệu và tempo từ video: ngoài tempo, Cú xem tiếng đánh rơi vào đâu trong ô nhịp (nhịp 3 hay 4, chia đôi hay chia ba, phách nghịch mạnh hay nhẹ) để đoán điệu, có nút đặt điệu và tempo.
- Cần cập nhật hàm cu-sensei (guitar-song.ts) để Cú trả lời được 4 điệu mới và đọc link trước.

## Bản 0.27.0: Guitar AI Tutor 0.14.0, Cú soạn bài tập từ tên bài hoặc link

- Thẻ Tab của mỗi bài có **🦉 Cú soạn bài tập** (chọn Rải, Quạt hoặc Nâng cao): cả bài thành tab để nghe, xem cần đàn sáng, tập và chấm từng câu, không cần file Guitar Pro.
- Bài chỉ có tên hoặc link: Cú tự tìm hợp âm trên mạng trước (cần Cú AI bật), rồi soạn. Bài đã dán trang hợp âm thì soạn ngay, không cần mạng.
- Bản tập gồm: intro Cú soạn theo hợp âm (giai điệu, hoặc đi bass với Bolero; không phải intro gốc), mỗi đoạn của bài một lần (Phiên khúc, Điệp khúc...) với mẫu đệm của điệu, mỗi hợp âm một ô nhịp, chia câu 4 ô nhịp, đoạn Kết về hợp âm chủ. Theo đúng tông và capo đã chọn cho bài; tempo tập bắt đầu ở 80%.
- Tab của app hiểu thêm dòng `Capo 2` (cao độ khi chấm tính cả capo).

## Bản 0.26.0: Guitar AI Tutor 0.13.0, mở bản nhạc Guitar Pro, MusicXML, MIDI

- Sổ bài có nút **📂 Mở file**, và thẻ Tab của mỗi bài có nút **📂 Mở file Guitar Pro / MusicXML / MIDI** (.gp, .gp3, .gp4, .gp5, .gpx, .xml, .musicxml, .mxl, .mid). File được đọc bằng alphaTab 1.9.0 (MPL-2.0), tải lần đầu khoảng 3 MB rồi giữ để dùng không cần mạng.
- Màn **Bản nhạc**: khuông nhạc + tab (hoặc chỉ tab, chỉ khuông), phát đủ các track với tiếng nhạc cụ, mỗi track có tắt tiếng (M), nghe riêng (S) và âm lượng; tốc độ 50–125%; chạm một nốt rồi kéo để chọn đoạn, lặp đoạn chọn.
- **🎯 Tập đoạn này**: các ô nhịp chọn của track guitar 6 dây thành tab của bài (giữ vuốt, luyến, láy, nhấn, rung, chùm ba, câu, hợp âm, kiểu lên dây khác như Drop D) để nghe, xem cần đàn sáng, chơi và chấm như bản 0.12.
- File nằm trên máy (IndexedDB), bài chỉ ghi tên file và track đã chọn. Có **📄 Bản mẫu (.gp)** để thử ngay.
- Tab của app hiểu thêm dòng `Lên dây: D A D G B E`; số nốt mỗi phách có thêm 6 và 8.

## Bản 0.25.0: Guitar AI Tutor 0.12.0, trình chơi tab chạy theo thời gian thực

- Thẻ Tab của mỗi bài có trình chơi mới. Dải tab trôi qua một vạch đứng. Dưới mỗi nốt ghi tên nốt (La, Đô...) và ngón tay phải (p i m a). Cần đàn sáng đúng nốt đang chơi, nốt sắp tới hiện mờ trước nửa phách, nốt vuốt có vệt chạy dọc dây. Khung hợp âm cho biết hợp âm hiện tại, hợp âm kế tiếp và có thanh đếm ngược. Thẻ câu ghi tên câu, cách đánh, tiến độ và thời gian. Tất cả vẽ theo đồng hồ âm thanh, đã trừ độ trễ loa.
- Tab chữ hiểu thêm các ký hiệu: vuốt (/ \ s), luyến (h), láy (p), nhấn dây (7b9), rung (~), nốt chặn (x). Ngoài ra còn đọc dòng `[Câu 1] ghi chú`, dòng hợp âm đặt trên tab và dòng `Nhịp 2/4`. Nốt luyến và vuốt không bị chấm như một cú gảy mới.
- Tiếng đàn tổng hợp mới dùng thuật toán Karplus-Strong, có vuốt qua từng phím, luyến, láy, nhấn và rung.
- Chỉnh được tốc độ từ 50% đến 120%. Có thể lặp câu đang xem để nghe và chấm riêng câu đó. Kéo dải tab để xem trước. Nút 📄 Bài mẫu nạp một intro Am–Em tự soạn.
- Khi cắm card âm thanh hoặc dây pickup, app hỏi có muốn nghe qua đường này không. Nếu hai lần chấm liền mà các cú gảy đều trễ (hoặc sớm) cùng một khoảng, app đề nghị chỉnh độ trễ.
- Bài kiểm thử mới: tests/guitar-tab.test.mjs, và thêm phần 0.12 trong e2e Guitar.

## Bản 0.24.1: Guitar AI Tutor 0.11.2, đọc tiết tấu vào lộ trình

- Lộ trình của người lớn ở thẻ Hôm nay có thêm mảng thứ 8 là "Đọc tiết tấu", nút Tập mở thẳng cấp đang mở.
- Khi đã kiểm tra trình độ, Cú gợi ý một cấp đọc tiết tấu trong ngày. Cú gợi ý vào những ngày chẵn, và cả những hôm "Giữ nhịp" là kỹ năng yếu nhất.
- Trên điện thoại, thanh 8 thẻ cuộn được và mờ dần ở mép phải để báo còn thẻ phía sau. Thẻ đang mở luôn được cuộn vào giữa. Bấm sang thẻ khác thì trang về đầu.

## Bản 0.24.0: Sân Kỹ Năng 0.5.0, game vận động vui hơn

- Phản hồi ngay trên khung camera: pháo giấy bắn ra từ tay bé, chữ to "Great! Giỏi lắm!", tiếng "ting", "bốp" tự tạo (không cần tệp âm thanh), đếm ngược 3-2-1 to giữa khung trước Cú bảo, Nhảy, Thử thách.
- Nhảy cùng Cú có combo: đúng liên tiếp 3 nhịp trở lên hiện "Combo x3!"; đoạn chim bay tự mặc cánh cho bé.
- Trang phục ảo vẽ lên người bé trong mọi game có camera: vương miện, tai mèo (3 sao), tai thỏ (6), nón phù thủy (10), áo choàng siêu nhân (15), cánh chim (20). Sao không bị trừ. Chọn ở trang chủ Sân Kỹ Năng.
- Trò mới **Đập bong bóng** (nhóm Vận động, 3 cấp): bóng bay lên trong khung camera, bé chạm tay làm nổ; cấp 2 Cú gọi màu ("Pop the red one!"), cấp 3 gọi số. Không có camera thì chạm bóng trên màn hình.
- Cú nhún nhảy khi nói, nhảy cẫng khi bé làm đúng, lắc đầu khi bé bị lừa. Khi tải bộ nhìn lần đầu có Cú "đeo kính", thanh chạy và số giây; bộ nhìn được tải sẵn ngầm khi bé ở trang chủ Sân Kỹ Năng.
- Máy bật "giảm chuyển động" thì không có pháo giấy và hiệu ứng nhún.

## Bản 0.23.1: sửa lỗi Cú AI trong Guitar AI Tutor (0.11.1)

- Guitar mở từ "Ba mẹ chơi" trước đây không gọi được Cú AI. Lỗi ảnh hưởng thẻ "Cú soạn cách tập bài", nút "Cú tìm hợp âm trên mạng rồi soạn", "Cú xếp bài" và "Hỏi Cú cách tập bài này". Các nút này luôn báo chưa đăng nhập, dù gia đình đã đăng nhập và đã bật Cú AI. Nguyên nhân là `Account` và `FAM` khai báo bằng `const`/`let` nên không nằm trên `window`, khung game không thấy được.
- Hub nay mở `window.HubAI` ({state, ask, song}) cho các trang người lớn trong khung. Guitar báo rõ lý do khi không gọi được: chưa đăng nhập, Cú AI đang tắt, chưa đồng ý chính sách, hoặc phiên đăng nhập hết hạn.
- Thêm bài kiểm thử e2e chạy đường thật, không giả lập, từ Guitar tới hub.

## Bản 0.23.0: Guitar AI Tutor 0.11.0, luyện đọc tiết tấu

- Tab Luyện có mục mới **Đọc tiết tấu**, 8 cấp mở lần lượt: nốt đen và lặng đen, nốt trắng, nốt tròn, móc đơn, lặng móc đơn, đảo phách, chấm dôi, móc kép.
- Mỗi cấp tạo bài 4 ô nhịp 4/4 mới, vẽ nốt và dấu lặng trên dòng kẻ, ghi cách đếm dưới từng nốt ("1 và 2 và", "1 e và a"). "🔀 Bài khác" để đổi bài.
- Gảy đàn đúng mỗi nốt (app nghe qua micro) hoặc bật "Gõ bằng tay": chạm ô lớn hoặc bấm phím cách. Nốt đang tới sáng lên theo click; xong lần chơi, từng nốt hiện xanh (đúng lúc), vàng (lệch), đỏ (sót). Đạt 85% là qua cấp.

## Bản 0.22.1: sửa bài kiểm thử Cú bảo làm GitHub Actions đỏ

- Bài e2e "Cú bảo level 1 with the camera" chờ theo trạng thái trò chơi (Cú đã đếm động tác, động tác đã kết thúc) thay vì ngủ 450 ms, nên máy CI chậm không làm trượt nữa.
- Lượt Cú bảo là ngẫu nhiên: bài kiểm thử kiểm tra từ của động tác thật sự đã chơi, không đòi luôn có "nose".

## Bản 0.22.0: ba mẹ nhìn camera thay cho PIN; đồng bộ hồ sơ các bé giữa các máy

- Nút Phụ huynh, "Ba mẹ chơi", "Nhờ ba mẹ mở cho con", "Cho thêm 15 phút": camera tìm khuôn mặt ba mẹ trước, nhận ra là vào luôn. Không nhận ra sau 15 giây, hoặc bấm "Nhập PIN", thì dùng PIN như cũ.
- Đồng bộ hồ sơ các bé qua tài khoản gia đình (bảng Supabase `hub_family`): danh sách bé, quyền chơi, giờ chơi, tiến độ, nhật ký vào app, PIN dạng băm. Khuôn mặt không rời khỏi máy. Ba mẹ chạy SQL một lần: xem HUONG-DAN-DONG-BO.md.
- Máy mới: "Đã dùng Nhà Học Nhí trên máy khác?" ở màn hình đầu tiên để lấy hồ sơ về.

## Bản 0.21.0: Guitar AI Tutor 0.10.0, kiểm tra thu âm và Cú soạn cách tập từng bài

- **🎙 Kiểm tra thu âm** (tab Nhịp): hướng dẫn đặt điện thoại cho đàn mộc (30 đến 50 cm, micro hướng lỗ thoát âm, tai nghe có dây, tránh Bluetooth), rồi 2 giây nghe tiếng phòng và 12 cú gảy theo click. App thử mọi cách nghe, chọn cách nghe rõ nhất, đo độ trễ và lưu cho từng micro/dây cắm. Mọi bài chấm (Luyện, Đổi hợp âm, chấm nhịp tay) dùng cách nghe đã lưu.
- Cách nghe mới: ngoài độ to, app nghe "độ gắt" của tiếng gảy và đặt ngưỡng theo tiếng phòng, nên micro điện thoại nhỏ tiếng vẫn nghe được. Lần chơi sót nhiều có nút "Kiểm tra thu âm".
- **🦉 Cú soạn cách tập bài** (Sổ bài, từng bài): chỉ cần tên bài. Cú gợi ý điệu, tempo, mẫu rải và quạt đúng ký hiệu của app, hợp âm từng đoạn, intro, các bước tập. "🌐 Tìm trên mạng": Cú tự tìm trang hợp âm và video, đọc rồi soạn, kèm link nguồn. Cú chỉ trả tên hợp âm và cấu trúc bài, không chép lời; muốn có lời thì mở link nguồn rồi 📋 Dán cả trang (lời chỉ lưu trên máy).
- Mỗi phần có nút dùng ngay: chốt điệu, đặt tempo, "🎯 Tập mẫu này" (vào bảng Biến tấu, chậm 20%), "🎼 Đệm đoạn này", "✨ Tạo intro này". "🎧 Nghe tempo bài từ video": micro nghe video đang phát 15 giây và đoán BPM.
- **🦉 Cú xếp bài**: gán điệu, tempo, độ khó cho cả sổ bài một lần; sắp xếp "Cú gợi ý tập trước", "Dễ đến khó", "Khó đến dễ".
- Cần deploy lại hàm `cu-sensei` (thêm 2 file `guitar-song.ts`, `guitar-song-ai.ts`, sửa `index.ts`). Tìm trên mạng dùng công cụ web search và web fetch của Anthropic (tính thêm phí theo số lần tìm, tối đa 3 lần tìm và 3 trang mỗi bài); nếu tài khoản Anthropic tắt web search, Cú tự soạn không cần mạng.

## Bản 0.20.0: bé vào bằng khuôn mặt, không tự chọn hồ sơ

- Màn hình "Ai đang học" không còn danh sách ảnh cho bé chạm. Mở app là camera tự quét và vào thẳng hồ sơ đúng bé.
- Khuôn mặt ba mẹ (tối đa 2, dạy trong Góc phụ huynh → Cài đặt → Khuôn mặt ba mẹ): Cú nhận ra thì mở menu phụ huynh, không cần PIN. Nút Phụ huynh vẫn hỏi PIN.
- Camera không nhận ra bé: "Nhờ ba mẹ mở cho con" (PIN hoặc mặt ba mẹ, rồi ba mẹ chọn bé) hoặc "Con nhập mã riêng" (mã 4 số riêng của từng bé, không trùng nhau, không trùng PIN).
- Gia đình từ bản cũ tự chuyển sang chế độ khuôn mặt một lần. Ba mẹ vẫn có thể chọn lại "Chạm vào ảnh" nếu không muốn dùng camera.

## Bản 0.19.1: Cú nhận diện động tác chặt hơn

- Nhảy cùng Cú và Yoga: mỗi phần tay phải đúng (lệch quá 15 độ là bắt đầu trừ điểm, lệch 42 độ là sai), và tay sai nhiều nhất quyết định phần lớn điểm, nên một tay đúng không bù được tay kia sai. Tay Cú không nhìn thấy cũng tính là sai.
- Con làm rõ ràng một động tác KHÁC (ví dụ đứng yên hay dang thẳng tay khi Cú bảo "Flap!") thì chỉ được nửa điểm, không được sao.
- Phải giữ động tác khoảng 0,3 giây mới tính, một khung hình may mắn không còn được điểm.
- Cú bảo: không còn nhận nhầm giữa các động tác (tay lên đầu khác giơ tay cao, tay trên bụng khác vỗ tay, co một chân khác ngồi xổm, tay lên mũi khác tay lên tai...), và phải giữ 0,3 giây.

## Bản 0.19.0: Sân Kỹ Năng chạy tốt hơn trên máy thật

- Khung camera đổi theo hình của máy: máy dựng đứng (như Z Fold) cho khung cao, không còn bị cắt hình và khung xương nằm đúng lên người con.
- Cú hướng dẫn con đứng đúng chỗ ngay trên khung camera, bằng chữ và giọng nói: lùi xa thêm để thấy cả chân, lại gần hơn, bước sang trái/phải, xoay máy nằm ngang. Có ở bước "đứng vào khung" của Cú bảo, Yoga, Thử thách vận động và trang Thử camera (báo cáo thêm mục `hint`).
- Làm mượt chuyển động khi camera chậm (khoảng 20 hình/giây như Tab S9): khung xương bớt rung, máy nhanh vẫn nhạy như cũ.

## Bản 0.18.1: sửa nhỏ sau khi thử trên Z Fold

- Kiểm tra "máy nghe được tiếng Anh không" chỉ hỏi trình duyệt một lần mỗi phiên (trên vài điện thoại lần hỏi này chậm, làm màn hình giật khi bấm "Thử nghe tiếng Anh").
- Trang thử camera: khi máy dựng đứng mà chưa thấy cả người, Cú nhắc xoay máy nằm ngang và lùi xa khoảng 2 mét.

## Bản 0.18.0: Sân Kỹ Năng (đợt 3), đủ 15 chương trình

Thêm 6 chương trình (khoảng 70 từ tiếng Anh mới; Sổ từ thêm chủ đề Hình, Chăm sóc, Khoa học, Âm nhạc). Không đổi `prompt.ts`, không cần deploy lại cu-sensei.

- **🔍 Săn đồ**: Cú gọi một màu, một hình hay một đồ vật bằng tiếng Anh, bé đi tìm trong nhà; ba mẹ **giữ nút 2 giây** khi bé tìm đúng. 3 cấp (màu, hình và tính chất, đồ trong nhà chỉ có tiếng Anh, có nút Gợi ý).
- **🪥 Tự chăm sóc**: rửa tay (đếm 20 giây bằng tiếng Anh), đánh răng (hàm trên, hàm dưới 30 giây), tự mặc đồ, đi ngủ. Mỗi việc làm trong ngày 1 ⭐, lần đầu 3 ⭐, đếm số ngày liền.
- **🎨 Họa sĩ nhí**: vẽ theo đề của Cú mỗi ngày ("Draw a big yellow sun") hoặc vẽ tự do, 10 màu gọi tên tiếng Anh, tô 6 hình (đường thẳng, tròn, vuông, tam giác, sao, trái tim) có chấm điểm độ phủ, phòng tranh 6 bức mới nhất (ảnh nhỏ, chỉ lưu trên máy).
- **😊 Cảm xúc của con**: mỗi ngày chọn khuôn mặt "How do you feel today?" (nhật ký 7 ngày), đoán cảm xúc qua 10 tình huống kèm cách xử lý, **Góc bình tĩnh** (thổi bóng, đếm đến 5, ôm, nắm và thả).
- **🔬 Nhà khoa học nhí**: nổi hay chìm, đá tan ở đâu nhanh, nhật ký hạt đậu nảy mầm, pha màu, chơi với cái bóng. Mỗi thí nghiệm: đoán trước, làm cùng ba mẹ, ghi kết quả, Cú giải thích.
- **🎵 Nhạc cùng Cú**: đàn 8 thanh màu (mỗi thanh gọi tên màu), "nghe và đánh lại" 3 cấp (3, 4, 5 nốt), **vỗ tay theo nhịp** trước camera (hoặc bấm nút khi không có camera).
- Cú gợi ý thêm "Tự chăm sóc" và "Kể cảm xúc" mỗi ngày.

## Bản 0.17.0: Sân Kỹ Năng (đợt 2), thêm 6 chương trình

Trang chủ Sân Kỹ Năng chia 3 nhóm: Vận động, Kỹ năng sống, Sáng tạo. Mọi chương trình đều dạy từ tiếng Anh (Sổ từ thêm khoảng 90 từ và 7 chủ đề mới).

- **🧘 Yoga thú**: 3 bài (5, 6 rồi 8 tư thế con vật: hươu cao cổ, ngôi sao, đại bàng, voi, bướm, ếch, cây, hồng hạc). Cú vẽ tư thế mẫu, camera tính thời gian bé giữ đúng (vòng tròn đầy dần, đếm "one, two, three…"), cuối bài 3 nhịp hít thở chậm. Được 2 sao thì mở bài sau.
- **🏅 Thử thách vận động**: bật nhảy, ngồi xổm, giơ tay (đếm số lần trong 30 giây) và đứng một chân, dang tay máy bay (giữ được bao lâu). Cú đếm bằng tiếng Anh, ghi **kỷ lục của chính bé**, 3 mốc sao. Không camera thì ba mẹ bấm +1.
- **🦸 Siêu nhân việc nhà**: mỗi ngày 3 nhiệm vụ hợp tuổi (dọn đồ chơi, ghép tất, tưới cây, xếp giày…), câu tiếng Anh và từ của từng việc. Bé làm xong thì **ba mẹ giữ nút 2 giây** để xác nhận (1 ⭐ mỗi việc), bảng 7 ngày trong tuần. Hub giờ gửi tuổi của bé cho trò chơi.
- **🛟 An toàn và lễ phép**: Lễ phép (9 tình huống: chào cô, cảm ơn, xin lỗi, xin phép, rủ bạn chơi… chọn câu tiếng Anh đúng). An toàn (8 tình huống: người lạ, bị lạc, qua đường, đám cháy, ổ điện, thuốc, cơ thể của con, gọi 115) **khóa cho tới khi ba mẹ đọc** hết đáp án và giữ nút 2 giây để mở.
- **🛒 Bé đi chợ**: tiền tính bằng nghìn đồng. 4 cấp: trả đúng tiền một món, cộng nhiều món rồi trả, tính tiền thối, so món rẻ hơn/đắt hơn. Khách nói "I want one…, please", Cú hỏi "How much is it?".
- **📖 Kể chuyện cùng Cú**: bé chọn nhân vật, nơi chốn, đồ thần kỳ (216 cách ghép), truyện 5 trang song ngữ, trang 3 bé chọn cách kết (tự giúp bạn hay nhờ bác Cú). Truyện vào **tủ sách** (10 truyện mới nhất), in được. Trong hub có nút "Cú kể thêm" (AI, chỉ gửi nhân vật, nơi chốn, đồ vật bằng tiếng Anh).
- Cú gợi ý thêm các chương trình mới theo ngày (vận động, rồi nấu ăn, việc nhà, yoga, đi chợ hoặc kể chuyện). Sửa nút "← Dừng" của Cú bảo và Nhảy (trước đây không phản hồi).
- `prompt.ts` thêm phần cho các chương trình mới: **deploy lại hàm cu-sensei** để Cú nhận xét đúng (chưa deploy vẫn dùng được).
- Kiểm thử: `tests/ky-nang-2.test.mjs` (nội dung, tiền đi chợ, 432 truyện, luật sao) và `tests/e2e/ky-nang-2.e2e.test.mjs` (yoga và nhảy tại chỗ bằng camera giả, việc nhà, lễ phép, mở khóa an toàn, đi chợ 3 cấp, kể chuyện và tủ sách).

## Bản 0.16.0: Guitar AI Tutor 0.9.0, Cú AI thẩm định lần chơi và tư vấn từng bài

- Sau mỗi lần chơi có chấm (Luyện, Biến tấu, Đệm theo bảng hợp âm): nút "🦉 Cú thẩm định" gửi bảng chấm (`GCoach.takeBrief`: từng ô nhịp, từng loại tiếng, độ trễ, chậm dần, điểm các lần trước) cho Cú AI để chỉ chỗ sai, nguyên nhân và cách tập. Không gửi âm thanh.
- Trong "🔎 Cú phân tích bài": nút "🦉 Hỏi Cú cách tập bài này" gửi phân tích bài (`GCoach.songBrief`: giọng, điệu, tempo, hợp âm, thế khó, capo, vòng từng đoạn, cấp đã qua). Không gửi lời, không gửi tên bài.
- cu-sensei/prompt.ts: chế độ guitar người lớn đọc "review" và "song". Cần deploy lại hàm cu-sensei. Chưa deploy hoặc chưa đăng nhập thì app nói rõ và vẫn dùng nhận xét theo luật.

## Bản 0.15.0: Sân Kỹ Năng (đợt 1), vận động và kỹ năng sống, học tiếng Anh qua từng động tác

Trò mới trong danh sách của bé: **🤸 Sân Kỹ Năng** (`app/games/ky-nang/`), tự bật cho các bé đang có. Ba mẹ thử trước ở "Ba mẹ chơi" (mọi cấp mở sẵn).

- **🦉 Cú bảo (Simon Says)**: Cú ra lệnh bằng tiếng Anh, camera nhìn bé làm (chạm mũi, giơ tay, nhảy, đứng một chân…). Cú không nói "Cú says" thì bé phải đứng yên. 5 cấp: làm quen (có tiếng Việt), bẫy "Cú says", thêm động tác, trái và phải, đếm số. Được 2 sao thì mở cấp sau.
- **💃 Nhảy cùng Cú**: 3 bài (Bữa tiệc thú, Người máy, Disco cầu vồng), mỗi bài 4 đoạn 8 nhịp. Học từng đoạn ở 80% tốc độ (Cú nhảy mẫu một lần, rồi tới lượt bé), rồi nhảy cả bài. Chấm độ khớp tư thế theo từng nhịp, tô xanh/vàng/đỏ trên tay chân của bé, chấm được 2 bé cùng lúc. Nhạc do app tự tạo (không có bài hát bản quyền); lời hô là từ tiếng Anh.
- **👩‍🍳 Bếp Nhí**: 5 món không lửa, không dao sắc (salad trái cây, bánh mì kẹp, cơm nắm, nước chanh mật ong, bánh quy mặt cười). Bếp ảo trước ("Put the banana in the bowl"), rồi nấu thật: ba mẹ đánh dấu 3 ô an toàn, từng bước đọc tiếng Việt rồi tiếng Anh, đếm giờ và đếm số bằng tiếng Anh, bước có dao hoặc cơm nóng gắn 👩 ba mẹ. Tay bé bận thì **vẫy tay** trước camera hoặc **nói "Next"** để qua bước.
- **📒 Sổ từ**: 80 từ tiếng Anh theo chủ đề; từ thuộc khi bé làm đúng ở hai ngày khác nhau. Máy nghe được tiếng Anh ngay trên máy thì bé chạm từ và nói theo.
- **🔧 Thử camera và giọng nói** (ở trang chủ Sân Kỹ Năng): tốc độ nhìn động tác, có thấy cả người không, giọng tiếng Anh/Việt, nghe giọng trên máy; nút "Chép kết quả".
- Riêng tư: camera xử lý ngay trên máy bằng **MediaPipe Pose** (`app/vendor/mediapipe`, khoảng 21 MB, chỉ tải khi chơi trò có camera, sau đó dùng được khi không có mạng). Đã tắt phần gửi số liệu sử dụng của thư viện về Google. Chỉ nghe giọng khi trình duyệt nhận được giọng ngay trên máy. Có "Chơi không dùng camera" (bấm nút thay cho camera). Chính sách và giấy phép đã cập nhật.
- Cú nhận xét sau mỗi lượt qua hub (không gửi tên). `prompt.ts` có thêm phần Sân Kỹ Năng; **deploy lại hàm cu-sensei** để Cú dạy đúng một từ tiếng Anh mỗi lần (chưa deploy thì Cú vẫn trả lời theo cách chung).
- Khung hub: khung trò chơi được phép dùng camera; `tools/stamp.mjs` có danh sách thư viện tải sau (`LAZY`); `tools/serve.mjs` phục vụ `.wasm`.
- Kiểm thử: `tests/ky-nang.test.mjs` (góc tay chân, mọi động tác Cú bảo nhận đúng và không nhầm khi đứng yên, trái/phải, vẫy tay, nội dung, luật sao), `tests/e2e/ky-nang.e2e.test.mjs` (camera giả `?fakecam=1`: Cú bảo cấp 1 và bẫy cấp 2, không camera, nhảy hai bé, bếp ảo, nấu thật bằng vẫy tay, sổ từ, trang thử camera, tóm tắt về hub).

## Bản 0.14.1: sửa lỗi

- Cờ vây Nhí: bài **Thi ăn quân** bị đơ ngay sau phần hướng dẫn (bàn cờ không vẽ được). Đã sửa; trường số quân phải ăn đổi tên thành `captures`.
- Nút 💡 Gợi ý lần 2 chỉ sai ở bài **Bắt thang** (không tìm được nước) và ở nước thứ hai của **Chiếu hết 2 nước**. Đã sửa: Cú tự tìm đường giải (`GOLessons.solve`).
- Kiểm thử mới: mở và vẽ mọi bài tập của cả hai game trong hub, và chơi thử bài Thi ăn quân.

## Bản 0.14.0: Guitar AI Tutor 0.8.0, Cú gợi ý vòng intro và tạo intro ra tab

- core/intro.js (`GIntro`): vòng cho intro lấy từ bài (Intro trang ghi, 4 hợp âm cuối điệp khúc, câu đầu phiên khúc) rồi các vòng quen của giọng; thế tay cho mọi hợp âm (thế mở hoặc chặn); tạo intro 3 kiểu (rải theo điệu, giai điệu nốt hợp âm ở phách mạnh và kết về nốt chủ, đi bass dẫn sang hợp âm sau), 3 độ khó, ra tab 6 dòng.
- Trong thẻ Tab của bài (IntroUi ở theory-ui.js): chọn vòng, kiểu, độ khó, "✨ Tạo intro", "↶ Lấy lại tab cũ". Tab tạo ra nghe, chơi và chấm từng nốt như tab tự dán; tính theo capo đang kẹp.
- Lộ trình bài thêm bước "Tạo và tập intro" (xong khi tab đạt 85%).

## Bản 0.13.0: Guitar AI Tutor 0.7.0, Sổ bài tự tách lời và hợp âm, Cú phân tích từng bài

- "📋 Dán cả trang" (core/sheet.js, `GSheet.clean`): dán nguyên trang bài hát, app bỏ phần thừa của trang, đổi hợp âm nằm trên dòng lời thành kiểu [Am] trong lời, tách Intro / Phiên khúc / Điệp khúc, đọc tên bài, tone, điệu, tempo, capo nếu trang ghi. Nút đánh dấu trang chép bài vào bộ nhớ. Lời chỉ lưu trên máy.
- "🔎 Cú phân tích bài" (`GSheet.analyse`, `GCoach.songInfo`): giọng, điệu (trang ghi hoặc Cú đoán kèm lý do), tempo, hợp âm và thế khó, capo đề nghị, cặp đổi thế khó nhất, vòng hợp âm từng đoạn.
- Lộ trình bài theo phân tích: chốt điệu Cú đoán, bước capo / thế khó, phiên khúc rải và điệp khúc quạt, bước "Đệm theo bảng hợp âm" ở 80% tempo.
- "🎼 Đệm theo bảng hợp âm" (Along trong songs.js): hợp âm từng đoạn sáng theo click, chấm như bài luyện, đọc từng ô nhịp.

## Bản 0.12.0: Guitar AI Tutor 0.6.0, biến tấu điệu và Cú đọc từng ô nhịp

- Mỗi điệu có 6 đến 8 mẫu biến tấu từ dễ đến khó (core/vary.js, `GVary.LIB`), lấy trước các mẫu trong sổ của người học.
- Thẻ "🎛 Biến tấu" dưới Luyện (vary-ui.js): bảng soạn 4 ô nhịp (chọn nét rồi chạm ô), lưu mẫu riêng (`prog.vary.mine`), tự biến tấu 3 mức giữ khung của điệu (ô đầu và tiếng bass), mẫu tự biến tấu chơi đạt thì được giữ lại, xoay vòng 4 mẫu thành 16 ô nhịp.
- Sau mỗi lần chơi: biểu đồ từng ô nhịp, chỗ yếu nhất, chậm dần hay vội dần, quạt lên trễ hơn quạt xuống, loại tiếng hay sót (`GVary.analyse`), và nút "Tập riêng ô nhịp N" đưa ô đó vào bảng soạn ở tốc độ chậm hơn 15%.

## Bản 0.11.0: Guitar AI Tutor 0.5.0, tập trung cho người lớn

- Guitar không còn trong danh sách trò chơi của bé (chế độ cho bé vẫn giữ trong mã, chưa mở). Người lớn vào qua "Ba mẹ chơi".
- **Lộ trình 7 mảng** ở thẻ Hôm nay (theo kế hoạch cho người đã biết chơi): điệu đệm, rải và đi bass, chuyển kiểu đệm, intro/outro, âm giai và thế tay, hoà âm và luyện tai, solo. Mỗi mảng có thanh tiến độ và nút "Tập ▶" mở đúng bài tiếp theo.
- **Thang tốc độ**: qua cấp rồi thì bấm +5 vượt tempo của cấp (tới 1,6 lần); app giữ BPM nhanh nhất đã qua cho từng cấp.
- **🎧 Nghe lại lần vừa chơi**: app ghi tạm lần chơi để nghe lại ngay (chỉ trong trình duyệt, không lưu, không gửi đi).
- **🏷 Gán điệu nhanh** trong Sổ bài: gán điệu cho các bài chưa có điệu chỉ bằng một chạm, để Cú giao đúng bài luyện.
- Khởi động và bài luyện lỗi cho người lớn dùng âm giai, metronome và cấp quạt thay cho bài của người mới.

## Bản 0.10.0: Guitar AI Tutor 0.4.0, Cú dẫn buổi tập, lộ trình 8 chặng cho mẹ và bé

- **Buổi tập 15 phút** (thẻ Hôm nay): Cú xếp 5 phần (lên dây 1', khởi động/ôn 3', bài mới 6', bài hát 4', tổng kết 1'), có đồng hồ, nút "Làm ▶" mở đúng chỗ, nhắc nghỉ tay khi quá 15 phút. Cuối buổi Cú nhận xét (AI nếu có, không thì theo luật).
- **Hỏi Cú**: 5 câu hỏi nhanh và câu tự do. Có sẵn câu trả lời theo luật từ số liệu của mình; khi đăng nhập và bật AI, Cú (Claude) nói thêm. AI chỉ nhận điểm kỹ năng, kế hoạch, lỗi hay mắc; không nhận tên, tên bài hát hay âm thanh.
- **Sổ tay của Cú**: ghi 80 lần chơi gần nhất; tự nhận lỗi lặp lại (sót quạt lên, trễ/vội nhịp, tiếng thừa, dây hay rè) và giao bài luyện đúng chỗ; điểm biểu diễn và tab từng bài; nhận xét 7 ngày.
- **Lộ trình 8 chặng** cho người mới (mẹ và bé): làm quen, giữ nhịp, chạy nốt, giai điệu đơn (Kìa con bướm vàng, Sao lấp lánh, Bài ca vui), hợp âm đầu tiên, chuyển hợp âm, quạt chả theo điệu, đệm hát trọn bài. Mỗi chặng qua bằng số đo thật. Người lớn bật xem được trong thẻ Hôm nay.
- **Guitar cho bé** trong danh sách trò chơi của Nhà Học Nhí (không tự bật: ba mẹ chọn ở Góc phụ huynh → Các bé). Mỗi bé có dữ liệu riêng (`guitarAiTutor.v1.k.<childId>`), tuner có hình con vật cho từng dây, tính giờ chơi, gửi tóm tắt (chặng, phút tập, lỗi hay mắc) về góc phụ huynh, hỏi Cú qua hub.
- Cú Sensei (supabase/functions/cu-sensei/prompt.ts) có thêm chế độ guitar: thầy dạy đàn cho người lớn, lời cho bé, gợi ý cho ba mẹ. **Cần deploy lại hàm cu-sensei** thì phần AI mới chạy; chưa deploy thì app dùng câu trả lời theo luật.

## Bản 0.9.2: Guitar AI Tutor 0.3.0, tab, âm giai, hoà âm, luyện tai

- **Hợp âm sạch** (thẻ Luyện): 10 thế (Em, Am, C, G, D, E, Dm, A, F, Bm) có sơ đồ; gảy từng dây theo click, app nghe dây nào rè hoặc tắt và chỉ ra đúng dây.
- **Tab trong trang bài**: dán tab 6 dòng (intro, solo), chọn tempo và số nốt mỗi phách; nghe mẫu; chơi và chấm từng nốt (đúng lúc, đúng nốt). Kỹ năng "Intro / tab" hoặc "Solo" (bài có điệu Solo).
- **Âm giai**: thêm 5 thế CAGED của Đô trưởng, nối tiếp 5 bài cũ.
- Thẻ mới **🎧 Tai**: 4 loại câu đố, mỗi lượt 10 câu (hợp âm thuộc giọng nào, bậc trong giọng, nhận âm giai theo khoảng cách, nghe bậc hợp âm I IV V vi). Kết quả nuôi kỹ năng "Hoà âm" và "Luyện tai".
- Thẻ **Hợp âm**: sơ đồ thế bấm của các hợp âm trong giọng (chạm để nghe), hợp âm màu (maj7, m7, 7, add9, sus4), **dò tone theo giọng hát** (hát nốt chủ, app gợi ý giọng và capo).
- Hồ sơ kỹ năng có thêm Hợp âm sạch, Hoà âm, Luyện tai; Intro và Solo nay đo bằng tab thay vì tự đánh giá.

## Bản 0.9.1: Guitar AI Tutor 0.2.1, đủ phần còn thiếu của bản 0.2

- **Kỹ thuật** trong thẻ Luyện (mở sẵn): rải sang quạt kiểu Lạ lùng, Rumba rải quạt xen kẽ, palm + slap Ballad, gõ thùng Bolero, đổi bass Slow rock, đi bass Bolero Dm → G → A (chấm cả nốt bass). Ký hiệu thêm S = slap.
- **🔊 Nghe mẫu**: app tự đánh mẫu điệu trên hợp âm Am (bass, dây, quạt xuống/lên, chặn) kèm click trước khi chơi theo.
- **Một phút đổi thế**: đếm số lần đổi cho từng cặp hợp âm, mốc 30 lần một phút; nuôi kỹ năng "Đổi hợp âm".
- Kiểm tra trình độ đủ bước như kế hoạch: lên dây, 4 bài chấm, một phút đổi C ↔ F, đánh dấu các bài đã đệm được.
- **Biểu diễn** trong lộ trình bài: đệm 8 ô nhịp điệu của bài ở tempo của bài; 2 sao trở lên thì bài chuyển "Tạm ổn". Mỗi bài có ô Tempo và **Cuộn theo nhịp** (một dòng mỗi 2 ô nhịp).
- Tiếng click lọt vào micro được bỏ qua ở những phách không có cú gảy. Kỹ năng đo bằng micro giảm dần nếu quá 10 ngày không tập. Lên đủ 6 dây được tính vào kỹ năng "Lên dây". Metronome có 12/8. Mở khoá tay dùng PIN phụ huynh của Nhà Học Nhí.

## Bản 0.9.0: Guitar AI Tutor 0.2.0, Cú lập lộ trình tập đàn

- Thẻ mới **🦉 Hôm nay**: Cú gợi ý 2–3 việc cho buổi tập (ôn cấp đã qua một lần, cấp mới theo kỹ năng yếu nhất và hướng đi, bước tiếp theo của một bài hát), thanh kỹ năng, chuỗi ngày tập và số phút.
- **Kiểm tra trình độ** (~10 phút): chọn hướng đi (đệm hát, fingerstyle, solo), tự đánh giá 5 kỹ năng app chưa nghe được, rồi 4 bài chấm bằng micro (giữ nhịp 80, quạt Ballad 72, rải Slow rock 60, pentatonic La thứ). Cấp nào đã chơi vững thì mở sẵn.
- Thẻ mới **🎯 Luyện**: 7 điệu (Ballad, Slow rock, Bolero, Valse, Bossa nova, Rumba, Fox) × 5 cấp (rải chậm, rải đúng tốc độ, quạt chậm, quạt đúng tốc độ, nâng cao) và 5 bài âm giai. Mỗi lần chơi: đếm vào 1 ô nhịp, chơi 4 ô nhịp, app chấm từng ô (xanh đúng lúc, vàng lệch, đỏ sót), âm giai chấm cả đúng nốt. Đạt 85% ở đúng tốc độ là qua; qua lần hai vào hôm khác là vững ★. Tập chậm hơn tốc độ của cấp vẫn chấm nhưng không tính qua. Mẫu điệu sửa được theo cách ghi của mình (B, 1–6, X, L, Đ, P, -).
- **Sổ bài tự có sẵn** 114 mục (63 bài hát, 51 bài học) từ file Excel của anh/chị: chỉ tên, điệu, trạng thái và link, không có lời hay tab. Tạo lại bằng `node tools/make-guitar-seed.mjs link-hoc-nhac.xlsx`. Cài đặt có nút "Nạp lại sổ mẫu".
- Mỗi bài hát có **Lộ trình của Cú** 6 bước: xem bản mẫu, luyện điệu của bài (mở thẳng cấp trong Luyện), dán lời và hợp âm, đổi các cặp hợp âm hay gặp nhất trong bài, đệm theo video ở 0.75×, đệm trọn bài (xong thì bài chuyển sang "Tạm ổn"). Kèm các bài học cùng điệu.
- Cú ở đây chạy theo luật trên máy (core/coach.js), không cần mạng, không gửi âm thanh đi đâu.

## Bản 0.8.3: camera chỉ mở khi bé bấm nút Cú

- Màn "Ai đang học" không còn tự bật camera quét mặt. Bé bấm nút lớn "🦉 Cho Cú nhìn mặt con" thì camera mới mở; sau 25 giây không nhận ra thì camera tự tắt. Có nút "Đóng camera".
- Bấm Góc phụ huynh hoặc Ba mẹ chơi thì camera tắt ngay, nên bố mẹ mở app không bị quét mặt.

## Bản 0.8.2: Kana Nhí dùng chung bộ giao diện; keyframes ui-* không đụng app khác

## Bản 0.8.1: các game trong nhà dùng chung một bộ giao diện

- Token và các thành phần chung (nút, thẻ, hộp thoại, thông báo, chuyển động) tách ra `app/css/ui-kit.css`. Vỏ Nhà Học Nhí và mọi game trong `app/games/` nạp file này trước CSS riêng của mình.
- Sudoku Nhí, Cờ tướng Nhí, Cờ vây Nhí: nút và ô bài học có viền đáy "đồ chơi", ấn lún xuống; thẻ tab kiểu segmented; góc Cú Sensei giống trang của bé; bàn cờ và lưới Sudoku có bóng nhẹ.
- Sudoku người lớn và Guitar giữ màu riêng nhưng dùng cùng nút và chuyển động.
- Kana Nhí (repo riêng) giữ một bản sao y hệt `app/css/ui-kit.css`; sửa token thì sửa cả hai chỗ. Keyframes trong ui-kit đặt tên `ui-*` để không đụng keyframes riêng của từng app.

## Bản 0.8.0: giao diện có hệ thống (design tokens, nút "đồ chơi", chuyển động chuẩn)

Chỉ đổi giao diện của vỏ Nhà Học Nhí (`app/css/app.css`), không đổi chức năng hay dữ liệu. Nguyên tắc lấy từ ba bộ skill thiết kế: Emil Kowalski (design engineering), Impeccable và Taste Skill.

- Một bộ token duy nhất ở đầu `app.css`: màu theo vai trò, cỡ chữ, khoảng cách 4 điểm, bo góc, đổ bóng, thời lượng và đường cong chuyển động. Thêm style mới thì dùng token, không gõ số lẻ.
- Mọi thứ bấm được có cùng một công thức: viền đáy đặc như đồ chơi, ấn xuống thì lún 2px và co 2% trong 140 ms.
- Ô trò chơi: màu riêng của game ở viền, nền biểu tượng, vòng tiến độ và nút "Chơi ▶" rõ cho bé 4 tuổi.
- Màn "Ai đang học": thẻ bé to hơn, ảnh đại diện trong vòng tròn; nút Góc phụ huynh và Ba mẹ chơi nhạt đi để bé thấy thẻ của mình trước.
- Góc phụ huynh: thẻ tab kiểu segmented, bảng tổng quan thoáng hơn.
- Cú Sensei (Edge Function `cu-sensei`): thêm chế độ Kana Nhí (luật cô giáo chữ Nhật, và nhận xét tuần cho bố mẹ) và Opus 5.5 chế độ nhanh (`CU_SENSEI_SPEED=standard` để tắt; gặp 429/529 thì tự thử lại ở tốc độ thường). Cần deploy lại function.
- Chuyển động: chỉ transform và opacity, ease-out mạnh, dưới 300 ms (hộp thoại 320 ms), không bao giờ từ scale(0); hover chỉ trên chuột; tôn trọng "giảm chuyển động" của máy.

## Bản 0.7.0: Cờ tướng Nhí và Cờ vây Nhí, lộ trình học do Cú Sensei dẫn

Hai trò chơi mới nằm ngay trong app (`app/games/co-tuong/`, `app/games/co-vay/`), tự bật một lần cho mọi bé (bố mẹ tắt được ở thẻ Các bé).
Có cả trong **👪 Ba mẹ chơi** (`?grown=1`: mọi bài và mọi cấp máy mở sẵn, không tính vào bé).

- **Giáo trình** (bé học từng bài; Cú giải thích từng câu, đọc to nếu máy có giọng Việt, rồi cho bài tập ngay trên bàn cờ):
  - Cờ tướng (`xq-lessons.js`), 4 chặng, 15 bài: Bàn cờ và Tướng, Sĩ, Tượng, Xe, Mã, Pháo, Tốt → Chiếu tướng, Tướng không đối mặt,
    Chiếu hết 1 nước, Chiếu hết 2 nước → Ăn quân không mất quân, Mã bắt đôi, Chiếu để ăn quân → Ra quân khai cuộc.
    Kiểu bài: đi tới ngôi sao, ăn quân đánh dấu (bên đen đứng yên), chiếu, chiếu hết (đen tự chống đỡ bằng máy), tìm nước hay nhất.
  - Cờ vây (`go-lessons.js`), 4 chặng, 11 bài: Khí, Ăn quân, Dọa ăn, Chạy quân → Điểm cấm, Cướp cờ (ko), Thi ăn quân 5×5 và 7×7 →
    Hai mắt là sống, Bắt thang, Bắt lưới → Vây đất và đếm điểm (ván 7×7, 9×9). Kiểu bài: chạm các khí, chạm điểm cấm, đặt quân để ăn/dọa/cứu
    (Trắng tự chạy), sống chết, ván nhỏ với máy.
  - Mọi bài tập được kiểm tự động là giải được (`tests/co-tuong.test.mjs`, `tests/co-vay.test.mjs`); câu đố chiếu hết và đòn được tìm bằng máy, mỗi bài một (vài bài hai) đáp án.
- **Lộ trình của Cú** (`app/games/kit/course.js`, dùng chung): sao cho từng bài tập (3 sao nếu đúng ngay, không gợi ý), bài sau mở khi xong bài trước,
  Đấu máy mở sau chặng 1, cấp sau mở khi thắng cấp trước. Cú gợi ý việc nên làm bây giờ: ôn lại bài làm chưa chắc sau 2 ngày, bài tiếp theo,
  hoặc một ván với máy sau 2 bài trong ngày. Cấp máy theo bé: thắng 2 ván liền thì lên, thua 3 ván liền thì xuống.
- **Cú Sensei AI**: nút "💬 Hỏi Cú" trong bài và trong ván gửi qua hub (cầu nối `ask`) vị trí quân, mục tiêu bài và các nước đã thử sai, không có tên bé.
  Lời nhắc của Edge Function bảo Cú gợi ý từng bước, không đọc thẳng đáp án. Không có mạng hoặc chưa bật AI: Cú dùng gợi ý viết sẵn của bài.
  "💡 Gợi ý" lần 1 là một câu, lần 2 khoanh quân (hoặc điểm) cần đi.
- **Đấu với máy** (8 cấp, Gà con → Rồng vàng), chạy trong Web Worker nên bàn cờ không bị đơ:
  - Cờ tướng (`xq-ai.js`): tìm kiếm alpha-beta, cấp thấp cố ý đi nhầm. Đi lại, gợi ý (mũi tên), xin thua, biên bản nước đi kiểu Việt (P2-5, M8.7).
    Hết ván: **Cú xem lại ván**, chỉ tối đa 3 nước con mất nhiều nhất kèm nước hay hơn (mũi tên đỏ / xanh), và "Hỏi Cú về ván này".
  - Cờ vây (`go-ai.js`): cấp 1-2 theo quy tắc đơn giản, cấp 3-8 Monte Carlo (MCTS + RAVE). Bàn 7×7, 9×9, 13×13; vây đất (komi 6.5 từ 9×9)
    hoặc thi ăn 5 quân. Hai bên bỏ lượt thì Cú đếm điểm (luật đếm diện tích, quân chết đoán bằng 400 ván ngẫu nhiên), hiện đất từng bên.
- **Hai người** trên một máy (cờ tướng xoay quân đen cho bạn ngồi đối diện).
- Gửi tiến độ về hub như các game khác (`label` "Học x/15 bài · thắng máy cấp y", `next`, `weak` = bài làm chưa chắc).
  Dữ liệu ở `localStorage` `coTuongNhi.v1`, `coVayNhi.v1`.
- **Cần làm thêm để Cú AI biết hai game mới**: triển khai lại Edge Function `cu-sensei` (lời nhắc trong `prompt.ts` đã thêm Sudoku, Cờ tướng, Cờ vây).

## Bản 0.6.0: Guitar AI Tutor (bản 0.1.0) trong "Ba mẹ chơi"

- Nút **👪 Ba mẹ chơi** → PIN → chọn **Sudoku** hoặc **🎸 Guitar AI Tutor** (`app/games/guitar/`, danh sách ở `CATALOG.GROWN`).
  Khung chơi cho phép micro (`allow="... microphone"`).
- **Lên dây**: tự nhận dây đang gảy (YIN, `core/pitch.js`), kim lệch cent, báo căng/chùng, chạm một dây để khoá; chuẩn, Drop D,
  hạ nửa cung, hạ một cung, Open G; đổi A4. Dây giữ đúng 1 giây được đánh dấu ✓.
- **Nhịp**: metronome hẹn giờ trên đồng hồ âm thanh, 8 điệu mẫu (Ballad, Slow rock, Bolero, Valse, Bossa nova, Rumba, Fox, Pop),
  2/4 3/4 4/4 6/8, chia phách, gõ tempo, tập tăng tốc (+N BPM sau mỗi M ô nhịp). **Chấm nhịp tay**: nghe từng cú gảy
  (`worklet.js` đo độ to mỗi ~3 ms, `GRhythm.onsets`), so với click gần nhất sau khi trừ độ trễ, báo lệch trung bình, % trong 60 ms, hay sớm/trễ.
- **Hiệu chỉnh độ trễ**: 16 click; tự động (máy tự nghe loa) hoặc gảy theo (khi cắm dây pickup / dùng tai nghe). Lưu riêng cho từng đường vào.
  Đạt khi các lần đo lệch nhau dưới 30 ms.
- **Sổ bài**: nhập file Excel .xlsx ngay trên máy (`core/xlsx.js` tự giải nén, không thư viện): mỗi sheet một điệu, cột "Tạm ổn"/"Có thể học"
  thành trạng thái, link YouTube/Facebook/hợp âm gom theo tên bài; nhập lại không ghi đè. Lời có `[hợp âm]`, đổi tone, capo (hiện thế bấm),
  cỡ chữ, tự cuộn. Video YouTube xem trong app, 0.5×/0.75×, lặp đoạn A–B (cần mạng).
- **Hợp âm**: hợp âm theo giọng (thứ có thêm V7 hòa âm), vòng hay gặp, bảng capo.
- **Cài đặt**: chọn đường vào (micro hoặc sound card USB-C), độ trễ đã đo, sao lưu / khôi phục JSON.
- Dữ liệu ở `localStorage` `guitarAiTutor.v1`; âm thanh chỉ phân tích trên máy, không gửi đi. File Excel của gia đình không nằm trong repo.
- Kiểm thử: `tests/guitar*.test.mjs` (cao độ từng dây trong 1 cent, hợp âm, nhịp, đọc xlsx) và `tests/e2e/guitar.e2e.test.mjs`
  (Chrome với micro giả phát dây La). Đặt `GUITAR_XLSX=<đường dẫn>` để kiểm thêm file Excel thật.

## Bản 0.5.0: Ba mẹ chơi (Sudoku người lớn)

- Nút **🧩 Ba mẹ chơi** ở màn "Ai đang học": nhập PIN bố mẹ, không có đồng hồ, không tính giờ hay tiến độ vào hồ sơ bé.
- Sudoku 9×9 người lớn (`app/games/sudoku/pro.html`): 5 mức Dễ, Vừa, Khó, Chuyên gia, Ác mộng, chấm theo kỹ thuật cần dùng
  (`pro-core.js`); kho 1.000 đề có đúng một lời giải (`pro-bank.js`, tạo bằng `node tools/make-sudoku-bank.mjs`), mỗi đề được
  xáo số và hàng cột nên gần như không lặp. Đề hôm nay (thứ Hai dễ, cuối tuần khó), ghi chú, tự ghi chú, hoàn tác, gợi ý nêu tên kỹ thuật,
  thua khi sai 3 lần (tắt được), tô số giống nhau, tạm dừng, lưu ván dở, kỷ lục từng mức, phím tắt trên máy tính.
- Bản 0.4.x: trang chính sách quyền riêng tư, trang giấy phép, đồng ý của bố mẹ khi đặt PIN; khôi phục sang máy khác không mang khuôn mặt.

## Bản 0.3.0: Sudoku Nhí, khoá AI riêng cho từng gia đình

- **Sudoku Nhí** (`app/games/sudoku/`, nằm ngay trong Nhà Học Nhí, không cần repo riêng): 10 cấp từ 4×4 bằng hình hoa quả đến 9×9 Siêu,
  mỗi câu đố chỉ có một lời giải, 3 lần thắng mở cấp mới, sao theo số lần nhầm và gợi ý, hết giờ thì dừng. Gửi tiến độ về hub như các game khác.
  Gia đình đã có từ bản trước: Sudoku được bật một lần cho mọi bé, bố mẹ tắt được ở thẻ Các bé.
- **Khoá AI riêng**: Góc phụ huynh → Cài đặt → Khoá AI của gia đình. Khoá được Edge Function kiểm tra, mã hoá (AES-GCM, `AI_KEYS_SECRET`) rồi lưu;
  không bao giờ gửi lại về máy. `OWNER_EMAILS` giới hạn khoá chung cho gia đình bạn. Gemini viết sẵn, tắt (điều khoản Gemini API cấm app có trẻ dưới 18).
- Dòng "Cú Sensei là trợ lý máy (AI)" trên khung Cú của bé.

## Bản 0.2.0: Cú Sensei AI và đăng nhập bằng khuôn mặt

- **Cú Sensei trên trang của bé**: 4 câu hỏi chạm là hỏi (hôm nay học gì, con giỏi đâu, còn yếu đâu, mẹo học), câu trả lời đọc to
  (nếu máy có giọng tiếng Việt), nút "▶ Vào học" mở thẳng trò chơi Cú gợi ý. Góc phụ huynh → Tổng quan → "🦉 Nhận xét" cho từng bé.
- Có tài khoản gia đình + mạng: Claude trả lời qua Edge Function `cu-sensei` (khoá API chỉ ở máy chủ, giới hạn câu mỗi ngày).
  Không có: Cú dùng quy tắc có sẵn (`js/core/sensei.js`). Cú chỉ nhận tuổi + tóm tắt tiến độ, không nhận tên, ảnh, khuôn mặt.
  Cách bật: [HUONG-DAN-CU-SENSEI.md](HUONG-DAN-CU-SENSEI.md).
- Game hỏi Cú qua cầu nối: game gửi `ask` `{question, context}`, hub trả `answer` `{re, reply, ai}` (Kana Nhí 0.2.2 dùng cho nút "Hỏi Cú Sensei").
- **Bé vào bằng khuôn mặt** (Góc phụ huynh → Cài đặt → Cách bé vào app): chạm ảnh / nhìn camera / nhìn camera chặt (chạm ảnh phải gõ
  mã riêng của bé hoặc PIN bố mẹ). Bố mẹ đồng ý trước, rồi dạy Cú từng bé ở thẻ Các bé (5 ảnh, chụp tự động).
  Nhận diện chạy trên máy (face-api, MIT, `vendor/face-api`, tải ~8 MB lần đầu bật rồi giữ offline). Chỉ lưu 128 con số mỗi ảnh,
  mã hoá AES-GCM bằng khoá không xuất được trong IndexedDB, không có trong bản sao lưu, không gửi đi.
  Chỉ gọi tên khi nhiều khung hình liên tiếp đồng ý và khuôn mặt gần hơn hẳn bé thứ hai (anh chị em giống nhau thì Cú hỏi lại).
  Khuôn mặt lạ: không tạo hồ sơ, nhắn bé nhờ bố mẹ. Khi dạy khuôn mặt: báo nếu giống hồ sơ bé khác (một bé, một hồ sơ).
  Màn hình tắt quá 3 phút thì hỏi lại ai đang học. Góc phụ huynh có "Ai vào gần đây" (khuôn mặt / chạm ảnh / mã / bố mẹ).
- Hồ sơ bé có thêm tuổi (không bắt buộc) và mã riêng 4 số (không bắt buộc, lưu dạng băm).

## Bản 0.1.0 (giai đoạn 1 của kế hoạch)

- Lần đầu: đặt mã PIN 4 số (lưu dạng băm), thêm bé đầu tiên.
- Ai đang học?: ảnh to cho bé chạm, hiện số phút còn lại hôm nay.
- Trang của bé: ô trò chơi có vòng tiến độ, chuỗi ngày, bài tiếp theo; lời chào gợi ý trò chơi hôm nay.
- Khung chơi: game chiếm cả màn hình; giữ nút 🏠 một giây để về; hết giờ thì game tự dừng, bố mẹ nhập PIN để cho thêm 15 phút.
- Góc phụ huynh (PIN): Tổng quan (bé × trò chơi), Theo trò chơi, Các bé (thêm, sửa, xoá, trò chơi được phép, giờ mỗi ngày), Cài đặt (đổi PIN, sao lưu, cài app).
- Chạy không cần mạng; dữ liệu nằm trên máy. Tài khoản gia đình và đồng bộ giữa các máy là giai đoạn 2.

## Cầu nối chung (game nào muốn vào Nhà Học Nhí cũng làm theo)

Hub mở game bằng `?embed=1&hub=1&child=<childId>` và nói chuyện bằng `postMessage` (cùng địa chỉ trang):

| Hướng | Tin nhắn | Nội dung |
| --- | --- | --- |
| hub → game | `hello` | `child: {id, name, av}`, `minutesLeft`; game dùng hồ sơ đã gắn với bé, hoặc hồ sơ cũ trùng tên, hoặc tạo mới |
| hub → game | `summary` | `all: true` để lấy tóm tắt của mọi bé đã gắn |
| hub → game | `pause` | hết giờ: game thoát màn đang chơi |
| game → hub | `ready` | game đã tải xong |
| game → hub | `hello`, `summary` | `{childId, name, minutesToday, minutesWeek, streak, done, total, label, next, weak}` |

`?quiet=1`: hub tải game ẩn chỉ để hỏi tóm tắt (nút "Lấy tiến độ mới"); game không phát tiếng, không đổi bé.
Thêm game mới: một dòng trong `app/js/core/catalog.js` và cầu nối này trong game.

## Làm việc với mã

```
npm start                 # http://localhost:8080/nha-hoc-nhi/  (tự tìm ../kana-nhi/app và ../repo-co-nhi/app nếu có)
node tools/stamp.mjs      # chạy sau mỗi thay đổi (danh sách tệp offline + mã bản)
npm test                  # kiểm thử, gồm trình duyệt Chrome/Edge chạy ẩn (camera giả chiếu ảnh mẫu trong tests/e2e/faces)
```

Kiểm thử với game thật: đặt `KANA_DIR` và `CONHI_DIR` tới thư mục `app` của từng game (hoặc để các repo nằm cạnh nhau).
Không có thì phần đó tự bỏ qua; các kiểm thử còn lại dùng game giả trong `tests/e2e/fake-game/`.
