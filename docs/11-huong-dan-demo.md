# Hướng dẫn chạy bản demo

Liên quan: CV7.1–CV7.3 (giai đoạn 7). Cách triển khai đã chốt ở CV2.7: chạy cả hệ thống trên laptop, dùng **Cloudflare Quick Tunnel** để có địa chỉ công khai, **mạng nội bộ (cùng Wi-Fi)** làm dự phòng ([docs/08](08-thiet-ke-kien-truc.md), mục 5).

Mọi lệnh dưới đây chạy trong PowerShell, ở thư mục gốc của dự án.

## 1. Chuẩn bị một lần

Làm sau khi đã cài đặt theo README (Node.js, PostgreSQL, Ollama có `qwen2.5:7b` và `bge-m3`, đã tạo CSDL `peekaboo`, chạy `schema.sql`).

1. **Khoá ký token:** thêm vào `server/.env` dòng `JWT_SECRET=<chuỗi ngẫu nhiên>`. Tạo chuỗi bằng lệnh dưới đây; thiếu dòng này thì server không chạy.

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

2. **Nạp thư viện mô hình và vector** (Ollama phải đang chạy). Ứng dụng web đọc thư viện từ CSDL nên bảng `models` mà trống thì không sinh được bài.

   ```powershell
   npm --prefix server run import-models
   npm --prefix server run embed-models
   ```

3. **Tài khoản quản trị viên:** tự nhập email, mật khẩu ở terminal (mật khẩu không hiện ra).

   ```powershell
   npm --prefix server run create-admin
   ```

4. **Tài khoản giáo viên demo:** chạy bản demo (mục 2), mở trang web, bấm *Đăng ký*. Dùng mật khẩu riêng cho demo, không dùng lại mật khẩu ở nơi khác (ứng dụng sẽ mở ra Internet).

5. **Bài giảng mẫu (CV7.3):** chép 4 bài mẫu có sẵn vào tài khoản giáo viên vừa đăng ký. Chạy lại không tạo trùng.

   ```powershell
   npm --prefix server run seed-demo -- --email <email giáo viên demo>
   ```

   | Bài mẫu | Lớp | Slide | Giới từ |
   | --- | --- | --- | --- |
   | In, on, under trong lớp học | 3 | 3 | in, on, under |
   | Behind, in front of, next to | 2 | 3 | behind, in front of, next to |
   | Between và next to trong nhà | 4 | 4 | between, next to |
   | Ôn tập 7 giới từ | 5 | 7 | đủ 7 giới từ |

   Bộ mẫu nằm ở `database/demo-lessons.json`, do LLM (`qwen2.5:7b`) sinh thật ngày 5/12/2026. Claude chỉ đổi tiêu đề cho dễ phân biệt, và đổi *rug* thành *chair* ở slide 1 bài thứ ba (đèn kẹp giữa bàn và tấm thảm dẹt rất khó nhìn). Muốn làm lại bộ mẫu: sinh bài trên web bằng một tài khoản, sửa cho ưng, rồi chạy `seed-demo -- --email <email> --export`.

6. **Cài cloudflared** (công cụ tạo đường hầm của Cloudflare, miễn phí, không cần tài khoản):

   ```powershell
   winget install --id Cloudflare.cloudflared
   ```

   Cài xong, mở cửa sổ PowerShell mới rồi kiểm tra bằng `cloudflared --version`.

7. **Dự phòng mạng nội bộ:** cho phép thiết bị cùng Wi-Fi vào cổng 3001. Chạy **một lần**, trong PowerShell mở bằng *Run as administrator*:

   ```powershell
   New-NetFirewallRule -DisplayName "Peekaboo 3001" -Direction Inbound -Protocol TCP -LocalPort 3001 -Action Allow -Profile Private
   ```

   Wi-Fi đang dùng phải đặt là mạng *Private* (Settings → Network & internet → Wi-Fi → tên mạng → Private network).

## 2. Mỗi lần demo

1. Cắm sạc, tắt chế độ ngủ (Settings → System → Power → *Never*). Bật PostgreSQL (thường tự chạy) và Ollama.
2. **Chạy bản demo:** build giao diện rồi chạy server; giao diện, API và tệp mô hình cùng ở cổng 3001.

   ```powershell
   npm --prefix server run demo
   ```

   Server in ra địa chỉ trên máy (`http://localhost:3001`) và địa chỉ cho thiết bị cùng Wi-Fi (`http://192.168.x.x:3001`).
3. **Mở đường hầm** ở một cửa sổ PowerShell khác:

   ```powershell
   npm --prefix server run tunnel
   ```

   Sau vài giây cloudflared in ra địa chỉ dạng `https://<tên-ngẫu-nhiên>.trycloudflare.com`. Mở địa chỉ đó trên laptop, đăng nhập, bật chia sẻ một bài giảng: đường liên kết chia sẻ tự dùng địa chỉ đang mở, gửi cho học sinh được ngay.
4. **Thử trước khi vào lớp (CV7.2):** mở đường liên kết chia sẻ trên điện thoại dùng 4G (tắt Wi-Fi), xoay cảnh, bấm vào vật, chơi đố vui. Thử thêm một máy cùng Wi-Fi bằng địa chỉ `http://192.168.x.x:3001/s/<mã>`.
5. Xong buổi: tắt đường hầm (Ctrl+C) để ứng dụng không còn mở ra Internet; tắt chia sẻ các bài không cần nữa.

## 3. Lưu ý

| Tình huống | Cách xử lý |
| --- | --- |
| Địa chỉ trycloudflare.com đổi mỗi lần mở đường hầm | Link chia sẻ cũ không mở được nữa; mở lại bài, sao chép đường liên kết mới gửi học sinh (mã chia sẻ giữ nguyên, chỉ đổi phần tên miền) |
| Sinh bài mất 30–60 giây | Dùng bài mẫu có sẵn; nếu sinh trực tiếp thì chọn 3 slide |
| Đăng nhập sai 5 lần | Bị chặn 15 phút cho email đó trên máy đó (chống dò mật khẩu khi mở ra Internet); đợi hoặc khởi động lại server |
| Sửa giao diện xong | Chạy lại `npm --prefix server run demo` (build lại); khi đang phát triển thì vẫn dùng `npm --prefix client run dev` ở cổng 5173 |
| Đường hầm không chạy (mạng trường chặn) | Dùng mạng nội bộ (mục 1, bước 7) hoặc phát Wi-Fi từ điện thoại cho cả laptop và máy học sinh |
| Ollama không chạy | Vẫn xem, soạn, trình chiếu, chia sẻ bài có sẵn được; chỉ không sinh bài mới và không gợi ý theo ngữ nghĩa |

Đường hầm chịu tối đa khoảng 200 yêu cầu cùng lúc, đủ cho một lớp khoảng 40 học sinh. Tệp mô hình được trình duyệt lưu đệm nên mỗi máy chỉ tải một lần.
