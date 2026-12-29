# Bộ kiểm tra trước khi đưa bản mới lên

Dựa trên ba ý (luật do máy ép, vai reviewer, chạy test theo vùng ảnh hưởng) và ba bộ hướng dẫn mã mở: break-ui và mobile-native (emilkowalski/skills, giấy phép MIT), impeccable phần harden và onboard (pbakaus/impeccable, Apache 2.0).

Mục đích: tìm lỗi trước người dùng. Người dùng là ba mẹ bận việc và bé từ 4 tuổi, trên Tab S9 Ultra, điện thoại và máy tính.

## 1. Sáu câu phải trả lời cho mỗi màn hình

1. **Có lối ra không?** Mọi màn, hộp thoại, bước đều có nút quay lại nhìn thấy được. Back và Esc làm đúng việc của nút đó (`app/js/game/nav.js`).
2. **Lời nhắc có làm được ngay không?** Bắt người dùng làm gì thì ô hoặc nút để làm việc đó nằm ngay tại chỗ. Nhắc tên thẻ, nút nào thì thẻ, nút đó phải có thật.
3. **Trống thì sao?** Chưa có bé, chưa có bài, chưa đăng nhập: nói rõ và có nút cho bước tiếp theo.
4. **Hỏng thì sao?** Mất mạng, link hết hạn, máy chủ lỗi, không cho dùng camera hay micro: nói chuyện gì xảy ra và làm gì tiếp, bằng tiếng Việt dễ hiểu.
5. **Dữ liệu xấu nhưng có thật thì sao?** Tên dài, tên một chữ, tên không dấu cách, sáu bé, bàn cờ có hàng trống.
6. **Màn nhỏ thì sao?** 360×740 đứng và ngang, tablet đứng và ngang, 1366×768. Không có nút nào nằm ngoài tầm cuộn.

## 2. Kiểu người dùng phải đi thử khi sửa luồng vào app

Mới tinh · có PIN chưa có bé · một bé · sáu bé · gia đình từ bản cũ (chưa đồng ý chính sách) · máy thứ hai lấy hồ sơ về · chưa đăng nhập · đăng nhập sẵn từ Cờ Nhí · quên PIN · mở link trong thư (còn hạn, hết hạn).

Sau đó đi lại theo vai, mỗi vai một người soát riêng, ghi rõ điều nào đã thấy, điều nào đọc từ mã:

| Vai | Hỏi gì |
| --- | --- |
| Bé 4 tuổi, chưa đọc được | Không ai giúp thì có chơi được không? Có nút nghe không? |
| Bé 8 tuổi, mau chán | Bao lâu mới tới chỗ thấy khó? Có mất ván đang chơi không? |
| Ba mẹ lần đầu mở app | Mấy bước thì bé chơi được? |
| Ba mẹ hằng ngày | Số liệu có đúng hôm nay không? Khôi phục, xoá, đổi mã có hỏi lại không? |
| Đứa trẻ tò mò | Có vào được Góc phụ huynh, có thêm giờ cho mình được không? |
| Người học guitar | Bài soạn ra có gì mới để tập không? |
| Thầy guitar | Thế tay, nốt và nhịp có đánh được và đúng không? |

Làm hoặc sửa trò chơi: theo `.claude/skills/lam-game-cho-be`. Soạn bài guitar: theo `.claude/skills/soan-bai-guitar`.

## 3. Máy kiểm phần nào

| Phần | Tệp |
| --- | --- |
| Không alert/confirm/prompt, không khoá bí mật, không regex Safari cũ từ chối, hộp thoại nào cũng có nút đóng, tên thẻ có thật | `tests/ux-rules.test.mjs` |
| Mọi màn của trang chính × kiểu người dùng × 5 cỡ màn hình; Back, Esc, link hết hạn | `tests/e2e/ux.e2e.test.mjs` |
| Lỗi tìm được khi soát theo vai: khoá mã PIN, tự khoá, khôi phục, hai bản app cùng máy, hết giờ rồi thêm giờ, ván dở | `tests/roles.test.mjs`, `tests/e2e/roles.e2e.test.mjs` |
| Luật đo trên màn hình (cắt ngang, không cuộn tới, nút quá nhỏ, chữ `undefined`) | `tests/e2e/ux-audit.mjs` |
| Tự bấm ngẫu nhiên trong một trò, chạy tay sau khi sửa trò đó | `node tools/bam-thu.mjs <đường dẫn> <rộng>x<cao> [hạt giống] [giây]` |

Thêm màn hoặc hộp thoại mới: thêm vào danh sách trong `ux.e2e.test.mjs` và `Nav.CLOSE`.

## 4. Quy tắc chạy test

- Trong lúc sửa: chạy test của phần đang sửa. Trước khi đưa lên: `npm test` trọn bộ một lần.
- Test đỏ: chạy lại trên bản gốc trước khi kết luận do bản sửa. Không bỏ qua, không tắt test để lấy xanh.
- Sửa lỗi nào thì thêm test bắt đúng lỗi đó.
- Báo cáo ghi rõ phần nào **chưa** thử được (camera, micro, đàn thật, hai máy thật, thư thật).

## 5. Trước khi báo xong

Soát theo vai trong `.claude/agents/reviewer.md`, chấm ĐẠT / KHÔNG ĐẠT / KHÔNG KIỂM ĐƯỢC kèm `tệp:dòng`.
