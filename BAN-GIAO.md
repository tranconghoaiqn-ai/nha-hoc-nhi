# Bàn giao dự án Nhà Học Nhí

Dec 17, 2026 · @SUNMia Dev

## Tổng quan

Nhà Học Nhí là một web app (PWA tĩnh, không build, không framework) gom các trò chơi học tập cho trẻ và vài công cụ cho người lớn vào một giao diện chung, chạy trên Galaxy Tab S9 Ultra, điện thoại và máy tính bàn. Mục tiêu dài hạn là nhúng cả hệ thống vào AI Assistant (`E:\Code App\AIassistant`, hiện vẫn trống) như một nhánh dành cho gia đình.

| Thành phần | Vai trò | Phiên bản gần nhất | Nằm ở đâu |
| --- | --- | --- | --- |
| Nhà Học Nhí (hub) | Khung chung: chọn bé bằng khuôn mặt, góc ba mẹ, giới hạn giờ, đồng bộ gia đình, Cú Sensei AI | 0.32.0 (13/12/2026) | repo `nha-hoc-nhi` |
| Guitar AI Tutor | App tập guitar cho người lớn (qua “Ba mẹ chơi”) | 0.19.0 (= hub 0.32.0) | `nha-hoc-nhi/app/games/guitar` |
| Sân Kỹ Năng | 15 chương trình vận động, kỹ năng sống, tiếng Anh dùng camera | ky-nang 0.5.0 (= hub 0.24.0) | `nha-hoc-nhi/app/games/ky-nang` |
| Cờ tướng, Cờ vây | Học theo bài, đấu máy, xem lại ván | hub 0.14.1 | `nha-hoc-nhi/app/games/co-tuong`, `co-vay` |
| Sudoku Nhí + Sudoku cho ba mẹ | 4/6/9 ô cho bé, 9×9 theo kỹ thuật cho người lớn | hub 0.5.0 | `nha-hoc-nhi/app/games/sudoku` |
| Vương Quốc Cờ Nhí | Cờ vua song ngữ cho bé, đấu máy, chiến thuật | 1.7.1 (12/12/2026) | repo `vuong-quoc-co-nhi` (riêng) |
| Kana Nhí | Tập viết 142 chữ hiragana, katakana có Cú Sensei dẫn bài | 0.5.0 (09/12/2026) | repo `kana-nhi` (riêng) |

Cờ Nhí và Kana Nhí là hai repo độc lập, được hub mở trong iframe (`?embed=1&child=<childId>`) và nói chuyện qua postMessage. Các game còn lại nằm luôn trong repo hub. Người dùng chính: chủ dự án (học guitar), các bé trong gia đình (cờ, kana, kỹ năng).

## Mã nguồn, deploy và cách làm việc

Cả ba repo đều public trên GitHub, tự deploy thư mục `app/` lên GitHub Pages qua Actions mỗi lần push vào `main`. Trên máy chủ dự án, bản làm việc nằm trong `E:\Code App\Game` và được commit, push bằng GitHub Desktop.

| Repo | Bản trên máy | Trang chạy thật |
| --- | --- | --- |
| [tranconghoaiqn-ai/nha-hoc-nhi](https://github.com/tranconghoaiqn-ai/nha-hoc-nhi) | `E:\Code App\Game\nha-hoc-nhi` | https://tranconghoaiqn-ai.github.io/nha-hoc-nhi/ |
| [tranconghoaiqn-ai/vuong-quoc-co-nhi](https://github.com/tranconghoaiqn-ai/vuong-quoc-co-nhi) | `E:\Code App\Game\repo-co-nhi` | https://tranconghoaiqn-ai.github.io/vuong-quoc-co-nhi/ |
| [tranconghoaiqn-ai/kana-nhi](https://github.com/tranconghoaiqn-ai/kana-nhi) | `E:\Code App\Game\kana-nhi` | https://tranconghoaiqn-ai.github.io/kana-nhi/ |

Thư mục `E:\Code App\Game\vuong-quoc-co-nhi` là bản cũ của giai đoạn 1, không push từ đó. File gốc `E:\Code App\Game\Vuong-Quoc-Co-Nhi.html` giữ nguyên, không sửa.

### Quy ước kỹ thuật (cả 3 repo)

- JavaScript thuần, không framework, không bước build, không dependency npm. Module lõi viết dạng UMD trong `app/js/core/` để test được bằng Node.
- Sau mỗi lần sửa file trong `app/` phải chạy `node tools/stamp.mjs`. Lệnh này cập nhật danh sách file và mã build trong `sw.js`. Quên chạy thì có test báo lỗi và người dùng bị kẹt bản cũ.
- `npm test` chạy unit test (node:test) và e2e bằng Chrome headless qua client CDP tự viết. Hub có khoảng 273 test (bản 0.32.0), Cờ Nhí 70, Kana Nhí 62.
- Sau khi push phải xem tab Actions: nếu test trên CI hỏng thì Pages vẫn giữ bản cũ.
- `app/css/ui-kit.css` là hệ thiết kế chung (“giấy ấm”). Ba repo giữ ba bản giống hệt nhau: sửa một bản thì chép sang hai bản kia.
- Thư viện lớn được chép sẵn vào `app/vendor/` và tải lười (không precache): face-api 1.7.15, MediaPipe tasks-vision 1.3.0 (\~21 MB), alphaTab 1.9.0. Giấy phép ghi ở `app/giay-phep.html`.
- Dữ liệu người dùng lưu localStorage và IndexedDB trên từng máy. Các khoá chính: `nhaHocNhi.v1`, `guitarAiTutor.v1`, `kyNang.v1`, `sudokuPro.v1`.

### Giao tiếp hub với game

Hub mở game trong iframe `?embed=1&child=<childId>` (người lớn: `?grown=1`). Lệnh postMessage chung: hub gửi `hello`, `summary`, `open`, `pause`; game gửi `ready`, `summary`, `activity`, `exit`, `ask` (hỏi Cú AI). Danh mục game nằm trong `CATALOG.GAMES` (cho bé) và `CATALOG.GROWN` (“Ba mẹ chơi”). Game người lớn gọi AI qua `window.HubAI` trong `account.js` của hub.

### Supabase (máy chủ và dữ liệu đám mây)

Project Supabase riêng có mã `qbvtlrkdysxphljaiohg`, đứng tên tài khoản của chủ dự án. Không dùng project công ty (Sunstaging) cho dữ liệu game.

- Bảng: `family_state` (đồng bộ Cờ Nhí), `hub_family` (đồng bộ gia đình của hub), `cu_sensei_usage` (giới hạn lượt AI mỗi ngày), `family_ai_keys` (khoá AI riêng của từng gia đình, mã hoá AES-GCM). Migration nằm trong `supabase/migrations/` của repo hub.
- Edge Function `cu-sensei` (thư mục `supabase/functions/cu-sensei/`: `index.ts`, `prompt.ts`, `providers.ts`, `keys.ts`, `guitar-song.ts`, `guitar-song-ai.ts`, `chord-page.ts`). Model `claude-opus-5-5`, chế độ fast, tự lùi về standard khi bị 429/529. Gemini có code nhưng tắt (`GEMINI_ENABLED`), vì điều khoản Gemini cấm dịch vụ cho người dưới 18 tuổi.
- Secret cần có: `ANTHROPIC_API_KEY`, `AI_KEYS_SECRET`, `OWNER_EMAILS`. Tuỳ chọn `CU_SENSEI_SPEED=standard`.
- Container của Claude và máy ảo không gọi được supabase.co. Chạy SQL và deploy hàm đều do chủ dự án làm tay trong Supabase Dashboard. Hướng dẫn: `HUONG-DAN-CU-SENSEI.md`, `HUONG-DAN-DONG-BO.md`.

## Những gì đã làm

### Nhà Học Nhí (hub, 0.1.0 → 0.32.0)

- Đăng nhập bằng khuôn mặt cho bé (mặc định), bé không tự chọn hồ sơ. Phương án dự phòng: “Nhờ ba mẹ mở cho con” (PIN) hoặc mã riêng của bé. Khuôn mặt ba mẹ (tối đa 2) mở menu phụ huynh không cần PIN. Dữ liệu khuôn mặt mã hoá trong IndexedDB, không bao giờ tải lên máy chủ.
- Góc ba mẹ: tổng quan bé × game, giới hạn giờ mỗi ngày (mặc định 30 phút), bật tắt game theo từng bé, sao lưu và khôi phục file.
- Đồng bộ danh sách gia đình giữa các máy (0.22.0, bật theo từng máy, gộp ba chiều). Dữ liệu bên trong từng game chưa đồng bộ.
- Cú Sensei AI qua Edge Function, có giới hạn lượt mỗi ngày, chế độ riêng cho Kana, Guitar, Kỹ năng. AI chỉ nhận tuổi và tóm tắt tiến độ, không nhận tên bé, âm thanh hay hình.
- Chính sách riêng tư (`app/chinh-sach.html`), ô đồng ý điều khoản, trang giấy phép.

### Guitar AI Tutor (0.1.0 → 0.19.0)

Dành cho người lớn (chủ dự án, đàn Takamine). Chủ dự án đã quyết định tập trung chương trình người lớn, chưa làm cho trẻ (code cho trẻ vẫn giữ nhưng đã gỡ khỏi danh mục của bé).

- Công cụ: máy lên dây (cả 6 dây), metronome, đo độ trễ, kiểm tra thu âm, nghe hợp âm và chiều quạt.
- Sổ bài 114 bài lấy từ file Excel của chủ dự án (chỉ tên, điệu, link). Dán link hopamchuan.com hoặc hopamviet.vn hoặc gõ tên bài là có lời, hợp âm, điệu, tone.
- Lộ trình A→Z 6 bước cho mỗi bài, xếp lớp đầu vào, 8 mảng kỹ năng, 11 điệu đệm với thư viện biến tấu, đọc tiết tấu 8 cấp, lý thuyết (CAGED, âm giai, hòa âm).
- Tab: trình phát tab thời gian thực có cần đàn sáng, mở file Guitar Pro/MusicXML/MIDI (alphaTab), trình soạn tab và xuất .gp/.mid, Cú soạn bài tập trọn bài, Cú dạy từng câu (chế độ chờ, tăng tốc 60/80/100%), đệm nền.

### Sân Kỹ Năng (ky-nang 0.1.0 → 0.5.0)

Đủ 15 chương trình cho bé từ 4 tuổi, có tiếng Anh: Cú bảo, Nhảy cùng Cú, Bếp Nhí, Yoga thú, Thử thách vận động, Việc nhà, An toàn và Lễ phép, Bé đi chợ, Kể chuyện, Săn đồ, Tự chăm sóc, Họa sĩ nhí, Cảm xúc, Nhà khoa học nhí, Nhạc. Thêm trò “Đập bong bóng”, trang phục mở bằng sao, pháo giấy. Nhận dạng tư thế bằng MediaPipe chạy trên máy, nghe giọng chỉ trên máy (không gửi âm thanh ra ngoài).

### Cờ tướng, Cờ vây, Sudoku

- Cờ tướng: 15 bài học, 8 cấp máy (alpha-beta trong Web Worker), xem lại ván.
- Cờ vây: 11 bài học, bàn 7/9/13, máy MCTS, thi ăn quân, tự đếm điểm.
- Hai game dùng chung `app/games/kit` (lộ trình, sao, ôn sau 2 ngày, tự chỉnh cấp máy).
- Sudoku Nhí 4/6/9 ô với 10 cấp. Sudoku cho ba mẹ 9×9, 5 cấp theo kỹ thuật, có đề mỗi ngày.

### Vương Quốc Cờ Nhí (1.0.0 → 1.7.1)

PWA cài được, chơi offline. Chế độ hai bé ngồi hai đầu máy tính bảng. Tài khoản ba mẹ và đồng bộ đám mây. Vườn từ vựng tiếng Anh 8 cấp, sổ nhãn dán, xem lại ván có Rồng Nhỏ nhận xét. Đấu với máy 8 cấp và Trường Chiến Thuật 66 bài (đã kiểm bằng Stockfish). Giao diện đã chuyển sang hệ “giấy ấm” của hub.

### Kana Nhí (0.1.0 → 0.5.0)

142 chữ (hiragana, katakana, có dấu ゛゜), chấm từng nét bằng KanjiVG với bộ chấm tự viết. Làm quen đầu vào, lộ trình theo trạm, buổi học 4 phần do Cú dẫn, mẹo nhớ cho 142 chữ, gợi ý 3 mức, ôn theo FSRS-5, kiểm tra hàng tuần, ghi chú cho ba mẹ, câu kết buổi do AI viết.

## Những việc chưa hoàn thiện

Việc cần làm trước là xác nhận hàm cu-sensei 0.32.0 đã deploy và chạy thử Guitar với đàn thật. Phần lớn tính năng nghe âm thanh mới chỉ thử bằng tiếng giả. Bảng xếp từ ưu tiên cao xuống.

| # | Việc chưa xong | App | Ưu tiên | Ai làm | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| 1 | Xác nhận đã deploy cu-sensei bản 0.32.0 (có `chord-page.ts`), thử “🚀 Học bài này” với 10 bài thật | Guitar, hub | Cao | Chủ dự án | Chưa deploy thì đọc trang hợp âm không chạy. File ở `E:\Code App\Game\cu-sensei-0.32.0` |
| 2 | Tìm nguyên nhân Cú AI tra web báo “không lên mạng được” | hub | Cao | Cả hai | Xem log hàm cu-sensei trên Supabase lúc bấm; nghi do loại khoá AI |
| 3 | Guitar 0.20: gộp 3 lộ trình trên trang bài thành một, bước thế hợp âm kiểm bằng micro, chọn 1 trong 3 kết quả tìm | Guitar | Cao | Người nhận | Bất cập 2, 8, 9 trong tài liệu bất cập Guitar |
| 4 | Guitar 0.21: độ dài hợp âm theo lời (đang 1 hợp âm = 1 ô nhịp), tempo nghe từ video trong lộ trình, điểm đồng bộ video với tab | Guitar | Cao | Người nhận | Bất cập 3, 4, 11 |
| 5 | Thử chấm điểm trên đàn Takamine thật: nghe 6 dây, nhận hợp âm, chiều quạt, chế độ chờ | Guitar | Cao | Chủ dự án | `core/poly.js` mới thử bằng tiếng tổng hợp |
| 6 | Guitar 0.22: tiếng đàn thu mẫu thay tiếng tổng hợp, tự đo độ trễ lần đầu | Guitar | Trung bình | Người nhận | Hiện chỉ có EQ thân đàn |
| 7 | Guitar 0.23: ghi âm thành tab (Spotify Basic Pitch, chạy trong trình duyệt) để lấy intro thật | Guitar | Trung bình | Người nhận | Không tải âm thanh từ YouTube |
| 8 | Đồng bộ dữ liệu bên trong game giữa các máy (Guitar, Kana, Kỹ năng, Cờ tướng, Cờ vây, Sudoku) | tất cả | Trung bình | Cả hai | Hiện chỉ đồng bộ danh sách gia đình và Cờ Nhí. Cần bảng SQL mới |
| 9 | Thử Sân Kỹ Năng 0.19+ trên Tab S9 Ultra và Z Fold thật (khung hình đứng, chỉ dẫn chỗ đứng) | Kỹ năng | Trung bình | Chủ dự án | Lần đo trước: Tab 20 fps, không thấy cả người |
| 10 | Sân Kỹ Năng đợt 2, 3 của bản đánh giá: tủ trang phục, nhãn dán, nhiệm vụ ngày, hũ sao, lớp phủ yoga; hứng trái cây, trò gương, Simon có nhạc | Kỹ năng | Trung bình | Người nhận | Đợt 1 đã xong ở 0.5.0 |
| 11 | Test e2e camera của Kỹ năng đôi khi hỏng khi chạy cả bộ | Kỹ năng | Thấp | Người nhận | Chạy riêng thì đạt |
| 12 | Chủ dự án duyệt 142 mẹo nhớ của Kana | Kana | Thấp | Chủ dự án | File `meo-nho-142-chu-0.4.0.md` |
| 13 | Kana giai đoạn 4: chữ Kanji | Kana | Thấp | Người nhận | Chưa bắt đầu |
| 14 | Cờ Nhí: giọng thu sẵn cho 668 câu thoại (`lines.csv`), nhạc nền, làm đẹp Rồng Nhỏ và quân cờ | Cờ Nhí | Thấp | Cả hai | Giai đoạn 1 và 3 của kế hoạch gốc |
| 15 | Cờ Nhí: đội agent kiểm thử 6 vai | Cờ Nhí | Thấp | Người nhận | Đang chờ chủ dự án chọn: dựng và chạy, chỉ dựng, hay chưa làm |
| 16 | Đóng gói APK cho Android (Bubblewrap) nếu cần | tất cả | Thấp | Người nhận | Tuỳ chọn |
| 17 | Trước khi cho người ngoài dùng: điền `OPERATOR` trong `config.js`, chuyển đăng ký sang tài khoản trước rồi mới PIN, rà PDPL và dữ liệu sinh trắc | hub | Thấp | Cả hai | Theo tài liệu phương án thương mại |
| 18 | Nhúng hệ thống vào AI Assistant | tất cả | Thấp | Người nhận | Thư mục `E:\Code App\AIassistant` còn trống |

Tài liệu chi tiết (chủ dự án cần chia sẻ cho tài khoản mới): [Bất cập Guitar sau 13/12](https://claude.ai/artifact/6oJ6TniZLwfMDvzsvJqaNT), [So sánh Guitar với Guitar Pro](https://claude.ai/artifact/2ew4NpfVFDLv7k4E9xkqcw), [Đánh giá Sân Kỹ Năng](https://claude.ai/artifact/6w2xoGGGKPH62ZVmcvYuSU), [Kế hoạch đội agent kiểm thử](https://claude.ai/artifact/92Z42xGGuSCrhuyCTAWygM), [Phương án thương mại](https://claude.ai/artifact/2FGaaTUdB4X2Gdxbp2HY5i), [Kế hoạch hub](https://claude.ai/artifact/CfHFdQ9bYhMPY9rQxLm19c), [Kế hoạch Guitar](https://claude.ai/artifact/HtwHBGhHt2AGb3jxX2NTUX), [Kế hoạch Kana](https://claude.ai/artifact/4HCUqZxaziCJDgiRUDCsam).

## Lưu ý và bẫy kỹ thuật

### Việc chủ dự án tự làm

- Mọi thay đổi SQL trên Supabase và mọi lần deploy hàm cu-sensei: chủ dự án tự chạy trong Supabase Dashboard. Người nhận chỉ chuẩn bị file và hướng dẫn.
- Cấp quyền repo GitHub, quyền Supabase (nếu cần) và chia sẻ các tài liệu kế hoạch cho tài khoản mới.
- Thử trên thiết bị thật: Galaxy Tab S9 Ultra, Z Fold, đàn Takamine (sau này cắm qua USB-C audio interface như iRig HD X, tai nghe có dây, không dùng Bluetooth).

### Bẫy đã gặp

- Đánh số phiên bản: hub, Guitar và Kỹ năng dùng chung số phiên bản hub. Hai luồng làm song song từng đụng số, nên trước khi tăng số phải kéo `main` mới nhất. Bảng đối chiếu: Guitar 0.19.0 = hub 0.32.0; ky-nang 0.5.0 = hub 0.24.0.
- Trong hub, `const`/`let` cấp cao nhất không thành thuộc tính của `window`. Game người lớn phải gọi AI qua `window.HubAI`, không qua `parent.Account`.
- Hub gửi `hello` giữa lúc đang chơi: game không được chuyển màn khi nhận `hello`.
- Người dùng hay bị kẹt bản cũ do service worker: hướng dẫn tải lại cứng hoặc bấm nút cập nhật.
- Git trên máy ảo hay để lại `.git/*.lock`: đổi tên thành `.git/stale-*` thay vì xoá. `git push` từ máy ảo bị proxy chặn (403), nên push bằng GitHub Desktop.
- E2E: `Parent.open()`/`Pin.ask` gọi bằng `await` trong `page.eval` sẽ treo. Tiến trình Chrome sót lại sau lần chạy bị dừng làm hỏng lần sau (`pkill -9 chrome`).
- Bản quyền: lời bài hát, tab và file Excel bài hát chỉ lưu trên máy người dùng, không đưa vào repo public. Không tải âm thanh từ YouTube. Không chép thiết kế hay tài nguyên của app khác (Mộc Guitar, WonderBook, apptuner).
- Trẻ em: AI không nhận tên, ảnh hay giọng của bé. Khuôn mặt không rời khỏi máy. Không dùng Gemini cho phần của trẻ.

### Cách chủ dự án muốn làm việc

Trả lời bằng tiếng Việt. Khi chủ dự án bận, cứ chủ động làm và tự commit, push, không cần hỏi lại; ngoại trừ phần SQL/Supabase. Sau khi push luôn kiểm tra Actions có xanh không.

## Ngày đầu cho người nhận bàn giao

- [ ] Clone 3 repo, chạy `npm test` ở mỗi repo và ghi lại số test đạt.
- [ ] Đối chiếu commit mới nhất trên `main` với phiên bản ghi ở bảng Tổng quan (hub 0.32.0, Cờ Nhí 1.7.1, Kana 0.5.0). Nếu `E:\Code App\Game\nha-hoc-nhi` có commit chưa push thì đẩy lên trước.
- [ ] Đọc `README.md`, `HUONG-DAN-CU-SENSEI.md`, `HUONG-DAN-DONG-BO.md` trong repo hub.
- [ ] Hỏi chủ dự án đã deploy cu-sensei 0.32.0 chưa (việc số 1).
- [ ] Chép tài liệu này vào repo hub thành `BAN-GIAO.md` để phiên Claude sau đọc được ngay.
- [ ] Bắt đầu từ việc số 3 (Guitar 0.20) nếu chủ dự án không chọn hướng khác.

## Cập nhật 19/12/2026

- Hub 0.32.1 / Guitar 0.19.1: sửa lỗi tiếng đàn của trình chơi tab sinh NaN (rè rồi câm). Tiếng dây nằm ở `app/games/guitar/core/synth.js`, có test.
- Hub 0.33.0 / Guitar 0.20.0: Luyện vẽ mẫu bằng hình, tư vấn điệu trung thực, đoạn dạo thay cho "intro", trang bài gọn hơn. Các việc 3 và 4 trong bảng trên (gộp lộ trình, độ dài hợp âm theo lời...) vẫn còn, sẽ đánh số từ Guitar 0.21.
- Hub 0.34.0 / Guitar 0.21.0: nghe chiều quạt sau khi người học dạy app (`core/strum.js`, worklet gửi thêm năng lượng dải trầm và dải cao), một lộ trình 🚀 duy nhất trên trang bài (phần 1 chuẩn bị, phần 2 tập), độ dài hợp âm ước lượng theo lời (`GSheet.barsOf`).
- Hub 0.35.0 / Guitar 0.22.0: chép intro gốc từ bản thu (`rec-ui.js`, `core/transcribe.js`, thư viện `app/vendor/basic-pitch/` Apache 2.0, tải lười như alphaTab; gói lại bằng esbuild từ @spotify/basic-pitch 1.0.1, ghi ở NOTICE.txt) và "🎸 Tiếng đàn của tôi" trong Cài đặt (`sound-ui.js`, `core/sample.js`, mẫu lưu IndexedDB `guitarAiTutor-sound`). Kiểm thử e2e chạy mô hình thật trên giai điệu tổng hợp; với bản thu thật qua loa cần chủ dự án thử và báo lại.
- Hub 0.36.0 / Guitar 0.23.0 (21/12/2026): dòng đếm giữ dấu lặng trong tab chữ, độ dài hợp âm trong bài tập trọn bài, kiểm thế bấm bằng micro (`shape-ui.js`), tự dò tempo khi chép intro, tự đo độ trễ lần đầu, tên các bản hợp âm. Chưa thử với đàn thật và loa thật. Còn lại: điểm đồng bộ video với tab.
- Báo cáo review: https://claude.ai/artifact/RpvghUzQGu2YvaGnVm7BLG
- Prompt `guitar-song.ts` đã sửa (không chốt điệu khi không chắc): cần chủ dự án deploy lại hàm cu-sensei.
