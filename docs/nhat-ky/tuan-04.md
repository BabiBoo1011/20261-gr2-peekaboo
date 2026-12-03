# Nhật ký tuần 4

Ngày: 3–9/12/2026 · Liên quan: CV5.9, CV5.10 (giai đoạn 5, mốc M4)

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
