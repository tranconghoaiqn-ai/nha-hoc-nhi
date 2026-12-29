# Đồng bộ hồ sơ các bé giữa các máy (Nhà Học Nhí 0.22.0)

Từ bản 0.22.0, hồ sơ các bé (tên, tuổi, trò được chơi, giới hạn giờ, giờ đã chơi, tóm tắt tiến độ từng trò,
nhật ký ai vào app, mã PIN dạng băm) có thể đồng bộ giữa tablet của bé và điện thoại của ba mẹ qua tài khoản gia đình.
**Khuôn mặt không bao giờ được gửi lên máy chủ**: mỗi máy tự học khuôn mặt của các bé.

## Bước 1: tạo bảng trên Supabase (làm một lần)

1. Mở https://supabase.com/dashboard → dự án của Nhà Học Nhí (cùng dự án với Cờ Nhí) → **SQL Editor** → **New query**.
2. Dán toàn bộ nội dung file `supabase/migrations/20261210000000_hub_family.sql`, bấm **Run**.
3. Thấy "Success. No rows returned" là xong. Bảng tên `hub_family`; mỗi gia đình chỉ đọc và ghi được dòng của chính mình.

Chạy lại lần nữa cũng không sao (đoạn SQL dùng `if not exists` và `create or replace`).

## Bước 2: trên máy đang có hồ sơ (thường là tablet của bé)

Góc phụ huynh → **Tài khoản** → đăng nhập, đánh dấu ô đồng ý chính sách nếu app hỏi. Dòng bên dưới báo "Đã đồng bộ lúc …".

## Bước 3: máy thứ hai

Mở Nhà Học Nhí → **Nhà mình đã dùng ở máy khác**, rồi chọn một cách:

- **Mã từ máy khác** (nhanh nhất): trên máy ở bước 2 bấm **Nối thêm máy**, gõ email và mã hiện ở đó. Cần làm mục "Bật nối máy bằng mã" một lần.
- **Nhận link qua email**: mở link trong thư bằng chính trình duyệt của máy thứ hai.
- **Dùng mật khẩu**.

Các bé, mã PIN và cài đặt về máy này. Muốn bé học trên máy này bằng khuôn mặt thì dạy Cú lại (Góc phụ huynh → Các bé).

## Bật nối máy bằng mã (làm một lần)

1. Mở https://supabase.com/dashboard → dự án của Nhà Học Nhí → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Đặt tên đúng là `noi-may`, xoá mã mẫu, dán toàn bộ nội dung file `supabase/functions/noi-may/index.ts`.
3. Bấm **Deploy function**. Không cần đặt khoá hay secret nào.

Máy đã có hồ sơ riêng từ trước: đăng nhập và làm như bước 2. Bé trùng tên được gộp làm một.

## Khi nào đồng bộ

Khi mở app, khi quay lại app, vài giây sau mỗi thay đổi, mỗi 2 phút khi app đang mở, khi có mạng trở lại, và khi bấm
**🔄 Đồng bộ ngay** hoặc **Lấy tiến độ mới** ở Tổng quan. Hai máy cùng sửa: điều gì chỉ một máy sửa thì giữ;
cùng sửa một thứ thì máy đồng bộ sau thắng; giờ chơi của hai máy được cộng lại.

## Tắt và xoá

Bỏ đánh dấu để ngừng đồng bộ trên máy đó. **Xoá bản đồng bộ trên máy chủ** xoá dòng của gia đình trên Supabase
(hồ sơ trên các máy vẫn còn).

## Tiến độ trong từng trò (từ bản 0.45.0)

Bài đã học, sao, kỷ lục, từ và chữ đã thuộc, ván đang chơi dở của Sudoku, Cờ tướng, Cờ vây, Sân Kỹ Năng và Kana Nhí
đi cùng hồ sơ, trong đúng bảng `hub_family` ở trên, **không cần thêm SQL**. Hai máy cùng chơi thì cộng lại, không mất
sao. Trò đang mở trên màn hình được gộp ngay sau khi bé thoát ra. Cờ Nhí có đồng bộ riêng của nó.

Vẫn ở lại từng máy: khuôn mặt, tranh vẽ trong Sân Kỹ Năng, sổ bài Guitar.

## Quên mã PIN

Bấm **Quên PIN?** ở bảng nhập PIN, xác nhận bằng tài khoản gia đình (thư hoặc mật khẩu), rồi đặt mã mới. Mã mới tự đi
sang các máy khác. Máy chưa từng đăng nhập tài khoản gia đình thì không đặt lại được theo cách này.
