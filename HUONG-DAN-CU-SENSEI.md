# Bật Cú Sensei AI (Claude) cho Nhà Học Nhí

Không làm các bước này thì Cú Sensei vẫn chạy, bằng gợi ý có sẵn trên máy. Làm xong thì Cú trả lời bằng AI khi có mạng
và bố mẹ đã đăng nhập tài khoản gia đình (cùng tài khoản với Cờ Nhí).

Khoá AI (API key) chỉ nằm trong Supabase Edge Function `cu-sensei`. Trang web, game và máy tính bảng không bao giờ thấy khoá.
Cú chỉ nhận: tuổi của bé, giờ còn lại và tóm tắt tiến độ từng game. Không nhận tên, ảnh hay khuôn mặt.

## 1. Lấy khoá Claude API (có trả phí theo lượt dùng)

1. Vào https://console.anthropic.com, đăng ký, nạp tiền (Billing). Đây là tài khoản riêng, khác tài khoản claude.ai.
2. API Keys → Create Key → đặt tên `cu-sensei` → chép khoá (bắt đầu bằng `sk-ant-`). Không dán khoá vào code hay gửi qua chat.
3. Nên đặt giới hạn chi tiêu hằng tháng trong Console (Limits), ví dụ 5 USD.

Chi phí ước tính với Claude Opus 5.5 (mặc định): khoảng 0,5 đến 1 xu Mỹ một câu trả lời. Mỗi tài khoản gia đình tối đa 80 câu/ngày
(đổi bằng `CU_SENSEI_DAILY_LIMIT`). Muốn rẻ hơn khoảng 40 lần: đặt `CU_SENSEI_MODEL` = `claude-haiku-5-5`.

## 2. Tạo bảng (một lần)

Supabase (dự án qbvtlrkdysxphljaiohg) → SQL Editor → New query → chạy lần lượt hai tệp:
- `supabase/migrations/20261207000000_cu_sensei_usage.sql` (đếm lượt hỏi mỗi ngày)
- `supabase/migrations/20261207010000_family_ai_keys.sql` (khoá AI riêng của từng gia đình, đã mã hoá)

Cả hai bảng chỉ Edge Function đọc ghi được.

## 3. Tạo Edge Function `cu-sensei`

Cách dễ (trên web): Edge Functions → Deploy a new function → Via Editor.
- Tên: `cu-sensei` (đúng chính tả).
- Tệp `index.ts`: dán nội dung `supabase/functions/cu-sensei/index.ts`.
- Thêm 3 tệp nữa, đúng tên, dán nội dung tương ứng trong `supabase/functions/cu-sensei/`: `prompt.ts`, `providers.ts`, `keys.ts`.
- Deploy. Giữ "Verify JWT" bật (mặc định).

Cách dùng dòng lệnh (nếu đã cài Supabase CLI): `supabase functions deploy cu-sensei --project-ref qbvtlrkdysxphljaiohg`

## 4. Đặt bí mật cho function

Edge Functions → Secrets (hoặc Project Settings → Edge Functions) → Add:
- `ANTHROPIC_API_KEY` = khoá ở bước 1 (khoá chung của bạn).
- `OWNER_EMAILS` = email tài khoản gia đình được dùng khoá chung, cách nhau dấu phẩy (ví dụ email của bạn). Bỏ trống = ai đăng nhập cũng dùng khoá chung của bạn. Có đặt thì người khác phải tự thêm khoá.
- `AI_KEYS_SECRET` = một chuỗi ngẫu nhiên dài (ít nhất 24 ký tự, ví dụ gõ bừa 40 ký tự). Dùng để mã hoá khoá riêng của các gia đình. Đừng đổi sau khi đã có gia đình lưu khoá (đổi thì họ phải nhập lại).
- `CU_SENSEI_DAILY_LIMIT_OWN` (không bắt buộc) = số câu mỗi ngày khi gia đình dùng khoá riêng, mặc định 200.
- `CU_SENSEI_MODEL` (không bắt buộc) = `claude-opus-5-5` mặc định, hoặc `claude-haiku-5-5` cho rẻ.
- `CU_SENSEI_DAILY_LIMIT` (không bắt buộc) = số câu mỗi ngày cho một gia đình, mặc định 80.
- `ALLOWED_ORIGINS` (không bắt buộc) = mặc định `https://tranconghoaiqn-ai.github.io,http://localhost:8080`.

## 5. Cho bạn bè dùng: mỗi nhà tự thêm khoá

1. Đặt `OWNER_EMAILS` = email của bạn (bước 4). Từ đó khoá chung chỉ phục vụ gia đình bạn.
2. Bạn bè tạo tài khoản gia đình (trong Cờ Nhí), tạo khoá ở console.anthropic.com (tự nạp tiền).
3. Nhà Học Nhí → Góc phụ huynh → Tài khoản → "Khoá AI của gia đình" → dán khoá → Lưu khoá. Máy chủ thử khoá rồi mới lưu, đã mã hoá; app chỉ hiện 4 ký tự cuối.
4. Chưa có khoá thì Cú vẫn chạy bằng gợi ý có sẵn và nhắc bố mẹ thêm khoá.

Gemini: mã đã viết sẵn nhưng tắt. Điều khoản Gemini API cấm dùng trong dịch vụ có trẻ dưới 18 tuổi. Chỉ bật (`GEMINI_ENABLED=true`, `GEMINI_MODEL`) khi đã chắc kênh Google bạn dùng cho phép.

## 6. Dùng

Nhà Học Nhí → Góc phụ huynh → Tài khoản → "Cú Sensei và tài khoản gia đình" → đăng nhập (email và mật khẩu của Cờ Nhí;
đã đăng nhập ở Cờ Nhí trên cùng máy thì tự vào). Trên trang của bé, khung Cú Sensei hiện chữ "AI" nhỏ ở góc.
Thử: bấm "Hôm nay con nên học gì?". Góc phụ huynh → Tổng quan → "🦉 Nhận xét" để xem nhận xét cho bố mẹ.

Lỗi thường gặp: Cú vẫn trả lời kiểu có sẵn và ghi "Bố mẹ cần đăng nhập lại" → đăng nhập lại. Không có chữ gì khác lạ nhưng
không ra AI → xem Edge Functions → cu-sensei → Logs (thường là thiếu `ANTHROPIC_API_KEY` hoặc hết tiền trong Console).
