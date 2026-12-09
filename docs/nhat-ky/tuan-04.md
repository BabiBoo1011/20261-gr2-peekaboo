# Nhật ký tuần 4

Ngày: 3–9/12/2026 · Liên quan: CV5.9, CV5.10 (giai đoạn 5, mốc M4); CV6.1–CV6.10 (giai đoạn 6); CV7.1–CV7.3 (giai đoạn 7)

## 1. Tình hình đầu tuần

Giai đoạn 5 đã xong CV5.1–CV5.8 trong tuần 3 (nhật ký tuần 3, mục 18–26): quy ước hệ toạ độ, luật đặt vật cho 7 giới từ, xử lý khi không đặt được, kiểm tra chồng lấn, kiểm tra quan hệ, chọn camera, bộ dữ liệu RQ2. Thiết kế chi tiết ở [docs/10](../10-thiet-ke-sap-xep-canh.md). Còn lại CV5.9, CV5.10 để đạt mốc M4.

## 2. Kiểm thử theo từng giới từ (CV5.9, 3/12)

- Hàm mới `layoutScene` ([`shared/layout/index.js`](../../shared/layout/index.js)) dựng trọn một cảnh đúng `scene.schema.json` từ một quan hệ trong dàn ý: đặt vật → chọn camera → tự kiểm tra.
- [`layoutPrepositions.test.js`](../../server/tests/layoutPrepositions.test.js): mỗi giới từ 3 kiểm thử — ví dụ chuẩn với điều kiện hình học viết tay, 10 cảnh RQ2 (cấu trúc, quan hệ, chồng lấn, BR11, độ lộ), cảnh bị dời vật phải bị chấm sai. 21 kiểm thử, đều đạt.
- Lệnh mới `npm --prefix server run test:layout` chạy riêng 65 kiểm thử của bộ sắp xếp cảnh; toàn bộ server: 150 kiểm thử.
- Ghi chú: Node 20 trên Windows không tự mở rộng `tests/layout*.test.js`, nên lệnh liệt kê thẳng tên tệp; thêm tệp kiểm thử mới thì phải thêm vào lệnh.

## 3. Ghép nối toàn bộ luồng – mốc M4 (CV5.10, 3/12)

- **Server:** [`lessonGenerator.js`](../../server/src/services/lessonGenerator.js) chạy trọn luồng sinh dàn ý → gắn mô hình → dựng cảnh (`layoutScene`); [`generationJobs.js`](../../server/src/services/generationJobs.js) chạy nền; API `POST /api/lessons/generate` (trả `jobId`, mã 202) và `GET /api/generation-jobs/:jobId` như [docs/03](../03-thiet-ke-api.md). Bản cho M4 chưa cần đăng nhập, chưa lưu bài: trả luôn bài giảng trong kết quả công việc; nhật ký vẫn ghi vào `generations`.
- **Client:** thanh chuyển trang "Thử sinh bài" / "Thư viện mô hình"; [`GeneratePage.jsx`](../../client/src/pages/GeneratePage.jsx) (mô tả, khối lớp, số slide, tiến trình theo bước, danh sách slide, câu mẫu, nghĩa, từ vựng, cảnh báo); [`LessonScene.jsx`](../../client/src/scene/LessonScene.jsx) vẽ cảnh theo `scene` (góc nhìn 45°, khung 16:9 khớp bộ sắp xếp), thẻ chữ cho vật không có mô hình.
- **Chạy thật** (server dùng CSDL tạm, đã xoá sau khi thử; `qwen2.5:7b`):

| Lần | Đề | Kết quả |
| --- | --- | --- |
| 1 | in, on, under, lớp 3, 3 slide | Thất bại: Ollama chưa chạy; trang báo rõ "Không kết nối được Ollama" |
| 2 | như trên | Thất bại: Ollama vừa tự cập nhật lên 0.40.19, lỗi CUDA khi nạp mô hình lần đầu; gọi lại thì bình thường |
| 3 | như trên | **Xong 8 giây**, 1 lần thử: *book in bookcase* hiện đúng; *pencil on desk* bị khung 3D trắng (lỗi đổi slide, xem dưới) |
| 4 | như trên (sau khi sửa lỗi) | Xong 14 giây: *book in bookcase*, *laptop on desk*, *rug under chair*, cả 3 slide hiện hình |
| 5 | đủ 7 giới từ, lớp 4, 7 slide | Xong 98 giây, 2 lần thử (sinh lại 1 lần) |

- **Mốc M4:** đề mẫu *"Bài học về in, on, under cho lớp 3"* ra bài 3 slide có cảnh 3D trong 8–14 giây (yêu cầu ≈ 60 giây). Bài đủ 7 giới từ: cả 7 slide dựng được và nhìn đúng ý ở hầu hết slide; điều kiện "đúng ≥ 6/7 giới từ" sẽ chốt bằng chấm tay RQ2 (CV8.2).
- **Lỗi của Claude, đã sửa:** đổi slide thì khung 3D trắng ("WebGL Context Lost") do mỗi slide tạo lại Canvas; sửa thành giữ một Canvas, chỉ thay vật và camera theo slide.
- **Quan sát cho RQ2 và cải tiến sau:**
  - *rug under chair*: LLM có ý "ghế đứng trên thảm", nhưng luật *under* nhét thảm vào gầm ghế (thu nhỏ còn 11%, báo không hợp lý). Có thể thêm luật: vật dẹt + *under* thì đặt vật mốc lên trên vật dẹt.
  - *plant behind bookcase*: chậu cây ló ra 40% bên phải, nhìn dễ tưởng *next to*; cần người chấm đánh giá, có thể giảm phần ló ra.
  - Bài 7 slide mất 98 giây, vượt mức 60 giây (yêu cầu M4 tính cho đề mẫu 3 slide).

## 4. Quyết định trước giai đoạn 6 – Ứng dụng web (4/12)

| Vấn đề | Chọn | Lý do |
| --- | --- | --- |
| Chuyển trang ở client | React Router | Mỗi màn hình có URL riêng; link chia sẻ `/s/:mã`, F5 và nút Back không mất chỗ |
| Băm mật khẩu | `bcryptjs` | bcrypt thuần JavaScript, cài trên Windows và khi triển khai không cần build C++ |
| Tài khoản quản trị tạo sẵn | Lệnh `npm run create-admin`, người dùng tự nhập email, mật khẩu ở terminal | Mật khẩu không nằm trong mã hay `.env` |
| Lưu khi soạn slide | Tự lưu khoảng 1 giây sau lần sửa cuối, hiện "Đã lưu" | Giáo viên không lo quên bấm lưu |

Giả định Claude tự đặt (chưa hỏi): JWT ký bằng `jsonwebtoken`, khoá bí mật `JWT_SECRET` trong `server/.env`; kiểm thử API chạy trên CSDL tạm `peekaboo_scratch` rồi xoá; làm lần lượt CV6.1 → CV6.10.

## 5. Đăng ký, đăng nhập, phân quyền (CV6.1, 5/12)

- **Server:** API `/api/auth/register`, `/login`, `/me` (docs/03, mục 2.1); mật khẩu băm bằng bcrypt, JWT 7 ngày ký bằng `JWT_SECRET`. Phân quyền ở [`middlewares/auth.js`](../../server/src/middlewares/auth.js): sinh bài chỉ cho giáo viên, thư viện cho cả giáo viên và quản trị viên, `/api/health` để mở. Mỗi giáo viên chỉ xem được công việc sinh của mình.
- **Quản trị viên:** lệnh `npm --prefix server run create-admin`, nhập email, mật khẩu ở terminal (mật khẩu không hiện ra).
- **Client:** React Router; trang đăng nhập, đăng ký; chưa đăng nhập thì chuyển về `/login`, đăng nhập xong quay lại trang đang mở; token hết hạn hoặc tài khoản bị khoá giữa chừng thì đưa về trang đăng nhập kèm thông báo.
- **Kiểm thử:** 8 kiểm thử không cần CSDL và 6 kiểm thử API trên CSDL tạm (đặt `TEST_DATABASE_URL`, không đặt thì bỏ qua); toàn bộ server 167 kiểm thử. Thử trên trình duyệt với CSDL tạm (đã xoá): đăng ký, nhập lại mật khẩu sai, sai mật khẩu, đăng xuất, F5 vẫn giữ đăng nhập, khoá tài khoản giữa chừng, quản trị viên không vào được trang sinh bài, màn hình điện thoại.
- **Lỗi tìm thấy khi thử, đã sửa:** trang thư viện đặt ở `/models` trùng với đường dẫn tệp mô hình trên server, F5 ra 404 → đổi thành `/library`.
- **Chưa làm:** đổi mật khẩu (F03, Could); giới hạn số lần đăng nhập sai. Lệnh `create-admin` chưa được Claude thử trong terminal thật (cần gõ mật khẩu).

## 6. Ứng dụng web: CV6.2–CV6.10 (5/12)

- **Server:** API bài giảng, slide, chia sẻ, thư viện, quản trị (docs/03). Sinh xong thì lưu bài, trả `lessonId`. Ứng dụng web đọc thư viện từ bảng `models` (có cờ ẩn, mô hình tải lên).
- **Dùng chung:** [`shared/slideEdit.js`](../../shared/slideEdit.js) đổi giới từ, đổi mô hình, slide mới, đố vui, sắp xếp lại; client gọi thẳng nên không cần `POST /api/layout`. Phần đo mô hình tách ra [`shared/modelGeometry.js`](../../shared/modelGeometry.js), `scripts/measure-models.js` dùng lại (chạy lại cho số liệu giống hệt).
- **Client:** danh sách bài, tạo bài (3 bước, thanh tiến trình, màn hình lỗi), soạn slide (tự lưu, đổi mô hình có gợi ý, đổi giới từ, kéo/xoay/phóng to vật, thêm/xoá/đổi thứ tự slide), trình chiếu (phím, toàn màn hình, bấm vật, phát âm, đổi giới từ, đố vui), chia sẻ, trang khách, thư viện (tải lên, sửa, ẩn; ảnh xem trước vẽ trong trình duyệt). Bỏ hai trang thử cũ.
- **Kiểm thử:** thêm 12 kiểm thử không cần CSDL (sửa slide, nhập mô hình) và 10 kiểm thử API trên CSDL tạm; toàn bộ server 189 kiểm thử, đều đạt.
- **Thử theo vai trò (CV6.10, CSDL tạm, đã xoá):** giáo viên sinh bài 3 slide (khoảng 30 giây), soạn, trình chiếu, chia sẻ, xoá; khách mở link đúng và link sai; quản trị viên tải mô hình *low table* (đo được mặt đỡ, gầm, có ảnh và vector), ẩn *cat* (bài cũ vẫn hiện, gợi ý không còn); Ollama tắt thì hiện màn hình lỗi 2c; màn hình điện thoại.
- **Lỗi tìm thấy khi thử, đã sửa:** khung chữ trình chiếu che chân vật → đặt dưới cảnh; màn hình soạn tràn ngang trên điện thoại; ô kéo vật bám vào vật cũ sau khi đổi slide, đổi mô hình (lỗi TransformControls); nhãn "Đang chia sẻ" kéo dài cả thẻ.
- **Chưa làm (Could):** F03 đổi mật khẩu, F26 sinh lại slide, F37 kéo thả vật đúng vị trí, F43 quản lý tài khoản. Kéo thả đổi thứ tự slide chưa thử bằng chuột thật (đã thử bằng nút ↑ ↓).
- **Giả định Claude tự đặt:** thêm slide bằng cách chọn giới từ và vật (không có "slide trống" vì cảnh cần ít nhất 1 vật); đổi mô hình thì vật đổi tên theo mô hình mới (câu, từ vựng đổi theo); đổi giới từ, đố vui khi trình chiếu không lưu; mô hình tải lên ghi vào `assets/uploads/`, không đưa lên Git; ảnh bìa thẻ bài là ảnh xem trước các mô hình slide đầu.

## 7. Triển khai: CV7.1–CV7.3 (5/12)

**Quyết định trước giai đoạn 7** (người dùng chọn; cách triển khai đã chốt từ CV2.7):

| Vấn đề | Chọn |
| --- | --- |
| Bài giảng mẫu | Sinh thật bằng LLM một lần, lưu `database/demo-lessons.json`; lệnh `seed-demo -- --email` chép vào tài khoản giáo viên có sẵn (không đụng mật khẩu) |
| Cài cloudflared | Người dùng tự cài (`winget install --id Cloudflare.cloudflared`) |
| Thử đường hầm thật | Người dùng tự thử từ điện thoại; Claude chỉ thử cổng 3001 trên máy và qua địa chỉ mạng nội bộ |

- **CV7.1:** `npm --prefix server run demo` build client rồi chạy server phục vụ cả giao diện ở cổng 3001; mọi đường dẫn màn hình trả `index.html`; server in địa chỉ mạng nội bộ. Thêm giới hạn đăng nhập sai (5 lần / 15 phút, 429) và vài header bảo mật vì ứng dụng mở ra Internet. Hướng dẫn: [docs/11](../11-huong-dan-demo.md).
- **CV7.2:** lệnh `npm --prefix server run tunnel`; hướng dẫn mở tường lửa cho mạng nội bộ. Đã thử: mở bản build qua `http://192.168.1.13:3001` trên chính laptop. **Chưa thử:** đường hầm thật, điện thoại 4G, máy khác cùng Wi-Fi (người dùng làm).
- **CV7.3:** sinh 4 bài trên CSDL tạm (27–59 giây/bài, 17 slide, cả 17 đúng quan hệ theo hàm kiểm tra CV5.6); đổi tiêu đề cho dễ phân biệt; slide "lamp between table and rug" khó nhìn nên đổi *rug* → *chair* bằng hàm đổi mô hình (đèn vẫn hơi nhỏ). Thử `seed-demo` chép vào tài khoản khác, chạy lần hai thì bỏ qua đủ 4 bài; sai email, tài khoản quản trị → báo lỗi.
- **Kiểm thử:** thêm `deploy.test.js` (6 kiểm thử: phục vụ bản build, header, giới hạn đăng nhập, tệp bài mẫu khớp thư viện); toàn bộ server 195 kiểm thử, đều đạt.
- **Quan sát:** nội dung LLM chưa bám sát chủ đề (đề "con vật" có slide quả bóng, quyển sách; đề "đồ chơi" dùng nhiều đồ đạc) — ghi lại cho RQ3.
- **Người dùng cần làm trên CSDL `peekaboo`:** thêm `JWT_SECRET`, chạy `import-models`, `embed-models`, `create-admin`, đăng ký giáo viên demo rồi `seed-demo` (docs/11, mục 1).
