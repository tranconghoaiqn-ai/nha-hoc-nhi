# Nhà Học Nhí

Một chỗ cho mọi trò chơi học tập của bé. Phụ huynh đặt mã PIN, thêm hồ sơ cho từng bé, chọn trò chơi và giờ chơi mỗi ngày.
Bé chạm vào ảnh của mình, thấy các trò chơi kèm tiến độ, rồi chơi ngay trong app. Góc phụ huynh xem tiến độ theo bé hoặc theo trò chơi.

Trò chơi hiện có: **Vương Quốc Cờ Nhí**, **Kana Nhí** và **Sudoku Nhí** (có sẵn trong app này). Mỗi game vẫn là một web app riêng, nằm cạnh nhau trên cùng trang GitHub Pages:

```
https://<tài-khoản>.github.io/nha-hoc-nhi/          Nhà Học Nhí (app này)
https://<tài-khoản>.github.io/vuong-quoc-co-nhi/    Cờ Nhí (từ 1.4.2)
https://<tài-khoản>.github.io/kana-nhi/             Kana Nhí (từ 0.2.1)
```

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
