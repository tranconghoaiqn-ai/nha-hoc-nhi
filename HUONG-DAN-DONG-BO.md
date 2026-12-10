# Đồng bộ hồ sơ các bé giữa các máy (Nhà Học Nhí 0.22.0)

Từ bản 0.22.0, hồ sơ các bé (tên, tuổi, trò được chơi, giới hạn giờ, giờ đã chơi, tóm tắt tiến độ từng trò,
nhật ký ai vào app, mã PIN dạng băm) có thể đồng bộ giữa tablet của bé và điện thoại của ba mẹ qua tài khoản gia đình.
**Khuôn mặt không bao giờ được gửi lên máy chủ**: mỗi máy tự học khuôn mặt của các bé.

## Bước 1: tạo bảng trên Supabase (làm một lần)

1. Mở https://supabase.com/dashboard → dự án của Nhà Học Nhí (cùng dự án với Cờ Nhí) → **SQL Editor** → **New query**.
2. Dán toàn bộ nội dung file `supabase/migrations/20261210000000_hub_family.sql`, bấm **Run**.
3. Thấy "Success. No rows returned" là xong. Bảng tên `hub_family`; mỗi gia đình chỉ đọc và ghi được dòng của chính mình.

Chạy lại lần nữa cũng không sao (đoạn SQL dùng `if not exists` và `create or replace`).

## Bước 2: bật đồng bộ trên máy đang có hồ sơ (thường là tablet của bé)

Góc phụ huynh → **Cài đặt** → thẻ *Cú Sensei và tài khoản gia đình* → đăng nhập → đánh dấu
**Đồng bộ hồ sơ các bé giữa các máy**. Dòng bên dưới báo "Đã đồng bộ lúc …".

## Bước 3: máy thứ hai (điện thoại của ba mẹ)

Mở Nhà Học Nhí lần đầu → khung **Đã dùng Nhà Học Nhí trên máy khác?** → đăng nhập → **Đăng nhập và lấy hồ sơ**.
Các bé, mã PIN và cài đặt về máy này. Muốn bé học trên máy này bằng khuôn mặt thì dạy Cú lại (Góc phụ huynh → Các bé).

Máy đã có hồ sơ riêng từ trước: đăng nhập và bật đồng bộ trong Cài đặt như bước 2. Bé trùng tên được gộp làm một.

## Khi nào đồng bộ

Khi mở app, khi quay lại app, vài giây sau mỗi thay đổi, mỗi 2 phút khi app đang mở, khi có mạng trở lại, và khi bấm
**🔄 Đồng bộ ngay** hoặc **Lấy tiến độ mới** ở Tổng quan. Hai máy cùng sửa: điều gì chỉ một máy sửa thì giữ;
cùng sửa một thứ thì máy đồng bộ sau thắng; giờ chơi của hai máy được cộng lại.

## Tắt và xoá

Bỏ đánh dấu để ngừng đồng bộ trên máy đó. **Xoá bản đồng bộ trên máy chủ** xoá dòng của gia đình trên Supabase
(hồ sơ trên các máy vẫn còn).

## Chưa có trong bản này

Dữ liệu chi tiết bên trong từng trò (ví dụ bàn Sudoku đang chơi dở) vẫn ở trên từng máy; ba mẹ xem được tóm tắt
tiến độ mà trò gửi về. Cờ Nhí có đồng bộ riêng của nó.
